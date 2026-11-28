"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import { serviceClient } from "@/lib/escalas/supabase";
import { memberNameSchema } from "@/lib/volei/domain";
import { phoneSchema } from "@/lib/volei/phone";
import { requiredBirthDateSchema } from "@/lib/volei/profile";

const inputSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("merge"), guestId: z.uuid(), memberId: z.uuid() }),
  z.object({
    mode: z.literal("promote"),
    guestId: z.uuid(),
    name: memberNameSchema.min(2),
    phone: phoneSchema,
    birthDate: requiredBirthDateSchema,
  }),
]);

export async function guestMemberOptions(): Promise<{
  members: { id: string; name: string }[];
  error: string;
}> {
  const { client } = await requireVoleiAdmin();
  const { data, error } = await client
    .from("volei_members")
    .select("id,name")
    .eq("membership_status", "approved")
    .eq("is_active", true)
    .eq("blocked", false)
    .order("name");
  return {
    members: data ?? [],
    error: error
      ? "Não foi possível carregar os membros. Feche a janela e tente novamente."
      : "",
  };
}

export async function linkGuestToMember(
  input: unknown,
): Promise<{ error: string; memberId?: string }> {
  const { client } = await requireVoleiAdmin();
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const p = parsed.data;
  const source = await client
    .from("volei_guests")
    .select("photo_path")
    .eq("id", p.guestId)
    .maybeSingle();
  if (source.error || !source.data)
    return { error: "Convidado não encontrado." };
  let photoPath: string | null = null;
  if (source.data.photo_path) {
    // Independent objects keep future photo edits/deletions from breaking the
    // original guest history or the new member's photo.
    photoPath = `members/guest-promotions/${randomUUID()}.webp`;
    const copy = await serviceClient()
      .storage.from("volei-profiles")
      .copy(source.data.photo_path, photoPath);
    if (copy.error)
      return {
        error:
          "Não foi possível copiar a foto. Nenhum cadastro foi mesclado ou criado. Tente novamente.",
      };
  }
  const { data, error } = await client.rpc("volei_link_guest_member", {
    p_guest: p.guestId,
    p_member: p.mode === "merge" ? p.memberId : null,
    p_name: p.mode === "promote" ? p.name : null,
    p_phone: p.mode === "promote" ? p.phone : null,
    p_birth_date: p.mode === "promote" ? p.birthDate : null,
    p_photo_path: photoPath,
  });
  if (photoPath && (error || data?.photoPath !== photoPath))
    await serviceClient().storage.from("volei-profiles").remove([photoPath]);
  if (error)
    return {
      error:
        error.code === "P0001"
          ? error.message
          : error.code === "23505"
            ? "Já existe um cadastro com esses dados. Confira o membro e use Mesclar com membro."
            : "Não foi possível concluir. Confira os dados e tente novamente.",
    };
  revalidatePath("/admin/volei", "layout");
  revalidatePath("/volei", "layout");
  return { error: "", memberId: data?.memberId };
}
