"use server";

import { z } from "zod";
import { serviceClient } from "@/lib/escalas/supabase";
import { deviceSecret, hashDevice } from "@/lib/volei/player-session";

/** The RPC authenticates the browser and returns names only, never member records. */
export async function checkGuestMemberName(
  input: unknown,
): Promise<{ names: string[]; error: string }> {
  const parsed = z.string().trim().min(2).max(100).safeParse(input);
  if (!parsed.success)
    return { names: [], error: "Informe o nome completo do convidado." };
  const secret = await deviceSecret();
  if (!secret)
    return {
      names: [],
      error: "Acesse com seu celular para conferir o convidado.",
    };
  const { data, error } = await serviceClient().rpc(
    "volei_guest_member_names",
    { p_secret_hash: hashDevice(secret), p_name: parsed.data },
  );
  if (error)
    return {
      names: [],
      error:
        "Não foi possível conferir o nome agora. A conferência será feita ao enviar o convite.",
    };
  return {
    names: [
      ...new Set((data ?? []).map((row: { name: string }) => row.name)),
    ] as string[],
    error: "",
  };
}
