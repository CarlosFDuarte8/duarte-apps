import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getEvent, listMembers, listGuestProfiles } from "./repository";
import { managementEvent, managementMembers } from "./management-data";
import {
  emptyCourt,
  courtStateSchema,
  resizeCourt,
  applyCourtAction,
  type CourtRosterPerson,
  type CourtAction,
  type CourtMutationResult,
  type CourtArrivalBatchResult,
} from "./court";
async function readCourtRows(
  client: SupabaseClient,
  eventId: string,
  limited: boolean,
  options: { photos?: boolean },
) {
  if (limited) {
    const [found, members] = await Promise.all([
      managementEvent(client, eventId),
      managementMembers(client),
    ]);
    return {
      found,
      members,
      guests: (found?.guests ?? []).map((guest) => ({
        ...guest,
        event_id: eventId,
        blocked: guest.blocked ?? false,
        skill_level: guest.skill_level ?? null,
        photo_url: null,
        emergency_name: "",
        emergency_phone: "",
        emergency_relationship: "",
      })),
      session: { data: found?.court ?? null, error: null },
    };
  }
  const [found, members, guests, session] = await Promise.all([
    getEvent(client, eventId),
    listMembers(client, options),
    listGuestProfiles(client, undefined, eventId, undefined, { ...options, memberLinks: false }),
    client
      .from("volei_court_sessions")
      .select("version,state")
      .eq("event_id", eventId)
      .maybeSingle(),
  ]);
  return { found, members, guests, session };
}
export async function courtData(
  client: SupabaseClient,
  eventId: string,
  limited = false,
  options: { photos?: boolean } = {},
) {
  const { found, members, guests, session } = await readCourtRows(
    client,
    eventId,
    limited,
    options,
  );
  if (!found) return null;
  if (session.error) throw Error(session.error.message);
  const byId = new Map(members.map((m) => [m.id, m]));
  const roster: CourtRosterPerson[] = [];
  const waitingRoster: CourtRosterPerson[] = [];
  for (const attendance of found.attendance) {
    const member = byId.get(attendance.member_id);
    if (
      !member ||
      !["confirmado", "espera", "reservado"].includes(attendance.status) ||
      !member.is_active ||
      member.blocked ||
      member.membership_status !== "approved"
    )
      continue;
    (attendance.status === "confirmado" ? roster : waitingRoster).push({
      key: `m:${member.id}`,
      id: member.id,
      guest: false,
      memberId: member.id,
      name: member.name,
      skill: member.skill_level ?? null,
      checkedInAt: attendance.checked_in_at ?? null,
      photo_url: member.photo_url,
      emergency_name: member.emergency_name,
      emergency_phone: member.emergency_phone,
      emergency_relationship: member.emergency_relationship,
    });
  }
  for (const guest of guests.filter((g) => g.event_id === eventId)) {
    const member = byId.get(guest.member_id);
    if (
      !["confirmado", "espera"].includes(guest.status) ||
      guest.blocked ||
      !member ||
      !member.is_active ||
      member.blocked ||
      member.membership_status !== "approved"
    )
      continue;
    const attendance = found.guests.find((g) => g.id === guest.id);
    (guest.status === "confirmado" ? roster : waitingRoster).push({
      key: `g:${guest.id}`,
      id: guest.id,
      guest: true,
      memberId: guest.member_id,
      name: guest.name,
      skill: guest.skill_level,
      checkedInAt: attendance?.checked_in_at ?? null,
      photo_url: guest.photo_url,
      emergency_name: guest.emergency_name,
      emergency_phone: guest.emergency_phone,
      emergency_relationship: guest.emergency_relationship,
    });
  }
  const parsed = courtStateSchema.safeParse(session.data?.state);
  let state = parsed.success
    ? resizeCourt(parsed.data, found.event.max_teams ?? 3)
    : emptyCourt(found.event.max_teams ?? 3);
  const allowed = new Set(roster.map((p) => p.key));
  for (const arrival of [...state.arrivals])
    if (
      !arrival.departedAt &&
      (!allowed.has(arrival.key) ||
        !roster.find((p) => p.key === arrival.key)?.checkedInAt)
    )
      state = applyCourtAction(state, roster, {
        type: "leave",
        key: arrival.key,
      });
  for (const person of roster
    .filter((p) => p.checkedInAt)
    .sort((a, b) => a.checkedInAt!.localeCompare(b.checkedInAt!)))
    if (!state.arrivals.some((p) => p.key === person.key))
      state = applyCourtAction(
        state,
        roster,
        { type: "arrive", key: person.key },
        Math.random,
        person.checkedInAt!,
      );
  return {
    event: found.event,
    roster,
    waitingRoster,
    state,
    version: session.data?.version ?? 0,
  };
}
export async function mutateCourt(
  client: SupabaseClient,
  eventId: string,
  action: CourtAction,
  expectedVersion?: number,
  limited = false,
): Promise<CourtMutationResult> {
  const data = await courtData(client, eventId, limited, { photos: false });
  if (!data) return { error: "Jogo não encontrado." };
  if (expectedVersion !== undefined && data.version !== expectedVersion)
    return { error: "A quadra foi atualizada. Recarregue e tente novamente." };
  return saveCourtAction(client, eventId, data, action);
}

async function saveCourtAction(
  client: SupabaseClient,
  eventId: string,
  data: {
    state: import("./court").CourtState;
    roster: CourtRosterPerson[];
    version: number;
  },
  action: CourtAction,
): Promise<CourtMutationResult> {
  let next;
  try {
    next = applyCourtAction(data.state, data.roster, action);
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar os times.",
    };
  }
  const { data: version, error } = await client.rpc("volei_save_court", {
    p_event: eventId,
    p_version: data.version,
    p_state: next,
    p_undo_key: action.type === "undo" ? action.key : null,
  });
  return {
    ...(!error && {
      state: next,
      version: typeof version === "number" ? version : data.version + 1,
    }),
    error: error
      ? error.code === "P0001"
        ? error.message
        : "Não foi possível atualizar a quadra."
      : "",
  };
}

/** Each arrival uses the existing versioned write and database attendance guards.
 * A failed write never advances the state/version used for the next participant. */
export async function mutateCourtArrivals(
  client: SupabaseClient,
  eventId: string,
  keys: string[],
  expectedVersion: number,
  limited = false,
): Promise<CourtArrivalBatchResult> {
  const data = await courtData(client, eventId, limited, { photos: false });
  const completed: string[] = [];
  const failed: CourtArrivalBatchResult["failed"] = [];
  if (!data || data.version !== expectedVersion) {
    const error = data
      ? "A quadra foi atualizada. Recarregue e tente novamente."
      : "Jogo não encontrado.";
    return {
      error,
      completed,
      failed: keys.map((key) => ({
        key,
        name:
          data?.roster.find((person) => person.key === key)?.name ??
          "Participante",
        error,
      })),
    };
  }
  let current = {
    state: data.state,
    roster: data.roster,
    version: data.version,
  };
  for (const key of [...new Set(keys)]) {
    const person = data.roster.find((person) => person.key === key);
    if (!person) {
      failed.push({
        key,
        name: "Participante",
        error: "A vaga precisa estar confirmada antes de registrar a chegada.",
      });
      continue;
    }
    if (
      current.state.arrivals.some(
        (arrival) => arrival.key === key && !arrival.departedAt,
      )
    ) {
      completed.push(key);
      continue;
    }
    const result = await saveCourtAction(client, eventId, current, {
      type: "arrive",
      key,
    });
    if (result.error)
      failed.push({ key, name: person.name, error: result.error });
    else if (result.state && result.version !== undefined) {
      current = { ...current, state: result.state, version: result.version };
      completed.push(key);
    }
  }
  return {
    state: current.state,
    version: current.version,
    completed,
    failed,
    error: failed.length
      ? `Não foi possível registrar: ${failed.map((person) => `${person.name} — ${person.error}`).join("; ")}`
      : "",
  };
}
