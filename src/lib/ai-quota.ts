import "server-only";
import { Prisma } from "@prisma/client";
import { AiError } from "./ai";
import { db } from "./db";

const WINDOW_MS = 24 * 60 * 60 * 1000;

/** Reads a non-negative integer env var. 0 means "no limit". */
function limitFromEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : fallback;
}

export const userDailyLimit = () => limitFromEnv("AI_DAILY_LIMIT_PER_USER", 20);
export const totalDailyLimit = () => limitFromEnv("AI_DAILY_LIMIT_TOTAL", 0);

export type AiQuota = {
  /** 0 = unlimited */
  limit: number;
  used: number;
  /** null = unlimited */
  remaining: number | null;
  /** When the oldest counted use leaves the 24-hour window (ISO string), if the user is at the limit. */
  resetAt: string | null;
};

export class AiQuotaError extends AiError {}

function windowStart() {
  return new Date(Date.now() - WINDOW_MS);
}

function untilText(resetAt: Date) {
  const minutes = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 60_000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.ceil(minutes / 60);
  return `${hours} hour${hours === 1 ? "" : "s"}`;
}

export async function getAiQuota(userId: string): Promise<AiQuota> {
  const limit = userDailyLimit();
  const since = windowStart();
  const used = await db.aiUsage.count({ where: { userId, createdAt: { gte: since } } });
  let resetAt: string | null = null;
  if (limit > 0 && used >= limit) {
    // The (used - limit + 1)-th oldest use must expire before one slot frees up.
    const oldest = await db.aiUsage.findMany({
      where: { userId, createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
      skip: used - limit,
      take: 1,
      select: { createdAt: true },
    });
    if (oldest[0]) resetAt = new Date(oldest[0].createdAt.getTime() + WINDOW_MS).toISOString();
  }
  return { limit, used, remaining: limit > 0 ? Math.max(0, limit - used) : null, resetAt };
}

type Reservation = { id: string } | { blocked: "user" | "total" };

/**
 * Counts recent usage and inserts a row in one serializable transaction, so two parallel
 * requests can't both see "one slot left". PostgreSQL aborts one of them with a
 * serialization error (P2034); it is retried and then sees the other's row.
 */
async function reserveUsage(userId: string, perUser: number, total: number): Promise<Reservation> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.$transaction(
        async (tx): Promise<Reservation> => {
          const since = windowStart();
          if (total > 0 && (await tx.aiUsage.count({ where: { createdAt: { gte: since } } })) >= total) {
            return { blocked: "total" };
          }
          if (perUser > 0 && (await tx.aiUsage.count({ where: { userId, createdAt: { gte: since } } })) >= perUser) {
            return { blocked: "user" };
          }
          const row = await tx.aiUsage.create({ data: { userId }, select: { id: true } });
          return { id: row.id };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (err) {
      const retryable = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2034";
      if (!retryable || attempt >= 5) throw err;
      await new Promise((r) => setTimeout(r, 20 * attempt + Math.random() * 30));
    }
  }
}

/**
 * Runs an AI call against the user's quota. A usage row is reserved before the call (so
 * parallel requests cannot overshoot the limit) and released again if the call fails.
 */
export async function withAiQuota<T>(userId: string, run: () => Promise<T>): Promise<T> {
  const perUser = userDailyLimit();
  const total = totalDailyLimit();

  const reserved = await reserveUsage(userId, perUser, total);

  if ("blocked" in reserved) {
    if (reserved.blocked === "total") {
      throw new AiQuotaError(
        "AI generation has reached this server's daily limit. Try again later, or build the form manually.",
      );
    }
    const quota = await getAiQuota(userId);
    const wait = quota.resetAt ? ` Try again in about ${untilText(new Date(quota.resetAt))},` : " Try again later,";
    throw new AiQuotaError(
      `You've used all ${perUser} AI generations for the last 24 hours.${wait} or build the form manually.`,
    );
  }

  try {
    return await run();
  } catch (err) {
    await db.aiUsage.delete({ where: { id: reserved.id } }).catch(() => {});
    throw err;
  }
}
