import { afterAll,beforeAll,beforeEach,expect,it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile,readdir } from "node:fs/promises";
import { today } from "../src/lib/volei/domain";

const db = new PGlite();
const owner = "00000000-0000-4000-8000-000000000001";
const helper = "00000000-0000-4000-8000-000000000002";
const event = "00000000-0000-4000-8000-000000000100";
let seeded: { mode: string; audience: string }[];
let nextSecret = 0;
type Person = { id: string; token: string; birth_date: string | null; secret: string };
type Draft = { id: string | null; title: string; body: string; audience: string; mode: string; status: string; starts_on: string; ends_on: string | null; document_url: string | null; print_at_game: boolean; revision: number; body_document?: unknown; member_ids?: string[]; guest_ids?: string[] };
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    insert into auth.users values('${owner}','owner@example.com'),('${helper}','helper@example.com');`);
  const directory = new URL("./migrations/",import.meta.url);
  for (const file of (await readdir(directory)).filter(file => file.endsWith(".sql")).sort()) await db.exec(await readFile(new URL(file,directory),"utf8"));
  await db.query("insert into volei_admins values($1)",[owner]);
  seeded = (await db.query<{ mode: string; audience: string }>("select mode,audience from volei_notices where status='published'")).rows;
},60000);
beforeEach(async () => {
  await db.exec("reset role; reset request.jwt.claim.sub; truncate volei_notices,volei_members,volei_events cascade;");
  await db.query("insert into volei_events(id,date) values($1,$2)",[event,today()]);
});
afterAll(() => db.close());
async function as<T>(user: string | null,action: () => Promise<T>,service=false): Promise<T> {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user ?? ""]);
  await db.exec(`set role ${service ? "service_role" : user ? "authenticated" : "anon"}`);
  try { return await action(); } finally { await db.exec("reset role; reset request.jwt.claim.sub"); }
}
async function person(minor: boolean | null=true): Promise<Person> {
  const secret = (++nextSecret).toString(16).padStart(64,"0");
  const result = await db.query<Omit<Person,"secret">>("insert into volei_members(name,birth_date,membership_status,participation_reviewed_at,device_secret_hash) values($1,case when $3::integer is null then null else ($2::date-make_interval(years=>$3))::date end,'approved',now(),$4) returning id,token,birth_date::text",[`Pessoa ${nextSecret}`,today(),minor === null ? null : minor ? 16 : 30,secret]);
  return { ...result.rows[0],secret };
}
async function save(change: Partial<Draft> = {}): Promise<Draft & { id: string }> {
  const draft: Draft = { id: null,title: "Aviso do encontro",body: "Procure a organização ao chegar.",audience: "minors",mode: "inform",status: "published",starts_on: today(),ends_on: null,document_url: null,print_at_game: true,revision: 1,...change };
  const result = await as(owner,() => db.query<{ id: string }>("select volei_save_notice($1::jsonb) id",[JSON.stringify(draft)]));
  return { ...draft,id: result.rows[0].id,revision: draft.id ? draft.revision+1 : 1 };
}
async function context(p: Person,date=today()) {
  return (await as(null,() => db.query<{ data: { notices: { acknowledged: boolean; id: string }[]; issue: string | null } }>("select volei_notice_context($1,$2) data",[p.id,date]),true)).rows[0].data;
}
async function ack(p: Person,n: Draft & { id: string },revision=n.revision) {
  return as(null,() => db.query("select volei_acknowledge_notice($1,$2,$3)",[n.id,revision,p.secret]),true);
}
async function confirm(p: Person) { return as(owner,() => db.query("select volei_respond($1,$2,'confirmado')",[event,p.id])); }
async function review(p: Person,guardian: boolean,declaration: boolean) { return as(owner,() => db.query("select volei_save_guardian_review($1,$2,$3)",[p.id,guardian,declaration])); }

it("starts with an informational reminder and never silently enables a document restriction",() => {
  expect(seeded).toEqual([{ mode: "inform",audience: "minors" }]);
});
it("only the owner writes notices and guardian checks, and private records remain under RLS",async () => {
  const p = await person(); const n = await save();
  await expect(as(helper,() => db.query("select volei_save_notice($1)",[JSON.stringify(n)]))).rejects.toThrow(/administrador principal/);
  await expect(as(helper,() => db.query("select volei_save_guardian_review($1,true,true)",[p.id]))).rejects.toThrow(/administrador principal/);
  await expect(as(null,() => db.query("select volei_save_notice('{}')"))).rejects.toThrow(/permission denied/);
  await expect(as(helper,() => db.query("select volei_notice_context($1,$2)",[p.id,today()]))).rejects.toThrow(/permission denied/);
  for (const table of ["volei_notices","volei_notice_versions","volei_guardian_reviews","volei_guardian_review_log","volei_notice_acknowledgments"])
    expect((await as(helper,() => db.query(`select * from ${table}`))).rows).toHaveLength(0);
  const publicData = JSON.stringify((await as(null,() => db.query("select volei_public_notices()"))).rows);
  expect(publicData).not.toMatch(/birth|member_id|updated_by|guardian_presented|acknowledged_at/);
});
it("publication dates, drafts and archive are respected; stale edits cannot overwrite newer notices",async () => {
  const p = await person();
  await save({ mode: "clearance",status: "draft" });
  await save({ mode: "clearance",status: "archived" });
  await save({ mode: "clearance",starts_on: "2099-01-01" });
  await save({ mode: "clearance",starts_on: "2000-01-01",ends_on: "2000-01-02" });
  expect((await context(p)).issue).toBeNull(); expect((await context(p)).notices).toHaveLength(0);
  const n = await save(); const changed = await save({ ...n,title: "Orientação atualizada" });
  await expect(save({ ...n,title: "Edição antiga" })).rejects.toThrow(/outro acesso/);
  expect((await db.query<{ revision: number }>("select revision from volei_notices where id=$1",[n.id])).rows[0].revision).toBe(changed.revision);
});
it("a notice can demand acknowledgment while the original informational mode never blocks",async () => {
  const p = await person(); const n = await save();
  expect((await context(p)).issue).toBeNull();
  const required = await save({ ...n,mode: "acknowledge" });
  await expect(confirm(p)).rejects.toThrow(/confirme sua ciência/);
  await ack(p,required); await ack(p,required);
  expect((await context(p)).issue).toBeNull(); await confirm(p);
  expect((await db.query("select * from volei_notice_acknowledgments" )).rows).toHaveLength(1);
});
it("acknowledgments belong to the verified participant and exact content version",async () => {
  const first = await person(); const second = await person(); const n = await save({ mode: "acknowledge" });
  await expect(as(null,() => db.query("select volei_acknowledge_notice($1,1,$2)",[n.id,"f".repeat(64)]),true)).rejects.toThrow(/acesso original/);
  await ack(first,n);
  expect((await context(second)).issue).toMatch(/ciência/);
  const updated = await save({ ...n,body: "Nova orientação para o próximo encontro." });
  await expect(ack(first,n)).rejects.toThrow(/atualizado/);
  expect((await context(first)).issue).toMatch(/ciência/);
  await ack(first,updated);
  expect((await context(first)).issue).toBeNull();
  expect((await db.query("select * from volei_notice_versions where notice_id=$1",[n.id])).rows).toHaveLength(2);
});
it("clearance requires both owner checks and reading, and can be relaxed immediately",async () => {
  const p = await person(); const n = await save({ mode: "clearance" });
  await ack(p,n); await expect(confirm(p)).rejects.toThrow(/conferidas/);
  await review(p,true,false); await expect(confirm(p)).rejects.toThrow(/conferidas/);
  await review(p,true,true); await confirm(p);
  await as(owner,() => db.query("select volei_respond($1,$2,'limpar')",[event,p.id]));
  await review(p,false,false);
  await save({ ...n,mode: "inform" });
  expect((await context(p)).issue).toBeNull(); await confirm(p);
});
it("existing confirmations, cancellation and finalized roll-call corrections are preserved",async () => {
  const p = await person(); await confirm(p); await save({ mode: "clearance" });
  await confirm(p);
  expect((await db.query<{ status: string }>("select status from volei_attendance where member_id=$1",[p.id])).rows[0].status).toBe("confirmado");
  await as(owner,() => db.query("select volei_record_presence($1,$2,false)",[event,p.id]));
  await as(owner,() => db.query("select volei_close_presence($1)",[event]));
  await as(owner,() => db.query("select volei_record_presence($1,$2,true)",[event,p.id]));
  await as(owner,() => db.query("select volei_record_presence($1,$2,false)",[event,p.id]));
  await as(owner,() => db.query("select volei_respond($1,$2,'limpar')",[event,p.id]));
});
it("targets age on the game date and resets private guardian checks after birth-date changes",async () => {
  const minor = await person(); const adult = await person(false); await save({ mode: "clearance" });
  expect((await context(adult)).notices).toHaveLength(0); await confirm(adult);
  expect((await context(minor,"2099-01-01")).issue).toBeNull();
  await review(minor,true,true);
  await db.query("update volei_members set birth_date=birth_date-1 where id=$1",[minor.id]);
  expect((await db.query("select * from volei_guardian_reviews where member_id=$1",[minor.id])).rows).toHaveLength(0);
  expect((await context(minor)).issue).toMatch(/conferidas/);
});
it("automatic promotion skips pending requirements without blocking agenda refreshes",async () => {
  const p = await person(); const n = await save({ mode: "clearance" });
  await db.query("insert into volei_attendance(event_id,member_id,status) values($1,$2,'espera')",[event,p.id]);
  await db.query("select volei_fill_slots($1)",[event]); await db.query("select volei_admin_fill_slots($1)",[event]);
  expect((await db.query<{ status: string }>("select status from volei_attendance where member_id=$1",[p.id])).rows[0].status).toBe("espera");
  await expect(db.query("update volei_attendance set status='confirmado' where member_id=$1",[p.id])).rejects.toThrow(/conferidas/);
  await ack(p,n); await review(p,true,true); await db.query("select volei_admin_fill_slots($1)",[event]);
  expect((await db.query<{ status: string }>("select status from volei_attendance where member_id=$1",[p.id])).rows[0].status).toBe("confirmado");
});
it("unknown births cannot bypass a restrictive notice and informational mode remains available",async () => {
  const p = await person(null);
  const n = await save({ mode: "clearance" });
  await expect(confirm(p)).rejects.toThrow(/nascimento/);
  await save({ ...n,mode: "inform" });
  await confirm(p);
});

it("keeps individual notices out of public DTOs and other members' contexts; does not suspend the recipient",async () => {
  const recipient = await person(false); const other = await person(false);
  const n = await save({ audience: "selected",member_ids: [recipient.id],body: "Motivo privado de uma orientação." });
  expect((await context(recipient)).notices.map(row => row.id)).toContain(n.id);
  expect((await context(other)).notices).toHaveLength(0);
  expect((await as(null,() => db.query<{ data: unknown[] }>("select volei_public_notices() data"))).rows[0].data).toEqual([]);
  await expect(ack(other,n)).rejects.toThrow(/não está disponível/);
  await ack(recipient,n);
  const raw = (await db.query<{ print_at_game: boolean }>("select print_at_game from volei_notices where id=$1",[n.id])).rows[0];
  expect(raw.print_at_game).toBe(false);
  await confirm(recipient);
  expect((await db.query<{ blocked: boolean }>("select blocked from volei_members where id=$1",[recipient.id])).rows[0].blocked).toBe(false);
  expect((await as(helper,() => db.query("select * from volei_notice_recipients"))).rows).toHaveLength(0);
  await expect(as(null,() => db.query("select * from volei_notice_recipients"))).rejects.toThrow(/permission denied/);
});
it("re-evaluates individual targets and acknowledgment requirements atomically on edit",async () => {
  const first = await person(false); const second = await person(false);
  const n = await save({ audience: "selected",mode: "acknowledge",member_ids: [first.id] });
  await expect(confirm(first)).rejects.toThrow(/ciência/); await confirm(second);
  await ack(first,n);
  const updated = await save({ ...n,member_ids: [second.id] });
  expect((await context(first)).notices).toHaveLength(0);
  expect((await context(second)).issue).toMatch(/ciência/);
  await expect(ack(first,updated)).rejects.toThrow(/não está disponível/);
  await ack(second,updated); expect((await context(second)).issue).toBeNull();
  await expect(save({ audience: "selected",member_ids: [] })).rejects.toThrow(/Selecione/);
  await expect(save({ audience: "selected",member_ids: ["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"] })).rejects.toThrow(/destinatário/);
});
it("identifies guest recipients by personal token without granting sponsor or anonymous access",async () => {
  const sponsor = await person(false);
  const guest = (await db.query<{ id: string; profile_token: string }>("insert into volei_guests(event_id,member_id,name,status) values($1,$2,'Convidado teste','espera') returning id,profile_token",[event,sponsor.id])).rows[0];
  const direct = await save({ audience: "selected",guest_ids: [guest.id],body: "Solicite seu cadastro oficial no grupo." });
  const guests = await save({ audience: "guests" });
  const members = await save({ audience: "members" });
  const lookup = (token: string) => as(null,() => db.query<{ data: { notices: { id: string }[]; name: string } | null }>("select volei_guest_notice_context($1) data",[token]),true);
  expect((await lookup(guest.profile_token)).rows[0].data?.notices.map(row => row.id).sort()).toEqual([direct.id,guests.id].sort());
  expect((await context(sponsor)).notices.map(row => row.id)).toEqual([members.id]);
  expect((await lookup("f".repeat(64))).rows[0].data).toBeNull();
  await expect(as(null,() => db.query("select volei_guest_notice_context($1)",[guest.profile_token]))).rejects.toThrow(/permission denied/);
  await expect(save({ audience: "selected",guest_ids: [guest.id],mode: "acknowledge" })).rejects.toThrow(/informativos/);
  const choices = (await as(owner,() => db.query<{ data: { id: string; kind: string }[] }>("select volei_notice_recipient_options() data"))).rows[0].data;
  expect(choices.map(row => row.kind).sort()).toEqual(["guest","member"]);
  expect(JSON.stringify(choices)).not.toMatch(/profile_token|birth_date|phone/);
  await expect(as(helper,() => db.query("select volei_notice_recipient_options()"))).rejects.toThrow(/administrador principal/);
});
it("stores structured formatting with a derived body and rejects executable links and oversized trees",async () => {
  const document = { type: "doc",content: [{ type: "paragraph",content: [{ type: "text",text: "Solicitar cadastro",marks: [{ type: "bold" },{ type: "link",attrs: { href: "/volei/meu-cadastro" } }] }] }] };
  const n = await save({ audience: "all",body_document: document,body: "corpo adulterado" });
  const stored = (await db.query<{ body: string; body_document: unknown }>("select body,body_document from volei_notices where id=$1",[n.id])).rows[0];
  expect(stored.body).toBe("Solicitar cadastro"); expect(stored.body_document).toEqual(document);
  const malicious = structuredClone(document); malicious.content[0].content[0].marks[1].attrs!.href = "javascript:alert(1)";
  await expect(save({ body_document: malicious })).rejects.toThrow(/HTTPS/);
  await expect(save({ body_document: { type: "doc",content: [{ type: "script" }] } })).rejects.toThrow(/inválido/);
});
