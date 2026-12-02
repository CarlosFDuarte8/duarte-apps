"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { serviceClient } from "@/lib/escalas/supabase";
import { deviceSecret, hashDevice } from "@/lib/volei/player-session";

export async function saveOwnEventResponse(input: unknown) {
  const parsed = z
    .object({
      eventId: z.uuid(),
      departure: z.string().regex(/^$|^(?:[01]\d|2[0-3]):[0-5]\d$/),
      reconfirm: z.boolean(),
    })
    .safeParse(input);
  if (!parsed.success) return { error: "Confira o horário informado." };
  const secret = await deviceSecret();
  if (!secret) return { error: "Acesse pelo navegador do seu cadastro." };
  const { error } = await serviceClient().rpc("volei_save_own_event_response", {
    p_event: parsed.data.eventId,
    p_secret_hash: hashDevice(secret),
    p_departure: parsed.data.departure || null,
    p_reconfirm: parsed.data.reconfirm,
  });
  if (error)
    return {
      error:
        error.code === "P0001"
          ? error.message
          : "Não foi possível salvar sua resposta.",
    };
  revalidatePath("/volei", "layout");
  revalidatePath("/admin/volei", "layout");
  return { error: "" };
}
