// Host helpers shared by middleware (edge) and server code. No Node-only imports here.

export function appUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function appHostname(): string {
  return new URL(appUrl()).hostname.toLowerCase();
}

/** Strip port and lowercase: "Go.Example.com:443" -> "go.example.com" */
export function normalizeHost(host: string | null | undefined): string {
  if (!host) return "";
  return host.split(",")[0].trim().replace(/:\d+$/, "").toLowerCase();
}

/** True when the request is for the main app rather than a user's custom domain. */
export function isMainHost(host: string): boolean {
  const h = normalizeHost(host);
  return h === "" || h === appHostname() || h === "localhost" || h === "127.0.0.1" || h === "[::1]";
}

/** Public base URL for a link host ("" = main app). */
export function baseUrlFor(host: string): string {
  if (!host) return appUrl();
  const protocol = new URL(appUrl()).protocol;
  // During local dev with *.localhost domains keep the app port so links are clickable.
  if (host.endsWith(".localhost")) {
    const port = new URL(appUrl()).port;
    return `${protocol}//${host}${port ? `:${port}` : ""}`;
  }
  return `https://${host}`;
}
