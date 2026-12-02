import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  parseTemplateSettings,
  type EventTemplate,
  type EventAuditEntry,
  type EventResponse,
} from "./organization";

function check(error: { message: string } | null) {
  if (error)
    throw new Error(
      "Não foi possível consultar as ferramentas de organização.",
    );
}
export async function listEventTemplates(
  client: SupabaseClient,
): Promise<EventTemplate[]> {
  const { data, error } = await client
    .from("volei_event_templates")
    .select("id,name,settings")
    .order("name")
    .limit(100);
  check(error);
  return (data ?? []).flatMap((row) => {
    const settings = parseTemplateSettings(row.settings);
    return settings
      ? [{ id: row.id as string, name: row.name as string, settings }]
      : [];
  });
}
export async function eventResponses(
  client: SupabaseClient,
  eventId: string,
): Promise<EventResponse[]> {
  const { data, error } = await client
    .from("volei_event_responses")
    .select("member_id,departure_time,reconfirmed_at")
    .eq("event_id", eventId);
  check(error);
  return (data ?? []) as EventResponse[];
}
export async function eventAudit(
  client: SupabaseClient,
  eventId: string | null,
  page = 0,
) {
  let query = client
    .from("volei_event_audit")
    .select(
      "id,event_id,event_date,actor_name,action,participant_name,details,created_at",
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (eventId) query = query.eq("event_id", eventId);
  const { data, error } = await query.range(page * 50, page * 50 + 50);
  check(error);
  return {
    entries: (data ?? []).slice(0, 50) as EventAuditEntry[],
    hasMore: (data?.length ?? 0) > 50,
  };
}
