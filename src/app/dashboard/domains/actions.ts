"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkDomainOwnership, normalizeDomain } from "@/lib/domains";
import { normalizeTargetUrl } from "@/lib/links";

export type DomainState = { error?: string; ok?: string } | undefined;

export async function addDomain(_prev: DomainState, formData: FormData): Promise<DomainState> {
  const user = await requireUser();
  const hostname = normalizeDomain(String(formData.get("hostname") ?? ""));
  if (!hostname) return { error: "Enter a valid domain such as go.example.com." };

  const existing = await db.domain.findUnique({ where: { hostname } });
  if (existing) {
    return { error: existing.userId === user.id ? "You already added this domain." : "This domain is already in use." };
  }

  await db.domain.create({
    data: { userId: user.id, hostname, verifyToken: randomBytes(16).toString("hex") },
  });
  revalidatePath("/dashboard/domains");
  return { ok: hostname };
}

export async function verifyDomain(id: string) {
  const user = await requireUser();
  const domain = await db.domain.findFirst({ where: { id, userId: user.id } });
  if (!domain) return { ok: false, message: "Domain not found." };

  const result = await checkDomainOwnership(domain.hostname, domain.verifyToken);
  if (result.ok && !domain.verified) {
    await db.domain.update({ where: { id }, data: { verified: true, verifiedAt: new Date() } });
  }
  revalidatePath("/dashboard/domains");
  revalidatePath("/dashboard/links");
  return result;
}

export async function setRootRedirect(id: string, formData: FormData) {
  const user = await requireUser();
  const raw = String(formData.get("rootRedirect") ?? "").trim();
  const rootRedirect = raw ? normalizeTargetUrl(raw) : null;
  if (raw && !rootRedirect) return;
  await db.domain.updateMany({ where: { id, userId: user.id }, data: { rootRedirect } });
  revalidatePath("/dashboard/domains");
}

export async function deleteDomain(id: string) {
  const user = await requireUser();
  const domain = await db.domain.findFirst({ where: { id, userId: user.id } });
  if (!domain) return;
  await db.$transaction([
    db.link.deleteMany({ where: { userId: user.id, host: domain.hostname } }),
    db.domain.delete({ where: { id } }),
  ]);
  revalidatePath("/dashboard/domains");
  revalidatePath("/dashboard/links");
}
