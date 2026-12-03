import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CHOICE_TYPES, formatAnswer, parseFields, type AnswerValue, type FormField } from "@/lib/forms";
import { deleteResponse } from "../../actions";

function summarize(field: FormField, rows: Record<string, AnswerValue>[]) {
  const counts = new Map<string, number>();
  const keys = field.type === "rating" ? ["1", "2", "3", "4", "5"] : field.options;
  keys.forEach((k) => counts.set(k, 0));
  let answered = 0;
  for (const r of rows) {
    const v = r[field.id];
    if (v === null || v === undefined) continue;
    answered++;
    for (const x of Array.isArray(v) ? v : [String(v)]) counts.set(x, (counts.get(x) ?? 0) + 1);
  }
  return { counts: [...counts.entries()], answered };
}

export default async function ResponsesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const form = await db.form.findFirst({ where: { id, userId: user.id } });
  if (!form) notFound();

  const fields = parseFields(form.fields);
  const responses = await db.response.findMany({ where: { formId: id }, orderBy: { createdAt: "desc" } });
  const rows = responses.map((r) => JSON.parse(r.data) as Record<string, AnswerValue>);
  const chartable = fields.filter((f) => CHOICE_TYPES.includes(f.type) || f.type === "rating");

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href={`/dashboard/forms/${id}`} className="text-sm text-slate-500 hover:text-slate-800">← Edit form</Link>
        <h1 className="text-2xl font-semibold">{form.title}</h1>
        <span className="text-sm text-slate-500">{responses.length} responses</span>
        {responses.length > 0 && (
          <a href={`/api/forms/${id}/export`} className="btn-secondary ml-auto">Download CSV</a>
        )}
      </div>

      {responses.length === 0 ? (
        <div className="card p-10 text-center text-slate-600">
          No responses yet. {form.published ? "Share your form link to start collecting." : "Publish the form first."}
        </div>
      ) : (
        <>
          {chartable.length > 0 && (
            <div className="mb-8 grid gap-4 md:grid-cols-2">
              {chartable.map((f) => {
                const { counts, answered } = summarize(f, rows);
                const max = Math.max(1, ...counts.map(([, n]) => n));
                return (
                  <div key={f.id} className="card p-5">
                    <h2 className="font-medium">{f.label}</h2>
                    <p className="mb-3 text-xs text-slate-500">{answered} answered</p>
                    <ul className="space-y-2">
                      {counts.map(([label, n]) => (
                        <li key={label} className="text-sm">
                          <div className="flex justify-between gap-2">
                            <span className="truncate">{f.type === "rating" ? "★".repeat(Number(label)) : label}</span>
                            <span className="tabular-nums text-slate-500">{n}</span>
                          </div>
                          <div className="mt-1 h-2 rounded-full bg-slate-100">
                            <div className="h-2 rounded-full bg-brand-500" style={{ width: `${(n / max) * 100}%` }} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}

          <div className="card overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">Submitted</th>
                  {fields.map((f) => (
                    <th key={f.id} className="max-w-xs px-4 py-3">{f.label}</th>
                  ))}
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {responses.map((r, i) => (
                  <tr key={r.id} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">{r.createdAt.toLocaleString()}</td>
                    {fields.map((f) => (
                      <td key={f.id} className="max-w-xs px-4 py-3 whitespace-pre-line break-words">
                        {formatAnswer(rows[i][f.id])}
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      <form action={deleteResponse.bind(null, id, r.id)}>
                        <button className="btn-danger px-2 py-1 text-xs">Delete</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
