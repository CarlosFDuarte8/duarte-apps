import { expect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";
const event = "11111111-1111-4111-8111-111111111111";
const route = `/admin/volei/${event}/quadra`;
const firstName = "Ana de Albuquerque Nome Extenso para Conferir a Quadra";
const endpoint = "http://127.0.0.1:3101/__test__/court";

test.beforeEach(async ({ context, page, request }) => {
  await request.post(endpoint, { data: {} });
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
  await request.post(endpoint, { data: { reset: true } });
});

for (const theme of ["light", "dark", "system"]) {
  test(`${theme}: compact court hub, call and live mode fit all target widths`, async ({
    page,
  }, info) => {
    test.setTimeout(150000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.emulateMedia({
      colorScheme: theme === "light" ? "light" : "dark",
    });
    await page.addInitScript(
      (value) => localStorage.setItem("volley-theme", value),
      theme,
    );
    await page.goto(route);
    for (const width of [
      320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920,
    ]) {
      await page.setViewportSize({ width, height: 950 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `hub ${width}`,
      ).toBe(true);
      const metrics = page.locator(".volley-metric");
      const box = await metrics.first().boundingBox();
      expect(box!.height).toBeLessThanOrEqual(width < 768 ? 76 : 96);
      const banner = await page
        .locator('[data-slot="volley-hero"]')
        .boundingBox();
      expect(banner!.height).toBeLessThanOrEqual(180);
      await expect(
        page.getByRole("list", { name: "Participantes do jogo" }),
      ).toHaveCount(0);
      if (width === 390 || width === 1440)
        await page.screenshot({
          path: info.outputPath(`court-hub-${width}.png`),
          fullPage: true,
        });
    }
    await page
      .getByRole("button", { name: "Registrar chegadas", exact: true })
      .click();
    for (const width of [
      320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920,
    ]) {
      await page.setViewportSize({ width, height: 950 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `call ${width}`,
      ).toBe(true);
      await expect(
        page
          .getByRole("list", { name: "Participantes do jogo" })
          .getByRole("listitem"),
      ).toHaveCount(10);
      if (width === 390 || width === 1440)
        await page.screenshot({
          path: info.outputPath(`court-call-${width}.png`),
          fullPage: true,
        });
    }
    await page
      .getByRole("button", { name: `Emergência de ${firstName}`, exact: true })
      .click();
    const emergency = page.getByRole("dialog", {
      name: `Emergência de ${firstName}`,
      exact: true,
    });
    await expect(emergency.getByRole("link")).toHaveAttribute(
      "href",
      "tel:+5561988888888",
    );
    await page
      .getByRole("button", { name: "Fechar janela", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Voltar à gestão da quadra", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Abrir modo jogo", exact: true })
      .click();
    const mode = page.getByRole("dialog", { name: "Modo jogo", exact: true });
    for (const width of [
      320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920,
    ]) {
      await page.setViewportSize({ width, height: 950 });
      await expect(
        mode.getByRole("group", { name: "Ações do modo jogo" }),
      ).toBeVisible();
      const tabs = mode.getByRole("group", { name: "Ações do modo jogo" });
      if (theme !== "light")
        await expect(tabs).not.toHaveCSS(
          "background-color",
          "rgb(242, 246, 236)",
        );
      await tabs.getByRole("button", { name: "Chegadas", exact: true }).click();
      const selectedColor = await tabs
        .getByRole("button", { name: "Chegadas", exact: true })
        .evaluate((element) => getComputedStyle(element).backgroundColor);
      const otherColor = await tabs
        .getByRole("button", { name: "Na quadra", exact: true })
        .evaluate((element) => getComputedStyle(element).backgroundColor);
      expect(selectedColor).not.toBe(otherColor);
      expect(
        await mode.evaluate(
          (element) => element.scrollWidth <= element.clientWidth,
        ),
        `live ${width}`,
      ).toBe(true);
      await expect(mode).not.toContainText(/N\/I|anos|Nascimento|Telefone/);
      if (width === 390 || width === 1440)
        await mode.screenshot({
          path: info.outputPath(`court-live-${width}.png`),
        });
    }
    await mode.getByRole("button", { name: "Sair", exact: true }).click();
    await expect(mode).toHaveCount(0);
    await expect(page).toHaveURL(route);
    expect(errors).toEqual([]);
  });
}

for (const width of [320, 1440]) {
  test(`${width}px: batch selection persists across pages; partial failure retries only pending arrivals`, async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width, height: 950 });
    await page.goto(route);
    await page
      .getByRole("button", { name: "Registrar chegadas", exact: true })
      .click();
    await page
      .getByRole("checkbox", { name: `Selecionar ${firstName}`, exact: true })
      .check();
    await page
      .getByRole("button", { name: "Próxima página", exact: true })
      .click();
    await page
      .getByRole("checkbox", { name: "Selecionar Pessoa 11", exact: true })
      .check();
    await expect(
      page.getByRole("button", { name: "Confirmar chegadas (2)", exact: true }),
    ).toBeVisible();
    await request.post(endpoint, {
      data: { failKey: "m:cccccccc-cccc-4ccc-8ccc-000000000010" },
    });
    await page
      .getByRole("button", { name: "Confirmar chegadas (2)", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Confirmar chegadas (1)", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(/Não foi possível registrar: Pessoa 11/).first(),
    ).toBeVisible();
    let data = await (await request.get(endpoint)).json();
    expect(data.session.state.arrivals).toHaveLength(1);
    expect(data.writes).toHaveLength(1);
    await page
      .getByRole("button", { name: "Confirmar chegadas (1)", exact: true })
      .click();
    await expect(
      page.getByRole("region", { name: "Chegadas selecionadas", exact: true }),
    ).toHaveCount(0);
    data = await (await request.get(endpoint)).json();
    expect(data.session.state.arrivals).toHaveLength(2);
    expect(data.writes).toHaveLength(2);
    expect(data.members).toHaveLength(20);
    await page
      .getByRole("button", { name: "Aguardando (4)", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: /Registrar chegada de/ }),
    ).toHaveCount(0);
    await expect(
      page
        .getByRole("list", { name: "Participantes do jogo" })
        .getByRole("listitem"),
    ).toHaveCount(4);
    await page
      .getByRole("button", { name: "Confirmados (18)", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Filtrar participantes", exact: true })
      .click();
    await page
      .getByRole("menuitemradio", { name: "Somente convidados", exact: true })
      .click();
    await expect(
      page
        .getByRole("list", { name: "Participantes do jogo" })
        .getByRole("listitem"),
    ).toHaveCount(1);
    await page
      .getByRole("button", { name: "Limpar filtros", exact: true })
      .click();
    await page
      .getByRole("checkbox", { name: "Selecionar elegíveis (16)", exact: true })
      .check();
    await expect(
      page.getByRole("button", {
        name: "Confirmar chegadas (16)",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Limpar seleção", exact: true })
      .click();
    await page
      .getByRole("button", {
        name: "Registrar chegada de Pessoa 02",
        exact: true,
      })
      .click();
    await expect(
      page.getByText("Chegada registrada.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    data = await (await request.get(endpoint)).json();
    expect(data.session.state.arrivals).toHaveLength(3);
    expect(data.writes).toHaveLength(3);
  });
}

test("live mode preserves levels, score, clock, exits and winner rotation; nested dialogs stay in view", async ({
  page,
  request,
}, info) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(route);
  await page
    .getByRole("button", { name: "Registrar chegadas", exact: true })
    .click();
  await page
    .getByRole("checkbox", { name: "Selecionar elegíveis (18)", exact: true })
    .check();
  await page
    .getByRole("button", { name: "Confirmar chegadas (18)", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Chegadas selecionadas", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Voltar à gestão da quadra", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Sortear times", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Abrir modo jogo", exact: true })
    .click();
  const mode = page.getByRole("dialog", { name: "Modo jogo", exact: true });
  await expect(mode.getByRole("button", { name: "Adicionar ponto ao Time A", exact: true })).toBeEnabled();
  const writesBeforePoints = (await (await request.get(endpoint)).json()).writes
    .length;
  await mode
    .getByRole("button", { name: "Adicionar ponto ao Time A", exact: true })
    .click();
  await expect(
    mode.getByLabel("Pontos do Time A", { exact: true }),
  ).toHaveValue("1");
  await mode.getByLabel("Pontos do Time A", { exact: true }).fill("25");
  await mode.getByLabel("Pontos do Time B", { exact: true }).fill("23");
  await expect(mode.getByLabel("Pontos do Time A", { exact: true })).toHaveCSS(
    "font-size",
    "44px",
  );
  await mode.screenshot({ path: info.outputPath("court-local-score.png") });
  await mode.getByRole("button", { name: "Chegadas", exact: true }).click();
  await mode.getByRole("button", { name: "Na quadra", exact: true }).click();
  await expect(
    mode.getByLabel("Pontos do Time A", { exact: true }),
  ).toHaveValue("25");
  await mode.getByRole("button", { name: "Sair", exact: true }).click();
  await page
    .getByRole("button", { name: "Abrir modo jogo", exact: true })
    .click();
  await expect(
    mode.getByLabel("Pontos do Time B", { exact: true }),
  ).toHaveValue("23");
  expect((await (await request.get(endpoint)).json()).writes).toHaveLength(
    writesBeforePoints,
  );
  await mode.getByRole("button", { name: "Iniciar", exact: true }).click();
  await expect(
    mode.getByRole("button", { name: "Pausar", exact: true }),
  ).toBeEnabled();
  await mode.getByRole("button", { name: "Pausar", exact: true }).click();
  await expect(
    mode.getByRole("button", { name: "Continuar", exact: true }),
  ).toBeEnabled();
  const beforeFinish = await (await request.get(endpoint)).json();
  expect(beforeFinish.session.state.live.scores).toEqual([0, 0, 0, 0]);
  await mode
    .getByRole("button", {
      name: "Encerrar partida · Time A venceu",
      exact: true,
    })
    .click();
  const finish = page.getByRole("alertdialog", {
    name: "Encerrar com 25 × 23?",
    exact: true,
  });
  const box = await finish.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(16);
  expect(box!.x + box!.width).toBeLessThanOrEqual(304);
  expect(box!.y).toBeGreaterThanOrEqual(16);
  expect(box!.y + box!.height).toBeLessThanOrEqual(784);
  await finish.screenshot({ path: info.outputPath("court-finish-dialog.png") });
  await finish
    .getByRole("button", { name: "Confirmar resultado e rodízio", exact: true })
    .click();
  await expect(finish).toHaveCount(0);
  const afterFinish = await (await request.get(endpoint)).json();
  expect(afterFinish.writes).toHaveLength(beforeFinish.writes.length + 1);
  expect(afterFinish.session.state.history[0].result.scores).toEqual([
    { team: 0, points: 25 },
    { team: 1, points: 23 },
  ]);
  await expect(
    mode.getByLabel("Pontos do Time A", { exact: true }),
  ).toHaveValue("0");
  await mode.getByRole("button", { name: "Chegadas", exact: true }).click();
  await mode
    .getByRole("button", { name: new RegExp(`Alterar nível de ${firstName}:`) })
    .click();
  const level = page.getByRole("dialog", {
    name: `Nível de ${firstName}`,
    exact: true,
  });
  const levelBox = await level.boundingBox();
  expect(levelBox!.x).toBeGreaterThanOrEqual(16);
  expect(levelBox!.x + levelBox!.width).toBeLessThanOrEqual(304);
  await level
    .getByRole("combobox", { name: "Nível", exact: true })
    .selectOption("5");
  await level
    .getByRole("button", { name: "Salvar nível", exact: true })
    .click();
  await expect(level).toHaveCount(0);
  let data = await (await request.get(endpoint)).json();
  expect(data.session.state.round).toBe(1);
  await mode.getByRole("button", { name: "Saídas", exact: true }).click();
  await mode
    .getByRole("button", {
      name: `Registrar saída de ${firstName}`,
      exact: true,
    })
    .click();
  const leave = page.getByRole("alertdialog", {
    name: `Registrar saída de ${firstName}?`,
    exact: true,
  });
  const leaveBox = await leave.boundingBox();
  expect(leaveBox!.x).toBeGreaterThanOrEqual(16);
  expect(leaveBox!.x + leaveBox!.width).toBeLessThanOrEqual(304);
  await leave
    .getByRole("button", { name: "Registrar saída", exact: true })
    .click();
  await expect(leave).toHaveCount(0);
  data = await (await request.get(endpoint)).json();
  expect(
    data.session.state.arrivals.find(
      (person: { key: string }) =>
        person.key === "m:cccccccc-cccc-4ccc-8ccc-000000000000",
    ).departedAt,
  ).toBeTruthy();
});

test("court-only helpers cannot edit levels or view emergency details; closed games stay read-only", async ({
  page,
  request,
}) => {
  await request.post(endpoint, { data: { helper: true } });
  await page.goto(route);
  await page
    .getByRole("button", { name: "Registrar chegadas", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Alterar nível|Emergência de/ }),
  ).toHaveCount(0);
  await expect(
    page.getByText("+55 (61) 98888-8888", { exact: true }),
  ).toHaveCount(0);
  await request.post(endpoint, { data: { closed: true } });
  await page.goto(route);
  await page
    .getByRole("button", { name: "Registrar chegadas", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /Registrar chegada de/ }).first(),
  ).toBeDisabled();
  await expect(
    page.getByRole("checkbox", {
      name: "Selecionar elegíveis (18)",
      exact: true,
    }),
  ).toBeDisabled();
});
