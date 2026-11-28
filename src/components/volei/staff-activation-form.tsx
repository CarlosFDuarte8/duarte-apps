"use client";

import { useActionState } from "react";
import { activateStaffAccess } from "@/app/volei/ativar-acesso/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VolleyFormCard } from "./page-frame";
import { useOperationStatus } from "./activity";

export function StaffActivationForm({ token, type }: { token: string; type: "invite" | "recovery" }) {
  const [state, action, pending] = useActionState(activateStaffAccess,{ error: "", verified: false });
  useOperationStatus(pending,"Ativando seu acesso…",state.error);
  return <VolleyFormCard className="sc-form-card" action={action}>
    <input type="hidden" name="token" value={token} /><input type="hidden" name="type" value={type} />
    <label>Crie sua senha *<Input type="password" name="password" required minLength={10} maxLength={200} autoComplete="new-password" disabled={pending} /></label>
    <label>Repita a senha *<Input type="password" name="confirmation" required minLength={10} maxLength={200} autoComplete="new-password" disabled={pending} /></label>
    <p>Use pelo menos 10 caracteres. Sua senha é pessoal e não precisa ser compartilhada com o administrador.</p>
    {state.error && <p role="alert" className="volley-error">{state.error}</p>}
    <Button type="submit" disabled={pending}>{pending ? "Ativando…" : "Definir senha e acessar"}</Button>
  </VolleyFormCard>;
}
