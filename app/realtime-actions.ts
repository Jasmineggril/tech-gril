"use server";
import { getViewer } from "@/lib/auth";
import { realtimeConfigured, sealUnread } from "@/lib/realtime";

/** Renova a consulta selada do contador de notificações para a pessoa da sessão. */
export async function sealUnreadAction() {
  const v = await getViewer();
  if (!v || v.profile.status !== "aprovada" || !realtimeConfigured()) throw new Error("Sem sessão.");
  return sealUnread(v.id);
}
