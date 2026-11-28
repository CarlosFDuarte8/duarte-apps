import { VolleyCard, VolleyPageHeader } from "@/components/volei/page-frame";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import { listGuestProfiles } from "@/lib/volei/repository";

import { GuestDirectory } from "@/components/volei/guest-directory";
export default async function Page() {
  const { client } = await requireVoleiAdmin();
  const guests = await listGuestProfiles(client);
  return (
    <>
      <VolleyPageHeader
        eyebrow="Vôlei"
        title="Convidados"
        description="Últimas 200 inscrições de convidados. Vincule uma pessoa a um membro existente ou promova seu cadastro, preservando o histórico dos convites."
      />
      <VolleyCard as="section">
        <GuestDirectory guests={guests} />
      </VolleyCard>
    </>
  );
}
