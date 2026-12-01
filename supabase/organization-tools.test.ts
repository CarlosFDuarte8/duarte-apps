import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
const db = new PGlite();
const owner = "00000000-0000-4000-8000-000000000001";
const outsider = "00000000-0000-4000-8000-000000000002";
beforeAll(async () => {
  await db.exec(`create role anon;create role authenticated;create role service_role;
    create schema auth;create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    insert into auth.users values('${owner}'),('${outsider}');`);
  const dir = new URL("./migrations/", import.meta.url);
  for (const file of (await readdir(dir))
    .filter((name) => name.endsWith(".sql"))
    .sort())
    await db.exec(await readFile(new URL(file, dir), "utf8"));
  await db.query("insert into volei_admins values($1)", [owner]);
}, 60000);
beforeEach(async () => {
  await db.exec(
    `reset role;set request.jwt.claim.sub='${owner}';truncate volei_events,volei_members,volei_event_templates,volei_event_audit cascade;`,
  );
});
afterAll(() => db.close());
async function fixture() {
  const {
    rows: [person],
  } = await db.query<{ id: string }>(
    "insert into volei_members(name,membership_status,birth_date,device_secret_hash) values('Participante','approved','1990-01-01',$1) returning id",
    ["a".repeat(64)],
  );
  const {
    rows: [event],
  } = await db.query<{ id: string }>(
    "insert into volei_events(date,title) values((now() at time zone 'America/Sao_Paulo')::date,'Vôlei') returning id",
  );
  await db.query(
    "insert into volei_attendance(event_id,member_id,status) values($1,$2,'confirmado')",
    [event.id, person.id],
  );
  return { person, event };
}
it("registra alterações e preserva histórico de exclusão sem expor dados pessoais", async () => {
  const { person, event } = await fixture();
  await db.query(
    "update volei_events set allow_guests=false,notes='Informação interna' where id=$1",
    [event.id],
  );
  await db.query(
    "update volei_attendance set checked_in_at=now() where event_id=$1",
    [event.id],
  );
  const { rows } = await db.query<{
    actor_name: string;
    action: string;
    details: unknown;
    participant_name: string;
  }>("select * from volei_event_audit order by id");
  expect(
    rows.some(
      (row) =>
        row.action === "attendance.checkin" &&
        row.participant_name === "Participante",
    ),
  ).toBe(true);
  expect(rows.every((row) => row.actor_name === "Administrador")).toBe(true);
  expect(JSON.stringify(rows)).not.toContain("Informação interna");
  expect(JSON.stringify(rows)).not.toContain("1990-01-01");
  expect(JSON.stringify(rows)).not.toContain("a".repeat(64));
  await db.query("delete from volei_events where id=$1", [event.id]);
  expect(
    (
      await db.query(
        "select * from volei_event_audit where action='event.delete'",
      )
    ).rows,
  ).toHaveLength(1);
  expect(
    (await db.query("select * from volei_members where id=$1", [person.id]))
      .rows,
  ).toHaveLength(1);
});
it("permite modelos e leitura do histórico só ao administrador; registros não são editáveis", async () => {
  await fixture();
  await db.exec("set role authenticated");
  await db.exec(
    "insert into volei_event_templates(name,settings) values('Modelo','{}')",
  );
  expect(
    (await db.query("select * from volei_event_audit")).rows.length,
  ).toBeGreaterThan(0);
  await expect(db.exec("delete from volei_event_audit")).rejects.toThrow(
    /permission denied/,
  );
  await db.exec(`set request.jwt.claim.sub='${outsider}'`);
  expect(
    (await db.query("select * from volei_event_templates")).rows,
  ).toHaveLength(0);
  expect((await db.query("select * from volei_event_audit")).rows).toHaveLength(
    0,
  );
  await expect(
    db.exec(
      "insert into volei_event_templates(name,settings) values('Outro','{}')",
    ),
  ).rejects.toThrow(/row-level security/);
});
it("reconfirmação é idempotente, não cancela vagas e só abre no dia do encontro", async () => {
  const { event } = await fixture();
  await db.query("select volei_request_reconfirmation($1)", [event.id]);
  const first = (
    await db.query("select reconfirm_requested_at from volei_events")
  ).rows;
  await db.query("select volei_request_reconfirmation($1)", [event.id]);
  expect(
    (await db.query("select reconfirm_requested_at from volei_events")).rows,
  ).toEqual(first);
  expect((await db.query("select status from volei_attendance")).rows).toEqual([
    { status: "confirmado" },
  ]);
  await db.query("update volei_events set date=date+1 where id=$1", [event.id]);
  await expect(
    db.query("select volei_request_reconfirmation($1)", [event.id]),
  ).rejects.toThrow(/no dia do jogo/);
  await db.exec(`set request.jwt.claim.sub='${outsider}'`);
  await expect(
    db.query("select volei_request_reconfirmation($1)", [event.id]),
  ).rejects.toThrow(/Acesso restrito/);
});
it("respostas exigem sessão correta e vaga confirmada; ficam privadas e não liberam vagas", async () => {
  const { person, event } = await fixture();
  await db.query("select volei_request_reconfirmation($1)", [event.id]);
  await db.exec("set role service_role");
  await expect(
    db.query("select volei_save_own_event_response($1,$2,'21:00',true)", [
      event.id,
      "b".repeat(64),
    ]),
  ).rejects.toThrow(/navegador/);
  await db.query("select volei_save_own_event_response($1,$2,'21:00',true)", [
    event.id,
    "a".repeat(64),
  ]);
  await db.exec("reset role");
  const rows = (
    await db.query<{ departure_time: string; reconfirmed_at: unknown }>(
      "select departure_time,reconfirmed_at from volei_event_responses",
    )
  ).rows;
  expect(rows[0].departure_time).toBe("21:00:00");
  expect(rows[0].reconfirmed_at).toBeTruthy();
  expect(
    (await db.query("select status from volei_attendance")).rows[0],
  ).toEqual({ status: "confirmado" });
  await db.exec(
    `set request.jwt.claim.sub='${outsider}';set role authenticated`,
  );
  expect(
    (await db.query("select * from volei_event_responses")).rows,
  ).toHaveLength(0);
  await expect(
    db.query("select volei_save_own_event_response($1,$2,null,false)", [
      event.id,
      "a".repeat(64),
    ]),
  ).rejects.toThrow(/permission denied/);
  await db.exec(`reset role;set request.jwt.claim.sub='${owner}'`);
  await db.query(
    "update volei_attendance set status='nao_vai' where member_id=$1",
    [person.id],
  );
  expect(
    (await db.query("select * from volei_event_responses")).rows,
  ).toHaveLength(0);
  await expect(
    db.query("select volei_save_own_event_response($1,$2,'20:00',false)", [
      event.id,
      "a".repeat(64),
    ]),
  ).rejects.toThrow(/Confirme sua vaga/);
});
it("não aceita horários inválidos nem reconfirmação antes da solicitação", async () => {
  const { event } = await fixture();
  await expect(
    db.query("select volei_save_own_event_response($1,$2,'25:00',false)", [
      event.id,
      "a".repeat(64),
    ]),
  ).rejects.toThrow(/horário válido/);
  await expect(
    db.query("select volei_save_own_event_response($1,$2,null,true)", [
      event.id,
      "a".repeat(64),
    ]),
  ).rejects.toThrow(/ainda não foi solicitada/);
});
it("impede encerramento com cronômetro correndo, inclusive fora da interface", async () => {
  const { event } = await fixture();
  await db.query(
    `insert into volei_court_sessions(event_id,state) values($1,'{"live":{"startedAt":"2026-11-28T22:00:00Z"}}')`,
    [event.id],
  );
  await expect(
    db.query("update volei_events set presence_closed_at=now() where id=$1", [
      event.id,
    ]),
  ).rejects.toThrow(/Pause o cronômetro/);
  await db.query(
    `update volei_court_sessions set state='{"live":{"startedAt":null}}' where event_id=$1`,
    [event.id],
  );
  await db.query(
    "update volei_events set presence_closed_at=now() where id=$1",
    [event.id],
  );
});
