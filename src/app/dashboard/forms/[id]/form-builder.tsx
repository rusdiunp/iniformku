"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { FormRenderer } from "@/components/form-renderer";
import { CopyButton } from "@/components/copy-button";
import {
  CHOICE_TYPES,
  FIELD_LABELS,
  FIELD_TYPES,
  blankField,
  newFieldId,
  type FieldType,
  type FormField,
} from "@/lib/forms";
import { AiQuotaNote, aiQuotaExhausted } from "@/components/ai-quota-note";
import type { AiQuota } from "@/lib/ai-quota";
import { deleteForm, reviseFormWithAI, saveForm, setPublished } from "../actions";

type BuilderForm = {
  id: string;
  slug: string;
  title: string;
  description: string;
  fields: FormField[];
  successMessage: string;
  published: boolean;
  acceptResponses: boolean;
};

export function FormBuilder({
  form,
  publicUrl,
  responseCount,
  aiEnabled,
  aiQuota,
}: {
  form: BuilderForm;
  publicUrl: string;
  responseCount: number;
  aiEnabled: boolean;
  aiQuota: AiQuota;
}) {
  const [title, setTitle] = useState(form.title);
  const [description, setDescription] = useState(form.description);
  const [fields, setFields] = useState<FormField[]>(form.fields);
  const [successMessage, setSuccessMessage] = useState(form.successMessage);
  const [acceptResponses, setAcceptResponses] = useState(form.acceptResponses);
  const [published, setPublishedState] = useState(form.published);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [quota, setQuota] = useState(aiQuota);
  const [saving, startSave] = useTransition();
  const [revising, startRevise] = useTransition();
  const [publishing, startPublish] = useTransition();

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const touch = () => {
    setDirty(true);
    setNotice(null);
  };

  const updateField = (id: string, patch: Partial<FormField>) => {
    setFields((fs) => fs.map((f) => (f.id === id ? { ...f, ...patch } : f)));
    touch();
  };

  const changeType = (f: FormField, type: FieldType) => {
    const needsOptions = CHOICE_TYPES.includes(type);
    updateField(f.id, {
      type,
      options: needsOptions ? (f.options.length ? f.options : ["Option 1", "Option 2"]) : [],
    });
  };

  const move = (index: number, dir: -1 | 1) => {
    setFields((fs) => {
      const next = [...fs];
      const j = index + dir;
      if (j < 0 || j >= next.length) return fs;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
    touch();
  };

  const addField = (type: FieldType) => {
    setFields((fs) => [...fs, blankField(type)]);
    touch();
  };

  const duplicate = (index: number) => {
    setFields((fs) => {
      const copy = { ...fs[index], id: newFieldId(), options: [...fs[index].options] };
      return [...fs.slice(0, index + 1), copy, ...fs.slice(index + 1)];
    });
    touch();
  };

  const remove = (id: string) => {
    setFields((fs) => fs.filter((f) => f.id !== id));
    touch();
  };

  function save() {
    startSave(async () => {
      const res = await saveForm(form.id, { title, description, fields, successMessage, acceptResponses });
      if (res.ok) {
        setDirty(false);
        setNotice({ kind: "ok", text: "Saved" });
      } else {
        setNotice({ kind: "error", text: res.error });
      }
    });
  }

  function revise() {
    startRevise(async () => {
      const res = await reviseFormWithAI(form.id, { title, description, fields }, aiPrompt);
      if (res.quota) setQuota(res.quota);
      if (res.ok) {
        setTitle(res.content.title);
        setDescription(res.content.description);
        setFields(res.content.fields);
        setAiPrompt("");
        setDirty(true);
        setNotice({ kind: "ok", text: "AI updated the form. Review it, then save." });
      } else {
        setNotice({ kind: "error", text: res.error });
      }
    });
  }

  function togglePublish() {
    const next = !published;
    startPublish(async () => {
      await setPublished(form.id, next);
      setPublishedState(next);
    });
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-800">← Forms</Link>
        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm">
          {(["edit", "preview"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1 capitalize ${tab === t ? "bg-brand-50 font-medium text-brand-700" : "text-slate-600"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <Link href={`/dashboard/forms/${form.id}/responses`} className="btn-ghost px-3 py-1.5">
          Responses ({responseCount})
        </Link>
        <div className="ml-auto flex items-center gap-2">
          {notice && (
            <span className={`text-sm ${notice.kind === "ok" ? "text-emerald-600" : "text-red-600"}`}>{notice.text}</span>
          )}
          {dirty && !notice && <span className="text-sm text-amber-600">Unsaved changes</span>}
          <button className="btn-secondary" onClick={togglePublish} disabled={publishing}>
            {published ? "Unpublish" : "Publish"}
          </button>
          <button className="btn-primary" onClick={save} disabled={saving || !dirty}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        {/* Main column */}
        <div className="min-w-0">
          {tab === "preview" ? (
            <div className="mx-auto max-w-2xl">
              <FormRenderer slug={form.slug} title={title} description={description} fields={fields} successMessage={successMessage} preview />
            </div>
          ) : (
            <div className="mx-auto max-w-2xl space-y-4">
              <div className="card border-t-8 border-t-brand-600 p-6">
                <input
                  className="w-full border-b border-transparent pb-1 text-2xl font-semibold focus:border-brand-500 focus:outline-none"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    touch();
                  }}
                  placeholder="Form title"
                  aria-label="Form title"
                />
                <textarea
                  className="mt-3 w-full resize-y border-b border-transparent text-slate-600 focus:border-brand-500 focus:outline-none"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    touch();
                  }}
                  placeholder="Form description"
                  aria-label="Form description"
                  rows={2}
                />
              </div>

              {fields.map((f, i) => (
                <FieldEditor
                  key={f.id}
                  field={f}
                  index={i}
                  total={fields.length}
                  onChange={(patch) => updateField(f.id, patch)}
                  onType={(t) => changeType(f, t)}
                  onMove={(d) => move(i, d)}
                  onDuplicate={() => duplicate(i)}
                  onRemove={() => remove(f.id)}
                />
              ))}

              <div className="card p-4">
                <p className="mb-2 text-sm font-medium text-slate-700">Add question</p>
                <div className="flex flex-wrap gap-2">
                  {FIELD_TYPES.map((t) => (
                    <button key={t} onClick={() => addField(t)} className="btn-secondary px-3 py-1.5 text-xs">
                      + {FIELD_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Side panel */}
        <aside className="space-y-4">
          <div className="card p-4">
            <h3 className="font-semibold">Edit with AI</h3>
            {aiEnabled ? (
              <>
                <textarea
                  className="input mt-2 min-h-20"
                  placeholder='e.g. "add a question about T-shirt size" or "translate to Indonesian"'
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                />
                <button
                  className="btn-primary mt-2 w-full"
                  onClick={revise}
                  disabled={revising || !aiPrompt.trim() || aiQuotaExhausted(quota)}
                >
                  {revising ? "Updating…" : "Apply"}
                </button>
                <div className="mt-2">
                  <AiQuotaNote quota={quota} />
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Set ANTHROPIC_API_KEY to enable AI editing.</p>
            )}
          </div>

          <div className="card space-y-2 p-4">
            <h3 className="font-semibold">Share</h3>
            {published ? (
              <>
                <div className="flex gap-2">
                  <input className="input text-xs" readOnly value={publicUrl} aria-label="Public form URL" />
                  <CopyButton text={publicUrl} />
                </div>
                <div className="flex gap-2">
                  <a href={publicUrl} target="_blank" rel="noreferrer" className="btn-ghost px-2 py-1 text-xs">Open ↗</a>
                  <Link
                    href={`/dashboard/links?url=${encodeURIComponent(publicUrl)}`}
                    className="btn-ghost px-2 py-1 text-xs"
                  >
                    Create short link
                  </Link>
                </div>
                <p className="text-xs text-slate-500">
                  The form also works on your verified custom domains at <code>/f/{form.slug}</code>.
                </p>
              </>
            ) : (
              <p className="text-sm text-slate-500">Publish the form to get a shareable link.</p>
            )}
          </div>

          <div className="card space-y-3 p-4">
            <h3 className="font-semibold">Settings</h3>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-brand-600"
                checked={acceptResponses}
                onChange={(e) => {
                  setAcceptResponses(e.target.checked);
                  touch();
                }}
              />
              Accepting responses
            </label>
            <div>
              <label className="label" htmlFor="success">Confirmation message</label>
              <textarea
                id="success"
                className="input min-h-16"
                value={successMessage}
                onChange={(e) => {
                  setSuccessMessage(e.target.value);
                  touch();
                }}
              />
            </div>
          </div>

          <form
            action={deleteForm.bind(null, form.id)}
            onSubmit={(e) => {
              if (!confirm("Delete this form and all its responses? This cannot be undone.")) e.preventDefault();
            }}
          >
            <button className="btn-danger w-full">Delete form</button>
          </form>
        </aside>
      </div>
    </div>
  );
}

function FieldEditor({
  field: f,
  index,
  total,
  onChange,
  onType,
  onMove,
  onDuplicate,
  onRemove,
}: {
  field: FormField;
  index: number;
  total: number;
  onChange: (patch: Partial<FormField>) => void;
  onType: (t: FieldType) => void;
  onMove: (d: -1 | 1) => void;
  onDuplicate: () => void;
  onRemove: () => void;
}) {
  const isChoice = CHOICE_TYPES.includes(f.type);
  const hasPlaceholder = ["short_text", "long_text", "email", "number", "phone"].includes(f.type);

  return (
    <div className="card p-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          className="input flex-1 font-medium"
          value={f.label}
          onChange={(e) => onChange({ label: e.target.value })}
          placeholder="Question"
          aria-label={`Question ${index + 1}`}
        />
        <select
          className="input sm:w-56"
          value={f.type}
          onChange={(e) => onType(e.target.value as FieldType)}
          aria-label="Question type"
        >
          {FIELD_TYPES.map((t) => (
            <option key={t} value={t}>{FIELD_LABELS[t]}</option>
          ))}
        </select>
      </div>

      <input
        className="input mt-3 text-slate-600"
        value={f.description}
        onChange={(e) => onChange({ description: e.target.value })}
        placeholder="Help text (optional)"
        aria-label="Help text"
      />

      {hasPlaceholder && (
        <input
          className="input mt-3 text-slate-600"
          value={f.placeholder}
          onChange={(e) => onChange({ placeholder: e.target.value })}
          placeholder="Placeholder (optional)"
          aria-label="Placeholder"
        />
      )}

      {isChoice && (
        <div className="mt-3 space-y-2">
          {f.options.map((o, oi) => (
            <div key={oi} className="flex items-center gap-2">
              <span className="w-5 text-center text-slate-400">
                {f.type === "multiple_choice" ? "☐" : f.type === "dropdown" ? `${oi + 1}.` : "○"}
              </span>
              <input
                className="input"
                value={o}
                onChange={(e) => {
                  const options = [...f.options];
                  options[oi] = e.target.value;
                  onChange({ options });
                }}
                aria-label={`Option ${oi + 1}`}
              />
              <button
                className="btn-ghost px-2"
                onClick={() => onChange({ options: f.options.filter((_, j) => j !== oi) })}
                disabled={f.options.length <= 1}
                aria-label="Remove option"
              >
                ✕
              </button>
            </div>
          ))}
          <button
            className="btn-ghost px-2 py-1 text-sm text-brand-600"
            onClick={() => onChange({ options: [...f.options, `Option ${f.options.length + 1}`] })}
          >
            + Add option
          </button>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-slate-100 pt-3">
        <button className="btn-ghost px-2 py-1" onClick={() => onMove(-1)} disabled={index === 0} aria-label="Move up">↑</button>
        <button className="btn-ghost px-2 py-1" onClick={() => onMove(1)} disabled={index === total - 1} aria-label="Move down">↓</button>
        <button className="btn-ghost px-2 py-1 text-sm" onClick={onDuplicate}>Duplicate</button>
        <button className="btn-danger px-2 py-1 text-sm" onClick={onRemove}>Delete</button>
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            className="size-4 accent-brand-600"
            checked={f.required}
            onChange={(e) => onChange({ required: e.target.checked })}
          />
          Required
        </label>
      </div>
    </div>
  );
}
