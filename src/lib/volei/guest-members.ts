import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export type GuestMemberLink = {
  guest_id: string;
  member_id: string;
  guest_name: string;
  guest_phone: string | null;
  volei_members: { name: string } | null;
};

export async function guestMemberLinks(client: SupabaseClient, ids: string[]) {
  if (!ids.length) return [];
  const { data, error } = await client
    .from("volei_guest_member_links")
    .select("guest_id,member_id,guest_name,guest_phone,volei_members(name)")
    .in("guest_id", ids);
  if (error)
    throw new Error(
      "Não foi possível carregar os vínculos dos convidados. Confira a migration de mesclagem de convidados.",
    );
  return (data ?? []) as unknown as GuestMemberLink[];
}

export function matchingGuestLink(
  guest: { id: string; name: string; phone: string | null },
  links: GuestMemberLink[],
) {
  return links.find(
    (link) =>
      link.guest_id === guest.id &&
      link.guest_name === guest.name &&
      link.guest_phone === guest.phone,
  );
}
