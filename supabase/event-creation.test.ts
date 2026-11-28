import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";

const db = new PGlite();
const admin = "00000000-0000-4000-8000-000000000001";
const outsider = "00000000-0000-4000-8000-000000000002";
beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public,auth to anon,authenticated,service_role;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    insert into auth.users values('${admin}'),('${outsider}');`);
  const directory = new URL("./migrations/", import.meta.url);
  for (const file of (await readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort())
    await db.exec(await readFile(new URL(file, directory), "utf8"));
  await db.query("insert into volei_admins values($1)", [admin]);
}, 60000);
beforeEach(async () => {
  await db.exec(
    "reset role; reset request.jwt.claim.sub; truncate volei_events,volei_members cascade;",
  );
});
afterAll(() => db.close());

async function person(name: string, years = 25) {
  return (
    await db.query<{ id: string; token: string }>(
      `insert into volei_members(name,membership_status,birth_date,participation_reviewed_at)
    values($1,'approved',((now() at time zone 'America/Sao_Paulo')::date-($2||' years')::interval)::date,now()) returning id,token`,
      [name, String(years)],
    )
  ).rows[0];
}
async function owner() {
  await db.exec(`set request.jwt.claim.sub='${admin}';`);
}
async function create(
  dates: string[],
  members: string[],
  allow = false,
  teams = 3,
) {
  return db.query<{
    result: { created: number; skipped: number; confirmed: number };
  }>(
    "select volei_create_events($1::date[],'Vôlei','19:00','COP','','18:00',$2,$3,$4::uuid[]) result",
    [dates, teams, allow, members],
  );
}
async function today() {
  return (
    await db.query<{ date: string }>(
      "select to_char((now() at time zone 'America/Sao_Paulo')::date,'YYYY-MM-DD') date",
    )
  ).rows[0].date;
}

it("salva a autorização de convidados na criação sem alterar o encontro ao repetir a data", async () => {
  const a = await person("Membro"); await owner();
  const date = await today();
  await db.query("select volei_create_events(array[$1::date],'Vôlei','19:00','COP','','18:00',3,false,array[$2::uuid],false)", [date,a.id]);
  expect((await db.query<{ allow_guests: boolean }>("select allow_guests from volei_events")).rows[0].allow_guests).toBe(false);
  await create([date], [], true);
  expect((await db.query<{ allow_guests: boolean }>("select allow_guests from volei_events")).rows[0].allow_guests).toBe(false);
  expect((await db.query<{ status: string }>("select status from volei_attendance")).rows[0].status).toBe("confirmado");
});

it("cria vários dias com membros escolhidos confirmados e preserva datas existentes e repetições", async () => {
  const a = await person("Ana");
  const b = await person("Bruno");
  await owner();
  const dates = [await today(), "2099-01-06"];
  await db.exec("set role authenticated");
  expect((await create(dates, [a.id, b.id, a.id])).rows[0].result).toEqual({
    created: 2,
    skipped: 0,
    confirmed: 4,
  });
  await db.exec("reset role");
  expect(
    (await db.query("select allow_minors from volei_events")).rows,
  ).toEqual([{ allow_minors: false }, { allow_minors: false }]);
  expect((await db.query("select status from volei_attendance")).rows).toEqual(
    Array(4).fill({ status: "confirmado" }),
  );
  expect((await create(dates, [], true)).rows[0].result).toEqual({
    created: 0,
    skipped: 2,
    confirmed: 0,
  });
  expect(
    (
      await db.query<{ count: number }>(
        "select count(*)::int count from volei_attendance",
      )
    ).rows[0].count,
  ).toBe(4);
  expect(
    (
      await db.query<{ unchanged: boolean }>(
        "select bool_and(not allow_minors) unchanged from volei_events",
      )
    ).rows[0].unchanged,
  ).toBe(true);
});

it("recusa menor sem autorização e reverte todos os novos dias e confirmações", async () => {
  const minor = await person("Menor", 16);
  await owner();
  // An invalid selection must leave neither a new event nor partial confirmations.
  await expect(
    create(["2099-01-06", await today()], [minor.id]),
  ).rejects.toThrow(/não autoriza confirmações de menores/);
  expect((await db.query("select * from volei_events")).rows).toHaveLength(0);
  expect((await db.query("select * from volei_attendance")).rows).toHaveLength(
    0,
  );
  expect(
    (await create([await today()], [minor.id], true)).rows[0].result.confirmed,
  ).toBe(1);
});

it("exige nascimento quando menores não são autorizados e respeita os 18 anos completos no dia", async () => {
  const person18 = await person("Adulto", 18);
  const missing = (
    await db.query<{ id: string }>(
      "insert into volei_members(name,membership_status) values('Sem nascimento','approved') returning id",
    )
  ).rows[0];
  await owner();
  await expect(create([await today()], [missing.id])).rejects.toThrow(
    /Informe a data de nascimento/,
  );
  expect(
    (await create([await today()], [person18.id])).rows[0].result.confirmed,
  ).toBe(1);
});

it("limita a seleção à capacidade e reverte inclusão de membro bloqueado", async () => {
  const a = await person("Pessoa");
  await db.query("update volei_members set blocked=true where id=$1", [a.id]);
  await owner();
  await expect(create([await today()], [a.id])).rejects.toThrow(/indisponível/);
  const ids = Array.from(
    { length: 19 },
    (_, i) => `00000000-0000-4000-8000-${String(i + 100).padStart(12, "0")}`,
  );
  await expect(create([await today()], ids)).rejects.toThrow(
    /excede a capacidade/,
  );
  expect((await db.query("select * from volei_events")).rows).toHaveLength(0);
});

it("protege as entradas públicas e diretas e preserva o cancelamento de quem já estava confirmado", async () => {
  const minor = await person("Menor", 16);
  const adult = await person("Adulto");
  await owner();
  await create([await today()], [minor.id], true);
  const game = (await db.query<{ id: string }>("select id from volei_events"))
    .rows[0].id;
  await db.query("update volei_events set allow_minors=false where id=$1", [
    game,
  ]);
  await db.exec("reset role; reset request.jwt.claim.sub;");
  await db.query("select volei_respond($1,$2,'nao_vai',$3)", [
    game,
    minor.id,
    minor.token,
  ]);
  await expect(
    db.query("select volei_respond($1,$2,'confirmado',$3)", [
      game,
      minor.id,
      minor.token,
    ]),
  ).rejects.toThrow(/não autoriza confirmações de menores/);
  await expect(
    db.query(
      "update volei_attendance set status='espera' where event_id=$1 and member_id=$2",
      [game, minor.id],
    ),
  ).rejects.toThrow(/não autoriza confirmações de menores/);
  await db.query(
    "insert into volei_attendance(event_id,member_id,status) values($1,$2,'espera')",
    [game, adult.id],
  );
  await owner();
  await db.query("select volei_respond($1,$2,'confirmado')", [game, adult.id]);
  expect(
    (
      await db.query<{ status: string }>(
        "select status from volei_attendance where member_id=$1",
        [adult.id],
      )
    ).rows[0].status,
  ).toBe("confirmado");
});

it("uma espera de menor antiga não bloqueia a promoção de adultos após desabilitar menores", async () => {
  const minor = await person("Menor", 16);
  const adult = await person("Adulto");
  await owner();
  await create([await today()], [], true);
  const game = (await db.query<{ id: string }>("select id from volei_events"))
    .rows[0].id;
  await db.query(
    "insert into volei_attendance(event_id,member_id,status) values($1,$2,'espera'),($1,$3,'espera')",
    [game, minor.id, adult.id],
  );
  await db.query("update volei_events set allow_minors=false where id=$1", [
    game,
  ]);
  await db.query("select volei_admin_fill_slots($1)", [game]);
  expect(
    (
      await db.query<{ status: string }>(
        "select status from volei_attendance where member_id=$1",
        [minor.id],
      )
    ).rows[0].status,
  ).toBe("espera");
  expect(
    (
      await db.query<{ status: string }>(
        "select status from volei_attendance where member_id=$1",
        [adult.id],
      )
    ).rows[0].status,
  ).toBe("confirmado");
});

it("convidado menor não contorna a regra e ninguém sem administração cria encontros", async () => {
  const adult = await person("Responsável");
  await owner();
  await create([await today()], [adult.id]);
  await db.exec("reset role; reset request.jwt.claim.sub;");
  const game = (await db.query<{ id: string }>("select id from volei_events"))
    .rows[0].id;
  await expect(
    db.query(
      `insert into volei_guests(event_id,member_id,name,birth_date,status)
    values($1,$2,'Convidado menor',((now() at time zone 'America/Sao_Paulo')::date-interval '16 years')::date,'espera')`,
      [game, adult.id],
    ),
  ).rejects.toThrow(/não autoriza confirmações de menores/);
  await db.exec(
    `set role authenticated; set request.jwt.claim.sub='${outsider}';`,
  );
  await expect(create(["2099-01-07"], [])).rejects.toThrow(/Acesso restrito/);
  await db.exec("set role anon");
  await expect(create(["2099-01-07"], [])).rejects.toThrow(/permission denied/);
});
