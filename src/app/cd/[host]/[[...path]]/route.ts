import { resolveCustomDomain } from "@/lib/redirect";
import { normalizeHost } from "@/lib/host";

export const dynamic = "force-dynamic";

// Requests to custom domains are rewritten here by the middleware.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ host: string; path?: string[] }> },
) {
  const { host, path } = await params;
  const decoded = decodeURIComponent(host);
  // Only honour the rewrite for the host the request actually came in on, so the
  // /cd/... path cannot be used from the main domain to probe other domains.
  if (normalizeHost(req.headers.get("host")) !== decoded) {
    return new Response("Not found", { status: 404 });
  }
  return resolveCustomDomain(decoded, path ?? []);
}
