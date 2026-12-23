"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, useTransition } from "react";
import type { FormState } from "@/app/actions/admin";
import { addAgent, pauseAgent, removeAgent, setHandled } from "@/app/actions/ai";
import { CHANNELS } from "@/lib/ai/types";
import { fill } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/client";
import { btn, Field, FormError, input } from "../ui";

export function HandledButton({ id, handled }: { id: string; handled: boolean }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="grid justify-items-start gap-2">
      <button type="button" disabled={pending} className={handled ? btn.outline : btn.primary} onClick={() => start(async () => setError((await setHandled(id, !handled)).error ?? null))}>
        {handled ? t.ai.undoHandled : t.ai.markHandled}
      </button>
      <FormError message={error} />
    </div>
  );
}

export function AddAgentForm({ businesses }: { businesses: { id: string; name: string }[] }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<FormState, FormData>(addAgent, undefined);
  const empty = { business_id: "", name: "", channel: "", external_id: "", purpose: "" };
  const [v, setV] = useState(empty);
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state?.ok) setV({ ...empty, business_id: v.business_id });
  }
  const bind = (name: keyof typeof empty) => ({ id: `ag-${name}`, name, value: v[name], onChange: (e: { target: { value: string } }) => setV({ ...v, [name]: e.target.value }), className: input });
  return (
    <form
      onSubmit={(e) => {
        // Not action={...}: React then resets the form, which empties the selects even when they are controlled.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid gap-4"
    >
      <Field label={t.common.business} htmlFor="ag-business_id">
        <select {...bind("business_id")} required>
          <option value="" disabled>
            -
          </option>
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t.ai.agentName} htmlFor="ag-name">
        <input {...bind("name")} required maxLength={200} autoComplete="off" placeholder={t.ai.agentNamePlaceholder} />
      </Field>
      <Field label={t.ai.filterChannel} htmlFor="ag-channel">
        <select {...bind("channel")} required>
          <option value="" disabled>
            -
          </option>
          {CHANNELS.map((c) => (
            <option key={c} value={c}>
              {t.ai.channels[c]}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t.ai.externalId} hint={t.ai.externalIdHint} htmlFor="ag-external_id">
        <input {...bind("external_id")} required maxLength={200} autoComplete="off" spellCheck={false} />
      </Field>
      <Field label={`${t.ai.purpose} (${t.common.optional})`} htmlFor="ag-purpose">
        <input {...bind("purpose")} maxLength={1000} autoComplete="off" />
      </Field>
      <FormError message={state?.error} />
      {state?.ok && !pending && (
        <p role="status" className="text-sm text-good">
          {state.ok}
        </p>
      )}
      <button className={`${btn.primary} justify-self-start`} disabled={pending}>
        {pending ? t.ai.adding : t.ai.addAgent}
      </button>
    </form>
  );
}

export function AgentTools({ id, name, paused }: { id: string; name: string; paused: boolean }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (act: () => Promise<{ error?: string }>) => start(async () => setError((await act()).error ?? null));
  const link = "min-h-8 text-[13px] font-semibold underline-offset-4 hover:underline disabled:opacity-50";
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-x-5">
        <button type="button" disabled={pending} title={t.ai.pauseHint} className={link} onClick={() => run(() => pauseAgent(id, !paused))}>
          {paused ? t.ai.resume : t.ai.pause}
        </button>
        <button type="button" disabled={pending} className={`${link} text-bad`} onClick={() => window.confirm(fill(t.ai.removeConfirm, { name })) && run(() => removeAgent(id))}>
          {t.ai.remove}
        </button>
      </div>
      <FormError message={error} />
    </div>
  );
}

/** "Client doesn't see this" with the way to fix it. */
export function HiddenNote({ businessId }: { businessId: string }) {
  const { t } = useI18n();
  return (
    <Link href={`/businesses/${businessId}`} className="text-[13px] font-semibold underline underline-offset-4">
      {t.ai.clientHidden}
    </Link>
  );
}
