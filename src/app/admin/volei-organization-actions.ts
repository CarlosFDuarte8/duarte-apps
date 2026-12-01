"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import { requireVoleiPermission } from "@/lib/volei/access";
import { parseTemplateSettings } from "@/lib/volei/organization";

function finish(error: { code?: string; message: string } | null) {
  if (error)
    return {
      error:
        error.code === "P0001"
          ? error.message
          : error.code === "23505"
            ? "Já existe um modelo com esse nome. Escolha outro nome."
            : "Não foi possível salvar. Tente novamente.",
    };
  revalidatePath("/admin/volei", "layout");
  revalidatePath("/volei", "layout");
  return { error: "" };
}
export async function saveEventTemplate(input: unknown) {
  const { client } = await requireVoleiAdmin();
  const parsed = z
    .object({ name: z.string().trim().min(1).max(80), settings: z.unknown() })
    .safeParse(input);
  if (!parsed.success)
    return { error: "Informe um nome para o modelo (até 80 caracteres)." };
  const settings = parseTemplateSettings(parsed.data.settings);
  if (!settings)
    return { error: "Confira os dados do encontro antes de salvar o modelo." };
  const { data, error } = await client
    .from("volei_event_templates")
    .insert({ name: parsed.data.name, settings })
    .select("id,name,settings")
    .single();
  return { ...finish(error), template: error ? undefined : data };
}
export async function deleteEventTemplate(templateId: string) {
  const { client } = await requireVoleiAdmin();
  if (!z.uuid().safeParse(templateId).success)
    return { error: "Modelo inválido." };
  const { error } = await client
    .from("volei_event_templates")
    .delete()
    .eq("id", templateId);
  return finish(error);
}
export async function requestReconfirmation(eventId: string) {
  const { client } = await requireVoleiPermission("attendance.manage");
  if (!z.uuid().safeParse(eventId).success)
    return { error: "Encontro inválido." };
  const { error } = await client.rpc("volei_request_reconfirmation", {
    p_event: eventId,
  });
  return finish(error);
}
