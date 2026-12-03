import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function FormsPage() {
  const user = await requireUser();
  const forms = await db.form.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { responses: true } } },
  });

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Forms</h1>
        <Link href="/dashboard/forms/new" className="btn-primary">New form</Link>
      </div>

      {forms.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-slate-600">No forms yet.</p>
          <Link href="/dashboard/forms/new" className="btn-primary mt-4">Create your first form</Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {forms.map((f) => (
            <Link key={f.id} href={`/dashboard/forms/${f.id}`} className="card block p-5 transition hover:border-brand-500">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{f.title}</h2>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                    f.published ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {f.published ? "Published" : "Draft"}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-slate-600">{f.description || "No description"}</p>
              <p className="mt-4 text-xs text-slate-500">
                {f._count.responses} response{f._count.responses === 1 ? "" : "s"} · updated{" "}
                {f.updatedAt.toLocaleDateString()}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
