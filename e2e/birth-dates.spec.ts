import { expect, test, type APIRequestContext } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";

const game = "/volei/jogo/11111111-1111-4111-8111-111111111111";
const configure = (request: APIRequestContext, input: object) =>
  request.post("http://127.0.0.1:3101/__test__/birth-date", { data: input });
test.afterEach(async ({ request }) => { await configure(request, { reset: true }); });

for (const [width, theme] of [[320, "dark"], [1280, "light"]] as const) {
  test(`${width}px ${theme}: existing member completes birth date once; only admin sees age`, async ({ page, context, request }, testInfo) => {
    test.setTimeout(150_000);
    await configure(request, {});
    await page.setViewportSize({ width, height: 950 });
    await page.addInitScript(value => localStorage.setItem("volley-theme", value), theme);
    await context.addCookies([{ name: "volley_device_v1", value: "a".repeat(64), domain: "127.0.0.1", path: "/" }]);
    await page.goto(game);
    await page.getByRole("button", { name: "Confirmar minha presença", exact: true }).click();
    const field = page.getByLabel("Data de nascimento", { exact: true });
    await expect(field).toBeVisible();
    await expect(field).toHaveAttribute("required", "");
    await expect(field).toBeVisible();
    expect(await field.evaluate(el => (el as HTMLInputElement).validity.valueMissing)).toBe(true);
    await field.fill("2099-01-01");
    expect(await field.evaluate(el => (el as HTMLInputElement).validity.rangeOverflow)).toBe(true);
    await field.fill("2026-09-04");
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("alert").filter({ hasText: "14 anos completos" })).toBeVisible();
    await expect(page.getByLabel("Você é aluno?", { exact: true })).toBeVisible();
    await field.fill("2010-05-10");
    await page.getByLabel("Você é aluno?", { exact: true }).selectOption("no");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("complete-birth-date.png"), fullPage: true });
    await page.getByRole("button", { name: "Salvar e continuar" }).click();
    await expect(field).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Você está na lista!" })).toBeVisible();
    await page.getByRole("button", { name: /cancelar participação/ }).click();
    await page.getByRole("button", { name: "Sim, não vou" }).click();
    await expect(page.getByRole("button", { name: "Confirmar minha presença" })).toBeVisible();
    await expect(field).toHaveCount(0);
    const confirm = page.getByRole("button", { name: "Confirmar minha presença", exact: true });
    if (await confirm.isEnabled()) {
      await confirm.click();
      await expect(page.getByRole("heading", { name: "Você está na lista!" })).toBeVisible();
    }
    const html = await (await page.goto(game))!.text();
    expect(html).not.toContain("2010-05-10");
    await expect(page.getByText(/Menor de 18/)).toHaveCount(0);
    await context.addCookies([{ name: "sb-127-auth-token", value: fixtureAdminSession(), domain: "127.0.0.1", path: "/" }]);
    await page.goto("/admin/volei/membros");
    await expect(page.getByText(/anos · Menor de 18/)).toBeVisible();
    await page.getByRole("button", { name: /^Filtros/ }).click();
    await page.getByLabel("Grupo e situação").selectOption("minors");
    await page.getByRole("button",{ name: "Aplicar filtros",exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "1 de 1 membros" })).toBeVisible();
    await page.getByRole("button", { name: /^Filtros/ }).click();
    await page.getByLabel("Grupo e situação").selectOption("adults");
    await page.getByRole("button",{ name: "Aplicar filtros",exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "0 de 1 membros" })).toBeVisible();
  });
}

test("new registration requires birth date and keeps membership approval", async ({ page, request }) => {
  test.setTimeout(120_000);
  await configure(request, { isNew: true });
  await page.goto(game);
  await page.getByLabel("Celular com DDD").fill("(61) 99999-1234");
  await page.getByRole("button", { name: "Continuar com meu celular" }).click();
  await expect(page.getByLabel("Seu nome completo")).toBeVisible();
  await page.getByLabel("Seu nome completo").fill("Nova participante");
  const field = page.getByLabel("Data de nascimento", { exact: true });
  await expect(field).toHaveAttribute("required", "");
  expect(await field.evaluate(el => (el as HTMLInputElement).validity.valueMissing)).toBe(true);
  await field.fill("2026-09-04");
  await expect(page.getByRole("alert").filter({ hasText: "14 anos completos" })).toBeVisible();
  await expect(page.getByLabel("Você é aluno?", { exact: true })).toBeVisible();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const birthday = `${Number(today.slice(0, 4)) - 14}${today.slice(4)}`;
  await expect(field).toHaveAttribute("max", birthday);
  await field.fill(birthday);
  await page.getByLabel("Você é aluno?", { exact: true }).selectOption("no");
  await page.getByRole("button", { name: "Solicitar aprovação do cadastro" }).click();
  await expect(page.getByText("Cadastro aguardando aprovação", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar minha presença" })).toHaveCount(0);
});

test("legacy personal link requests birth date before confirming", async ({ page, request }) => {
  test.setTimeout(120_000);
  await configure(request, { legacy: true });
  await page.goto(`/volei/${"a".repeat(64)}`);
  await page.getByRole("button", { name: "Confirmar minha presença", exact: true }).click();
  const field = page.getByLabel("Data de nascimento", { exact: true });
  await field.fill("2010-05-10");
  await page.getByLabel("Você é aluno?", { exact: true }).selectOption("no");
  await page.getByRole("button", { name: "Salvar e continuar" }).click();
  await expect(field).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Eu vou", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("an incorrect saved birth date requests correction and is findable by the administrator", async ({ page, context, request }) => {
  test.setTimeout(120_000);
  await configure(request, { birthDate: "2026-09-04" });
  await context.addCookies([{ name: "volley_device_v1", value: "a".repeat(64), domain: "127.0.0.1", path: "/" }]);
  await page.goto(game);
  await expect(page.locator(".game-signup")).toContainText("14 anos completos");
  await page.getByRole("button", { name: "Confirmar minha presença", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Confira seus dados" });
  await expect(dialog.getByLabel("Data de nascimento", { exact: true })).toHaveValue("2026-09-04");
  await expect(dialog.getByRole("alert")).toContainText("14 anos completos");
  await expect(dialog.getByLabel("Você é aluno?", { exact: true })).toBeVisible();
  await dialog.getByRole("link", { name: "abra Meu cadastro" }).click();
  await expect(page.getByLabel("Data de nascimento", { exact: true })).toHaveValue("2026-09-04");
  await context.addCookies([{ name: "sb-127-auth-token", value: fixtureAdminSession(), domain: "127.0.0.1", path: "/" }]);
  await page.goto("/admin/volei/membros");
  await page.getByRole("button", { name: /^Filtros/ }).click();
  await page.getByLabel("Grupo e situação").selectOption("invalid-age");
  await page.getByRole("button",{ name: "Aplicar filtros",exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "1 de 1 membros" })).toBeVisible();
  await expect(page.locator(".vm-member-statuses")).toContainText("Nascimento: conferir idade mínima");
});
