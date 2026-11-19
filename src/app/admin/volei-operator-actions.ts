"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireVoleiPermission } from "@/lib/volei/access";

export async function cancelEventGuest(input: unknown): Promise<{ error: string }> {
  const { client } = await requireVoleiPermission("guests.manage");
  const parsed = z.object({ eventId: z.uuid(), memberId: z.uuid(), guestId: z.uuid() }).safeParse(input);
  if (!parsed.success) return { error: "Convidado inválido." };
  const p = parsed.data;
  const { error } = await client.rpc("volei_admin_cancel_registration", { p_event: p.eventId, p_member: p.memberId, p_guest: p.guestId });
  if (error) return { error: error.code === "P0001" ? error.message : "Não foi possível cancelar o convidado." };
  revalidatePath("/admin/volei","layout"); revalidatePath("/volei","layout");
  return { error: "" };
}
