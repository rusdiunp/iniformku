"use client";

import { useActionState, useState } from "react";
import { AiQuotaNote, aiQuotaExhausted } from "@/components/ai-quota-note";
import type { AiQuota } from "@/lib/ai-quota";
import { createFormFromPrompt, type PromptState } from "../actions";

const EXAMPLES = [
  "Registration form for a 2-day web development workshop: name, email, phone, experience level, laptop OS, meal preference.",
  "Customer satisfaction survey for a coffee shop with ratings for taste, service and cleanliness.",
  "Formulir pendaftaran lomba 17 Agustus untuk warga RT 05: nama, umur, jenis lomba, nomor WA.",
];

export function PromptForm({ quota }: { quota: AiQuota }) {
  const [state, action, pending] = useActionState<PromptState, FormData>(createFormFromPrompt, undefined);
  const [prompt, setPrompt] = useState(state?.prompt ?? "");

  return (
    <form action={action} className="mt-4 space-y-3">
      <textarea
        name="prompt"
        className="input min-h-32"
        placeholder="e.g. Event RSVP for our company dinner on 20 Dec, ask about dietary restrictions and +1 guests"
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        maxLength={4000}
        required
      />
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((ex) => (
          <button
            type="button"
            key={ex}
            onClick={() => setPrompt(ex)}
            className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-left text-xs text-slate-600 hover:bg-slate-100"
          >
            {ex.length > 60 ? ex.slice(0, 60) + "…" : ex}
          </button>
        ))}
      </div>
      {state?.error && <p className="text-sm text-red-600" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending || aiQuotaExhausted(quota)}>
        {pending ? "Generating form…" : "Generate with AI"}
      </button>
      <AiQuotaNote quota={quota} />
    </form>
  );
}
