import { resolveShortLink } from "@/lib/redirect";

export const dynamic = "force-dynamic";

// Short links on the main domain: https://app.example.com/<alias>
export async function GET(_req: Request, { params }: { params: Promise<{ alias: string }> }) {
  const { alias } = await params;
  return resolveShortLink("", decodeURIComponent(alias));
}
