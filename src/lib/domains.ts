import "server-only";
import { promises as dns } from "node:dns";
import { appHostname } from "./host";

const HOSTNAME_RE = /^(?=.{1,253}$)(?!-)([a-z0-9-]{1,63}(?<!-)\.)+[a-z][a-z0-9-]{0,62}$/;

export function normalizeDomain(input: string): string | null {
  let s = input.trim().toLowerCase();
  s = s.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "").replace(/\.$/, "");
  if (!HOSTNAME_RE.test(s)) return null;
  if (s === appHostname()) return null;
  return s;
}

export const TXT_PREFIX = "_iniformku";

export function txtRecordName(hostname: string) {
  return `${TXT_PREFIX}.${hostname}`;
}

export function txtRecordValue(token: string) {
  return `iniformku-verify=${token}`;
}

export function cnameTarget(): string {
  return process.env.CNAME_TARGET || appHostname();
}

/** *.localhost domains resolve to 127.0.0.1 in browsers, which makes local testing easy. */
export function isLocalTestDomain(hostname: string) {
  return process.env.NODE_ENV !== "production" && hostname.endsWith(".localhost");
}

export async function checkDomainOwnership(
  hostname: string,
  token: string,
): Promise<{ ok: boolean; message: string }> {
  if (isLocalTestDomain(hostname)) return { ok: true, message: "Local test domain verified automatically." };

  const name = txtRecordName(hostname);
  const expected = txtRecordValue(token);
  try {
    const records = await dns.resolveTxt(name);
    const values = records.map((chunks) => chunks.join(""));
    if (values.includes(expected)) return { ok: true, message: "Domain verified." };
    return {
      ok: false,
      message: values.length
        ? `Found TXT records on ${name}, but none match. DNS changes can take a few minutes to propagate.`
        : `No TXT record found on ${name} yet.`,
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOTFOUND" || code === "ENODATA") {
      return { ok: false, message: `No TXT record found on ${name} yet. DNS changes can take a few minutes.` };
    }
    return { ok: false, message: `DNS lookup failed (${code ?? "unknown error"}).` };
  }
}
