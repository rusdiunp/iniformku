"use client";

import { useActionState, useEffect, useRef } from "react";
import { createLink, type LinkState } from "./actions";

export function LinkForm({
  hostOptions,
  defaultUrl,
}: {
  hostOptions: { value: string; label: string }[];
  defaultUrl: string;
}) {
  const [state, action, pending] = useActionState<LinkState, FormData>(createLink, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="card grid gap-3 p-5 md:grid-cols-[2fr_auto_1fr_auto] md:items-end">
      <div>
        <label className="label" htmlFor="targetUrl">Destination URL</label>
        <input
          id="targetUrl"
          name="targetUrl"
          className="input"
          placeholder="https://example.com/a/very/long/url"
          defaultValue={defaultUrl}
          required
        />
      </div>
      <div>
        <label className="label" htmlFor="host">Domain</label>
        <select id="host" name="host" className="input">
          {hostOptions.map((h) => (
            <option key={h.value} value={h.value}>{h.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="alias">Custom alias (optional)</label>
        <input id="alias" name="alias" className="input" placeholder="my-event" pattern="[a-zA-Z0-9][a-zA-Z0-9_\-]{0,63}" />
      </div>
      <button className="btn-primary" disabled={pending}>{pending ? "Creating…" : "Shorten"}</button>
      {state?.error && <p className="text-sm text-red-600 md:col-span-4" role="alert">{state.error}</p>}
      {state?.ok && <p className="text-sm text-emerald-600 md:col-span-4">Created /{state.ok}</p>}
    </form>
  );
}
