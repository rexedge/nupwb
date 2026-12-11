"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { FormState } from "@/app/admin/(shell)/office/actions";
import { primaryButton } from "./ui";

/**
 * Form around a server action. Keeps what was typed when there's an error; clears it on success
 * (fields marked data-keep, such as the date, stay for the next entry).
 */
export function ActionForm({
  action,
  submitLabel,
  doneHref,
  children,
  className = "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3",
  buttonClass = primaryButton,
  onSaved,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  submitLabel: string;
  /** Where to go after saving, e.g. to leave edit mode. */
  doneHref?: string;
  children: React.ReactNode;
  className?: string;
  buttonClass?: string;
  onSaved?: () => void;
}) {
  const [state, dispatch, pending] = useActionState(action, { error: null, savedAt: 0 });
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!state.savedAt || !form.current) return;
    const kept = [...form.current.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-keep]")].map(
      (el) => [el, el.value] as const,
    );
    form.current.reset();
    for (const [el, value] of kept) el.value = value;
    onSaved?.();
    if (doneHref) router.replace(doneHref, { scroll: false });
    // Runs once per successful save; the callbacks may change identity on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.savedAt]);

  return (
    <form
      ref={form}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      <div className="col-span-full flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : submitLabel}
        </button>
        {state.error && <p role="alert" className="text-sm font-semibold text-[#B7202B]">{state.error}</p>}
        {/* The form clears itself after saving, so say that it worked. */}
        {!state.error && state.savedAt > 0 && !pending && (
          <p role="status" className="text-sm font-semibold text-[#0E5C34]">✓ Saved</p>
        )}
      </div>
    </form>
  );
}
