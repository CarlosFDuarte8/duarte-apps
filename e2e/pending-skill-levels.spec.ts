import { expect as baseExpect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";
const expect = baseExpect.configure({ timeout: 30000 });
test.beforeEach(async ({ page, context, request }) => {
  await request.post("http://127.0.0.1:3101/__test__/member-list", {
    data: { pendingSkills: true },
  });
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
  await request.post("http://127.0.0.1:3101/__test__/member-list", {
    data: { reset: true },
  });
});
for (const [width, theme] of [
  [320, "dark"],
  [1440, "light"],
] as const) {
  test(`${width}px ${theme}: evaluate in sequence, keep drafts and stable order across saves and failures`, async ({
    page,
    request,
  }, info) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 950 });
    await page.addInitScript(
      (value) => localStorage.setItem("volley-theme", value),
      theme,
    );
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/admin/volei/membros");
    await page
      .getByRole("button", { name: "Avaliar pendentes (3)", exact: true })
      .click();
    const modal = page.getByRole("dialog", {
      name: "Avaliar pendentes",
      exact: true,
    });
    const level = modal.getByRole("combobox", { name: "Nível", exact: true });
    await expect(
      modal.getByRole("heading", { name: "Ana Turma Validada", exact: true }),
    ).toBeVisible();
      expect(await modal.getByRole("heading",{ name: "Ana Turma Validada",exact: true }).evaluate(element=>parseFloat(getComputedStyle(element).letterSpacing))).toBeGreaterThan(-1);
    await expect(
      modal.getByRole("button", { name: "Anterior", exact: true }),
    ).toBeDisabled();
    await expect(
      modal.getByRole("button", { name: "Salvar e próximo", exact: true }),
    ).toBeDisabled();
    await level.selectOption("4");
    await modal.getByRole("button", { name: "Próximo", exact: true }).click();
    await expect(
      modal.getByRole("heading", { name: "Bruno Turma Quarta", exact: true }),
    ).toBeVisible();
    await level.selectOption("2");
    await modal.getByRole("button", { name: "Anterior", exact: true }).click();
    await expect(level).toHaveValue("4");
    expect(
      (
        await (
          await request.get("http://127.0.0.1:3101/__test__/member-list")
        ).json()
      ).writes,
    ).toHaveLength(0);
    await modal
      .getByRole("button", { name: "Salvar e próximo", exact: true })
      .click();
    await expect(
      modal.getByRole("heading", { name: "Bruno Turma Quarta", exact: true }),
    ).toBeVisible();
    await expect(level).toHaveValue("2");
    await expect(
      modal.getByRole("status").filter({ hasText: /^Membro/ }),
    ).toHaveText("Membro 2 de 3 · 1 avaliado");
    await request.post("http://127.0.0.1:3101/__test__/member-list", {
      data: { failNext: true },
    });
    await modal
      .getByRole("button", { name: "Salvar e próximo", exact: true })
      .click();
    await expect(
      modal.getByText("Não foi possível salvar o nível.", { exact: true }),
    ).toBeVisible();
    await expect(level).toHaveValue("2");
    await expect(
      modal.getByRole("heading", { name: "Bruno Turma Quarta", exact: true }),
    ).toBeVisible();
    await modal
      .getByRole("button", { name: "Salvar e próximo", exact: true })
      .click();
    await expect(
      modal.getByRole("heading", { name: "Carla Turma Pendente", exact: true }),
    ).toBeVisible();
    await modal.getByRole("button", { name: "Anterior", exact: true }).click();
    await expect(level).toHaveValue("2");
    await modal.getByRole("button", { name: "Próximo", exact: true }).click();
    await level.selectOption("1");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await modal.screenshot({
      path: info.outputPath("pending-skill-levels.png"),
    });
    await modal
      .getByRole("button", { name: "Salvar e concluir", exact: true })
      .click();
    await expect(
      modal.getByRole("heading", {
        name: "Avaliações concluídas",
        exact: true,
      }),
    ).toBeVisible();
    await expect(modal.getByRole("status")).toContainText(
      "3 de 3 membros avaliados",
    );
    await modal.getByRole("button", { name: "Fechar", exact: true }).click();
    await expect(modal).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Avaliar pendentes (0)", exact: true }),
    ).toBeDisabled();
    const state = await (
      await request.get("http://127.0.0.1:3101/__test__/member-list")
    ).json();
    expect(
      state.members.map(
        (row: { skill_level: number | null }) => row.skill_level,
      ),
    ).toEqual([4, 2, 1, null]);
    expect(state.writes).toHaveLength(3);
    expect(errors).toEqual([]);
  });
}
test("respects search, discards unsaved choices on close and can revisit skipped people", async ({
  page,
  request,
}) => {
  await page.goto("/admin/volei/membros");
  await page.getByLabel("Buscar membro", { exact: true }).fill("bruno");
  await page
    .getByRole("button", { name: "Avaliar pendentes (1)", exact: true })
    .click();
  const modal = page.getByRole("dialog", {
    name: "Avaliar pendentes",
    exact: true,
  });
  const level = modal.getByRole("combobox", { name: "Nível", exact: true });
  await expect(
    modal.getByRole("heading", { name: "Bruno Turma Quarta", exact: true }),
  ).toBeVisible();
  await level.selectOption("3");
  await modal
    .getByRole("button", { name: "Fechar janela", exact: true })
    .click();
  expect(
    (
      await (
        await request.get("http://127.0.0.1:3101/__test__/member-list")
      ).json()
    ).writes,
  ).toHaveLength(0);
  await page
    .getByRole("button", { name: "Avaliar pendentes (1)", exact: true })
    .click();
  await expect(level).toHaveValue("0");
  await level.selectOption("3");
  await modal
    .getByRole("button", { name: "Salvar e concluir", exact: true })
    .click();
  await modal.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(page.getByLabel("Buscar membro", { exact: true })).toHaveValue(
    "bruno",
  );
  await page.getByLabel("Buscar membro", { exact: true }).fill("");
  await page
    .getByRole("button", { name: "Avaliar pendentes (2)", exact: true })
    .click();
  await modal.getByRole("button", { name: "Próximo", exact: true }).click();
  await level.selectOption("5");
  await modal
    .getByRole("button", { name: "Salvar e concluir", exact: true })
    .click();
  await expect(modal.getByRole("status")).toContainText(
    "1 membro continua pendente",
  );
  await modal
    .getByRole("button", { name: "Revisar pendentes", exact: true })
    .click();
  await expect(
    modal.getByRole("heading", { name: "Ana Turma Validada", exact: true }),
  ).toBeVisible();
  await level.selectOption("4");
  await modal
    .getByRole("button", { name: "Salvar e concluir", exact: true })
    .click();
  await expect(
    modal.getByRole("heading", { name: "Avaliações concluídas", exact: true }),
  ).toBeVisible();
});
