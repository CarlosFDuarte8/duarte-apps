"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import { noticeInputSchema } from "@/lib/volei/notices";

function refresh() { revalidatePath("/volei","layout"); revalidatePath("/admin/volei","layout"); }
export async function saveNotice(input: unknown): Promise<{ error: string }> {
  const { client } = await requireVoleiAdmin();
  const parsed = noticeInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Confira o aviso." };
  const { error } = await client.rpc("volei_save_notice",{ p_notice: parsed.data });
  if (error) return { error: error.code === "P0001" ? error.message : "Não foi possível salvar o aviso." };
  refresh(); return { error: "" };
}
export async function saveGuardianReview(input: unknown): Promise<{ error: string }> {
  const { client } = await requireVoleiAdmin();
  const parsed = z.object({ memberId: z.uuid(),guardian: z.boolean(),declaration: z.boolean() }).safeParse(input);
  if (!parsed.success) return { error: "Confira os dados da conferência." };
  const { error } = await client.rpc("volei_save_guardian_review",{ p_member: parsed.data.memberId,p_guardian: parsed.data.guardian,p_declaration: parsed.data.declaration });
  if (error) return { error: error.code === "P0001" ? error.message : "Não foi possível salvar a conferência." };
  refresh(); return { error: "" };
}
