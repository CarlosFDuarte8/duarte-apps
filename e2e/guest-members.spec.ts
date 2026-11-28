import { expect as baseExpect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";
const expect = baseExpect.configure({ timeout: 30000 });
const guestName = "Convidado de teste com nome comprido";
const targetName =
  "Participante com nome e sobrenome muito compridos para testar no celular";
const targetId = "22222222-2222-4222-8222-222222222222";
const event = "11111111-1111-4111-8111-111111111111";
test.beforeEach(async ({ request, page }) => {
  await request.post("http://127.0.0.1:3101/__test__/guest-members", {
    data: {},
  });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "onLine", { get: () => true }),
  );
});
test.afterEach(async ({ request }) => {
  await request.post("http://127.0.0.1:3101/__test__/guest-members", {
    data: { reset: true },
  });
  await request.post("http://127.0.0.1:3101/__test__/member-list", {
    data: { reset: true },
  });
});
for (const [width, theme] of [
  [320, "dark"],
  [1440, "light"],
] as const) {
  test(`${width}px ${theme}: merge guest with an existing member without changing the invitation`, async ({
    page,
    context,
    request,
  }, info) => {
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
    await page.goto("/admin/volei/convidados");
    await page
      .getByRole("button", { name: `Mesclar ${guestName}`, exact: true })
      .click();
    const modal = page.getByRole("dialog", {
      name: "Mesclar com membro",
      exact: true,
    });
    await modal
      .getByRole("combobox", {
        name: "Membro que representa esta pessoa",
        exact: true,
      })
      .selectOption(targetId);
    await request.post("http://127.0.0.1:3101/__test__/guest-members", {
      data: { failNext: true },
    });
    await modal
      .getByRole("button", { name: "Confirmar mesclagem", exact: true })
      .click();
    await expect(
      modal.getByText("Falha simulada. Confira o cadastro e tente novamente.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(modal.getByRole("combobox")).toHaveValue(targetId);
    await modal.screenshot({ path: info.outputPath("guest-merge.png") });
    await modal
      .getByRole("button", { name: "Confirmar mesclagem", exact: true })
      .click();
    await expect(modal).toHaveCount(0);
    await expect(page.getByText(/Cadastro vinculado a/)).toContainText(
      targetName,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const state = await (
      await request.get("http://127.0.0.1:3101/__test__/guest-members")
    ).json();
    expect(state.links[0].member_id).toBe(targetId);
    expect(state.guest.status).toBe("espera");
    expect(state.members).toHaveLength(1);
  });
  test(`${width}px ${theme}: member level changes in place without losing filters`, async ({
    page,
    context,
    request,
  }, info) => {
    await request.post("http://127.0.0.1:3101/__test__/guest-members", {
      data: { reset: true },
    });
    await request.post("http://127.0.0.1:3101/__test__/member-list", {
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
    await page.setViewportSize({ width, height: 950 });
    await page.addInitScript(
      (value) => localStorage.setItem("volley-theme", value),
      theme,
    );
    await page.goto("/admin/volei/membros");
    await page.getByLabel("Buscar membro", { exact: true }).fill("Ana");
    await page
      .getByRole("button", { name: /Alterar nível de Ana Turma Validada:/ })
      .click();
    const modal = page.getByRole("dialog", {
      name: "Nível de Ana Turma Validada",
      exact: true,
    });
    await modal
      .getByRole("combobox", { name: "Nível", exact: true })
      .selectOption("5");
    await modal
      .getByRole("button", { name: "Salvar nível", exact: true })
      .click();
    await expect(modal).toHaveCount(0);
    await expect(
      page.getByRole("button", {
        name: "Alterar nível de Ana Turma Validada: Muito avançado",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: "Alterar nível de Ana Turma Validada: Muito avançado",
        exact: true,
      })
      .click();
    await expect(
      modal.getByRole("combobox", { name: "Nível", exact: true }),
    ).toHaveValue("5");
    await modal
      .getByRole("button", { name: "Fechar janela", exact: true })
      .click();
    await expect(page.getByLabel("Buscar membro", { exact: true })).toHaveValue(
      "Ana",
    );
    await expect(page).toHaveURL(/\/admin\/volei\/membros$/);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("member-quick-level.png"),
      fullPage: true,
    });
  });
}
test("promotion collects required data and never books a game", async ({
  page,
  context,
  request,
}) => {
  await request.post("http://127.0.0.1:3101/__test__/guest-members", {
    data: { incomplete: true },
  });
  await context.addCookies([
    {
      name: "sb-127-auth-token",
      value: fixtureAdminSession(),
      domain: "127.0.0.1",
      path: "/",
    },
  ]);
  await page.goto("/admin/volei/convidados");
  await page
    .getByRole("button", { name: `Promover ${guestName}`, exact: true })
    .click();
  const modal = page.getByRole("dialog", {
    name: "Promover convidado a membro",
    exact: true,
  });
  await modal
    .getByRole("button", { name: "Confirmar promoção a membro", exact: true })
    .click();
  expect(
    (
      await (
        await request.get("http://127.0.0.1:3101/__test__/guest-members")
      ).json()
    ).writes,
  ).toHaveLength(0);
  await modal
    .getByRole("textbox", { name: "Celular com DDD", exact: false })
    .fill("61988887777");
  await modal
    .getByLabel("Data de nascimento", { exact: true })
    .fill("1998-01-01");
  await modal
    .getByRole("button", { name: "Confirmar promoção a membro", exact: true })
    .click();
  await expect(modal).toHaveCount(0);
  const state = await (
    await request.get("http://127.0.0.1:3101/__test__/guest-members")
  ).json();
  expect(state.members).toHaveLength(2);
  expect(state.guest.status).toBe("espera");
  expect(state.members[1]).toMatchObject({
    phone: "+5561988887777",
    birth_date: "1998-01-01",
    device_secret_hash: null,
  });
});
test("invitation shows only a matching member's name and server refusal stays private", async ({
  page,
  context,
  request,
},info) => {
  await page.setViewportSize({ width: 320,height: 950 });
  await request.post("http://127.0.0.1:3101/__test__/guest-members", {
    data: { invite: true },
  });
  await context.addCookies([
    {
      name: "volley_device_v1",
      value: "a".repeat(64),
      domain: "127.0.0.1",
      path: "/volei",
    },
  ]);
  await page.goto(`/volei/jogo/${event}`);
  await page
    .getByLabel("Nome do convidado", { exact: true })
    .fill("joao de sa");
  const notice = page
    .getByRole("status")
    .filter({ hasText: "Já existe cadastro de membro com este nome:" });
  await expect(notice).toContainText("João de Sá");
  await expect(notice).not.toContainText("1995");
  await expect(notice).not.toContainText("+55");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await notice.screenshot({ path: info.outputPath("guest-member-warning.png") });
  await expect(
    page.getByRole("button", {
      name: "Solicitar vaga para convidado",
      exact: true,
    }),
  ).toBeDisabled();
  await page
    .getByLabel("Nome do convidado", { exact: true })
    .fill("Outra Pessoa");
  await expect(notice).toHaveCount(0);
  await page
    .getByLabel("Telefone do convidado", { exact: true })
    .fill("61999991234");
  await page
    .getByRole("button", { name: "Solicitar vaga para convidado", exact: true })
    .click();
  await expect(
    page
      .locator(".game-signup")
      .getByText(/Já existe um cadastro de membro: João de Sá/)
      .first(),
  ).toBeVisible();
});
