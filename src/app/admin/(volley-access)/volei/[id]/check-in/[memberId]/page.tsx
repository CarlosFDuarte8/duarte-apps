import Link from "next/link";
import { z } from "zod";
import { notFound } from "next/navigation";
import { requireVoleiPermission } from "@/lib/volei/access";
import { courtData } from "@/lib/volei/court-repository";
import { formatDate, today } from "@/lib/volei/domain";
import { VolleyCard, VolleyPageHeader } from "@/components/volei/page-frame";
import { CheckInConfirmation } from "@/components/volei/check-in-confirmation";
import { Button } from "@/components/ui/button";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string; memberId: string }>;
}) {
  const { client, access } = await requireVoleiPermission("court.manage");
  const { id, memberId } = await params;
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(memberId).success)
    notFound();
  const data = await courtData(client, id, !access.owner);
  if (!data) notFound();
  const person = data.roster.find((person) => person.id === memberId);
  return (
    <>
      <VolleyPageHeader
        eyebrow="Conferência de chegada"
        title={formatDate(data.event.date)}
        description={data.event.title}
      />
      <VolleyCard as="section">
        {person ? (
          <>
            <h2>{person.name}</h2>
            <p>{person.guest ? "Convidado liberado" : "Membro confirmado"}</p>
            <CheckInConfirmation
              eventId={id}
              personKey={person.key}
              version={data.version}
              arrived={data.state.arrivals.some(
                (arrival) => arrival.key === person.key && !arrival.departedAt,
              )}
              closed={
                data.event.date !== today() || !!data.event.presence_closed_at
              }
            />
          </>
        ) : (
          <p>
            Este participante não tem vaga confirmada ou não está liberado para
            este encontro. Confira a lista antes de registrar uma chegada.
          </p>
        )}
        <Button asChild variant="outline">
          <Link href={`/admin/volei/${id}/quadra`}>Abrir gestão da quadra</Link>
        </Button>
      </VolleyCard>
    </>
  );
}
