import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { transpileModule, ModuleKind } from "typescript";
import * as zod from "zod";
import * as schemas from "./access-input";

const memberId = "00000000-0000-4000-8000-000000000001";
const profileId = "00000000-0000-4000-8000-000000000002";
const userId = "00000000-0000-4000-8000-000000000003";
const assignment = { memberId,profileId,email: " Helper@Example.com " };
type Reply = { error: string; activationPath?: string; existingAccount?: boolean };
function fixture(options: { owner?: boolean; existing?: boolean; unconfirmed?: boolean; checkError?: boolean; grantError?: boolean; linkError?: boolean; mismatch?: boolean } = {}) {
  const calls: { method: string; input: unknown }[] = [];
  const exports = {} as { assignStaffAccess(input: unknown): Promise<Reply>; renewStaffInvitation(id: string): Promise<Reply> };
  runInNewContext(transpileModule(readFileSync("src/app/admin/volei-access-actions.ts","utf8"),{ compilerOptions: { module: ModuleKind.CommonJS } }).outputText,{
    exports, URLSearchParams,
    require(name: string) {
      if (name === "zod") return zod;
      if (name === "@/lib/volei/access-input") return schemas;
      if (name === "next/cache") return { revalidatePath() {} };
      if (name === "@/lib/volei/auth") return { requireVoleiAdmin: async () => {
        if (options.owner === false) throw new Error("Acesso restrito");
        return { client: { rpc: async (method: string,input: unknown) => {
          calls.push({ method,input });
          if (method === "volei_list_staff_access") return { data: [{ member_id: memberId,user_id: userId,profile_id: profileId,active: true,email: "helper@example.com" }],error: null };
          if (method === "volei_check_staff_assignment") return { data: options.mismatch ? profileId : options.existing ? userId : null,error: options.checkError ? { code: "P0001",message: "Conta indisponivel" } : null };
          return { data: userId,error: options.grantError ? { code: "network" } : null };
        } } };
      } };
      if (name === "@/lib/escalas/supabase") return { serviceClient: () => ({ auth: { admin: {
        generateLink: async (input: unknown) => { calls.push({ method: "generateLink",input }); return { data: { properties: { hashed_token: "a".repeat(64) } },error: options.linkError ? {} : null }; },
        getUserById: async (input: unknown) => { calls.push({ method: "getUserById",input }); return { data: { user: { email_confirmed_at: options.unconfirmed ? null : "2026-01-01" } },error: null }; },
      } } }) };
      throw new Error(`Unexpected dependency ${name}`);
    },
  });
  return { ...exports,calls };
}
it("only the owner can provision access and invalid requests never reach Auth",async () => {
  const denied = fixture({ owner: false });
  await expect(denied.assignStaffAccess(assignment)).rejects.toThrow(/restrito/);
  expect(denied.calls).toHaveLength(0);
  const invalid = fixture();
  expect((await invalid.assignStaffAccess({ ...assignment,email: "invalid" })).error).toBeTruthy();
  expect(invalid.calls).toHaveLength(0);
  const blocked = fixture({ checkError: true });
  expect((await blocked.assignStaffAccess(assignment)).error).toBeTruthy();
  expect(blocked.calls.map(call => call.method)).toEqual(["volei_check_staff_assignment"]);
});
it("creates a manual activation link only for a new account and rechecks the grant",async () => {
  const api = fixture();
  const result = await api.assignStaffAccess(assignment);
  expect(result.error).toBe(""); expect(result.activationPath).toContain("type=invite");
  expect(api.calls.map(call => call.method)).toEqual(["volei_check_staff_assignment","generateLink","volei_save_staff_access"]);
  expect(api.calls[1].input).toEqual({ type: "invite",email: "helper@example.com" });
  const existing = fixture({ existing: true });
  expect(await existing.assignStaffAccess(assignment)).toMatchObject({ error: "",existingAccount: true });
  expect(existing.calls.some(call => call.method === "generateLink")).toBe(false);
});
it("failed provisioning never grants access and ambiguous grants never delete accounts",async () => {
  const failedLink = fixture({ linkError: true });
  expect((await failedLink.assignStaffAccess(assignment)).error).toBeTruthy();
  expect(failedLink.calls.some(call => call.method === "volei_save_staff_access")).toBe(false);
  const failedGrant = fixture({ grantError: true });
  expect((await failedGrant.assignStaffAccess(assignment)).error).toBeTruthy();
  expect(failedGrant.calls.map(call => call.method)).toEqual(["volei_check_staff_assignment","generateLink","volei_save_staff_access"]);
});
it("an unactivated account from a previous attempt receives a new invitation",async () => {
  const api = fixture({ existing: true,unconfirmed: true });
  const result = await api.assignStaffAccess(assignment);
  expect(result.activationPath).toContain("type=invite");
  expect(result.existingAccount).toBe(false);
  expect(api.calls.map(call => call.method)).toEqual(["volei_check_staff_assignment","getUserById","generateLink","volei_save_staff_access"]);
});
it("renewal checks current identity before generating an account recovery link",async () => {
  const api = fixture({ existing: true });
  expect((await api.renewStaffInvitation(memberId)).activationPath).toContain("type=recovery");
  expect(api.calls.map(call => call.method)).toEqual(["volei_list_staff_access","volei_check_staff_assignment","getUserById","generateLink"]);
  const changed = fixture({ existing: true,mismatch: true });
  expect((await changed.renewStaffInvitation(memberId)).error).toBeTruthy();
  expect(changed.calls.some(call => call.method === "generateLink")).toBe(false);
});

function activation(options: { user?: boolean; otpError?: boolean; context?: unknown; updateError?: boolean } = {}) {
  const calls: string[] = [];
  const exports = {} as { activateStaffAccess(previous: { error: string; verified: boolean },form: FormData): Promise<{ error: string; verified: boolean }> };
  runInNewContext(transpileModule(readFileSync("src/app/volei/ativar-acesso/actions.ts","utf8"),{ compilerOptions: { module: ModuleKind.CommonJS } }).outputText,{
    exports,
    require(name: string) {
      if (name === "zod") return zod;
      if (name === "next/navigation") return { redirect: (path: string) => { throw new Error(`redirect:${path}`); } };
      if (name === "@/lib/escalas/supabase") return { sessionClient: async () => ({
        rpc: async () => { calls.push("context"); return { data: options.context === undefined ? { owner: false,permissions: ["gate.print"] } : options.context }; },
        auth: {
          verifyOtp: async () => { calls.push("verifyOtp"); return { data: { user: options.otpError ? null : { id: userId } },error: options.otpError }; },
          getUser: async () => { calls.push("getUser"); return { data: { user: options.user === false ? null : { id: userId } } }; },
          updateUser: async () => { calls.push("updateUser"); return { error: options.updateError }; },
          signOut: async () => { calls.push("signOut"); },
        },
      }) };
      throw new Error(`Unexpected dependency ${name}`);
    },
  });
  const form = new FormData();
  for (const [key,value] of Object.entries({ password: "Strong-Password-123!",confirmation: "Strong-Password-123!",token: "a".repeat(64),type: "invite" })) form.set(key,value);
  return { action: exports.activateStaffAccess,form,calls };
}
it("activation verifies the token and live helper session before changing its own password",async () => {
  const api = activation();
  await expect(api.action({ error: "",verified: false },api.form)).rejects.toThrow("redirect:/admin/volei");
  expect(api.calls).toEqual(["verifyOtp","getUser","context","updateUser"]);
});
it("expired tokens, forged prior state, revoked access and owner accounts cannot activate staff passwords",async () => {
  const expired = activation({ otpError: true });
  expect((await expired.action({ error: "",verified: false },expired.form)).error).toBeTruthy();
  expect(expired.calls).toEqual(["verifyOtp"]);
  for (const options of [{ user: false },{ context: null },{ context: { owner: true,permissions: ["gate.print"] } }]) {
    const api = activation(options);
    expect((await api.action({ error: "",verified: true },api.form)).error).toBeTruthy();
    expect(api.calls).not.toContain("updateUser"); expect(api.calls).toContain("signOut");
  }
});
it("password rejection allows retry with a verified session and invalid input never reaches Auth",async () => {
  const retry = activation({ updateError: true });
  expect(await retry.action({ error: "",verified: false },retry.form)).toMatchObject({ verified: true });
  const invalid = activation(); invalid.form.set("confirmation","other");
  expect((await invalid.action({ error: "",verified: false },invalid.form)).error).toBeTruthy();
  expect(invalid.calls).toHaveLength(0);
});
