"use client";

import { startTransition, useActionState, type ComponentProps, type FormEvent, type ReactNode } from "react";

export type FormState = { error: string } | undefined;

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  children?: ReactNode;
};

export function ActionForm({ action, submitLabel, children }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);

  function submitWithoutReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }

  return (
    <form action={formAction} onSubmit={submitWithoutReset} className="flex flex-col gap-4">
      {children}
      {state?.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-neutral-900 px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}

const inputClass = "rounded-md border border-neutral-300 px-3 py-2 font-normal";

export function Field({ label, ...input }: { label: string } & ComponentProps<"input">) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <input required {...input} className={inputClass} />
    </label>
  );
}

export function TextArea({ label, ...textarea }: { label: string } & ComponentProps<"textarea">) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <textarea rows={4} {...textarea} className={inputClass} />
    </label>
  );
}
