"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { sessionClient } from "@/lib/escalas/supabase";

export type ActivationState = { error: string; verified: boolean };
export async function activateStaffAccess(previous: ActivationState, form: FormData): Promise<ActivationState> {
  const parsed = z.object({
    password: z.string().min(10,"Use uma senha com pelo menos 10 caracteres.").max(200),
    confirmation: z.string(),
    token: z.string().min(20).max(512).regex(/^[A-Za-z0-9_-]+$/),
    type: z.enum(["invite","recovery"]),
  }).refine(value => value.password === value.confirmation,{ message: "As senhas precisam ser iguais.", path: ["confirmation"] }).safeParse({
    password: form.get("password"), confirmation: form.get("confirmation"), token: form.get("token"), type: form.get("type"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, verified: previous.verified === true };
  const client = await sessionClient();
  if (previous.verified !== true) {
    const verified = await client.auth.verifyOtp({ token_hash: parsed.data.token, type: parsed.data.type });
    if (verified.error || !verified.data.user) return { error: "Este link expirou ou já foi utilizado. Peça um novo link ao administrador.", verified: false };
  }
  // A forged previous state never identifies another account: only the current,
  // server-verified helper session can change its own password.
  const user = await client.auth.getUser();
  const context = user.data.user && !user.error ? await client.rpc("volei_access_context") : null;
  if (!context?.data || context.error || context.data.owner || !context.data.permissions?.length) {
    await client.auth.signOut();
    return { error: "O acesso não está ativo. Peça ao administrador para conferir seu perfil.", verified: false };
  }
  const saved = await client.auth.updateUser({ password: parsed.data.password });
  if (saved.error) return { error: "A senha não foi aceita. Escolha uma senha forte com pelo menos 10 caracteres e tente novamente.", verified: true };
  redirect("/admin/volei");
}
