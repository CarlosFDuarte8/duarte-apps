import { afterAll,beforeAll,beforeEach,expect,it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile,readdir } from "node:fs/promises";

const db = new PGlite();
const owner = "00000000-0000-4000-8000-000000000001";
const outsider = "00000000-0000-4000-8000-000000000002";
const event = "00000000-0000-4000-8000-000000000100";
let sponsor: string;
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    insert into auth.users values('${owner}'),('${outsider}');`);
  const directory = new URL("./migrations/",import.meta.url);
  for (const file of (await readdir(directory)).filter(name => name.endsWith(".sql")).sort()) await db.exec(await readFile(new URL(file,directory),"utf8"));
  await db.query("insert into volei_admins values($1)",[owner]);
},60000);
beforeEach(async () => {
  await db.exec("reset role; reset request.jwt.claim.sub; truncate volei_events,volei_members cascade; delete from volei_guest_blocks;");
  await db.query("insert into volei_events(id,date) values($1,(now() at time zone 'America/Sao_Paulo')::date)",[event]);
  sponsor = (await db.query<{ id: string }>("insert into volei_members(name,membership_status,device_secret_hash) values('Patrocinador','approved',$1) returning id",["a".repeat(64)])).rows[0].id;
});
afterAll(() => db.close());
async function guest(name="João de Sá",phone: string | null="+5561999991234",eventId=event,sponsorId=sponsor) {
  return (await db.query<{ id: string }>("insert into volei_guests(event_id,member_id,name,phone,birth_date,skill_level,emergency_name,emergency_phone,emergency_relationship) values($1,$2,$3,$4,'1995-01-01',4,'Maria','+5561999994321','Mãe') returning id",[eventId,sponsorId,name,phone])).rows[0].id;
}
async function member(name="João de Sá",phone: string | null=null) {
  return (await db.query<{ id: string }>("insert into volei_members(name,phone,membership_status) values($1,$2,'approved') returning id",[name,phone])).rows[0].id;
}
async function as(user: string,action: () => Promise<unknown>) {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[user]); await db.exec("set role authenticated");
  try { return await action(); } finally { await db.exec("reset role; reset request.jwt.claim.sub;"); }
}
async function convert(id: string,target: string | null=null,change: { name?: string; phone?: string; birth?: string; photo?: string }={}) {
  let value: { memberId: string; photoPath: string | null } | undefined;
  await as(owner,async () => { value=(await db.query<{ result: typeof value }>("select volei_link_guest_member($1,$2,$3,$4,$5,$6) result",[id,target,change.name ?? "João de Sá",change.phone ?? "+5561999991234",change.birth ?? "1995-01-01",change.photo ?? null])).rows[0].result; });
  return value!;
}

it("promotes without changing queues, reserving places or granting a device session",async () => {
  const id=await guest(); const before=(await db.query("select * from volei_guests where id=$1",[id])).rows[0];
  const result=await convert(id,null,{ photo: "members/guest-promotions/copy.webp" });
  const m=(await db.query("select * from volei_members where id=$1",[result.memberId])).rows[0];
  expect(m).toMatchObject({ name: "João de Sá",phone: "+5561999991234",birth_date: expect.any(Date),membership_status: "approved",is_active: true,is_core: false,skill_level: 4,photo_path: "members/guest-promotions/copy.webp",emergency_name: "Maria",device_secret_hash: null,participation_reviewed_at: null });
  expect((await db.query("select * from volei_guests where id=$1",[id])).rows[0]).toEqual(before);
  expect((await db.query("select * from volei_attendance where member_id=$1",[result.memberId])).rows).toEqual([]);
  expect((await db.query("select member_id,created_by from volei_guest_member_links where guest_id=$1",[id])).rows).toEqual([{ member_id: result.memberId,created_by: owner }]);
});
it("keeps existing member data, approved class, contact, photo and level when merging",async () => {
  const id=await guest(); const target=await member("João de Sá","+5561999999876");
  await db.query("update volei_members set birth_date='1990-01-01',skill_level=2,photo_path='members/original.webp',student_weekdays=array[2]::smallint[],student_class_time='18:00',emergency_name='Ana',emergency_phone='+5561999995678',emergency_relationship='Irmã' where id=$1",[target]);
  const before=(await db.query("select * from volei_members where id=$1",[target])).rows[0];
  expect((await convert(id,target,{ photo: "members/unused.webp" })).memberId).toBe(target);
  expect((await db.query("select * from volei_members where id=$1",[target])).rows[0]).toEqual(before);
});
it("fills empty fields on an existing member and does not invent validated classes",async () => {
  const id=await guest(); const target=await member(); await convert(id,target);
  expect((await db.query("select phone,skill_level,emergency_name,student_class_time,requested_student_weekdays from volei_members where id=$1",[target])).rows[0]).toMatchObject({ phone: "+5561999991234",skill_level: 4,emergency_name: "Maria",student_class_time: null,requested_student_weekdays: null });
});
it("links same-name and same-phone history, preserving finalized attendance and sponsors",async () => {
  const id=await guest();
  const past=(await db.query<{ id: string }>("insert into volei_events(date) values(current_date-30) returning id")).rows[0].id;
  const previous=await guest("JOAO DE SA","+5561999991234",past);
  await db.query("update volei_guests set status='ausente' where id=$1",[previous]);
  await db.query("update volei_events set presence_closed_at=now() where id=$1",[past]);
  const before=(await db.query("select * from volei_guests order by id")).rows;
  const result=await convert(id);
  expect((await db.query("select * from volei_guests order by id")).rows).toEqual(before);
  expect((await db.query<{ guest_id: string }>("select guest_id from volei_guest_member_links where member_id=$1 order by guest_id",[result.memberId])).rows.map(row=>row.guest_id).sort()).toEqual([id,previous].sort());
});
it("is idempotent and refuses silently moving an already linked guest to another person",async () => {
  const id=await guest(); const result=await convert(id); expect(await convert(id)).toEqual(result);
  const other=await member("Outra Pessoa");
  await expect(convert(id,other)).rejects.toThrow(/vinculado a outro membro/);
  expect((await db.query("select id from volei_members where name='João de Sá'")).rows).toHaveLength(1);
});
it("requires admin ownership even for helpers and protects private link rows with RLS",async () => {
  const id=await guest();
  await expect(as(outsider,()=>db.query("select volei_link_guest_member($1,null,'João de Sá','+5561999991234','1995-01-01')",[id]))).rejects.toThrow(/restrito/);
  await convert(id);
  await as(outsider,async()=>expect((await db.query("select * from volei_guest_member_links")).rows).toHaveLength(0));
});
it("rejects missing birth, minors under 14 and duplicate members without partial links",async () => {
  const id=await guest();
  await expect(as(owner,()=>db.query("select volei_link_guest_member($1,null,'João de Sá','+5561999991234',null)",[id]))).rejects.toThrow(/14 anos/);
  await expect(convert(id,null,{ birth: new Date().toISOString().slice(0,10) })).rejects.toThrow(/14 anos/);
  await member(); await expect(convert(id)).rejects.toThrow(/Mesclar/);
  expect((await db.query("select * from volei_guest_member_links")).rows).toHaveLength(0);
});
it("does not bypass guest blocks or another member's phone identity",async () => {
  const id=await guest(); await db.query("insert into volei_guest_blocks(phone,reason) values('+5561999991234','Bloqueio')");
  await expect(convert(id)).rejects.toThrow(/bloqueio/); await db.exec("delete from volei_guest_blocks");
  const target=await member(); await member("Outra Pessoa","+5561999991234");
  await expect(convert(id,target)).rejects.toThrow(/pertence a outro/);
});
it("detects case/accent/spacing duplicates and phone duplicates on direct invite writes",async () => {
  const target=await member("João de Sá","+5561999991234");
  for (const name of ["joao de sa","  JOÃO   DE SÁ "]) await expect(guest(name,"+5561999994444")).rejects.toThrow(/Já existe um cadastro de membro: João de Sá/);
  await expect(guest("Nome Diferente")).rejects.toThrow(/João de Sá/);
  expect((await db.query("select id from volei_members where id=$1",[target])).rows).toHaveLength(1);
});
it("the authenticated lookup returns only names and denies anonymous access or invalid secrets",async () => {
  await member("João de Sá","+5561999991234");
  await db.exec("set role service_role");
  try {
    expect((await db.query("select * from volei_guest_member_names($1,' JOAO  DE SA ')",["a".repeat(64)])).rows).toEqual([{ name: "João de Sá" }]);
    await expect(db.query("select * from volei_guest_member_names(null,'João de Sá')")).rejects.toThrow(/Acesso/);
  } finally { await db.exec("reset role"); }
  await db.exec("set role anon");
  try { await expect(db.query("select * from volei_guest_member_names($1,'João de Sá')",["a".repeat(64)])).rejects.toThrow(/permission denied/); } finally { await db.exec("reset role"); }
});
it("recognizes a verified guest alias after merging into a differently named member",async()=>{
  const id=await guest("João de Sá"); const target=await member("João Carlos de Sá"); await convert(id,target);
  await expect(guest("joao de sa","+5561999994444")).rejects.toThrow(/João Carlos de Sá/);
  await db.exec("set role service_role");
  try { expect((await db.query("select * from volei_guest_member_names($1,'joao de sa')",["a".repeat(64)])).rows).toEqual([{ name: "João Carlos de Sá" }]); } finally { await db.exec("reset role"); }
});
it("requires resolving a duplicated live signup before merging and never silently cancels either entry",async()=>{
  const id=await guest(); const target=await member();
  await db.query("insert into volei_attendance(event_id,member_id,status) values($1,$2,'espera')",[event,target]);
  await expect(convert(id,target)).rejects.toThrow(/inscrição duplicada/);
  expect((await db.query("select * from volei_guest_member_links")).rows).toHaveLength(0);
  expect((await db.query<{ status: string }>("select status from volei_guests where id=$1",[id])).rows[0].status).toBe("espera");
});
it("prevents the converted guest signing up a second time as member in the same game",async()=>{
  const id=await guest(); const result=await convert(id);
  await expect(db.query("insert into volei_attendance(event_id,member_id,status) values($1,$2,'espera')",[event,result.memberId])).rejects.toThrow(/já está inscrito como convidado/);
  await as(owner,()=>db.query("select volei_admin_cancel_registration($1,$2,$3)",[event,sponsor,id]));
  await db.query("insert into volei_attendance(event_id,member_id,status) values($1,$2,'espera')",[event,result.memberId]);
  expect((await db.query("select member_id from volei_attendance where member_id=$1",[result.memberId])).rows).toHaveLength(1);
});
