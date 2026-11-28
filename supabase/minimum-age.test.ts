import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";

const db = new PGlite();
const event = "00000000-0000-4000-8000-000000000100";
const admin = "00000000-0000-4000-8000-000000000001";
const secret = "a".repeat(64), token = "b".repeat(64);
let upgradeSnapshot: { birth_preserved: boolean; needs_review: boolean; status: string };
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    insert into auth.users values('${admin}');
    create table volei_court_sessions(event_id uuid,state jsonb);`);
  for (const file of [
    "202609140001_escalas.sql", "202610240001_volei.sql",
    "202610270001_volei_registration.sql", "202610280001_volei_phone.sql",
    "202610280002_volei_frequency.sql", "202610280003_volei_membership_reservations.sql",
    "202610280004_volei_core_confirmations.sql", "202610280005_volei_international_phone.sql",
    "202610280006_volei_profiles.sql", "202610280008_volei_levels_capacity_emergency.sql",
    "202610290001_volei_admin_guest_slots.sql",
    "202611110001_volei_students.sql", "202611110002_volei_confirmation_time.sql",
    "202611170002_volei_birth_dates.sql", "202611170003_volei_admin_late_attendance.sql",
    "202611180003_volei_participation_profiles.sql",
    "202611180004_volei_registration_windows.sql",
    "202611180005_volei_minimum_age.sql",
    "202611180006_volei_signup_without_event.sql",
    "202611180007_volei_registration_photo.sql",
  ]) {
    if (file === "202611180005_volei_minimum_age.sql") {
      await db.query("insert into volei_events(id,date) values($1,'2099-01-06')",[event]);
      await db.query(`insert into volei_members(name,birth_date,participation_reviewed_at)
        values('Old incorrect date',(now() at time zone 'America/Sao_Paulo')::date,now())`);
      await db.query("insert into volei_attendance(event_id,member_id,status) select $1,id,'confirmado' from volei_members",[event]);
    }
    await db.exec(await readFile(new URL(`./migrations/${file}`, import.meta.url), "utf8"));
  }
  upgradeSnapshot = (await db.query<typeof upgradeSnapshot>(`select birth_date=(now() at time zone 'America/Sao_Paulo')::date as birth_preserved,
    participation_reviewed_at is null as needs_review,status from volei_members m join volei_attendance a on a.member_id=m.id`)).rows[0];
  await db.exec(`insert into volei_admins values('${admin}');`);
}, 60000);

beforeEach(async () => {
  await db.exec("reset role; reset request.jwt.claim.sub; truncate volei_members,volei_events cascade;");
  await db.query("insert into volei_events(id,date,registration_deadline) values($1,(now() at time zone 'America/Sao_Paulo')::date,now()+interval '1 day')",[event]);
});
afterAll(() => db.close());
const rule = /14 anos completos/;
const insertMember = async (birthSql: string) => (await db.query<{ id: string }>(
  `insert into volei_members(name,phone,device_secret_hash,token,membership_status,birth_date,participation_reviewed_at)
   values('Participante','+5561999991234',$1,$2,'approved',${birthSql},now()) returning id`, [secret,token])).rows[0].id;
const birthday = "((now() at time zone 'America/Sao_Paulo')::date-interval '14 years')::date";

it('flags old dates for review without inventing a birth year or cancelling history', () => {
  expect(upgradeSnapshot).toEqual({ birth_preserved:true, needs_review:true, status:'confirmado' });
});

it("rejects a recent birth year and tomorrow's birthday before creating any registration", async () => {
  for (const birthSql of ["(now() at time zone 'America/Sao_Paulo')::date",`${birthday}+1`]) {
    await expect(db.query(`select volei_register_participation_profile($1,'Novo','+5561999991234',$2,${birthSql},'{}',null)`,[event,secret])).rejects.toThrow(rule);
    expect((await db.query('select * from volei_members')).rows).toHaveLength(0);
    expect((await db.query('select * from volei_attendance')).rows).toHaveLength(0);
  }
});
it('accepts exactly 14 today while preserving pending membership approval', async () => {
  await db.query(`select volei_register_participation_profile($1,'Novo','+5561999991234',$2,${birthday},'{}',null)`,[event,secret]);
  expect((await db.query('select membership_status from volei_members')).rows[0]).toEqual({ membership_status:'pending' });
});
it('protects direct member and guest birth-date edits, including administrator writes', async () => {
  const id=await insertMember(birthday);
  await db.exec(`set request.jwt.claim.sub='${admin}'`);
  await expect(db.query(`update volei_members set birth_date=${birthday}+1 where id=$1`,[id])).rejects.toThrow(rule);
  await expect(db.query(`insert into volei_guests(event_id,member_id,name,birth_date) values($1,$2,'Convidado',${birthday}+1)`,[event,id])).rejects.toThrow(rule);
  await db.query(`insert into volei_guests(event_id,member_id,name,birth_date) values($1,$2,'Convidado',${birthday})`,[event,id]);
});
async function legacyInvalid(status='espera') {
  // Simulate data that predates the new migration, never a public bypass.
  await db.exec('alter table volei_members disable trigger volei_members_minimum_age');
  const id=await insertMember(`${birthday}+1`);
  await db.exec('alter table volei_members enable trigger volei_members_minimum_age; alter table volei_attendance disable trigger volei_attendance_minimum_age');
  await db.query('insert into volei_attendance(event_id,member_id,status) values($1,$2,$3)',[event,id,status]);
  await db.exec('alter table volei_attendance enable trigger volei_attendance_minimum_age');
  return id;
}
it('blocks public, legacy and administrative confirmations until an old incorrect date is corrected', async () => {
  const id=await legacyInvalid();
  await expect(db.query("select volei_respond($1,$2,'confirmado',$3)",[event,id,token])).rejects.toThrow(rule);
  await expect(db.query("select volei_phone_manage_profile($1,$2,'join')",[event,secret])).rejects.toThrow(rule);
  await expect(db.query(`select volei_review_and_join($1,$2,null,${birthday}+1,'{}',null)`,[event,secret])).rejects.toThrow(rule);
  await expect(db.query("update volei_attendance set status='confirmado' where member_id=$1",[id])).rejects.toThrow(rule);
  await db.exec(`set request.jwt.claim.sub='${admin}'; update volei_events set closed=true,registration_deadline=now()-interval '1 hour'`);
  await expect(db.query("select volei_respond($1,$2,'confirmado')",[event,id])).rejects.toThrow(rule);
  await db.query(`update volei_members set birth_date=${birthday} where id=$1`,[id]);
  await db.query("select volei_respond($1,$2,'confirmado')",[event,id]);
  expect((await db.query('select status from volei_attendance')).rows[0]).toEqual({ status:'confirmado' });
});
it('keeps cancellation and roll call available for old dates without deleting history', async () => {
  const id=await legacyInvalid('confirmado');
  await db.query('update volei_attendance set checked_in_at=now() where member_id=$1',[id]);
  await db.query("select volei_respond($1,$2,'limpar',$3)",[event,id,token]);
  expect((await db.query('select status from volei_attendance')).rows[0]).toEqual({ status:'nao_vai' });
});
it('skips an invalid old waiter without blocking the next eligible person in either queue', async () => {
  await legacyInvalid();
  const valid=(await db.query<{id:string}>("insert into volei_members(name,membership_status,birth_date,participation_reviewed_at) values('Adulto','approved','1995-01-01',now()) returning id")).rows[0].id;
  await db.query("insert into volei_attendance(event_id,member_id,status) values($1,$2,'espera')",[event,valid]);
  await db.query('select volei_fill_slots($1)',[event]);
  expect((await db.query('select status from volei_attendance where member_id=$1',[valid])).rows[0]).toEqual({ status:'confirmado' });
  await db.query("update volei_attendance set status='espera' where member_id=$1",[valid]);
  await db.query('select volei_admin_fill_slots($1)',[event]);
  expect((await db.query('select status from volei_attendance where member_id=$1',[valid])).rows[0]).toEqual({ status:'confirmado' });
  expect((await db.query("select count(*)::int count from volei_attendance where status='espera'")).rows[0]).toEqual({ count:1 });
});
it('uses calendar birthdays, including February 29, and keeps the helper private', async () => {
  const eligible=async (birth:string,on:string)=>(await db.query<{ok:boolean}>('select volei_has_minimum_age($1::date,$2::date) ok',[birth,on])).rows[0].ok;
  expect(await eligible('2012-11-18','2026-11-18')).toBe(true);
  expect(await eligible('2012-11-19','2026-11-18')).toBe(false);
  expect(await eligible('2012-02-29','2026-02-28')).toBe(false);
  expect(await eligible('2012-02-29','2026-03-01')).toBe(true);
  for (const role of ['anon','authenticated','service_role']) {
    await db.exec(`set role ${role}`);
    await expect(eligible('2012-11-18','2026-11-18')).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
  }
});
