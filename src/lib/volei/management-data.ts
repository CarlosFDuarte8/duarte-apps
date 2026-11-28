import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AttendanceStatus, VoleiEvent, VoleiMember } from "./domain";
import { daysInMonth } from "./domain";
import type { CourtState } from "./court";

export type ManagementGuest = { id: string; member_id: string; name: string; status: AttendanceStatus; checked_in_at: string | null; registered_at: string; confirmed_at: string | null; skill_level?: number | null; blocked?: boolean };
export type ManagementEvent = {
  event: VoleiEvent;
  attendance: { member_id: string; status: AttendanceStatus; checked_in_at: string | null; registered_at: string; confirmed_at: string | null }[];
  guests: ManagementGuest[];
  court: { version: number; state: CourtState } | null;
};
export async function managementMembers(client: SupabaseClient): Promise<VoleiMember[]> {
  const { data, error } = await client.rpc("volei_management_members");
  if (error) throw new Error("Não foi possível carregar os membros permitidos para seu perfil.");
  return data ?? [];
}
export async function managementEvent(client: SupabaseClient, id: string): Promise<ManagementEvent | null> {
  const { data, error } = await client.rpc("volei_management_event", { p_event: id });
  if (error) throw new Error("Não foi possível carregar este encontro.");
  return data;
}
export async function managementEvents(client: SupabaseClient, month: string): Promise<{ event: VoleiEvent; confirmed: number; waiting: number; guestsWaiting: number; reserved: number }[]> {
  const { data, error } = await client.rpc("volei_management_events", { p_from: `${month}-01`, p_to: `${month}-${String(daysInMonth(month)).padStart(2,"0")}` });
  if (error) throw new Error("Não foi possível carregar os encontros.");
  return data ?? [];
}
