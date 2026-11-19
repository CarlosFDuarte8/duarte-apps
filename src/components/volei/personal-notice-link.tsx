"use client";

import { Button } from "@/components/ui/button";
import { useCopy } from "./use-run";

export function PersonalNoticeLink({ token }: { token: string }) {
  const { copy,copied } = useCopy();
  return <div className="volley-form"><p>Envie este acesso somente ao próprio convidado. Quem recebe o link consegue ler os avisos destinados a ele.</p><Button type="button" variant="outline" onClick={() => copy(`${location.origin}/volei/convidado/${token}/avisos`)}>{copied ? "Link copiado" : "Copiar link pessoal de avisos"}</Button></div>;
}
