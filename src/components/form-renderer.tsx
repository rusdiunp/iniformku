"use client";

import { useState } from "react";
import type { AnswerValue, FormField } from "@/lib/forms";

type Props = {
  slug: string;
  title: string;
  description: string;
  fields: FormField[];
  successMessage: string;
  /** Preview mode renders the form but never submits. */
  preview?: boolean;
  closed?: boolean;
};

export function FormRenderer({ slug, title, description, fields, successMessage, preview, closed }: Props) {
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  const set = (id: string, v: AnswerValue) => {
    setAnswers((a) => ({ ...a, [id]: v }));
    if (errors[id]) setErrors(({ [id]: _drop, ...rest }) => rest);
  };

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (preview) {
      setStatus("done");
      return;
    }
    const missing: Record<string, string> = {};
    for (const f of fields) {
      const v = answers[f.id];
      if (f.required && (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0))) {
        missing[f.id] = "This question is required";
      }
    }
    if (Object.keys(missing).length) {
      setErrors(missing);
      document.getElementById(`q-${Object.keys(missing)[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setStatus("sending");
    const hp = (e.currentTarget.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";
    try {
      const res = await fetch(`/api/public/forms/${encodeURIComponent(slug)}/submit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answers, website: hp }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setStatus("done");
      } else {
        setStatus("error");
        setMessage(body.error ?? "Could not submit the form.");
        if (body.errors) setErrors(body.errors);
      }
    } catch {
      setStatus("error");
      setMessage("Network error. Please try again.");
    }
  }

  if (status === "done") {
    return (
      <div className="card border-t-8 border-t-brand-600 p-8 text-center">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-3 whitespace-pre-line text-slate-700">{successMessage}</p>
        {!preview && (
          <button
            className="btn-ghost mt-6"
            onClick={() => {
              setAnswers({});
              setStatus("idle");
            }}
          >
            Submit another response
          </button>
        )}
        {preview && (
          <button className="btn-ghost mt-6" onClick={() => setStatus("idle")}>Back to preview</button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="card border-t-8 border-t-brand-600 p-6">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {description && <p className="mt-2 whitespace-pre-line text-slate-600">{description}</p>}
        {fields.some((f) => f.required) && <p className="mt-4 text-xs text-red-600">* Required</p>}
      </div>

      {closed ? (
        <div className="card p-6 text-slate-600">This form is no longer accepting responses.</div>
      ) : (
        <>
          {fields.map((f) => (
            <div key={f.id} id={`q-${f.id}`} className={`card p-6 ${errors[f.id] ? "border-red-300" : ""}`}>
              <label className="block font-medium" htmlFor={`in-${f.id}`}>
                {f.label}
                {f.required && <span className="text-red-600"> *</span>}
              </label>
              {f.description && <p className="mt-1 text-sm text-slate-500">{f.description}</p>}
              <div className="mt-3">
                <FieldInput field={f} value={answers[f.id]} onChange={(v) => set(f.id, v)} />
              </div>
              {errors[f.id] && <p className="mt-2 text-sm text-red-600">{errors[f.id]}</p>}
            </div>
          ))}

          {/* Honeypot: hidden from people, bots tend to fill it. */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

          {status === "error" && <p className="text-sm text-red-600" role="alert">{message}</p>}
          <div className="flex items-center justify-between">
            <button className="btn-primary px-6" disabled={status === "sending"}>
              {status === "sending" ? "Submitting…" : "Submit"}
            </button>
            {preview && <span className="text-xs text-slate-500">Preview — responses are not saved</span>}
          </div>
        </>
      )}
    </form>
  );
}

function FieldInput({
  field: f,
  value,
  onChange,
}: {
  field: FormField;
  value: AnswerValue | undefined;
  onChange: (v: AnswerValue) => void;
}) {
  const id = `in-${f.id}`;
  const str = typeof value === "string" || typeof value === "number" ? String(value) : "";

  switch (f.type) {
    case "long_text":
      return (
        <textarea id={id} className="input min-h-24" placeholder={f.placeholder} value={str} onChange={(e) => onChange(e.target.value)} />
      );
    case "single_choice":
      return (
        <div className="space-y-2">
          {f.options.map((o) => (
            <label key={o} className="flex items-center gap-3 text-sm">
              <input type="radio" name={id} checked={value === o} onChange={() => onChange(o)} className="size-4 accent-brand-600" />
              {o}
            </label>
          ))}
        </div>
      );
    case "multiple_choice": {
      const arr = Array.isArray(value) ? value : [];
      return (
        <div className="space-y-2">
          {f.options.map((o) => (
            <label key={o} className="flex items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={arr.includes(o)}
                onChange={(e) => onChange(e.target.checked ? [...arr, o] : arr.filter((x) => x !== o))}
                className="size-4 accent-brand-600"
              />
              {o}
            </label>
          ))}
        </div>
      );
    }
    case "dropdown":
      return (
        <select id={id} className="input max-w-sm" value={str} onChange={(e) => onChange(e.target.value)}>
          <option value="">Choose…</option>
          {f.options.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      );
    case "rating":
      return (
        <div className="flex gap-1" role="radiogroup" aria-label={f.label}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              type="button"
              key={n}
              role="radio"
              aria-checked={value === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              onClick={() => onChange(n)}
              className={`text-3xl leading-none ${typeof value === "number" && n <= value ? "text-amber-400" : "text-slate-300"} hover:text-amber-300`}
            >
              ★
            </button>
          ))}
        </div>
      );
    default: {
      const type = { email: "email", number: "number", phone: "tel", date: "date" }[f.type as string] ?? "text";
      return (
        <input
          id={id}
          type={type}
          className="input max-w-md"
          placeholder={f.placeholder}
          value={str}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    }
  }
}
