"use client";

import { useActionState, type ReactNode } from "react";

import type { ActionState } from "@/app/admin/actions";

type Props = {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  /** Asks before sending, for steps that are hard to undo. */
  confirm?: string;
};

/** A form for a Server Action that shows its error or confirmation and is disabled while it runs. */
export function ActionForm({ action, children, className = "", confirm }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      {pending && <p className="mt-2 text-xs text-ink-soft">Đang xử lý…</p>}
      {state?.error && (
        <p role="alert" className="mt-2 rounded-lg bg-vermilion/10 px-3 py-2 text-sm text-vermilion">
          {state.error}
        </p>
      )}
      {state?.message && !pending && (
        <p role="status" className="mt-2 text-sm text-emerald-700">
          {state.message}
        </p>
      )}
    </form>
  );
}
