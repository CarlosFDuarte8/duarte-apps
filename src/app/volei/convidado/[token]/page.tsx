import { VolleyCard, VolleyPageHeader, VolleySectionHeader } from "@/components/volei/page-frame";
import { notFound } from "next/navigation";
import Link from "next/link";
import { guestByProfileToken } from "@/lib/volei/repository";
import { today, formatDate } from "@/lib/volei/domain";
import { ProfileForm } from "@/components/volei/profile-form";
import { saveGuestProfile } from "../../profile-actions";
import { guestStandbyNotice } from "@/lib/volei/guest-policy";
import { guestNoticeContext } from "@/lib/volei/notice-repository";
import { NoticeFeed } from "@/components/volei/notice-feed";
import "@/components/volei/profile.css";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Cadastro de convidado | Vôlei",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const guest = await guestByProfileToken(token);
  if (!guest) notFound();
  const notices = await guestNoticeContext(token);
  return (
    <div className="vp-page">
      <VolleyPageHeader eyebrow="SEU ESPAÇO NO GRUPO" title="Cadastro de convidado" description="Confira seus dados para participar do encontro." />
      {notices && <NoticeFeed context={notices} readOnly />}
      <VolleyCard as="section">
        <VolleySectionHeader title={`Olá, ${guest.name}`} />
        <p>
          Convidado de <strong>{guest.volei_members?.name}</strong> para{" "}
          {formatDate(guest.volei_events!.date)}.
        </p>
        <p>
          {guest.status === "confirmado"
            ? "O administrador liberou sua participação no jogo."
            : guest.volei_events?.allow_guests === false ? "Este encontro não autoriza novos convites nem liberações de convidados. Sua inscrição foi preservada; consulte a organização." : guestStandbyNotice}
        </p>
        {guest.member_link ? <p className="game-notice">Você já tem cadastro de membro. Este convite continua no histórico deste jogo. Para atualizar seus dados e confirmar os próximos encontros, <Link className="underline" href="/volei/meu-cadastro">acesse Meu cadastro com seu próprio celular</Link>.</p> : <ProfileForm
          emergency={guest}
          name={guest.name}
          birthDate={guest.birth_date}
          photoUrl={guest.photo_url}
          maxDate={today()}
          save={saveGuestProfile.bind(null, token)}
        />}
        {!guest.member_link && <small>
          Este link é pessoal e vale para este jogo. Você participa como
          convidado, sem entrar no cadastro de membros.
        </small>}
      </VolleyCard>
    </div>
  );
}
