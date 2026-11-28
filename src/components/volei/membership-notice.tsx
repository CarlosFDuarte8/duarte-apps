"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function MembershipNotice({ status }: { status: "approved" | "pending" | "rejected" }) {
  const router = useRouter();
  if (status === "approved") return null;
  return <div role="status" className="volley-membership-notice">
    <strong>{status === "pending" ? "Cadastro aguardando aprovação" : "Cadastro não aprovado"}</strong>
    <p>{status === "pending"
      ? "Sua solicitação foi enviada. O responsável precisa aprovar sua entrada no grupo antes de você confirmar presença. Volte por este mesmo navegador para acompanhar."
      : "Fale com o responsável pelo grupo para verificar seu cadastro."}</p>
    <Button type="button" variant="outline" onClick={() => router.refresh()}>Atualizar situação</Button>
  </div>;
}
