import type { ReactNode } from "react";
import { requireViewer } from "@/lib/auth";
import { openConversationCount } from "@/lib/ai/data";
import { db } from "@/lib/supabase/admin";
import { Shell } from "./shell";

/** Every signed-in page. The badge counts what waits for this viewer: client changes for the team; reviews and handed-over conversations for a client. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const viewer = await requireViewer();
  const isAdmin = viewer.role === "admin";
  let q = db().from("fgc_content").select("id", { count: "exact", head: true });
  q = isAdmin ? q.eq("status", "changes_requested") : q.eq("business_id", viewer.businessId!).eq("status", "in_review");
  // Conversations an agent handed over wait for the client, so the team gets no badge for them.
  const [{ count }, conversations] = await Promise.all([q, isAdmin || !viewer.sections.ai ? 0 : openConversationCount(viewer)]);
  return (
    <Shell role={viewer.role} name={viewer.name || viewer.email} businessName={viewer.businessName} sections={viewer.sections} badges={{ content: count ?? 0, conversations }}>
      {children}
    </Shell>
  );
}
