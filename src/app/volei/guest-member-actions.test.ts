import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ secret: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/escalas/supabase", () => ({
  serviceClient: () => ({ rpc: mocks.rpc }),
}));
vi.mock("@/lib/volei/player-session", () => ({
  deviceSecret: mocks.secret,
  hashDevice: () => "hashed-secret",
}));
import { checkGuestMemberName } from "./guest-member-actions";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.secret.mockResolvedValue("a".repeat(64));
  mocks.rpc.mockResolvedValue({ data: [], error: null });
});
it("rejects anonymous browsers and invalid names before querying member identities", async () => {
  expect((await checkGuestMemberName("")).error).toBeTruthy();
  expect(mocks.rpc).not.toHaveBeenCalled();
  mocks.secret.mockResolvedValue(null);
  expect((await checkGuestMemberName("João de Sá")).error).toBeTruthy();
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("returns only the name even if a backend accidentally includes private columns", async () => {
  mocks.rpc.mockResolvedValue({
    data: [
      {
        name: "João de Sá",
        phone: "+5561999991234",
        birth_date: "1995-01-01",
        id: "private-id",
      },
    ],
    error: null,
  });
  expect(await checkGuestMemberName(" João de Sá ")).toEqual({
    names: ["João de Sá"],
    error: "",
  });
  expect(mocks.rpc).toHaveBeenCalledWith("volei_guest_member_names", {
    p_name: "João de Sá",
    p_secret_hash: "hashed-secret",
  });
});
it("does not reveal raw database errors when a name check fails", async () => {
  mocks.rpc.mockResolvedValue({
    error: { message: "private phone and birthday" },
  });
  expect(JSON.stringify(await checkGuestMemberName("João de Sá"))).not.toMatch(
    /private phone/,
  );
});
