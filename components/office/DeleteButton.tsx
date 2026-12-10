"use client";

import { useState, useTransition } from "react";
import type { FormState } from "@/app/admin/(shell)/office/actions";

export function DeleteButton({
  action,
  id,
  confirmText,
  label = "Delete",
}: {
  action: (id: string) => Promise<FormState>;
  id: string;
  confirmText: string;
  label?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <span className="inline-flex flex-col items-end print:hidden">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(confirmText)) return;
          startTransition(async () => setError((await action(id)).error));
        }}
        className="text-sm font-semibold text-[#B7202B] hover:underline disabled:opacity-60"
      >
        {label}
      </button>
      {error && <span role="alert" className="max-w-52 text-right text-xs text-[#B7202B]">{error}</span>}
    </span>
  );
}
