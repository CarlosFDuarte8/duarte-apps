import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  rpc: vi.fn(),
  read: vi.fn(),
  copy: vi.fn(),
  remove: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/volei/auth", () => ({ requireVoleiAdmin: mocks.auth }));
vi.mock("@/lib/escalas/supabase", () => ({
  serviceClient: () => ({
    storage: { from: () => ({ copy: mocks.copy, remove: mocks.remove }) },
  }),
}));
import { linkGuestToMember } from "./volei-guest-member-actions";
const guestId = "33333333-3333-4333-8333-333333333333";
const memberId = "22222222-2222-4222-8222-222222222222";
const input = { mode: "merge", guestId, memberId };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({
    client: {
      rpc: mocks.rpc,
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: mocks.read }) }),
      }),
    },
  });
  mocks.read.mockResolvedValue({ data: { photo_path: null }, error: null });
  mocks.rpc.mockResolvedValue({
    data: { memberId, photoPath: null },
    error: null,
  });
  mocks.copy.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
});
it("requires owner access and validates identifiers before any write", async () => {
  mocks.auth.mockRejectedValue(new Error("Acesso restrito"));
  await expect(linkGuestToMember(input)).rejects.toThrow(/restrito/);
  expect(mocks.read).not.toHaveBeenCalled();
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("sends merges to one atomic RPC without trusting browser-supplied profile data", async () => {
  expect(
    await linkGuestToMember({
      ...input,
      name: "Overwrite",
      birthDate: "2000-01-01",
    }),
  ).toEqual({ error: "", memberId });
  expect(mocks.rpc).toHaveBeenCalledWith("volei_link_guest_member", {
    p_guest: guestId,
    p_member: memberId,
    p_name: null,
    p_phone: null,
    p_birth_date: null,
    p_photo_path: null,
  });
  expect(mocks.revalidate).toHaveBeenCalledWith("/admin/volei", "layout");
});
it("requires a valid date and phone for promotions", async () => {
  expect(
    (
      await linkGuestToMember({
        mode: "promote",
        guestId,
        name: "Pessoa",
        phone: "invalid",
        birthDate: "2099-01-01",
      })
    ).error,
  ).toBeTruthy();
  expect(mocks.read).not.toHaveBeenCalled();
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("copies the photo independently and stops if the copy fails", async () => {
  mocks.read.mockResolvedValue({
    data: { photo_path: "guests/original.webp" },
    error: null,
  });
  mocks.copy.mockResolvedValue({ error: { message: "Storage failure" } });
  expect((await linkGuestToMember(input)).error).toMatch(/copiar a foto/);
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("cleans up an unused copy on a rejected merge without deleting the guest original", async () => {
  mocks.read.mockResolvedValue({
    data: { photo_path: "guests/original.webp" },
    error: null,
  });
  mocks.rpc.mockResolvedValue({
    error: { code: "P0001", message: "Confira o membro" },
  });
  expect(await linkGuestToMember(input)).toEqual({ error: "Confira o membro" });
  expect(mocks.remove).toHaveBeenCalledWith([
    expect.stringMatching(/^members\/guest-promotions\//),
  ]);
  expect(mocks.revalidate).not.toHaveBeenCalled();
});
it("keeps the copy when used by the member and removes it if the member already has a photo", async () => {
  mocks.read.mockResolvedValue({
    data: { photo_path: "guests/original.webp" },
    error: null,
  });
  mocks.rpc.mockImplementation(async (_name, args) => ({
    data: { memberId, photoPath: args.p_photo_path },
    error: null,
  }));
  await linkGuestToMember(input);
  expect(mocks.remove).not.toHaveBeenCalled();
  mocks.rpc.mockResolvedValue({
    data: { memberId, photoPath: "members/existing.webp" },
    error: null,
  });
  await linkGuestToMember(input);
  expect(mocks.remove).toHaveBeenCalledTimes(1);
});
