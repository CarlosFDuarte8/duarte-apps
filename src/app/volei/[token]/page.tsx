import { VolleyCard, VolleyPageHeader } from "@/components/volei/page-frame";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { Presence } from "@/components/volei/presence";
import { GameRoster } from "@/components/volei/game-roster";
import { ownParticipationProfile } from "@/lib/volei/participation-profile";
import { admissionForEvent } from "@/lib/volei/participation-policy";
import { memberByToken, publicEvents } from "@/lib/volei/repository";
import { ownNoticeContext } from "@/lib/volei/notice-repository";
import { NoticeFeed } from "@/components/volei/notice-feed";
import {
  currentMonth,
  formatDate,
  isEventOpen,
  shiftMonth,
  today,
} from "@/lib/volei/domain";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Minha presença | Vôlei",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const member = await memberByToken(token);
  if (!member || !member.is_active) notFound();
  // Once a phone/device is bound, the old bearer link must not expose personal notices or profile data.
  if (member.phone) redirect("/volei/meu-cadastro");
  const events = (
    await Promise.all(
      [currentMonth(), shiftMonth(currentMonth(), 1)].map((month) =>
        publicEvents(month, today()),
      ),
    )
  ).flat();
  const notices = await Promise.all(events.map(game => ownNoticeContext(member.id,game.event.date)));
  return (
    <>
      <VolleyPageHeader
        eyebrow="SEU ESPAÇO NO GRUPO"
        title={<> Olá, {member.name.split(" ")[0]}! </>}
        description="Confirme sua participação nos próximos jogos e acompanhe as vagas. Seu link é pessoal: guarde com você."
      />
      {member.blocked && (
        <p role="alert" className="volley-error">
          Sua inscrição está temporariamente bloqueada. Fale com o responsável.
        </p>
      )}
      {!events.length && (
        <VolleyCard as="section">
          Nenhum jogo cadastrado para este mês e o próximo.
        </VolleyCard>
      )}
      {events.map((game,index) => (
        <section key={game.event.id} className="volley-form">
          <VolleyCard >
            <span className="volley-muted">{formatDate(game.event.date)}</span>
            <h2>{game.event.title}</h2>
            <p className="volley-muted">
              {[game.event.start_time, game.event.location]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <NoticeFeed context={notices[index]} identified token={token} />
            <Presence
              token={token}
              eventId={game.event.id}
              eventDate={game.event.date}
              mine={
                game.attendance.find((a) => a.member_id === member.id)?.status
              }
              canRespond={!member.blocked}
              canJoin={isEventOpen(game.event) && admissionForEvent(game.event, member).open && !notices[index].issue}
              admissionMessage={notices[index].issue ?? admissionForEvent(game.event, member).message}
              profile={ownParticipationProfile(member)}
            />
            <Link className="volley-link" href={`/volei/jogo/${game.event.id}`}>
              Página do jogo e convidados →
            </Link>
          </VolleyCard>
          <GameRoster game={game} updatedAt={new Date().toISOString()} />
        </section>
      ))}
    </>
  );
}
