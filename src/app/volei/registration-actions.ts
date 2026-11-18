"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { serviceClient } from "@/lib/escalas/supabase";
import { bindDevice, deviceSecret, hashDevice } from "@/lib/volei/player-session";
import { phoneSchema } from "@/lib/volei/phone";
import { requiredBirthDateSchema, duplicateMemberMessage } from "@/lib/volei/profile";
import { studentClassSchema } from "@/lib/volei/students";
import { prepareProfilePhoto } from "@/lib/volei/profile-photo";
import { formatPersonName } from "../../lib/volei/person-name";

/** Membership requests never reserve a game place, including requests from a game. */
export async function requestMembership(input: unknown, photo?: File): Promise<{ error: string }> {
  const parsed = z.object({
    eventId: z.uuid().optional(),
    name: z.string().trim().min(2, "Informe seu nome completo.").max(100).transform(formatPersonName),
    phone: phoneSchema,
    birthDate: requiredBirthDateSchema,
    enrollment: studentClassSchema,
  }).safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Confira os dados do cadastro." };
  const secret = (await deviceSecret()) ?? randomBytes(32).toString("hex");
  const { eventId, name, phone, birthDate, enrollment } = parsed.data;
  const client = serviceClient();
  let photoPath: string | null = null;
  if (photo !== undefined) {
    const prepared = await prepareProfilePhoto(photo);
    if (!prepared.image) return { error: prepared.error };
    photoPath = `members/requests/${randomUUID()}.webp`;
    const uploaded = await client.storage.from("volei-profiles").upload(photoPath, prepared.image, { contentType: "image/webp", upsert: false });
    if (uploaded.error) return { error: "Não foi possível enviar a foto. Seus dados continuam nesta tela; tente novamente." };
  }
  const { data, error } = await client.rpc(photoPath ? "volei_register_membership_photo" : "volei_register_participation_profile", {
    p_event: eventId ?? null,
    p_name: name,
    p_phone: phone,
    p_secret_hash: hashDevice(secret),
    p_birth_date: birthDate,
    p_days: enrollment.days,
    p_class_time: enrollment.classTime,
    ...(photoPath ? { p_photo_path: photoPath } : {}),
  });
  // A database error rolls back the membership and photo link together. A lost
  // response may have committed, so never delete its possibly referenced image.
  if (photoPath && ((error && /^\w{5}$/.test(error.code ?? "")) || (!error && data?.photo_saved === false))) {
    try { await client.storage.from("volei-profiles").remove([photoPath]); } catch { /* Best-effort cleanup of an unreferenced upload. */ }
  }
  if (error) return { error: error.code === "P0001" ? error.message : error.code === "23505" ? duplicateMemberMessage : "Não foi possível solicitar seu cadastro. Tente novamente em instantes." };
  await bindDevice(secret);
  revalidatePath("/volei", "layout");
  revalidatePath("/admin/volei", "layout");
  return { error: "" };
}
