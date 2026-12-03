"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeTargetUrl, randomAlias, validateAlias } from "@/lib/links";

export type LinkState = { error?: string; ok?: string } | undefined;

export async function createLink(_prev: LinkState, formData: FormData): Promise<LinkState> {
  const user = await requireUser();
  const targetUrl = normalizeTargetUrl(String(formData.get("targetUrl") ?? ""));
  if (!targetUrl) return { error: "Enter a valid http(s) URL." };

  const host = String(formData.get("host") ?? "");
  if (host) {
    const domain = await db.domain.findFirst({ where: { hostname: host, userId: user.id, verified: true } });
    if (!domain) return { error: "Pick one of your verified domains." };
  }

  let alias = String(formData.get("alias") ?? "").trim();
  if (alias) {
    const err = validateAlias(alias, host);
    if (err) return { error: err };
    const taken = await db.link.findUnique({ where: { host_alias: { host, alias } } });
    if (taken) return { error: `"${alias}" is already taken on this domain.` };
  } else {
    // Retry a few times on the (unlikely) chance of a collision.
    for (let i = 0; i < 5; i++) {
      const candidate = randomAlias();
      if (!(await db.link.findUnique({ where: { host_alias: { host, alias: candidate } } }))) {
        alias = candidate;
        break;
      }
    }
    if (!alias) return { error: "Could not generate a unique alias, try again." };
  }

  try {
    await db.link.create({ data: { userId: user.id, host, alias, targetUrl } });
  } catch {
    return { error: `"${alias}" is already taken on this domain.` };
  }
  revalidatePath("/dashboard/links");
  return { ok: alias };
}

export async function deleteLink(id: string) {
  const user = await requireUser();
  await db.link.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/dashboard/links");
}
