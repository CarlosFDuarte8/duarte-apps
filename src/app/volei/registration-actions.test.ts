import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), secret: vi.fn(), bind: vi.fn(), revalidate: vi.fn(), prepare: vi.fn(), upload: vi.fn(), remove: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/escalas/supabase", () => ({ serviceClient: () => ({ rpc: mocks.rpc, storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) } }) }));
vi.mock("@/lib/volei/profile-photo", () => ({ prepareProfilePhoto: mocks.prepare }));
vi.mock("@/lib/volei/player-session", () => ({ deviceSecret: mocks.secret, hashDevice: (value: string) => `hash:${value}`, bindDevice: mocks.bind }));
vi.mock("@/lib/volei/phone", () => import("../../lib/volei/phone"));
vi.mock("@/lib/volei/profile", () => import("../../lib/volei/profile"));
vi.mock("@/lib/volei/students", () => import("../../lib/volei/students"));
import { requestMembership } from "./registration-actions";

const input = { name: " Pessoa nova ", phone: "(61) 99999-1234", birthDate: "1995-01-01", enrollment: { isStudent: true, days: [2,2], classTime: "18:00" } };
beforeEach(() => {
  vi.clearAllMocks(); mocks.secret.mockResolvedValue("existing-secret");
  mocks.rpc.mockResolvedValue({ data: "member-id", error: null });
  mocks.prepare.mockResolvedValue({ error: "", image: Buffer.from("verified-image") });
  mocks.upload.mockResolvedValue({ error: null });
  mocks.remove.mockResolvedValue({ error: null });
});

it("envia foto privada validada antes de criar o cadastro e vincula pela transação no banco", async () => {
  const photo = new File(["image"], "foto.webp", { type: "image/webp" });
  mocks.rpc.mockResolvedValue({ data: { id: "member-id",photo_saved: true }, error: null });
  expect(await requestMembership(input, photo)).toEqual({ error: "" });
  expect(mocks.prepare).toHaveBeenCalledWith(photo);
  expect(mocks.rpc).toHaveBeenCalledWith("volei_register_membership_photo", expect.objectContaining({ p_photo_path: expect.stringMatching(/^members\/requests\/.*\.webp$/) }));
  expect(mocks.upload.mock.invocationCallOrder[0]).toBeLessThan(mocks.rpc.mock.invocationCallOrder[0]);
  expect(mocks.remove).not.toHaveBeenCalled();
});
it("não cria cadastro se a foto for inválida ou falhar no envio", async () => {
  mocks.prepare.mockResolvedValueOnce({ error: "Imagem inválida." });
  expect(await requestMembership(input, new File(["bad"], "foto.webp"))).toEqual({ error: "Imagem inválida." });
  mocks.upload.mockResolvedValueOnce({ error: { message: "Offline" } });
  expect((await requestMembership(input, new File(["image"], "foto.webp"))).error).toMatch(/enviar a foto/);
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.bind).not.toHaveBeenCalled();
});
it("remove imagem sem vínculo após rejeição ou repetição, mas preserva se a resposta se perder", async () => {
  const photo = new File(["image"], "foto.webp");
  mocks.rpc.mockResolvedValueOnce({ error: { code: "23505" } });
  await requestMembership(input, photo);
  expect(mocks.remove).toHaveBeenCalledTimes(1);
  mocks.rpc.mockResolvedValueOnce({ data: { id: "member-id",photo_saved: false },error: null });
  await requestMembership(input, photo);
  expect(mocks.remove).toHaveBeenCalledTimes(2);
  mocks.rpc.mockResolvedValueOnce({ error: { message: "Failed to fetch" } });
  await requestMembership(input, photo);
  expect(mocks.remove).toHaveBeenCalledTimes(2);
});
it("solicita cadastro sem evento e reutiliza as validações e o vínculo do navegador", async () => {
  expect(await requestMembership(input)).toEqual({ error: "" });
  expect(mocks.rpc).toHaveBeenCalledWith("volei_register_participation_profile", {
    p_event: null, p_name: "Pessoa Nova", p_phone: "+5561999991234", p_birth_date: "1995-01-01",
    p_secret_hash: "hash:existing-secret", p_days: [2], p_class_time: "18:00",
  });
  expect(mocks.bind).toHaveBeenCalledWith("existing-secret");
  expect(mocks.revalidate).toHaveBeenCalledWith("/volei", "layout");
  expect(mocks.revalidate).toHaveBeenCalledWith("/admin/volei", "layout");
});
it("valida idade, telefone, turma e evento opcional antes de acessar o banco", async () => {
  for (const change of [{ birthDate: "2026-09-04" },{ birthDate: "" },{ phone: "123" },{ enrollment: { isStudent: null,days: [] } },{ eventId: "invalido" }])
    expect((await requestMembership({ ...input,...change })).error).toBeTruthy();
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect(mocks.bind).not.toHaveBeenCalled();
});
it("não cria novo acesso quando há duplicidade ou vínculo em outro aparelho", async () => {
  mocks.rpc.mockResolvedValue({ error: { code: "23505" } });
  expect((await requestMembership(input)).error).toMatch(/Já existe um cadastro/);
  mocks.rpc.mockResolvedValue({ error: { code: "P0001", message: "Use seu acesso original." } });
  expect(await requestMembership(input)).toEqual({ error: "Use seu acesso original." });
  expect(mocks.bind).not.toHaveBeenCalled();
  expect(mocks.revalidate).not.toHaveBeenCalled();
});
it("gera o vínculo para um navegador novo apenas após o cadastro ser aceito", async () => {
  mocks.secret.mockResolvedValue(null);
  await requestMembership(input);
  expect(mocks.bind.mock.calls[0][0]).toMatch(/^[a-f0-9]{64}$/);
});

it("padroniza o nome no servidor mesmo quando o cliente envia tudo em minúsculas", async () => {
  await requestMembership({ ...input,name: "abigail de jesus" });
  expect(mocks.rpc).toHaveBeenCalledWith("volei_register_participation_profile", expect.objectContaining({ p_name: "Abigail de Jesus" }));
});
