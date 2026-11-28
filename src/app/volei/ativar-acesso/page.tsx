import { VolleyCard, VolleyPageHeader } from "@/components/volei/page-frame";
import { StaffActivationForm } from "@/components/volei/staff-activation-form";
import { z } from "zod";

export const metadata = { title: "Ativar acesso | Quadra", robots: { index: false, follow: false }, referrer: "no-referrer" as const };
export default async function Page({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const params = await searchParams;
  const parsed = z.object({ token_hash: z.string().min(20).max(512).regex(/^[A-Za-z0-9_-]+$/), type: z.enum(["invite","recovery"]) }).safeParse(params);
  return <><VolleyPageHeader eyebrow="ORGANIZAÇÃO DO GRUPO" title="Ative seu acesso" description="Defina sua senha para ajudar na organização com as permissões escolhidas pelo administrador." />
    {parsed.success ? <StaffActivationForm token={parsed.data.token_hash} type={parsed.data.type} /> : <VolleyCard>Este link de ativação é inválido. Peça um novo link ao administrador.</VolleyCard>}
  </>;
}
