import { expect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";
const base = "http://127.0.0.1:3101/__test__";
const event = "11111111-1111-4111-8111-111111111111";
test.beforeEach(async ({ page, context, request }) => {
  await request.post(`${base}/court`, { data: { reset: true } });
  await request.post(`${base}/organization`, { data: { audit: true } });
  await context.addCookies([
    {
      name: "sb-127-auth-token",
      value: fixtureAdminSession(),
      domain: "127.0.0.1",
      path: "/",
    },
  ]);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "onLine", { get: () => true }),
  );
});
test.afterEach(async ({ request }) => {
  await request.post(`${base}/court`, { data: { reset: true } });
  await request.post(`${base}/organization`, { data: {} });
});
for (const [width, theme] of [
  [390, "dark"],
  [1280, "light"],
] as const) {
  test(`${width}px ${theme}: saves and applies an event template without selecting dates`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 950 });
    await page.addInitScript(
      (value) => localStorage.setItem("volley-theme", value),
      theme,
    );
    await page.goto("/admin/volei");
    await page.getByText("Agendar jogos", { exact: true }).click();
    const form = page.locator("#agendar-jogos");
    await form.getByLabel("Local", { exact: true }).fill("COP");
    await form
      .getByRole("checkbox", {
        name: "Autorizar convidados neste encontro",
        exact: true,
      })
      .uncheck();
    await form.getByLabel("Nome do novo modelo").fill("Terça sem convidados");
    await form
      .getByRole("button", { name: "Salvar configuração como modelo" })
      .click();
    await expect(form.getByLabel("Nome do novo modelo")).toHaveValue("");
    await form.getByLabel("Local", { exact: true }).fill("Outro local");
    await form
      .getByRole("checkbox", {
        name: "Autorizar convidados neste encontro",
        exact: true,
      })
      .check();
    await form
      .getByLabel("Modelo salvo")
      .selectOption({ label: "Terça sem convidados" });
    await form
      .getByRole("button", { name: "Aplicar modelo", exact: true })
      .click();
    await expect(form.getByLabel("Local", { exact: true })).toHaveValue("COP");
    await expect(
      form.getByRole("checkbox", {
        name: "Autorizar convidados neste encontro",
        exact: true,
      }),
    ).not.toBeChecked();
    await expect(
      form.getByRole("button", { name: /Adicionar.*dias/ }),
    ).toBeDisabled();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: info.outputPath("modelos.png") });
  });
}
test("request, own reconfirmation, private departure and QR check-in work without cancelling a slot", async ({
  page,
  context,
  request,
}) => {
  let qrRequests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/check-in-code"))
      qrRequests++;
  });
  await context.addCookies([
    {
      name: "volley_device_v1",
      value: "a".repeat(64),
      domain: "127.0.0.1",
      path: "/volei",
    },
  ]);
  await page.goto(`/admin/volei/${event}`);
  await page
    .getByRole("button", {
      name: "Solicitar reconfirmação de hoje",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Solicitar reconfirmação", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Reconfirmação solicitada/ }),
  ).toBeDisabled();
  await page.goto(`/volei/jogo/${event}`);
  await page.getByLabel("Previsão de saída (opcional)").fill("21:00");
  await page.getByRole("button", { name: "Sim, vou jogar hoje" }).click();
  await expect(
    page.getByText("Você reconfirmou sua presença para hoje.", { exact: true }),
  ).toBeVisible();
  const state = await (await request.get(`${base}/organization`)).json();
  expect(state.responses[0].departure_time).toBe("21:00");
  expect(state.event.volei_attendance[0].status).toBe("confirmado");
  expect(qrRequests).toBe(0);
  const qrResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith("/check-in-code"),
  );
  await page.getByText("Meu QR code de chegada", { exact: true }).click();
  const qr = await qrResponse;
  expect(qr.status()).toBe(200);
  expect(qr.headers()["content-type"]).toContain("image/png");
  expect(qr.headers()["cache-control"]).toContain("no-store");
  expect((await qr.body()).byteLength).toBeGreaterThan(100);
  await expect(
    page.getByRole("img", { name: /QR code para a organização conferir/ }),
  ).toBeVisible();
  await page.goto(`/admin/volei/${event}`);
  await page.getByText(/Ver previsões de saída e respostas/).click();
  await expect(page.getByText(/Previsão de saída: 21:00/)).toBeVisible();
  await request.post(`${base}/court`, { data: {} });
  const checkin = `/admin/volei/${event}/check-in/cccccccc-cccc-4ccc-8ccc-000000000000`;
  await page.goto(`/volei/entrar?next=${encodeURIComponent(checkin)}`);
  await expect(page).toHaveURL(new RegExp(checkin + "$"));
  await page
    .getByRole("button", { name: "Confirmar chegada deste participante" })
    .click();
  await expect(
    page.getByText("A chegada deste participante já foi registrada."),
  ).toBeVisible();
  const court = await (await request.get(`${base}/court`)).json();
  expect(court.session.state.arrivals).toHaveLength(1);
});
test("private QR endpoint rejects anonymous and waiting participants", async ({
  request,
  context,
}) => {
  const path = `/volei/jogo/${event}/check-in-code`;
  const anonymous = await request.get(path);
  expect(anonymous.status()).toBe(401);
  expect(anonymous.headers()["cache-control"]).toContain("no-store");
  await request.post(`${base}/participation`, {
    data: { daysAhead: 0, status: "espera" },
  });
  await context.addCookies([
    {
      name: "volley_device_v1",
      value: "a".repeat(64),
      domain: "127.0.0.1",
      path: "/volei",
    },
  ]);
  expect((await context.request.get(path)).status()).toBe(404);
  await request.post(`${base}/participation`, { data: { reset: true } });
});
test("closing assistant requires review and a paused match; individual times remain available", async ({
  page,
  request,
}) => {
  await request.post(`${base}/court`, { data: {} });
  const response = await request.get(`${base}/court`);
  const { members } = await response.json();
  const keys = members
    .slice(0, 2)
    .map((member: { id: string }) => `m:${member.id}`);
  const now = new Date().toISOString();
  const state = {
    teams: [[keys[0]], [keys[1]], []],
    playing: [0, 1],
    waiting: [2],
    started: true,
    round: 0,
    nextOrder: 3,
    history: [],
    arrivals: keys.map((key: string, index: number) => ({
      key,
      name: members[index].name,
      arrivedAt: now,
      departedAt: null,
      order: index + 1,
      lastEntered: index + 1,
    })),
    live: {
      scores: [0, 0, 0, 0],
      elapsedMs: 0,
      startedAt: now as string | null,
    },
    playingTime: {
      milliseconds: { [keys[0]]: 20000, [keys[1]]: 20000 },
      keys,
      elapsedMs: 0,
    },
  };
  await request.post("http://127.0.0.1:3101/rest/v1/rpc/volei_save_court", {
    data: { p_event: event, p_version: 0, p_state: state },
  });
  await page.goto(`/admin/volei/frequencia/${event}`);
  await page
    .getByRole("button", { name: "Concluir chamada", exact: true })
    .click();
  await expect(page.getByText(/O cronômetro está em andamento/)).toBeVisible();
  await page.getByRole("checkbox", { name: /Revisei as presenças/ }).check();
  await expect(
    page.getByRole("button", { name: "Confirmar e atualizar frequência" }),
  ).toBeDisabled();
  state.live.startedAt = null;
  await request.post("http://127.0.0.1:3101/rest/v1/rpc/volei_save_court", {
    data: { p_event: event, p_version: 1, p_state: state },
  });
  await page.reload();
  await page
    .getByRole("button", { name: "Concluir chamada", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Confirmar e atualizar frequência" }),
  ).toBeDisabled();
  await page.getByRole("checkbox", { name: /Revisei as presenças/ }).check();
  await expect(
    page.getByRole("button", { name: "Confirmar e atualizar frequência" }),
  ).toBeEnabled();
  await page.goto(`/admin/volei/${event}/quadra`);
  await page.getByText("Tempo de quadra por jogador", { exact: true }).click();
  await expect(page.getByText(/Ana de Albuquerque.*00:20/)).toBeVisible();
});
test("owner sees the event audit and can print and export a monthly report without private contacts", async ({
  page,
  request,
}, info) => {
  await request.post(`${base}/organization`, {
    data: { audit: true, completed: true },
  });
  await page.goto(`/admin/volei/historico?jogo=${event}`);
  await expect(page.getByText(/Auxiliar de teste/)).toBeVisible();
  await page.goto("/admin/volei/relatorio");
  await expect(
    page.getByRole("heading", { name: "Relatório mensal", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".volley-monthly-report")).not.toContainText(
    "+5561999999999",
  );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar planilha CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(
    /^privaty-volei-\d{4}-\d{2}\.csv$/,
  );
  await page.emulateMedia({ media: "print" });
  await expect(
    page.getByRole("button", { name: "Baixar planilha CSV" }),
  ).not.toBeVisible();
  await expect(page.locator(".volley-sidebar")).not.toBeVisible();
  await page.pdf({
    path: info.outputPath("relatorio.pdf"),
    format: "A4",
    printBackground: true,
  });
});
