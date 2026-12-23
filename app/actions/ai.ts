"use server";

import { revalidatePath } from "next/cache";
import { aiBusinesses, getConversation } from "@/lib/ai/data";
import { store } from "@/lib/ai/store";
import { isChannel } from "@/lib/ai/types";
import { actionViewer, displayName } from "@/lib/auth";
import { getI18n } from "@/lib/i18n";
import type { FormState } from "./admin";

/** Agents: admins only. A client can only mark their own conversations as taken care of. */

const UUID = /^[0-9a-f-]{36}$/i;
const refresh = () => revalidatePath("/", "layout");

export async function addAgent(_: FormState, form: FormData): Promise<FormState> {
  const { t } = await getI18n();
  const viewer = await actionViewer(true);
  if (!viewer) return { error: t.common.notAllowed };
  const businessId = String(form.get("business_id") ?? "");
  const name = String(form.get("name") ?? "").trim().slice(0, 200);
  const externalId = String(form.get("external_id") ?? "").trim();
  const channel = form.get("channel");
  if (!(await aiBusinesses(viewer)).some((b) => b.id === businessId)) return { error: t.ai.errors.business };
  if (!name) return { error: t.ai.errors.name };
  if (!isChannel(channel)) return { error: t.ai.errors.channel };
  if (!externalId || externalId.length > 200) return { error: t.ai.errors.externalId };
  const result = await store().addAgent({ business_id: businessId, name, channel, external_id: externalId, purpose: String(form.get("purpose") ?? "").trim().slice(0, 1000) });
  if (result !== "ok") return { error: result === "exists" ? t.ai.errors.exists : t.common.error };
  refresh();
  return { ok: t.ai.agentAdded };
}

export async function pauseAgent(id: string, paused: boolean): Promise<{ error?: string }> {
  const { t } = await getI18n();
  if (!(await actionViewer(true)) || !UUID.test(id)) return { error: t.common.notAllowed };
  if (!(await store().pauseAgent(id, paused))) return { error: t.common.error };
  refresh();
  return {};
}

export async function removeAgent(id: string): Promise<{ error?: string }> {
  const { t } = await getI18n();
  if (!(await actionViewer(true)) || !UUID.test(id)) return { error: t.common.notAllowed };
  if (!(await store().removeAgent(id))) return { error: t.common.error };
  refresh();
  return {};
}

export async function setHandled(id: string, handled: boolean): Promise<{ error?: string }> {
  const { t } = await getI18n();
  const viewer = await actionViewer(false, "ai");
  if (!viewer || !(await getConversation(viewer, id))) return { error: t.common.notAllowed };
  if (!(await store().setHandled(id, handled ? displayName(viewer) : null))) return { error: t.common.error };
  refresh();
  return {};
}
