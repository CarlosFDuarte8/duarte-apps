import { collectMemberFrequency, type FrequencyEvent } from "./frequency";
import { csvCell } from "./organization";
export function buildMonthlyReport(
  month: string,
  events: FrequencyEvent[],
  members: { id: string; name: string }[],
) {
  const completed = events.filter((event) => !!event.presence_closed_at);
  const frequency = collectMemberFrequency(completed);
  const days = events
    .map((event) => {
      const closed = !!event.presence_closed_at;
      const members = closed
        ? event.attendance.filter(
            (row) => row.status === "confirmado" && !!row.checked_in_at,
          ).length
        : 0;
      const guests = closed
        ? event.guests.filter(
            (row) => row.status === "confirmado" && !!row.checked_in_at,
          ).length
        : 0;
      return {
        date: event.date,
        title: event.title,
        closed,
        capacity: (event.max_teams ?? 3) * 6,
        members,
        guests,
        absences: closed
          ? event.attendance.filter((row) => row.status === "ausente").length
          : 0,
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const people = members
    .map((member) => ({
      name: member.name,
      presences: frequency.get(member.id)?.presences ?? 0,
      absences: frequency.get(member.id)?.absences ?? 0,
    }))
    .filter((person) => person.presences || person.absences)
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return {
    month,
    days,
    people,
    completed: completed.length,
    pending: events.length - completed.length,
    members: days.reduce((sum, day) => sum + day.members, 0),
    guests: days.reduce((sum, day) => sum + day.guests, 0),
  };
}
export type MonthlyReport = ReturnType<typeof buildMonthlyReport>;
export function monthlyReportCsv(report: MonthlyReport) {
  const rows: unknown[][] = [
    ["Privaty Volleyball · Relatório mensal", report.month],
    [
      "Chamadas concluídas",
      report.completed,
      "Chamadas pendentes",
      report.pending,
    ],
    [
      "Presenças de membros",
      report.members,
      "Presenças de convidados",
      report.guests,
    ],
    [],
    [
      "Data",
      "Encontro",
      "Chamada",
      "Vagas de referência",
      "Membros presentes",
      "Convidados presentes",
      "Membros ausentes",
    ],
    ...report.days.map((day) => [
      day.date,
      day.title,
      day.closed ? "Concluída" : "Pendente",
      day.capacity,
      day.closed ? day.members : "",
      day.closed ? day.guests : "",
      day.closed ? day.absences : "",
    ]),
    [],
    ["Membro", "Presenças", "Ausências"],
    ...report.people.map((person) => [
      person.name,
      person.presences,
      person.absences,
    ]),
  ];
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(";")).join("\r\n");
}
