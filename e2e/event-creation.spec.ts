import { expect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";
const endpoint = "http://127.0.0.1:3101/__test__/event-creation";
const game = "/volei/jogo/11111111-1111-4111-8111-111111111111";
const memberId = "22222222-2222-4222-8222-222222222222";

test.beforeEach(async ({ request, page }) => {
  await request.post(endpoint, { data: {} });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "onLine", { get: () => true }),
  );
});
test.afterEach(async ({ request }) => {
  await request.post(endpoint, { data: { reset: true } });
  await request.post("http://127.0.0.1:3101/__test__/participation", {
    data: { reset: true },
  });
});

for (const [width, theme] of [
  [390, "dark"],
  [1280, "light"],
] as const) {
  test(`${width}px ${theme}: chooses initial members and minor policy for new dates`, async ({
    page,
    context,
    request,
  }) => {
    await context.addCookies([
      {
        name: "sb-127-auth-token",
        value: fixtureAdminSession(),
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
    await page.setViewportSize({ width, height: 950 });
    await page.addInitScript(
      (value) => localStorage.setItem("volley-theme", value),
      theme,
    );
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/admin/volei");
    await page.getByText("Agendar jogos", { exact: true }).click();
    const form = page.locator("#agendar-jogos");
    const minors = form.getByRole("checkbox", {
      name: "Autorizar confirmações de menores de 18 anos",
      exact: true,
    });
    await expect(minors).not.toBeChecked();
    const guests = form.getByRole("checkbox", {
      name: "Autorizar convidados neste encontro",
      exact: true,
    });
    await expect(guests).toBeChecked();
    await guests.uncheck();
    const days = form
      .getByRole("group", { name: "Dias do mês" })
      .getByRole("button");
    await days.nth(0).click();
    await days.nth(1).click();
    const preconfirm = form.getByRole("checkbox", {
      name: "Deixar membros já confirmados",
      exact: true,
    });
    await preconfirm.check();
    await form
      .getByRole("list", { name: "Membros para confirmação antecipada" })
      .getByRole("checkbox")
      .first()
      .check();
    await form
      .getByRole("searchbox", { name: "Buscar membro", exact: true })
      .fill("Não existe");
    await expect(
      form.getByText("1 de 18 vagas selecionadas", { exact: true }),
    ).toBeVisible();
    await form
      .getByRole("button", { name: "Adicionar 2 dias", exact: true })
      .click();
    await expect(
      form
        .getByRole("status")
        .filter({ hasText: "Encontros criados: 2. Presenças confirmadas: 2." }),
    ).toBeVisible();
    let state = await (await request.get(endpoint)).json();
    expect(state.writes).toHaveLength(1);
    expect(state.writes[0]).toMatchObject({
      p_member_ids: [memberId],
      p_allow_minors: false,
      p_allow_guests: false,
      p_max_teams: 3,
      p_registration_time: "18:00",
    });
    expect(state.writes[0].p_dates).toHaveLength(2);
    await minors.check();
    await guests.check();
    await preconfirm.uncheck();
    await days.nth(2).click();
    await form
      .getByRole("button", { name: "Adicionar 1 dia", exact: true })
      .click();
    await expect(
      form
        .getByRole("status")
        .filter({ hasText: "Encontros criados: 1. Presenças confirmadas: 0." }),
    ).toBeVisible();
    state = await (await request.get(endpoint)).json();
    expect(state.writes[1]).toMatchObject({
      p_member_ids: [],
      p_allow_minors: true,
      p_allow_guests: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("owner can change the minor policy in the existing event details", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "sb-127-auth-token",
      value: fixtureAdminSession(),
      domain: "127.0.0.1",
      path: "/",
    },
  ]);
  await page.goto("/admin/volei/11111111-1111-4111-8111-111111111111");
  const toggle = page.getByRole("checkbox", {
    name: "Autorizar confirmações de menores de 18 anos",
    exact: true,
  });
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await page
    .getByRole("button", { name: "Salvar detalhes", exact: true })
    .click();
  await expect(
    page.getByText("Alterações salvas.", { exact: true }).first(),
  ).toBeVisible();
  await page.reload();
  await expect(toggle).not.toBeChecked();
  await page.goto(game);
  await expect(page.getByRole("note")).toContainText(
    "18 anos completos no dia do jogo",
  );
});

test("minor receives the event restriction before attempting a public confirmation", async ({
  page,
  context,
  request,
}) => {
  await request.post("http://127.0.0.1:3101/__test__/participation", {
    data: {
      birthDate: "2010-01-01",
      daysAhead: 0,
      allowMinors: false,
      status: "nao_vai",
    },
  });
  await context.addCookies([
    {
      name: "volley_device_v1",
      value: "a".repeat(64),
      domain: "127.0.0.1",
      path: "/",
    },
  ]);
  await page.goto(game);
  await expect(page.locator(".game-signup")).toContainText(
    "Este encontro não autoriza confirmações de menores de 18 anos.",
  );
  await expect(
    page.getByRole("button", { name: "Confirmar minha presença", exact: true }),
  ).toBeDisabled();
  await expect(page.getByRole("note")).toContainText(
    "18 anos completos no dia do jogo",
  );
});
