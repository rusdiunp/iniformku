"use client";

import { useActionState, useState, useTransition } from "react";
import { addDomain, verifyDomain, type DomainState } from "./actions";

export function AddDomainForm() {
  const [state, action, pending] = useActionState<DomainState, FormData>(addDomain, undefined);
  return (
    <form action={action} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label className="label" htmlFor="hostname">Domain</label>
        <input id="hostname" name="hostname" className="input" placeholder="go.example.com" required />
      </div>
      <button className="btn-primary" disabled={pending}>{pending ? "Adding…" : "Add domain"}</button>
      {state?.error && <p className="text-sm text-red-600 sm:basis-full" role="alert">{state.error}</p>}
    </form>
  );
}

export function VerifyButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  return (
    <div className="flex items-center gap-3">
      <button className="btn-primary" disabled={pending} onClick={() => start(async () => setMsg(await verifyDomain(id)))}>
        {pending ? "Checking DNS…" : "Verify"}
      </button>
      {msg && <span className={`text-sm ${msg.ok ? "text-emerald-600" : "text-red-600"}`}>{msg.message}</span>}
    </div>
  );
}
