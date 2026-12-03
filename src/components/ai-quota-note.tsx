"use client";

import { useEffect, useState } from "react";
import type { AiQuota } from "@/lib/ai-quota";

export function aiQuotaExhausted(quota: AiQuota) {
  return quota.remaining === 0;
}

export function AiQuotaNote({ quota }: { quota: AiQuota }) {
  // Format the reset time in the browser's time zone after mount, so server and client HTML match.
  const [resetTime, setResetTime] = useState<string | null>(null);
  useEffect(() => {
    setResetTime(
      quota.resetAt ? new Date(quota.resetAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : null,
    );
  }, [quota.resetAt]);

  if (quota.limit === 0 || quota.remaining === null) return null;

  if (quota.remaining === 0) {
    return (
      <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
        You&apos;ve used all {quota.limit} AI generations for the last 24 hours.
        {resetTime ? ` The next one becomes available at ${resetTime}.` : ""} You can still edit forms manually.
      </p>
    );
  }

  return (
    <p className="text-xs text-slate-500">
      {quota.remaining} of {quota.limit} AI generations left (24-hour limit)
    </p>
  );
}
