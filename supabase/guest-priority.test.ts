import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { emptyCourt } from "../src/lib/volei/court";

const db = new PGlite();
const admin = "00000000-0000-4000-8000-000000000001";
const outsider = "00000000-0000-4000-8000-000000000002";
const event = "00000000-0000-4000-8000-000000000100";
let repaired: { name: string; status: string; registered_at: string; confirmed: boolean }[];

beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    insert into auth.users values('${admin}'),('${outsider}');`);
  const directory = new URL("./migrations/", import.meta.url);
  for (const file of (await readdir(directory)).filter(name => name.endsWith(".sql")).sort()) {
    if (file === "202611180008_volei_member_priority_guests.sql") {
      await db.query("insert into volei_events(id,date) values($1,(now() at time zone 'America/Sao_Paulo')::date)", [event]);
      await db.exec(`insert into volei_members(name,membership_status) select 'Confirmed '||i,'approved' from generate_series(1,16) i;
        insert into volei_attendance(event_id,member_id,status) select '${event}',id,'confirmado' from volei_members;
        insert into volei_guests(event_id,member_id,name,status,registered_at) select '${event}',id,'Guest '||name,'confirmado','2026-01-01T10:00:00Z' from volei_members order by name limit 2;
        insert into volei_members(name,membership_status) values('Waiting 1','approved'),('Waiting 2','approved');
        insert into volei_attendance(event_id,member_id,status,registered_at) select '${event}',id,'espera','2026-01-01T11:00:00Z' from volei_members where name like 'Waiting%';`);
    }
    await db.exec(await readFile(new URL(file, directory), "utf8"));
  }
  repaired = (await db.query<typeof repaired[number]>(`select g.name,g.status,g.registered_at::text,g.confirmed_at is not null confirmed from volei_guests g
    union all select m.name,a.status,a.registered_at::text,a.confirmed_at is not null from volei_attendance a join volei_members m on m.id=a.member_id where m.name like 'Waiting%'`)).rows;
  await db.query("insert into volei_admins values($1)", [admin]);
}, 60000);
beforeEach(async () => {
  await db.exec("reset role; reset request.jwt.claim.sub; truncate volei_events,volei_members cascade;");
  await db.query("insert into volei_events(id,date,guests_open_at) values($1,(now() at time zone 'America/Sao_Paulo')::date,now()-interval '1 hour')", [event]);
});
afterAll(() => db.close());
async function member(name = "Sponsor", status = "confirmado", birth: string | null = "1995-01-01") {
  const person = (await db.query<{ id: string; token: string }>("insert into volei_members(name,membership_status,birth_date,participation_reviewed_at) values($1,'approved',$2,now()) returning id,token", [name,birth])).rows[0];
  await db.query("insert into volei_attendance(event_id,member_id,status) values($1,$2,$3)", [event,person.id,status]);
  return person;
}
async function guest(sponsor: string, name = "Guest") {
  return (await db.query<{ id: string }>("insert into volei_guests(event_id,member_id,name,status) values($1,$2,$3,'espera') returning id", [event,sponsor,name])).rows[0].id;
}
async function as(user: string | null, action: () => Promise<unknown>) {
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user ?? ""]);
  await db.exec(`set role ${user ? "authenticated" : "service_role"}`);
  try { return await action(); } finally { await db.exec("reset role; reset request.jwt.claim.sub;"); }
}
const release = (id: string) => as(admin, () => db.query("select volei_admin_release_guest($1,$2)", [event,id]));
const status = async (id: string) => (await db.query<{ status: string }>("select status from volei_guests where id=$1", [id])).rows[0].status;
async function departure(id: string) {
  const state = emptyCourt(3);
  state.arrivals.push({ key: `m:${id}`, name: "Departed member", order: 1, lastEntered: 0, arrivedAt: new Date().toISOString(), departedAt: new Date().toISOString() });
  await as(admin, () => db.query("select volei_save_court($1,0,$2::jsonb)", [event,JSON.stringify(state)]));
}

it("desativar convidados impede novas inclusões públicas, administrativas e diretas", async () => {
  const sponsor = await member();
  await db.query("update volei_events set allow_guests=false where id=$1", [event]);
  await expect(as(admin, () => db.query("select volei_admin_add_guest($1,$2,'Novo convidado')", [event,sponsor.id]))).rejects.toThrow(/não autoriza convidados/);
  await expect(as(null, () => db.query("select volei_respond($1,$2,'confirmado',$3,'Convidado público')", [event,sponsor.id,sponsor.token]))).rejects.toThrow(/não autoriza convidados/);
  await expect(guest(sponsor.id)).rejects.toThrow(/não autoriza convidados/);
  expect((await db.query("select * from volei_guests")).rows).toHaveLength(0);
  expect((await db.query<{ status: string }>("select status from volei_attendance where member_id=$1", [sponsor.id])).rows[0].status).toBe("confirmado");
});

it("convidados desativados não podem ser liberados, mas podem ser cancelados", async () => {
  const sponsor = await member(); const id = await guest(sponsor.id);
  await departure(sponsor.id);
  await db.query("update volei_events set allow_guests=false where id=$1", [event]);
  await expect(release(id)).rejects.toThrow(/não autoriza convidados/);
  await expect(db.query("update volei_guests set status='confirmado' where id=$1", [id])).rejects.toThrow(/não autoriza convidados/);
  expect(await status(id)).toBe("espera");
  await as(admin, () => db.query("select volei_admin_cancel_registration($1,$2,$3)", [event,sponsor.id,id]));
  expect(await status(id)).toBe("nao_vai");
  await expect(db.query("update volei_guests set status='espera' where id=$1", [id])).rejects.toThrow(/não autoriza convidados/);
});

it("reativar convidados mantém as condições da quadra e não libera ninguém automaticamente", async () => {
  const sponsor = await member(); const id = await guest(sponsor.id);
  await db.query("update volei_events set allow_guests=false where id=$1", [event]);
  await db.query("update volei_events set allow_guests=true where id=$1", [event]);
  expect(await status(id)).toBe("espera");
  await expect(release(id)).rejects.toThrow(/saída de um membro/);
  await departure(sponsor.id); await release(id);
  expect(await status(id)).toBe("confirmado");
  await db.query("update volei_events set allow_guests=false where id=$1", [event]);
  expect(await status(id)).toBe("confirmado");
  await db.query("update volei_guests set name='Nome corrigido' where id=$1", [id]);
  expect(await status(id)).toBe("confirmado");
});

it("repairs premature guests and promotes the existing members without rewriting signup order", () => {
  expect(repaired.filter(row => row.name.startsWith("Guest"))).toHaveLength(2);
  expect(repaired.filter(row => row.name.startsWith("Guest")).every(row => row.status === "espera" && !row.confirmed && row.registered_at.startsWith("2026-01-01 10:00"))).toBe(true);
  expect(repaired.filter(row => row.name.startsWith("Waiting")).every(row => row.status === "confirmado" && row.confirmed && row.registered_at.startsWith("2026-01-01 11:00"))).toBe(true);
});
it("admin inclusion, new members and public refresh never automatically promote guests, even after their time", async () => {
  const sponsor = await member();
  await as(admin, () => db.query("select volei_admin_add_guest($1,$2,'Guest')", [event,sponsor.id]));
  const id = (await db.query<{ id: string }>("select id from volei_guests")).rows[0].id;
  const newcomer = await member("New member", "espera");
  await as(admin, () => db.query("select volei_respond($1,$2,'confirmado')", [event,newcomer.id]));
  await as(null, () => db.query("select volei_fill_slots($1)", [event]));
  expect(await status(id)).toBe("espera");
  expect((await db.query<{ status: string }>("select status from volei_attendance where member_id=$1", [newcomer.id])).rows[0].status).toBe("confirmado");
});
it("requires an actual departure even when there are spare registration places", async () => {
  const sponsor = await member(); const id = await guest(sponsor.id);
  await expect(release(id)).rejects.toThrow(/saída de um membro/);
  expect(await status(id)).toBe("espera");
});
it("honors the configured time even after a departure", async () => {
  const sponsor = await member(); const id = await guest(sponsor.id); await departure(sponsor.id);
  await db.query("update volei_events set guests_open_at=now()+interval '1 hour' where id=$1", [event]);
  await expect(release(id)).rejects.toThrow(/horário de liberação/);
});
it("a waiting member, including one added by admin without a birthday, has priority", async () => {
  const sponsor = await member(); const id = await guest(sponsor.id); await departure(sponsor.id);
  await member("Waiting member", "espera", null);
  await expect(release(id)).rejects.toThrow(/membros têm prioridade/);
  expect(await status(id)).toBe("espera");
});
it("allows one guest per departed member only through the admin release, preserving idempotency", async () => {
  const sponsor = await member(); const other = await member("Other sponsor");
  const first = await guest(sponsor.id); const second = await guest(other.id,"Second guest");
  await departure(sponsor.id); await release(first); await release(first);
  expect(await status(first)).toBe("confirmado");
  await expect(release(second)).rejects.toThrow(/saída de um membro/);
  expect(await status(second)).toBe("espera");
});
it("the repair preserves guests in games already started and historical/finalized attendance", async () => {
  const sponsor = await member(); const id = await guest(sponsor.id);
  await departure(sponsor.id); await release(id);
  const sql = await readFile(new URL("./migrations/202611180008_volei_member_priority_guests.sql", import.meta.url), "utf8");
  const repair = sql.match(/do \$\$[\s\S]*?end \$\$;/)![0];
  const before = (await db.query("select status,registered_at,confirmed_at,profile_token from volei_guests where id=$1", [id])).rows[0];
  await db.exec(repair);
  expect((await db.query("select status,registered_at,confirmed_at,profile_token from volei_guests where id=$1", [id])).rows[0]).toEqual(before);
  await db.query("update volei_events set date=date-1,presence_closed_at=now() where id=$1", [event]);
  await db.exec(repair);
  expect((await db.query("select status,registered_at,confirmed_at,profile_token from volei_guests where id=$1", [id])).rows[0]).toEqual(before);
});
it("does not award a departure place already taken by a member to a guest", async () => {
  const sponsor = await member(); const id = await guest(sponsor.id);
  for (let i=0;i<17;i++) await member(`Confirmed ${i}`);
  await departure(sponsor.id); const replacement = await member("Replacement", "espera");
  await as(admin, () => db.query("select volei_respond($1,$2,'confirmado')", [event,replacement.id]));
  await expect(release(id)).rejects.toThrow(/Não há vaga livre/);
});
it("denies anonymous and non-admin releases and direct premature confirmation writes", async () => {
  const sponsor = await member(); const id = await guest(sponsor.id);
  await db.exec("set role anon");
  await expect(db.query("select volei_admin_release_guest($1,$2)", [event,id])).rejects.toThrow(/permission denied/);
  await db.exec("reset role");
  await expect(as(outsider, () => db.query("select volei_admin_release_guest($1,$2)", [event,id]))).rejects.toThrow(/Acesso restrito/);
  await expect(db.query("update volei_guests set status='confirmado' where id=$1", [id])).rejects.toThrow(/administrador/);
  await expect(as(admin, () => db.query("update volei_guests set status='confirmado' where id=$1", [id]))).rejects.toThrow();
  expect(await status(id)).toBe("espera");
});
it("blocks cancelled, blocked and finalized guests, and future games", async () => {
  const sponsor = await member(); const id = await guest(sponsor.id); await departure(sponsor.id);
  await db.query("update volei_events set date=date+1 where id=$1", [event]);
  await expect(release(id)).rejects.toThrow(/dia do jogo/);
  await db.query("update volei_events set date=date-1,presence_closed_at=now() where id=$1", [event]);
  await expect(release(id)).rejects.toThrow(/concluída/);
  await db.query("update volei_events set presence_closed_at=null where id=$1", [event]);
  await db.query("update volei_members set blocked=true where id=$1", [sponsor.id]);
  await expect(release(id)).rejects.toThrow(/indisponível/);
  await db.query("update volei_members set blocked=false where id=$1", [sponsor.id]);
  await db.query("update volei_guests set status='nao_vai' where id=$1", [id]);
  await expect(release(id)).rejects.toThrow(/não está inscrito/);
});
