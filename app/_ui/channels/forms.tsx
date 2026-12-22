"use client";

import { useActionState, useState, useTransition } from "react";
import { addChannel, removeChannel, saveManualCount } from "@/app/actions/channels";
import type { FormState } from "@/app/actions/admin";
import { btn, Field, FormError, input } from "@/app/_ui/ui";
import { fill } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/client";

/** Add a profile by its link. With one business (its own page) there is nothing to pick. */
export function AddChannelForm({ businesses, businessId }: { businesses: { id: string; name: string }[]; businessId?: string }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<FormState, FormData>(addChannel, undefined);
  const [business, setBusiness] = useState("");
  return (
    <form action={action} className="grid gap-4">
      {businessId ? (
        <input type="hidden" name="business_id" value={businessId} />
      ) : (
        <Field label={t.common.business} htmlFor="ch-business">
          <select id="ch-business" name="business_id" required value={business} onChange={(e) => setBusiness(e.target.value)} className={input}>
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
      )}
      <Field label={t.profiles.url} hint={t.profiles.urlHint} htmlFor="ch-url">
        <input id="ch-url" name="url" required inputMode="url" autoComplete="off" placeholder="https://www.instagram.com/..." className={input} />
      </Field>
      <FormError message={state?.error} />
      {state?.ok && !pending && (
        <p role="status" className="text-sm text-good">
          {state.ok}
        </p>
      )}
      <button className={`${btn.primary} justify-self-start`} disabled={pending}>
        {pending ? t.profiles.adding : t.profiles.add}
      </button>
    </form>
  );
}

/** The team's tools under a profile: today's count by hand, and removing the profile. */
export function ChannelTools({ id, name, open }: { id: string; name: string; open: boolean }) {
  const { t } = useI18n();
  const [state, action, pending] = useActionState<FormState, FormData>(saveManualCount.bind(null, id), undefined);
  const [removing, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="grid gap-3">
      <details open={open}>
        <summary className="w-fit cursor-pointer py-1 text-[13px] font-semibold">{t.profiles.manual}</summary>
        <form action={action} className="mt-2 grid gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t.profiles.followers} htmlFor={`f-${id}`}>
              <input id={`f-${id}`} name="followers" required inputMode="numeric" autoComplete="off" className={`${input} max-w-36`} />
            </Field>
            <button className={btn.outline} disabled={pending}>
              {pending ? t.common.saving : t.common.save}
            </button>
          </div>
          <FormError message={state?.error} />
        </form>
      </details>
      {/* Outside the details: it closes once there is a count, and the confirmation must stay in view. */}
      {state?.ok && !pending && (
        <p role="status" className="text-sm text-good">
          {state.ok}
        </p>
      )}
      <button
        type="button"
        disabled={removing}
        className="min-h-8 justify-self-start text-[13px] font-semibold text-bad underline-offset-4 hover:underline disabled:opacity-50"
        onClick={() => {
          if (!window.confirm(fill(t.profiles.removeConfirm, { name }))) return;
          start(async () => setError((await removeChannel(id)).error ?? null));
        }}
      >
        {t.profiles.remove}
      </button>
      <FormError message={error} />
    </div>
  );
}
