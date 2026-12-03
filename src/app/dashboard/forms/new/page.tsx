import { aiEnabled } from "@/lib/ai";
import { getAiQuota } from "@/lib/ai-quota";
import { requireUser } from "@/lib/auth";
import { createBlankForm } from "../actions";
import { PromptForm } from "./prompt-form";

export default async function NewFormPage() {
  const user = await requireUser();
  const ai = aiEnabled();
  const quota = ai ? await getAiQuota(user.id) : null;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-6 text-2xl font-semibold">New form</h1>

      <section className="card p-6">
        <h2 className="font-semibold">Describe your form</h2>
        <p className="mt-1 text-sm text-slate-600">
          Write what the form is for and who fills it in. You can edit everything afterwards.
        </p>
        {ai && quota ? (
          <PromptForm quota={quota} />
        ) : (
          <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            AI generation is off because <code>ANTHROPIC_API_KEY</code> is not set on the server. You can still build
            forms manually.
          </p>
        )}
      </section>

      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wide text-slate-400">
        <span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" />
      </div>

      <section className="card flex items-center justify-between gap-4 p-6">
        <div>
          <h2 className="font-semibold">Start from scratch</h2>
          <p className="mt-1 text-sm text-slate-600">Open the manual builder with a blank form.</p>
        </div>
        <form action={createBlankForm}>
          <button className="btn-secondary">Blank form</button>
        </form>
      </section>
    </div>
  );
}
