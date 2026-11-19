import "server-only";
import { serviceClient } from "@/lib/escalas/supabase";
import { today } from "./domain";
import type { NoticeContext, VolleyNotice } from "./notices";

export async function publicNotices(): Promise<VolleyNotice[]> {
  const { data,error } = await serviceClient().rpc("volei_public_notices");
  if (error) throw new Error("Não foi possível carregar os avisos da organização.");
  return data ?? [];
}
/** Call only with the member verified by currentPlayer() or memberByToken(). */
export async function ownNoticeContext(memberId: string,onDate = today()): Promise<NoticeContext> {
  const { data,error } = await serviceClient().rpc("volei_notice_context",{ p_member: memberId,p_on_date: onDate });
  if (error) throw new Error("Não foi possível conferir seus avisos.");
  return data ?? { notices: [],issue: null };
}
export async function guestNoticeContext(token: string): Promise<(NoticeContext & { name: string }) | null> {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const { data,error } = await serviceClient().rpc("volei_guest_notice_context",{ p_token: token });
  if (error) throw new Error("Não foi possível consultar os avisos do convidado.");
  return data;
}
