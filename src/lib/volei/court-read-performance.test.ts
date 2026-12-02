import { beforeEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
vi.mock("./photos", () => ({ signPhotos: vi.fn() }));
vi.mock("./guest-members", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./guest-members")>()),
  guestMemberLinks: vi.fn(),
}));
import { signPhotos } from "./photos";
import { guestMemberLinks } from "./guest-members";
import { listMembers, listGuestProfiles } from "./repository";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(signPhotos).mockRejectedValue(
    new Error("Storage should not be contacted for court mutations"),
  );
  vi.mocked(guestMemberLinks).mockRejectedValue(
    new Error("Unneeded guest profile link lookup"),
  );
});
function fixture(rows: Record<string, unknown[]>) {
  return {
    from(table: string) {
      const query = {
        select() {
          return query;
        },
        order() {
          return query;
        },
        limit() {
          return query;
        },
        eq() {
          return query;
        },
        in() {
          return query;
        },
        then(resolve: (value: unknown) => unknown) {
          return Promise.resolve({ data: rows[table] ?? [], error: null }).then(
            resolve,
          );
        },
      };
      return query;
    },
  } as unknown as SupabaseClient;
}
it("can manage members with photos without contacting storage", async () => {
  const client = fixture({
    volei_members: [
      { id: "m", name: "Membro", photo_path: "members/private.webp" },
    ],
  });
  const rows = await listMembers(client, { photos: false });
  expect(rows[0]).toMatchObject({ id: "m", photo_url: null });
  expect(signPhotos).not.toHaveBeenCalled();
});
it("skipping photo and profile links never skips guest blocking checks", async () => {
  const client = fixture({
    volei_guests: [
      {
        id: "g",
        name: "Convidado",
        phone: "+5561999999999",
        photo_path: "guests/private.webp",
      },
    ],
    volei_guest_blocks: [
      { phone: "+5561999999999", reason: "Bloqueio vigente" },
    ],
  });
  const rows = await listGuestProfiles(client, undefined, "e", undefined, {
    photos: false,
    memberLinks: false,
  });
  expect(rows[0]).toMatchObject({
    id: "g",
    blocked: true,
    blocked_reason: "Bloqueio vigente",
    photo_url: null,
  });
  expect(signPhotos).not.toHaveBeenCalled();
  expect(guestMemberLinks).not.toHaveBeenCalled();
});
