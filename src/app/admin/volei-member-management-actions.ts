"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireVoleiPermission } from "@/lib/volei/access";

export async function manageMemberStatus(input: unknown): Promise<{ error: string }> {
  const parsed = z.object({ memberId: z.uuid(), action: z.enum(["approve","reject","activate","deactivate"]) }).safeParse(input);
  if (!parsed.success) return { error: "Ação de cadastro inválida." };
  const p = parsed.data;
  const { client } = await requireVoleiPermission(p.action === "approve" || p.action === "reject" ? "members.review" : "members.status");
  const { error } = await client.rpc("volei_manage_member_status",{ p_member: p.memberId, p_action: p.action });
  if (error) return { error: error.code === "P0001" ? error.message : "Não foi possível atualizar este cadastro." };
  revalidatePath("/admin/volei","layout"); revalidatePath("/volei","layout");
  return { error: "" };
}
