import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cnameTarget, isLocalTestDomain, txtRecordName, txtRecordValue } from "@/lib/domains";
import { baseUrlFor } from "@/lib/host";
import { CopyButton } from "@/components/copy-button";
import { deleteDomain, setRootRedirect } from "./actions";
import { AddDomainForm, VerifyButton } from "./domain-forms";

export default async function DomainsPage() {
  const user = await requireUser();
  const domains = await db.domain.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  const linkCounts = await db.link.groupBy({
    by: ["host"],
    where: { userId: user.id, host: { in: domains.map((d) => d.hostname) } },
    _count: true,
  });
  const countFor = (h: string) => linkCounts.find((c) => c.host === h)?._count ?? 0;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-semibold">Custom domains</h1>
      <p className="mt-1 mb-6 text-sm text-slate-600">
        Serve short links and forms on your own domain, e.g. <code>go.yourbrand.com/promo</code>.
      </p>

      <AddDomainForm />

      <div className="mt-8 space-y-4">
        {domains.map((d) => (
          <div key={d.id} className="card p-5">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold">{d.hostname}</h2>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  d.verified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                }`}
              >
                {d.verified ? "Verified" : "Pending verification"}
              </span>
              <span className="text-xs text-slate-500">{countFor(d.hostname)} links</span>
              <form action={deleteDomain.bind(null, d.id)} className="ml-auto">
                <button className="btn-danger px-2 py-1 text-xs">Remove</button>
              </form>
            </div>

            {!d.verified && (
              <div className="mt-4 space-y-3 text-sm">
                {isLocalTestDomain(d.hostname) ? (
                  <p className="text-slate-600">
                    <code>*.localhost</code> domains are verified automatically in development.
                  </p>
                ) : (
                  <>
                    <p className="text-slate-600">Add these DNS records at your DNS provider, then click Verify:</p>
                    <DnsRow type="CNAME" name={d.hostname} value={cnameTarget()} />
                    <DnsRow type="TXT" name={txtRecordName(d.hostname)} value={txtRecordValue(d.verifyToken)} />
                    <p className="text-xs text-slate-500">
                      Using an apex domain (example.com)? Use an A/ALIAS record pointing to this server instead of CNAME.
                    </p>
                  </>
                )}
                <VerifyButton id={d.id} />
              </div>
            )}

            {d.verified && (
              <form action={setRootRedirect.bind(null, d.id)} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="label" htmlFor={`root-${d.id}`}>
                    Redirect <code>{baseUrlFor(d.hostname).replace(/^https?:\/\//, "")}/</code> to
                  </label>
                  <input
                    id={`root-${d.id}`}
                    name="rootRedirect"
                    className="input"
                    placeholder="https://yourbrand.com (optional)"
                    defaultValue={d.rootRedirect ?? ""}
                  />
                </div>
                <button className="btn-secondary">Save</button>
              </form>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function DnsRow({ type, name, value }: { type: string; name: string; value: string }) {
  return (
    <div className="grid grid-cols-[60px_1fr] gap-2 rounded-lg bg-slate-50 p-3 font-mono text-xs sm:grid-cols-[60px_1fr_1fr]">
      <span className="font-semibold">{type}</span>
      <span className="flex items-center gap-2 break-all">{name} <CopyButton text={name} className="btn-ghost px-1.5 py-0.5 text-[10px]" /></span>
      <span className="col-span-2 flex items-center gap-2 break-all sm:col-span-1">{value} <CopyButton text={value} className="btn-ghost px-1.5 py-0.5 text-[10px]" /></span>
    </div>
  );
}
