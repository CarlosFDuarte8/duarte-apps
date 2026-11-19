import { expect as baseExpect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";

const expect = baseExpect.configure({ timeout: 30000 });
const id = "11111111-1111-4111-8111-111111111111";
test.beforeEach(async ({ page }) => {
  // This suite targets a loopback fixture, regardless of Windows' WAN status.
  await page.addInitScript(() => Object.defineProperty(navigator,"onLine",{ get: () => true }));
});
test.afterEach(async ({ request }) => {
  await request.post("http://127.0.0.1:3101/__test__/access",{ data: { reset: true } });
});
for (const [width,theme] of [[320,"dark"],[1280,"light"]] as const) {
  test(`${width}px ${theme}: owner creates a custom profile, invites a member and revokes access`,async ({ page,context,request },testInfo) => {
    test.setTimeout(150000);
    await request.post("http://127.0.0.1:3101/__test__/access",{ data: { owner: true } });
    await context.addCookies([{ name: "sb-127-auth-token",value: fixtureAdminSession(),domain: "127.0.0.1",path: "/" }]);
    await page.setViewportSize({ width,height: 950 });
    await page.addInitScript(value => localStorage.setItem("volley-theme",value),theme);
    await page.goto("/admin/volei/acessos");
    await expect(page.getByRole("heading",{ name: "Acessos e perfis",exact: true })).toBeVisible();
    await expect(page.locator("main")).toHaveCount(1);
    const profile = page.locator("form").filter({ has: page.getByRole("heading",{ name: "Criar perfil",exact: true }) });
    await profile.getByLabel("Nome do perfil").fill("Aprovar e inativar");
    await profile.getByRole("checkbox",{ name: /Aprovar ou recusar novos membros/ }).check();
    await profile.getByRole("checkbox",{ name: /Ativar e inativar membros/ }).check();
    await profile.getByRole("button",{ name: "Salvar perfil",exact: true }).click();
    await expect(page.getByRole("button",{ name: "Editar Aprovar e inativar" })).toBeVisible();
    const assignment = page.locator("form").filter({ has: page.getByRole("heading",{ name: "Vincular membro a um perfil" }) });
    await assignment.getByLabel("Membro",{ exact: false }).selectOption("22222222-2222-4222-8222-222222222222");
    await assignment.getByLabel("Perfil de acesso").selectOption({ label: "Aprovar e inativar" });
    await assignment.getByLabel("E-mail do auxiliar").fill("helper@example.test");
    await assignment.getByRole("button",{ name: "Salvar acesso do membro" }).click();
    await expect(page.getByLabel("Link de ativação do auxiliar")).toHaveValue(/\/volei\/ativar-acesso\?token_hash=/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("access-profiles.png"),fullPage: true });
    await page.getByRole("button",{ name: "Revogar acesso",exact: true }).click();
    await page.getByRole("button",{ name: "Confirmar revogação" }).click();
    await expect(page.getByText("Revogado",{ exact: true })).toBeVisible();
  });
}
test("review-only helper sees limited member actions, cannot open privileged routes and can approve",async ({ page,context,request }) => {
  test.setTimeout(150000);
  await request.post("http://127.0.0.1:3101/__test__/access",{ data: { permissions: ["members.review"] } });
  await context.addCookies([{ name: "sb-127-auth-token",value: fixtureAdminSession(),domain: "127.0.0.1",path: "/" }]);
  await page.goto("/admin/volei");
  await expect(page.getByRole("link",{ name: "Gerenciar membros",exact: true })).toBeVisible();
  await expect(page.getByRole("link",{ name: "Acessos e perfis",exact: true })).toHaveCount(0);
  await page.getByRole("link",{ name: "Gerenciar membros",exact: true }).click();
  await expect(page.getByRole("button",{ name: "Aprovar Novo membro pendente" })).toBeVisible();
  await expect(page.getByRole("button",{ name: /Inativar/ })).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/Nascimento|5561999999999|1995-01-01|Contato de emergência/);
  await page.getByRole("button",{ name: "Aprovar Novo membro pendente" }).click();
  await expect(page.getByRole("button",{ name: "Aprovar Novo membro pendente" })).toHaveCount(0);
  for (const path of [`/admin/volei/${id}/portaria`,`/admin/volei/${id}/quadra`]) {
    await page.goto(path); await expect(page).toHaveURL(/\/admin\/volei\?denied=1$/);
  }
  await page.goto("/admin/volei/acessos");
  await expect(page).toHaveURL(/\/admin\/login\?denied=1$/);
});
test("portaria-only helper prints names without member administration or private data",async ({ page,context,request }) => {
  await request.post("http://127.0.0.1:3101/__test__/access",{ data: { permissions: ["gate.print"] } });
  await context.addCookies([{ name: "sb-127-auth-token",value: fixtureAdminSession(),domain: "127.0.0.1",path: "/" }]);
  await page.goto(`/admin/volei/${id}/portaria`);
  await expect(page.locator(".gate-sheet")).toBeVisible();
  await expect(page.locator(".gate-sheet")).not.toContainText(/5561999999999|1995-01-01|Contato de emergência/);
  await expect(page.getByRole("link",{ name: "Membros",exact: true })).toHaveCount(0);
  await page.goto("/admin/volei/membros");
  await expect(page).toHaveURL(/\/admin\/volei\?denied=1$/);
});
test("a personal invitation defines a password and opens the helper panel",async ({ page,request }) => {
  test.setTimeout(150000);
  await request.post("http://127.0.0.1:3101/__test__/access",{ data: { permissions: ["gate.print"] } });
  const errors: string[] = [];
  page.on("pageerror",error => errors.push(error.message));
  await page.goto(`/volei/ativar-acesso?token_hash=${"c".repeat(64)}&type=invite`);
  await page.getByLabel("Crie sua senha").fill("Helper-Test-123!");
  await page.getByLabel("Repita a senha").fill("Helper-Test-123!");
  await page.getByRole("button",{ name: "Definir senha e acessar" }).click();
  await expect(page).toHaveURL(/\/admin\/volei$/);
  await expect(page.getByRole("heading",{ name: "Olá, Auxiliar" })).toBeVisible();
  expect(errors).toEqual([]);
});
