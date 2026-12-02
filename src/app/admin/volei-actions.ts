"use server";
import { z } from "zod";
import {
  studentClassSchema,
  studentDaysSchema,
} from "@/lib/volei/students";
import { revalidatePath } from "next/cache";
import { requireVoleiAdmin as requireAdmin } from "@/lib/volei/auth";
import { requireVoleiPermission } from "@/lib/volei/access";
import { phoneSchema } from "@/lib/volei/phone";
import { duplicateMemberMessage, requiredBirthDateSchema } from "@/lib/volei/profile";
import { deleteStoredPhotos } from "@/lib/volei/photos";
import { preferencesSchema } from "@/lib/volei/frequency";
import { eventLinkSettingsSchema } from "@/lib/volei/event-link-settings";
import {
  eventSchema,
  memberNameSchema,
  reasonSchema,
  type AttendanceStatus,
} from "@/lib/volei/domain";

type Result = { error: string };
const ok: Result = { error: "" };
const id = z.uuid();

function done(error: { message: string; code?: string } | null): Result {
  if (!error) {
    revalidatePath("/admin/volei", "layout");
    revalidatePath("/volei", "layout");
    return ok;
  }
  if (error.code === "23505")
    return { error: error.message.includes("volei_members_") ? duplicateMemberMessage : "Já existe um registro igual." };
  if (error.code === "P0001") return { error: error.message };
  return { error: "Não foi possível salvar. Tente novamente." };
}

function invalid(error: z.ZodError): Result {
  return { error: error.issues[0]?.message ?? "Dados inválidos." };
}

export async function createEvents(input: unknown): Promise<Result & { created?: number; skipped?: number; confirmed?: number }> {
  const { client } = await requireAdmin();
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;
  const { data: saved, error } = await client.rpc("volei_create_events", {
    p_dates: [...new Set(data.dates)], p_title: data.title, p_start_time: data.start_time,
    p_location: data.location, p_notes: data.notes, p_registration_time: data.registration_time,
    p_max_teams: data.max_teams, p_allow_minors: data.allow_minors, p_member_ids: data.preconfirmed_member_ids,
    p_allow_guests: data.allow_guests,
  });
  if (error?.code === "PGRST202" || error?.code === "42883") return { error: "Atualize o banco de dados com a migration de criação de encontros e autorização de menores." };
  const result = done(error);
  return result.error ? result : { ...result, created: saved?.created, skipped: saved?.skipped, confirmed: saved?.confirmed };
}

export async function updateEvent(
  eventId: string,
  input: unknown,
): Promise<Result> {
  const { client } = await requireAdmin();
  const parsed = z
    .object({
      title: z.string().trim().min(1).max(100),
      start_time: z.string().trim().max(20),
      location: z.string().trim().max(120),
      notes: z.string().trim().max(500),
      closed: z.boolean(),
      allow_minors: z.boolean().optional(),
      allow_guests: z.boolean().optional(),
      max_teams: z.union([z.literal(3), z.literal(4)]).optional(),
      registration_deadline: z
        .string()
        .datetime({ offset: true })
        .nullable()
        .optional(),
      guests_open_at: z
        .string()
        .datetime({ offset: true })
        .nullable()
        .optional(),
    })
    .and(eventLinkSettingsSchema)
    .safeParse(input);
  if (!parsed.success || !id.safeParse(eventId).success)
    return { error: "Dados inválidos." };
  const { error } = await client
    .from("volei_events")
    .update(parsed.data)
    .eq("id", eventId);
  return done(error);
}

export async function deleteEvent(eventId: string): Promise<Result> {
  const { client } = await requireAdmin();
  if (!id.safeParse(eventId).success) return { error: "Dados inválidos." };
  const { error } = await client
    .from("volei_events")
    .delete()
    .eq("id", eventId);
  return done(error);
}

export async function setAttendance(
  eventId: string,
  memberId: string,
  status: AttendanceStatus | "limpar",
): Promise<Result> {
  const { client, access } = await requireVoleiPermission("attendance.manage");
  if (!access.owner && status === "ausente") return { error: "Use a chamada para conferir o comparecimento." };
  const parsed = z
    .object({
      eventId: id,
      memberId: id,
      status: z.enum(["confirmado", "nao_vai", "limpar", "ausente"]),
    })
    .safeParse({ eventId, memberId, status });
  if (!parsed.success) return { error: "Dados inválidos." };
  const { error } = await client.rpc("volei_respond", {
    p_event: eventId,
    p_member: memberId,
    p_status: status,
  });
  return done(error);
}

export async function addAdminGuest(
  eventId: string,
  memberId: string,
  name: string,
): Promise<Result & { status?: string; name?: string }> {
  const { client } = await requireVoleiPermission("guests.manage");
  const parsed = z
    .object({
      eventId: id,
      memberId: id,
      name: z.string().trim().min(1, "Informe o nome do convidado.").max(100),
    })
    .safeParse({ eventId, memberId, name });
  if (!parsed.success) return invalid(parsed.error);
  const { data, error } = await client.rpc("volei_admin_add_guest", {
    p_event: parsed.data.eventId,
    p_member: parsed.data.memberId,
    p_name: parsed.data.name,
  });
  if (error?.code === "PGRST202" || error?.code === "42883")
    return {
      error:
        "A inclusão administrativa precisa ser habilitada no banco de dados. Aplique a migration de convidados administrativos.",
    };
  const result = done(error);
  if (result.error) return result;
  return {
    ...result,
    status: data?.status,
    name: data?.name ?? parsed.data.name,
  };
}

export async function releaseAdminGuest(eventId: string, guestId: string): Promise<Result> {
  const { client } = await requireVoleiPermission("guests.manage");
  if (!id.safeParse(eventId).success || !id.safeParse(guestId).success) return { error: "Convidado inválido." };
  const { error } = await client.rpc("volei_admin_release_guest", { p_event: eventId, p_guest: guestId });
  return done(error);
}

export async function addMember(
  name: string,
  phone = "",
  enrollment: unknown = { isStudent: false, days: [] },
  birthDate = "",
): Promise<Result> {
  const { client } = await requireAdmin();
  const birth = requiredBirthDateSchema.safeParse(birthDate);
  if (!birth.success) return invalid(birth.error);
  const student = studentClassSchema.safeParse(enrollment);
  if (!student.success) return invalid(student.error);
  const parsed = memberNameSchema.safeParse(name);
  if (!parsed.success) return invalid(parsed.error);
  const contact = phone ? phoneSchema.safeParse(phone) : null;
  if (contact && !contact.success) return invalid(contact.error);
  const { error } = await client.from("volei_members").insert({
    name: parsed.data,
    student_weekdays: student.data.days,
    student_class_time: student.data.classTime,
    phone: contact?.data ?? null,
    membership_status: "approved",
    birth_date: birth.data,
  });
  return done(error);
}

export async function registerAdminParticipant(input: unknown): Promise<Result & { name?: string; status?: string }> {
  const { client } = await requireAdmin();
  const parsed = z.object({ eventId: id, name: memberNameSchema.min(2), phone: phoneSchema, birthDate: requiredBirthDateSchema }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { data, error } = await client.rpc("volei_admin_register_player", {
    p_event: parsed.data.eventId, p_name: parsed.data.name, p_phone: parsed.data.phone, p_birth_date: parsed.data.birthDate,
  });
  const result = done(error);
  return result.error ? result : { ...result, name: data?.name, status: data?.status };
}

export async function saveMemberContact(
  memberId: string,
  input: unknown,
): Promise<Result> {
  const { client } = await requireAdmin();
  const parsed = z
    .object({
      name: memberNameSchema,
      phone: z.union([z.literal(""), phoneSchema]),
    })
    .safeParse(input);
  if (!id.safeParse(memberId).success || !parsed.success)
    return { error: "Confira o nome e o celular com DDD." };
  const { data, error: readError } = await client
    .from("volei_members")
    .select("phone")
    .eq("id", memberId)
    .single();
  if (readError) return done(readError);
  const phone = parsed.data.phone || null;
  const { error } = await client
    .from("volei_members")
    .update({
      name: parsed.data.name,
      phone,
      ...(data.phone !== phone ? { device_secret_hash: null } : {}),
    })
    .eq("id", memberId);
  return done(error);
}

export async function resetMemberDevice(memberId: string): Promise<Result> {
  const { client } = await requireAdmin();
  if (!id.safeParse(memberId).success) return { error: "Membro inválido." };
  const { error } = await client
    .from("volei_members")
    .update({ device_secret_hash: null })
    .eq("id", memberId);
  return done(error);
}

export async function importMembers(
  input: unknown,
): Promise<Result & { imported: number }> {
  const { client } = await requireAdmin();
  const parsed = z.array(memberNameSchema).max(100).safeParse(input);
  if (!parsed.success) return { ...invalid(parsed.error), imported: 0 };

  const { data: existing, error: listError } = await client
    .from("volei_members")
    .select("name");
  if (listError)
    return { error: "Não foi possível ler os membros atuais.", imported: 0 };

  const normalize = (name: string) =>
    name.normalize("NFKC").trim().toLocaleLowerCase("pt-BR");
  const known = new Set(
    (existing ?? []).map((member) => normalize(member.name)),
  );
  const missing = [...new Set(parsed.data.map((name) => name.trim()))].filter(
    (name) => {
      const key = normalize(name);
      if (known.has(key)) return false;
      known.add(key);
      return true;
    },
  );

  if (missing.length === 0) return { error: "", imported: 0 };
  const { error } = await client
    .from("volei_members")
    .insert(missing.map((name) => ({ name, membership_status: "approved" })));
  if (error)
    return { error: "Não foi possível importar os membros.", imported: 0 };
  revalidatePath("/admin/volei", "layout");
  return { error: "", imported: missing.length };
}

export async function updateMember(
  memberId: string,
  input: unknown,
): Promise<Result> {
  const { client } = await requireAdmin();
  const parsed = z
    .object({ name: memberNameSchema, is_active: z.boolean() })
    .safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (!id.safeParse(memberId).success) return { error: "Dados inválidos." };
  const { error } = await client
    .from("volei_members")
    .update(parsed.data)
    .eq("id", memberId);
  return done(error);
}

export async function setBlocked(
  memberId: string,
  blocked: boolean,
  reason: string,
): Promise<Result> {
  const { client } = await requireAdmin();
  if (!id.safeParse(memberId).success) return { error: "Dados inválidos." };
  let text = "";
  if (blocked) {
    const parsed = reasonSchema.safeParse(reason);
    if (!parsed.success) return invalid(parsed.error);
    text = parsed.data;
  }
  const { error } = await client
    .from("volei_members")
    .update({ blocked, blocked_reason: text })
    .eq("id", memberId);
  return done(error);
}

export async function adjustPoints(
  memberId: string,
  delta: number,
  reason: string,
): Promise<Result> {
  const { client } = await requireAdmin();
  const parsed = z
    .object({
      memberId: id,
      delta: z
        .number()
        .int()
        .min(-100)
        .max(100)
        .refine((n) => n !== 0, "Informe a quantidade de pontos."),
      reason: reasonSchema,
    })
    .safeParse({ memberId, delta, reason });
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await client.rpc("volei_adjust_points", {
    p_member: memberId,
    p_delta: parsed.data.delta,
    p_reason: parsed.data.reason,
  });
  return done(error);
}

export async function deleteMember(memberId: string): Promise<Result> {
  const { client } = await requireAdmin();
  if (!id.safeParse(memberId).success) return { error: "Dados inválidos." };
  const [member, guests] = await Promise.all([
    client
      .from("volei_members")
      .select("photo_path")
      .eq("id", memberId)
      .maybeSingle(),
    client.from("volei_guests").select("photo_path").eq("member_id", memberId),
  ]);
  if (member.error || guests.error) return done(member.error || guests.error);
  const { error } = await client
    .from("volei_members")
    .delete()
    .eq("id", memberId);
  if (!error)
    await deleteStoredPhotos([
      member.data?.photo_path,
      ...(guests.data ?? []).map((guest) => guest.photo_path),
    ]);
  return done(error);
}

export async function regenerateToken(memberId: string): Promise<Result> {
  const { client } = await requireAdmin();
  if (!id.safeParse(memberId).success) return { error: "Dados inválidos." };
  const token = (crypto.randomUUID() + crypto.randomUUID()).replaceAll("-", "");
  const { error } = await client
    .from("volei_members")
    .update({ token })
    .eq("id", memberId);
  return done(error);
}

export async function saveMemberPreferences(
  memberId: string,
  input: unknown,
): Promise<Result> {
  const { client } = await requireAdmin();
  const parsed = preferencesSchema.safeParse(input);
  if (!id.safeParse(memberId).success) return { error: "Membro inválido." };
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await client
    .from("volei_members")
    .update(parsed.data)
    .eq("id", memberId);
  return done(error);
}
export async function recordPresence(input: unknown): Promise<Result> {
  const { client, access } = await requireVoleiPermission("presence.manage");
  const parsed = z
    .object({
      eventId: id,
      memberId: id,
      present: z.boolean(),
      guest: z.boolean().default(false),
    })
    .safeParse(input);
  if (!parsed.success) return { error: "Dados de presença inválidos." };
  const p = parsed.data;
  if (!access.owner) {
    const { error } = await client.rpc("volei_record_presence", { p_event: p.eventId, p_member: p.memberId, p_present: p.present, p_guest: p.guest });
    return done(error);
  }
  const session = await client
    .from("volei_court_sessions")
    .select("event_id")
    .eq("event_id", p.eventId)
    .maybeSingle();
  if (session.error) return done(session.error);
  if (session.data) {
    const game = await client
      .from("volei_events")
      .select("presence_closed_at")
      .eq("id", p.eventId)
      .single();
    if (game.error) return done(game.error);
    if (!game.data.presence_closed_at) {
      const guest = p.guest
        ? await client
            .from("volei_guests")
            .select("id")
            .eq("event_id", p.eventId)
            .eq("member_id", p.memberId)
            .single()
        : null;
      if (guest?.error) return done(guest.error);
      const { mutateCourt } = await import("@/lib/volei/court-repository");
      const result = await mutateCourt(client, p.eventId, {
        type: p.present ? "arrive" : "undo",
        key: `${p.guest ? "g" : "m"}:${guest?.data?.id ?? p.memberId}`,
      });
      return result.error ? result : done(null);
    }
  }
  const { error } = await client.rpc("volei_record_presence", {
    p_event: p.eventId,
    p_member: p.memberId,
    p_present: p.present,
    p_guest: p.guest,
  });
  if (error?.code === "P0001") return { error: error.message };
  return done(error);
}
export async function closePresence(eventId: string): Promise<Result> {
  const { client } = await requireVoleiPermission("presence.manage");
  if (!id.safeParse(eventId).success) return { error: "Jogo inválido." };
  const { error } = await client.rpc("volei_close_presence", {
    p_event: eventId,
  });
  if (error?.code === "P0001") return { error: error.message };
  return done(error);
}

export async function reviewMembership(
  memberId: string,
  decision: "approved" | "rejected",
): Promise<Result> {
  const { client } = await requireAdmin();
  if (
    !id.safeParse(memberId).success ||
    !["approved", "rejected"].includes(decision)
  )
    return { error: "Dados inválidos." };
  const { error } = await client
    .from("volei_members")
    .update({ membership_status: decision, is_active: decision === "approved" })
    .eq("id", memberId)
    .in("membership_status", ["pending", "rejected"]);
  return done(error);
}

export async function saveStudentDays(
  memberId: string,
  input: unknown,
): Promise<Result> {
  const { client } = await requireAdmin();
  const parsed = z
    .object({
      enrollment: studentClassSchema,
      expectedDays: studentDaysSchema,
      expectedRequest: studentDaysSchema.nullable(),
      expectedTime: z.string().nullable(),
      expectedRequestedTime: z.string().nullable(),
      expectedReviewedAt: z.iso.datetime({ offset: true }).nullable(),
    })
    .safeParse(input);
  if (!id.safeParse(memberId).success) return { error: "Membro inválido." };
  if (!parsed.success) return invalid(parsed.error);
  const { error } = await client.rpc("volei_save_student_class", {
    p_member: memberId,
    p_days: parsed.data.enrollment.days,
    p_class_time: parsed.data.enrollment.classTime,
    p_expected_days: parsed.data.expectedDays,
    p_expected_request: parsed.data.expectedRequest,
    p_expected_time: parsed.data.expectedTime,
    p_expected_requested_time: parsed.data.expectedRequestedTime,
    p_expected_reviewed_at: parsed.data.expectedReviewedAt,
  });
  return done(error);
}
