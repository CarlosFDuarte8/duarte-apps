import { VolleyCard, VolleyPageHeader, VolleySectionHeader } from "@/components/volei/page-frame";
import Link from "next/link";
import { currentPlayer } from "@/lib/volei/player-session";
import { signPhotos } from "@/lib/volei/photos";
import { today } from "@/lib/volei/domain";
import { displayPhone } from "@/lib/volei/phone";
import { ProfileForm } from "@/components/volei/profile-form";
import { canSubmitComplaint } from "@/lib/volei/complaints";
import { Button } from "@/components/ui/button";
import { saveOwnProfile } from "../profile-actions";
import "@/components/volei/profile.css";
import { PhoneAccessForm } from "@/components/volei/phone-access-form";
import { MembershipNotice } from "@/components/volei/membership-notice";
import { ownNoticeContext } from "@/lib/volei/notice-repository";
import { NoticeFeed } from "@/components/volei/notice-feed";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Meu cadastro | Vôlei",
  robots: { index: false, follow: false },
};
export default async function Page() {
  const player = await currentPlayer();
  if (!player)
    return (
      <div className="vp-page">
        <VolleyPageHeader eyebrow="SEU ESPAÇO NO GRUPO" title="Meu cadastro" description="Acesse seus dados ou solicite seu cadastro no grupo." />
        <PhoneAccessForm />
      </div>
    );
  const person = (await signPhotos([player]))[0];
  const notices = await ownNoticeContext(player.id);
  return (
    <div className="vp-page">
      <VolleyPageHeader eyebrow="SEU ESPAÇO NO GRUPO" title="Meu cadastro" description="Sua identificação, foto e contato de emergência." actions={<Button asChild variant="outline"><Link href="/volei">Voltar para os jogos</Link></Button>} />
      <NoticeFeed context={notices} identified />
      <VolleyCard as="section">
        <VolleySectionHeader title={person.name} description={displayPhone(person.phone)} />
        <MembershipNotice status={person.membership_status} />
        {canSubmitComplaint(player) && (
          <Button asChild variant="outline">
            <Link href="/volei/relatar">
              Relatar uma situação ao responsável
            </Link>
          </Button>
        )}
        <ProfileForm
          birthRequired
          emergency={person}
          name={person.name}
          birthDate={person.birth_date}
          photoUrl={person.photo_url}
          maxDate={today()}
          save={saveOwnProfile}
        />
      </VolleyCard>
    </div>
  );
}
