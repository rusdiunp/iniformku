import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { appHostname, baseUrlFor } from "@/lib/host";
import { CopyButton } from "@/components/copy-button";
import { deleteLink } from "./actions";
import { LinkForm } from "./link-form";

export default async function LinksPage({ searchParams }: { searchParams: Promise<{ url?: string }> }) {
  const user = await requireUser();
  const { url } = await searchParams;
  const [links, domains] = await Promise.all([
    db.link.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    db.domain.findMany({ where: { userId: user.id, verified: true }, orderBy: { hostname: "asc" } }),
  ]);

  const hostOptions = [
    { value: "", label: appHostname() },
    ...domains.map((d) => ({ value: d.hostname, label: d.hostname })),
  ];

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">Short links</h1>

      <LinkForm hostOptions={hostOptions} defaultUrl={url ?? ""} />
      {domains.length === 0 && (
        <p className="mt-2 text-sm text-slate-500">
          Want links on your own domain? <Link href="/dashboard/domains" className="text-brand-600">Add a custom domain</Link>.
        </p>
      )}

      <div className="card mt-8 overflow-x-auto">
        {links.length === 0 ? (
          <p className="p-8 text-center text-slate-600">No links yet.</p>
        ) : (
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Short link</th>
                <th className="px-4 py-3">Destination</th>
                <th className="px-4 py-3 text-right">Clicks</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {links.map((l) => {
                const short = `${baseUrlFor(l.host)}/${l.alias}`;
                return (
                  <tr key={l.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <a href={short} target="_blank" rel="noreferrer" className="font-medium text-brand-600">
                          {short.replace(/^https?:\/\//, "")}
                        </a>
                        <CopyButton text={short} className="btn-ghost px-2 py-0.5 text-xs" />
                      </div>
                    </td>
                    <td className="max-w-md truncate px-4 py-3 text-slate-600" title={l.targetUrl}>{l.targetUrl}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{l.clicks}</td>
                    <td className="px-4 py-3 text-right">
                      <form action={deleteLink.bind(null, l.id)}>
                        <button className="btn-danger px-2 py-1 text-xs">Delete</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
