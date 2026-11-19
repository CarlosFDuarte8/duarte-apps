"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { serviceClient } from "@/lib/escalas/supabase";
import { deviceSecret, hashDevice } from "@/lib/volei/player-session";

export async function acknowledgeNotice(input: unknown): Promise<{ error: string }> {
  const parsed = z.object({ id: z.uuid(),revision: z.number().int().positive(),token: z.string().regex(/^[a-f0-9]{64}$/).optional() }).safeParse(input);
  if (!parsed.success) return { error: "Confira o aviso antes de continuar." };
  const secret = parsed.data.token ? null : await deviceSecret();
  if (!secret && !parsed.data.token) return { error: "Acesse com seu celular para confirmar a leitura." };
  const { error } = await serviceClient().rpc("volei_acknowledge_notice",{ p_notice: parsed.data.id,p_revision: parsed.data.revision,p_secret_hash: secret ? hashDevice(secret) : null,p_token: parsed.data.token ?? null });
  if (error) return { error: error.code === "P0001" ? error.message : "Não foi possível registrar a leitura. Tente novamente." };
  revalidatePath("/volei","layout"); revalidatePath("/admin/volei","layout");
  return { error: "" };
}
