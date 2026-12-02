import type { VoleiMember, AttendanceStatus } from "./domain";
type Attendance = { member_id: string; status: AttendanceStatus };

function allowedNames(members: VoleiMember[]) {
  return new Map(
    members
      .filter(
        (m) => m.membership_status === "approved" && m.is_active && !m.blocked,
      )
      .map((m) => [m.id, m.name]),
  );
}

function memberRow(id: string, name: string) {
  return {
    key: id,
    name,
    type: "Membro",
    responsible: "—",
    waitingForRelease: false,
  };
}

/** Waiting members remain separate from the gate list and do not gain a slot. */
export function buildGateWaitingList(
  members: VoleiMember[],
  attendance: Attendance[],
) {
  const allowed = allowedNames(members);
  return attendance
    .filter((row) => row.status === "espera" && allowed.has(row.member_id))
    .map((row) => memberRow(row.member_id, allowed.get(row.member_id)!))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export function buildGateList(
  members: VoleiMember[],
  attendance: Attendance[],
  guests: {
    id: string;
    member_id: string;
    name: string;
    status: AttendanceStatus;
  }[],
  { allowGuests = true }: { allowGuests?: boolean } = {},
) {
  const allowed = allowedNames(members);
  return [
    ...attendance
      .filter((a) => a.status === "confirmado" && allowed.has(a.member_id))
      .map((a) => memberRow(a.member_id, allowed.get(a.member_id)!)),
    ...guests
      .filter(
        (g) =>
          ["confirmado", "espera"].includes(g.status) &&
          (allowGuests || g.status === "confirmado") &&
          allowed.has(g.member_id),
      )
      .map((g) => ({
        key: g.id,
        name: g.name,
        type: "Convidado",
        responsible: allowed.get(g.member_id)!,
        waitingForRelease: g.status !== "confirmado",
      })),
  ].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
