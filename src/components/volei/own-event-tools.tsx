import { serviceClient } from "@/lib/escalas/supabase";
import { EventParticipationTools } from "./event-participation-tools";
import type { EventResponse } from "@/lib/volei/organization";

/** Server-only parent: memberId always comes from currentPlayer(), never input. */
export async function OwnEventTools({
  eventId,
  memberId,
  reconfirmRequested,
  finished,
}: {
  eventId: string;
  memberId: string;
  reconfirmRequested: boolean;
  finished: boolean;
}) {
  const { data, error } = await serviceClient()
    .from("volei_event_responses")
    .select("member_id,departure_time,reconfirmed_at")
    .eq("event_id", eventId)
    .eq("member_id", memberId)
    .maybeSingle();
  if (error)
    throw new Error(
      "Não foi possível consultar suas informações de participação.",
    );
  return (
    <EventParticipationTools
      eventId={eventId}
      response={data as EventResponse | null}
      reconfirmRequested={reconfirmRequested}
      checkInCodeUrl={finished ? null : `/volei/jogo/${eventId}/check-in-code`}
      finished={finished}
    />
  );
}
