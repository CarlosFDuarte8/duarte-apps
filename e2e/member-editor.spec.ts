import { expect as baseExpect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";
const expect = baseExpect.configure({ timeout: 30000 });
const memberId = "22222222-2222-4222-8222-222222222222";
const route = `/admin/volei/membros/${memberId}`;
test.beforeEach(async ({ page, context, request }) => {
  await request.post("http://127.0.0.1:3101/__test__/member-editor", {
    data: {},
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
  await request.post("http://127.0.0.1:3101/__test__/member-editor", {
    data: { reset: true },
  });
});

for (const [width, theme] of [
  [320, "dark"],
  [1440, "light"],
] as const) {
  test(`${width}px ${theme}: editor preserves drafts, saves all sections and displays linked history`, async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 950 });
    await page.addInitScript(
      (value) => localStorage.setItem("volley-theme", value),
      theme,
    );
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(route);
    await expect(page.locator("main")).toHaveCount(1);
    const registration = page.getByRole("tabpanel", {
      name: "Cadastro",
      exact: true,
    });
    await registration
      .getByLabel("Nome", { exact: true })
      .fill("Ana Teste Atualizada");
    await page.getByRole("tab", { name: "Participação", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Aluno e turma", exact: true }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Cadastro", exact: true }).click();
    await expect(registration.getByLabel("Nome", { exact: true })).toHaveValue(
      "Ana Teste Atualizada",
    );
    await registration
      .getByRole("button", { name: "Salvar contato", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Ana Teste Atualizada", exact: true }),
    ).toBeVisible();
    await expect(
      registration.getByLabel("Escolher foto de identificação"),
    ).toHaveCount(1);
    await registration
      .getByLabel("Nome do contato", { exact: true })
      .fill("Maria Teste");
    await registration
      .getByRole("button", { name: "Salvar dados do cadastro", exact: true })
      .click();
    await expect(
      registration.getByText("Cadastro atualizado.", { exact: true }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Participação", exact: true }).click();
    const participation = page.getByRole("tabpanel", {
      name: "Participação",
      exact: true,
    });
    await participation
      .getByRole("button", { name: "Salvar turma validada", exact: true })
      .click();
    await expect(participation.getByText(/Dias aprovados:/)).toContainText(
      "Terça",
    );
    const preferences = participation
      .locator("form")
      .filter({
        has: page.getByRole("button", {
          name: "Salvar preferências",
          exact: true,
        }),
      });
    await preferences
      .getByRole("checkbox", { name: "Quarta", exact: true })
      .check();
    await preferences
      .getByRole("button", { name: "Salvar preferências", exact: true })
      .click();
    await expect(
      preferences.getByText("Preferências salvas.", { exact: true }),
    ).toBeVisible();
    await participation
      .getByRole("combobox", { name: "Nível", exact: true })
      .selectOption("4");
    await participation
      .getByRole("button", { name: "Salvar nível", exact: true })
      .click();
    await expect(
      participation.getByText("Nível atualizado.", { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath("member-participation.png"),
      fullPage: true,
    });
    await page.getByRole("tab", { name: "Histórico", exact: true }).click();
    await expect(
      page.getByText("Ajuste inicial", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Convidados deste membro",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Ver cadastro", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Ajustar pontos", exact: true })
      .click();
    const modal = page.getByRole("dialog", {
      name: "Ajustar pontos",
      exact: true,
    });
    await modal.getByLabel("Quantidade de pontos", { exact: true }).fill("3");
    await modal
      .getByLabel("Motivo dos pontos", { exact: true })
      .fill("Apoio na organização");
    await modal.screenshot({
      path: testInfo.outputPath("member-points-modal.png"),
    });
    await modal
      .getByRole("button", { name: "Adicionar pontos", exact: true })
      .click();
    await expect(modal).toHaveCount(0);
    await expect(
      page.getByText("Apoio na organização", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Ajustar pontos", exact: true })
      .click();
    await modal
      .getByRole("combobox", { name: "Operação", exact: true })
      .selectOption("remove");
    await modal.getByLabel("Quantidade de pontos", { exact: true }).fill("1");
    await modal
      .getByLabel("Motivo dos pontos", { exact: true })
      .fill("Correção de lançamento");
    await modal
      .getByRole("button", { name: "Retirar pontos", exact: true })
      .click();
    await expect(modal).toHaveCount(0);
    await expect(
      page.getByText("Correção de lançamento", { exact: true }),
    ).toBeVisible();
    const result = await (
      await request.get("http://127.0.0.1:3101/__test__/member-editor")
    ).json();
    expect(result.member).toMatchObject({
      name: "Ana Teste Atualizada",
      emergency_name: "Maria Teste",
      student_weekdays: [2],
      preferred_weekdays: [3],
      skill_level: 4,
      points: 4,
    });
    await page.getByRole("tab", { name: "Cadastro", exact: true }).click();
    await page.screenshot({
      path: testInfo.outputPath("member-registration.png"),
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("confirmation modals do not mutate on cancel, stay open on failure and execute management actions explicitly", async ({
  page,
  request,
}) => {
  test.setTimeout(180000);
  await page.goto(route);
  await page.getByRole("button", { name: "Desativar", exact: true }).click();
  let dialog = page.getByRole("alertdialog", {
    name: "Desativar membro?",
    exact: true,
  });
  await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
  let state = await (
    await request.get("http://127.0.0.1:3101/__test__/member-editor")
  ).json();
  expect(state.writes).toHaveLength(0);
  await page.getByRole("button", { name: "Bloquear", exact: true }).click();
  dialog = page.getByRole("alertdialog", {
    name: "Bloquear participação?",
    exact: true,
  });
  await dialog
    .getByLabel("Motivo do bloqueio", { exact: true })
    .fill("Orientação da organização");
  await request.post("http://127.0.0.1:3101/__test__/member-editor", {
    data: { failNext: true },
  });
  await dialog
    .getByRole("button", { name: "Confirmar bloqueio", exact: true })
    .click();
  await expect(
    dialog.getByText("Falha simulada. Tente novamente.", { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByLabel("Motivo do bloqueio", { exact: true }),
  ).toHaveValue("Orientação da organização");
  await dialog
    .getByRole("button", { name: "Confirmar bloqueio", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText(/Motivo do bloqueio: Orientação/)).toBeVisible();
  await page.getByRole("button", { name: "Desbloquear", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirmar desbloqueio", exact: true })
    .click();
  await page.getByRole("button", { name: "Desativar", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirmar desativação", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Reativar", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reativar", exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirmar reativação", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Liberar acesso em outro aparelho",
      exact: true,
    })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirmar liberação de acesso", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Excluir membro", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Cancelar", exact: true })
    .click();
  state = await (
    await request.get("http://127.0.0.1:3101/__test__/member-editor")
  ).json();
  expect(state.member).toMatchObject({
    is_active: true,
    blocked: false,
    device_secret_hash: null,
  });
  expect(
    state.writes.filter(
      (write: { method: string }) => write.method === "DELETE",
    ),
  ).toHaveLength(0);
  await page
    .getByRole("button", { name: "Excluir membro", exact: true })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Confirmar exclusão", exact: true })
    .click();
  await expect(page).toHaveURL(/\/admin\/volei\/membros$/);
});

test("minor guardian review and membership approval remain available", async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  await request.post("http://127.0.0.1:3101/__test__/member-editor", {
    data: { minor: true, pending: true },
  });
  await page.goto(route);
  await page
    .getByRole("button", { name: "Aprovar entrada no grupo", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Aprovar entrada no grupo", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("checkbox", {
      name: "Responsável apresentado à organização",
      exact: true,
    })
    .check();
  await page
    .getByRole("checkbox", {
      name: "Declaração recebida e conferida",
      exact: true,
    })
    .check();
  await page
    .getByRole("button", { name: "Salvar conferência", exact: true })
    .click();
  await expect
    .poll(
      async () =>
        (
          await (
            await request.get("http://127.0.0.1:3101/__test__/member-editor")
          ).json()
        ).guardian,
    )
    .toEqual({ guardian_presented: true, declaration_received: true });
  const state = await (
    await request.get("http://127.0.0.1:3101/__test__/member-editor")
  ).json();
  expect(state.member.membership_status).toBe("approved");
  expect(state.guardian).toEqual({
    guardian_presented: true,
    declaration_received: true,
  });
});
