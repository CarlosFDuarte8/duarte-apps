import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { emptyCourt } from "../src/lib/volei/court";

const db = new PGlite();
const owner = "00000000-0000-4000-8000-000000000001";
const helper = "00000000-0000-4000-8000-000000000002";
const stranger = "00000000-0000-4000-8000-000000000003";
const event = "00000000-0000-4000-8000-000000000100";
let memberId: string;
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    insert into auth.users values('${owner}','owner@example.com'),('${helper}','helper@example.com'),('${stranger}','stranger@example.com');`);
  const directory = new URL("./migrations/",import.meta.url);
  for (const file of (await readdir(directory)).filter(file => file.endsWith(".sql")).sort()) await db.exec(await readFile(new URL(file,directory),"utf8"));
  await db.exec(`insert into volei_admins values('${owner}'); insert into users values('${owner}','admin');
    grant select on volei_members,volei_events,volei_guests to authenticated;`);
},60000);
beforeEach(async () => {
  await db.exec("reset role; reset request.jwt.claim.sub; truncate volei_members,volei_events,volei_access_profiles cascade;");
  memberId = (await db.query<{ id: string }>("insert into volei_members(name,membership_status,birth_date,phone,device_secret_hash,emergency_name,emergency_phone) values('Auxiliar','approved','1990-01-01','+5561999991234',$1,'Contato privado','+5561999994321') returning id", ["a".repeat(64)])).rows[0].id;
  await db.query("insert into volei_events(id,date) values($1,(now() at time zone 'America/Sao_Paulo')::date)",[event]);
});
afterAll(() => db.close());
async function as<T>(user: string | null, action: () => Promise<T>): Promise<T> {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user ?? ""]);
  await db.exec(`set role ${user ? "authenticated" : "anon"}`);
  try { return await action(); } finally { await db.exec("reset role; reset request.jwt.claim.sub;"); }
}
async function profile(permissions: string[],name="Perfil de teste") {
  return (await as(owner,() => db.query<{ id: string }>("select volei_save_access_profile(null,$1,$2,true) id",[name,permissions]))).rows[0].id;
}
async function grant(permissions: string[]) {
  const id = await profile(permissions);
  await as(owner,() => db.query("select volei_save_staff_access($1,$2,'helper@example.com')",[memberId,id]));
  return id;
}
const allowed = async (permission: string,user=helper) => (await as(user,() => db.query<{ allowed: boolean }>("select volei_has_permission($1) allowed",[permission]))).rows[0].allowed;

it("only the principal administrator creates profiles, grants or revokes access", async () => {
  const id = await grant(["members.review"]);
  for (const actor of [helper,stranger]) {
    await expect(as(actor,() => db.query("select volei_save_access_profile(null,'Owner',array['court.manage'],true)"))).rejects.toThrow(/administrador principal/);
    await expect(as(actor,() => db.query("select volei_save_staff_access($1,$2,'helper@example.com')",[memberId,id]))).rejects.toThrow(/administrador principal/);
    await expect(as(actor,() => db.query("select volei_revoke_staff_access($1)",[memberId]))).rejects.toThrow(/administrador principal/);
  }
  await expect(as(null,() => db.query("select volei_access_context()"))).rejects.toThrow(/permission denied/);
  await expect(as(helper,() => db.query("update volei_access_profiles set permissions=array['court.manage'] where id=$1",[id]))).rejects.toThrow(/permission denied/);
  expect(await allowed("court.manage")).toBe(false);
});
it("rejects unknown, empty and duplicate profile names, and never delegates owner access", async () => {
  for (const permissions of [[],["access.manage"],["members.edit"],["portal"]]) await expect(profile(permissions)).rejects.toThrow(/permissões/);
  await profile(["gate.print"],"Portaria");
  await expect(profile(["court.manage"],"  PORTARIA  ")).rejects.toThrow(/duplicate key/);
  expect(await allowed("anything",owner)).toBe(true);
  expect(await allowed("portal",stranger)).toBe(false);
});
it("permission edits and profile/member/access revocation take effect in existing sessions", async () => {
  const id = await grant(["members.review"]);
  expect(await allowed("members.review")).toBe(true);
  await as(owner,() => db.query("select volei_save_access_profile($1,'Novo perfil',array['members.status'],true)",[id]));
  expect(await allowed("members.review")).toBe(false); expect(await allowed("members.status")).toBe(true);
  await db.query("update volei_members set is_active=false where id=$1",[memberId]);
  expect(await allowed("portal")).toBe(false);
  await db.query("update volei_members set is_active=true,blocked=true where id=$1",[memberId]);
  expect(await allowed("portal")).toBe(false);
  await db.query("update volei_members set blocked=false where id=$1",[memberId]);
  await as(owner,() => db.query("select volei_save_access_profile($1,'Novo perfil',array['members.status'],false)",[id]));
  expect(await allowed("portal")).toBe(false);
  await as(owner,() => db.query("select volei_save_access_profile($1,'Novo perfil',array['members.status'],true)",[id]));
  await as(owner,() => db.query("select volei_revoke_staff_access($1)",[memberId]));
  expect(await allowed("portal")).toBe(false);
});
it("member approval and activation are separate permissions and cannot change personal fields", async () => {
  await grant(["members.status"]);
  const target = (await db.query<{ id: string }>("insert into volei_members(name,birth_date) values('Novo participante','1995-01-01') returning id")).rows[0].id;
  await expect(as(helper,() => db.query("select volei_manage_member_status($1,'approve')",[target]))).rejects.toThrow(/aprovar/);
  await expect(as(helper,() => db.query("select volei_manage_member_status($1,'activate')",[target]))).rejects.toThrow(/não aceita/);
  await as(owner,() => db.query("select volei_manage_member_status($1,'approve')",[target]));
  await as(helper,() => db.query("select volei_manage_member_status($1,'deactivate')",[target]));
  expect((await db.query<{ active: boolean }>("select is_active active from volei_members where id=$1",[target])).rows[0].active).toBe(false);
  await as(helper,() => db.query("select volei_manage_member_status($1,'activate')",[target]));
  const reviewProfile = await profile(["members.review"],"Só aprovar");
  await as(owner,() => db.query("select volei_save_staff_access($1,$2,'helper@example.com')",[memberId,reviewProfile]));
  await expect(as(helper,() => db.query("select volei_manage_member_status($1,'deactivate')",[target]))).rejects.toThrow(/ativar/);
  expect((await as(helper,() => db.query("select * from volei_members"))).rows).toHaveLength(0);
});
it("operational DTOs and direct RLS hide birth dates, phone numbers, photos and credentials", async () => {
  await grant(["gate.print"]);
  const result = await as(helper,() => db.query<{ data: unknown }>("select volei_management_members() data"));
  const json = JSON.stringify(result.rows);
  expect(json).toContain("Auxiliar");
  expect(json).not.toMatch(/birth_date|phone|photo|emergency|secret|1990-01-01|Contato privado|556199/);
  expect((await as(helper,() => db.query("select * from volei_members"))).rows).toHaveLength(0);
  expect((await as(helper,() => db.query("select * from volei_staff_access"))).rows).toHaveLength(0);
  expect((await as(helper,() => db.query("select * from volei_access_audit"))).rows).toHaveLength(0);
  await expect(as(helper,() => db.query("select volei_list_staff_access()"))).rejects.toThrow(/restrito/);
});
it("approving members never grants operational or full administrator rights", async () => {
  await grant(["members.review","members.status"]);
  expect((await as(helper,() => db.query<{ admin: boolean }>("select is_volei_admin() admin"))).rows[0].admin).toBe(false);
  await expect(as(helper,() => db.query("select volei_respond($1,$2,'confirmado')",[event,memberId]))).rejects.toThrow(/inválido/);
  await expect(as(helper,() => db.query("select volei_admin_add_guest($1,$2,'Visitante')",[event,memberId]))).rejects.toThrow(/restrito/);
  await expect(as(helper,() => db.query("select volei_close_presence($1)",[event]))).rejects.toThrow(/restrito/);
  await expect(as(helper,() => db.query("select volei_save_court($1,0,'{}')",[event]))).rejects.toThrow(/restrito/);
  await expect(as(helper,() => db.query("select volei_adjust_points($1,1,'Forjado')",[memberId]))).rejects.toThrow(/forbidden/);
  await expect(as(helper,() => db.query("select volei_management_event($1)",[event]))).rejects.toThrow(/restrito/);
});
it("attendance permission retains member confirmations after the deadline without promoting guests", async () => {
  await grant(["attendance.manage"]);
  await db.query("update volei_events set closed=true,registration_deadline=now()-interval '1 hour' where id=$1",[event]);
  await as(helper,() => db.query("select volei_respond($1,$2,'confirmado')",[event,memberId]));
  expect((await db.query<{ status: string }>("select status from volei_attendance where member_id=$1",[memberId])).rows[0].status).toBe("confirmado");
  await expect(as(helper,() => db.query("select volei_respond($1,$2,'ausente')",[event,memberId]))).rejects.toThrow(/restrito/);
  await expect(as(helper,() => db.query("select volei_respond($1,$2,'confirmado',null,'Visitante')",[event,memberId]))).rejects.toThrow(/inválido/);
  await expect(as(helper,() => db.query("select volei_admin_register_player($1,'Forjado','+5561999995678','1995-01-01')",[event]))).rejects.toThrow(/restrito/);
});
it("assignment refuses privileged accounts, ineligible members and reusing another member's login", async () => {
  const id = await grant(["gate.print"]);
  await expect(as(owner,() => db.query("select volei_save_staff_access($1,$2,'owner@example.com')",[memberId,id]))).rejects.toThrow(/já é administrativa/);
  const other = (await db.query<{ id: string }>("insert into volei_members(name,membership_status) values('Outro membro','approved') returning id")).rows[0].id;
  await expect(as(owner,() => db.query("select volei_save_staff_access($1,$2,'helper@example.com')",[other,id]))).rejects.toThrow(/outro membro/);
  await db.query("update volei_members set blocked=true where id=$1",[memberId]);
  await expect(as(owner,() => db.query("select volei_save_staff_access($1,$2,'helper@example.com')",[memberId,id]))).rejects.toThrow(/aprovado/);
});

it("court and guest operators keep optimistic locking, departure credits and member priority", async () => {
  await grant(["court.manage","guests.manage"]);
  await db.query("update volei_events set guests_open_at=now()-interval '1 hour' where id=$1",[event]);
  await db.query("insert into volei_attendance(event_id,member_id,status) values($1,$2,'confirmado')",[event,memberId]);
  const guest = (await as(helper,() => db.query<{ value: { id: string } }>("select volei_admin_add_guest($1,$2,'Visitante') value",[event,memberId]))).rows[0].value;
  const guestId = guest.id ?? (await db.query<{ id: string }>("select id from volei_guests where event_id=$1",[event])).rows[0].id;
  await expect(as(helper,() => db.query("select volei_admin_release_guest($1,$2)",[event,guestId]))).rejects.toThrow(/saída/);
  const state = emptyCourt(3);
  state.arrivals.push({ key: `m:${memberId}`, name: "Auxiliar", order: 1, lastEntered: 0, arrivedAt: new Date().toISOString(), departedAt: null });
  await as(helper,() => db.query("select volei_save_court($1,0,$2::jsonb)",[event,JSON.stringify(state)]));
  await expect(as(helper,() => db.query("select volei_save_court($1,0,$2::jsonb)",[event,JSON.stringify(state)]))).rejects.toThrow(/outro acesso/);
  state.arrivals[0].departedAt = new Date().toISOString();
  await as(helper,() => db.query("select volei_save_court($1,1,$2::jsonb)",[event,JSON.stringify(state)]));
  const waiting = (await db.query<{ id: string }>("insert into volei_members(name,membership_status) values('Prioridade','approved') returning id")).rows[0].id;
  await db.query("insert into volei_attendance(event_id,member_id,status) values($1,$2,'espera')",[event,waiting]);
  await expect(as(helper,() => db.query("select volei_admin_release_guest($1,$2)",[event,guestId]))).rejects.toThrow(/prioridade/);
  await db.query("update volei_attendance set status='nao_vai' where member_id=$1",[waiting]);
  await as(helper,() => db.query("select volei_admin_release_guest($1,$2)",[event,guestId]));
  expect((await db.query<{ status: string }>("select status from volei_guests where id=$1",[guestId])).rows[0].status).toBe("confirmado");
  await expect(as(helper,() => db.query("select volei_close_presence($1)",[event]))).rejects.toThrow(/restrito/);
});

it("presence-only staff can close and correct attendance without admitting a waiting guest", async () => {
  await grant(["presence.manage"]);
  await db.query("insert into volei_attendance(event_id,member_id,status) values($1,$2,'confirmado')",[event,memberId]);
  await db.query("insert into volei_guests(event_id,member_id,name,status) values($1,$2,'Visitante','espera')",[event,memberId]);
  await as(helper,() => db.query("select volei_record_presence($1,$2,true)",[event,memberId]));
  await expect(as(helper,() => db.query("select volei_record_presence($1,$2,true,true)",[event,memberId]))).rejects.toThrow(/confirmados/);
  await as(helper,() => db.query("select volei_close_presence($1)",[event]));
  await as(helper,() => db.query("select volei_record_presence($1,$2,false)",[event,memberId]));
  expect((await db.query<{ status: string }>("select status from volei_attendance where member_id=$1",[memberId])).rows[0].status).toBe("ausente");
  // Historical absence correction is distinct from a new guest admission.
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  await db.query("update volei_guests set status='ausente' where event_id=$1",[event]);
  await db.exec("reset request.jwt.claim.sub");
  await as(helper,() => db.query("select volei_record_presence($1,$2,true,true)",[event,memberId]));
  expect((await db.query<{ status: string }>("select status from volei_guests where event_id=$1",[event])).rows[0].status).toBe("confirmado");
  await expect(as(helper,() => db.query("select volei_save_court($1,0,'{}')",[event]))).rejects.toThrow(/restrito/);
});
