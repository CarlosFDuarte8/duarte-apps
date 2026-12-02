import { eventSchema } from "./domain";
import type { z } from "zod";

export type EventTemplateSettings = Omit<z.infer<typeof eventSchema>, "dates">;
export type EventTemplate = {
  id: string;
  name: string;
  settings: EventTemplateSettings;
};
export type EventResponse = {
  member_id: string;
  departure_time: string | null;
  reconfirmed_at: string | null;
};
export type EventAuditEntry = {
  id: number;
  event_id: string | null;
  event_date: string;
  actor_name: string;
  action: string;
  participant_name: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

export function parseTemplateSettings(
  input: unknown,
): EventTemplateSettings | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const parsed = eventSchema.safeParse({ ...input, dates: ["2099-01-01"] });
  if (!parsed.success) return null;
  const { dates: _dates, ...settings } = parsed.data;
  void _dates;
  return settings;
}

const actions: Record<string, string> = {
  "event.insert": "Encontro criado",
  "event.update": "Configurações do encontro alteradas",
  "event.delete": "Encontro excluído",
  "attendance.status": "Inscrição de membro alterada",
  "attendance.checkin": "Comparecimento de membro alterado",
  "attendance.delete": "Inscrição de membro removida",
  "guest.status": "Inscrição de convidado alterada",
  "guest.checkin": "Comparecimento de convidado alterado",
  "guest.delete": "Inscrição de convidado removida",
  "court.update": "Quadra atualizada",
};
export function auditActionLabel(action: string) {
  return actions[action] ?? "Ação registrada";
}

/** CSV exports must treat user-supplied names as text, including in spreadsheets. */
export function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
