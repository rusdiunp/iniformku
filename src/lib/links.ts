import { customAlphabet } from "nanoid";

// Paths on the main domain that can never be used as a short-link alias.
export const RESERVED_ALIASES = new Set([
  "api", "cd", "dashboard", "f", "login", "logout", "register", "signup", "admin",
  "settings", "static", "public", "assets", "favicon.ico", "robots.txt", "sitemap.xml",
  "_next", "about", "help", "docs", "terms", "privacy",
]);

const ALIAS_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;

export const randomAlias = customAlphabet("23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ", 6);

export function validateAlias(alias: string, host: string): string | null {
  if (!ALIAS_RE.test(alias)) return "Alias may contain letters, numbers, - and _ (max 64 chars).";
  if (!host && RESERVED_ALIASES.has(alias.toLowerCase())) return `"${alias}" is reserved on the main domain.`;
  return null;
}

export function normalizeTargetUrl(input: string): string | null {
  let s = input.trim();
  if (!s) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = "https://" + s;
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}
