"use server";

import { revalidatePath } from "next/cache";
import { actionViewer } from "@/lib/auth";
import { parseCount, parseProfileUrl } from "@/lib/channels/channels";
import { refreshChannels, saveCount } from "@/lib/channels/refresh";
import { getI18n } from "@/lib/i18n";
import { db } from "@/lib/supabase/admin";
import type { FormState } from "./admin";

/** Social profiles: admins only (clients just look). Each action checks again. */

const UUID = /^[0-9a-f-]{36}$/i;
const refresh = () => revalidatePath("/profiles", "layout");

export async function addChannel(_: FormState, form: FormData): Promise<FormState> {
  const { t } = await getI18n();
  if (!(await actionViewer(true))) return { error: t.common.notAllowed };
  const businessId = String(form.get("business_id") ?? "");
  if (!UUID.test(businessId)) return { error: t.profiles.errors.business };
  const parsed = parseProfileUrl(form.get("url"));
  if (!parsed) return { error: t.profiles.errors.url };
  const { data, error } = await db().from("fgc_channels").insert({ business_id: businessId, ...parsed }).select("id").single();
  if (error || !data) return { error: error?.code === "23505" ? t.profiles.errors.exists : t.common.error };
  // The first count right away, so the history starts today. The profile is added even if this fails.
  await refreshChannels(data.id).catch(() => null);
  refresh();
  return { ok: t.profiles.added };
}

export async function removeChannel(id: string): Promise<{ error?: string }> {
  const { t } = await getI18n();
  if (!(await actionViewer(true)) || !UUID.test(id)) return { error: t.common.notAllowed };
  const { error } = await db().from("fgc_channels").delete().eq("id", id);
  if (error) return { error: t.common.error };
  refresh();
  return {};
}

/** Today's count typed in by hand. Typing again the same day corrects it. */
export async function saveManualCount(id: string, _: FormState, form: FormData): Promise<FormState> {
  const { t } = await getI18n();
  if (!(await actionViewer(true)) || !UUID.test(id)) return { error: t.common.notAllowed };
  const followers = parseCount(form.get("followers"));
  if (followers === null) return { error: t.profiles.errors.count };
  if (!(await saveCount(id, followers, "manual"))) return { error: t.common.error };
  refresh();
  return { ok: t.common.saved };
}
