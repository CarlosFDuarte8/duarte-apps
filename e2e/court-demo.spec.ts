import { expect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";
const endpoint = "http://127.0.0.1:3101/__test__/court";
const route = "/admin/volei/11111111-1111-4111-8111-111111111111/quadra";

test.beforeEach(async ({ context, request }) => {
  await request.post(endpoint, { data: { closed: true } });
  await context.addCookies([
    {
      name: "sb-127-auth-token",
      value: fixtureAdminSession(),
      domain: "127.0.0.1",
      path: "/",
    },
  ]);
});
test.afterEach(async ({ request }) => {
  await request.post(endpoint, { data: { reset: true } });
});

if (process.env.VOLLEY_E2E_PRODUCTION === "1") {
  test("production never offers a local game simulation", async ({ page }) => {
    await page.goto(route);
    await expect(
      page.getByRole("button", { name: "Abrir modo de teste", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Abrir modo jogo", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Modo jogo", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Teste", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByText("Modo de teste · Desenvolvimento", { exact: true }),
    ).toHaveCount(0);
  });
} else {
  test("development simulates a full game with fictitious participants and zero server actions", async ({
    page,
    request,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto(route);
    const before = await (await request.get(endpoint)).json();
    const mutations: string[] = [];
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        new URL(request.url()).pathname.startsWith("/admin/volei")
      )
        mutations.push(request.url());
    });
    await page
      .getByRole("button", { name: "Abrir modo jogo", exact: true })
      .click();
    await page.getByRole("button", { name: "Teste", exact: true }).click();
    const mode = page.getByRole("dialog", { name: "Modo jogo", exact: true });
    await expect(
      mode.getByRole("heading", {
        name: "Modo de teste · Desenvolvimento",
        exact: true,
      }),
    ).toBeVisible();
    await mode.getByRole("button", { name: "Chegadas", exact: true }).click();
    await mode
      .getByRole("checkbox", { name: "Selecionar elegíveis (6)", exact: true })
      .check();
    await mode
      .getByRole("button", { name: "Confirmar chegadas (6)", exact: true })
      .click();
    await expect(
      mode.getByRole("region", { name: "Chegadas selecionadas" }),
    ).toHaveCount(0);
    await expect(
      mode.getByRole("button", { name: /Alterar nível de|Emergência de/ }),
    ).toHaveCount(0);
    await expect(mode.getByText(/Ana de Albuquerque/)).toHaveCount(0);
    await mode.getByRole("button", { name: "Na quadra", exact: true }).click();
    await mode.getByLabel("Pontos do Time A", { exact: true }).fill("25");
    await mode.getByLabel("Pontos do Time B", { exact: true }).fill("23");
    await mode.getByRole("button", { name: "Iniciar", exact: true }).click();
    await mode.getByRole("button", { name: "Pausar", exact: true }).click();
    await mode
      .getByRole("button", {
        name: "Encerrar partida · Time A venceu",
        exact: true,
      })
      .click();
    await page
      .getByRole("button", {
        name: "Confirmar resultado e rodízio",
        exact: true,
      })
      .click();
    await expect(
      mode.getByLabel("Pontos do Time A", { exact: true }),
    ).toHaveValue("0");
    await mode
      .getByRole("button", { name: "Histórico do teste", exact: true })
      .click();
    await expect(
      mode.getByRole("region", { name: "Histórico do teste" }),
    ).toContainText("A: 25 × B: 23");
    await mode
      .getByRole("button", { name: "Reiniciar teste", exact: true })
      .click();
    await mode.getByLabel("Times no teste", { exact: true }).selectOption("4");
    await mode.getByRole("button", { name: "Chegadas", exact: true }).click();
    await expect(
      mode.getByRole("checkbox", {
        name: "Selecionar elegíveis (12)",
        exact: true,
      }),
    ).toBeEnabled();
    await mode.getByRole("button", { name: "Sair", exact: true }).click();
    await mode.getByRole("button", { name: "Sair", exact: true }).click();
    const after = await (await request.get(endpoint)).json();
    expect(after.session).toEqual(before.session);
    expect(after.writes).toEqual(before.writes);
    expect(mutations).toEqual([]);
    await page
      .getByRole("button", { name: "Abrir modo de teste", exact: true })
      .click();
    await expect(
      mode.getByLabel("Pontos do Time A", { exact: true }),
    ).toHaveValue("0");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
