import { expect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";
const endpoint = "http://127.0.0.1:3101/__test__/usability";
const event = "11111111-1111-4111-8111-111111111111";
const guest = "Convidado de teste com nome comprido";
const admin = `/admin/volei/${event}`;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "onLine", { get: () => true }),
  );
});
test.afterEach(async ({ request }) => {
  await request.post(endpoint, { data: { reset: true } });
});

for (const [width, theme] of [
  [390, "dark"],
  [1280, "light"],
] as const) {
  test(`${width}px ${theme}: guest switch blocks admin release and updates public and print views`, async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(120000);
    const opening = "2026-11-28T22:00:00.000Z";
    await request.post(endpoint, {
      data: { guestScenario: true, guestsOpenAt: opening },
    });
    await page.setViewportSize({ width, height: 950 });
    await page.addInitScript(
      (value) => localStorage.setItem("volley-theme", value),
      theme,
    );
    await context.addCookies([
      {
        name: "sb-127-auth-token",
        value: fixtureAdminSession(),
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(admin);
    const toggle = page.getByRole("checkbox", {
      name: "Autorizar convidados neste encontro",
      exact: true,
    });
    await expect(toggle).toBeChecked();
    await toggle.uncheck();
    await expect(
      page.getByLabel("Horário mínimo para liberar convidados (Brasília)"),
    ).toBeDisabled();
    await page
      .getByRole("button", { name: "Salvar detalhes", exact: true })
      .click();
    await expect(
      page.getByText("Alterações salvas.", { exact: true }).first(),
    ).toBeVisible();
    const saved = await (
      await request.get("http://127.0.0.1:3101/__test__/event-creation")
    ).json();
    expect(saved.event).toMatchObject({
      allow_guests: false,
      guests_open_at: opening,
    });
    await expect(
      page.getByRole("button", {
        name: `Liberar ${guest} para jogar`,
        exact: true,
      }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Cancelar convidado", exact: true }),
    ).toBeEnabled();
    await page
      .getByRole("button", { name: "Adicionar participante", exact: true })
      .click();
    await expect(
      page
        .getByLabel("Como deseja adicionar?")
        .locator('option[value="guest"]'),
    ).toHaveCount(0);
    await page.reload();
    await expect(toggle).not.toBeChecked();
    await page.goto(`${admin}/portaria`);
    await expect(page.locator(".gate-sheet")).toContainText(
      "Convidados desativados",
    );
    await expect(
      page.getByRole("table", { name: "Convidados · 1", exact: true }),
    ).toHaveCount(0);
    if (width === 1280) {
      const pdf = await page.pdf({
        format: "A4",
        preferCSSPageSize: true,
        printBackground: true,
      });
      expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(
        1,
      );
    }
    await context.addCookies([
      {
        name: "volley_device_v1",
        value: "a".repeat(64),
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
    await page.goto(`/volei/jogo/${event}`);
    await page
      .locator(".game-roster")
      .getByRole("button", { name: /Convidados/ })
      .click();
    await expect(
      page.getByText("Convidado · liberação desativada", { exact: true }),
    ).toBeVisible();
    await expect(page.locator(".game-signup")).toContainText(
      "não autoriza novos convites nem liberações de convidados",
    );
    await expect(
      page.getByRole("button", {
        name: "Solicitar vaga para convidado",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(
      page
        .locator(".game-signup")
        .getByRole("button", { name: "Remover", exact: true }),
    ).toBeEnabled();
    await page.goto(admin);
    await toggle.check();
    await page
      .getByRole("button", { name: "Salvar detalhes", exact: true })
      .click();
    await expect(
      page.getByText("Alterações salvas.", { exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: `Liberar ${guest} para jogar`,
        exact: true,
      }),
    ).toBeEnabled();
    expect(errors).toEqual([]);
  });
}

test("member without an existing guest cannot start an invitation when guests are disabled", async ({
  page,
  context,
  request,
}) => {
  await request.post(endpoint, { data: { allowGuests: false, noGuest: true } });
  await context.addCookies([
    {
      name: "volley_device_v1",
      value: "a".repeat(64),
      domain: "127.0.0.1",
      path: "/",
    },
  ]);
  await page.goto(`/volei/jogo/${event}`);
  await expect(
    page.getByRole("heading", { name: "Seu convidado", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Solicitar vaga para convidado",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("Nome do convidado", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Não vou mais/ }),
  ).toBeEnabled();
});
