import { expect, test } from "@playwright/test";
import sharp from "sharp";

const fixture = "http://127.0.0.1:3101/__test__/";
test.afterEach(async ({ request }) => {
  await request.post(`${fixture}birth-date`, { data: { reset: true } });
  await request.post(`${fixture}usability`, { data: { reset: true } });
});

for (const [width,theme] of [[320,"dark"],[1280,"light"]] as const) {
  test(`${width}px ${theme}: a new member requests approval in Meu cadastro without a game`, async ({ page,request },testInfo) => {
    test.setTimeout(150_000);
    await request.post(`${fixture}birth-date`, { data: { isNew: true,noGame: true } });
    await page.setViewportSize({ width,height: 950 });
    await page.addInitScript(value => localStorage.setItem("volley-theme",value),theme);
    await page.goto("/volei/meu-cadastro");
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByLabel("Seu nome completo")).toHaveCount(0);
    await page.getByLabel("Celular com DDD").fill("(61) 99999-1234");
    await page.getByRole("button", { name: "Continuar com meu celular" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Este número ainda não está cadastrado" })).toBeVisible();
    const name = page.getByLabel("Seu nome completo");
    const formattedName = width <= 600 ? "Abigail de Jesus" : "Nova Participante";
    await name.fill(width <= 600 ? "abigail de jesus" : "nova participante");
    if (width <= 600) await expect(page.locator(".vp-avatar")).toHaveText("AJ");
    await name.blur();
    await expect(name).toHaveValue(formattedName);
    const studentChoice = page.getByLabel("Você é aluno?", { exact: true });
    await expect(studentChoice).toBeVisible();
    await studentChoice.selectOption("yes");
    await expect(page.getByLabel("Hora de início da aula", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Hora de início da aula", { exact: true }).locator('option[value="18"]')).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Solicitar aprovação do cadastro" })).toBeDisabled();
    await studentChoice.selectOption("no");
    await expect(page.getByLabel("Hora de início da aula", { exact: true })).toHaveCount(0);
    await expect(page.locator('label').filter({ hasText: "Seu nome completo" }).locator(".volley-required-mark")).toBeVisible();
    await expect(page.getByLabel("Escolher foto de identificação")).not.toHaveAttribute("required");
    if (width > 600) {
      const photo = await sharp({ create: { width: 160,height: 120,channels: 3,background: "#00599c" } }).png().toBuffer();
      await page.getByLabel("Escolher foto de identificação").setInputFiles({ name: "foto.png",mimeType: "image/png",buffer: photo });
      const crop = page.getByRole("dialog", { name: "Ajustar foto" });
      await expect(crop).toBeVisible();
      await crop.getByRole("button", { name: "Usar esta foto" }).click();
      await expect(crop).toHaveCount(0);
      await expect(page.getByRole("img", { name: "Foto de Nova Participante" })).toBeVisible();
    }
    await page.getByLabel("Data de nascimento", { exact: true }).fill("2026-09-04");
    await expect(page.getByRole("alert").filter({ hasText: "14 anos completos" })).toBeVisible();
    await expect(page.getByLabel("Você é aluno?", { exact: true })).toBeVisible();
    await page.getByLabel("Data de nascimento", { exact: true }).fill("1995-01-01");
    const student = page.getByLabel("Você é aluno?", { exact: true });
    await expect(student).toBeVisible();
    await expect(page.getByRole("button", { name: "Continuar com os dados da turma" })).toHaveCount(0);
    await student.selectOption("no");
    await expect(page.getByLabel("Hora de início da aula", { exact: true })).toHaveCount(0);
    if (width > 600) {
      await student.selectOption("yes");
      await expect(page.getByRole("button", { name: "Solicitar aprovação do cadastro" })).toBeDisabled();
      await page.getByRole("checkbox").first().check();
      await page.getByLabel("Hora de início da aula", { exact: true }).selectOption("17");
      await page.getByLabel("Minutos de início da aula", { exact: true }).selectOption("00");
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("registration-without-game.png"),fullPage: true });
    await page.getByRole("button", { name: "Solicitar aprovação do cadastro" }).click();
    await expect(page.getByText("Cadastro aguardando aprovação", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: formattedName, exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Salvar dados do cadastro" })).toBeVisible();
    await expect(page.getByLabel("Seu nome completo")).toHaveCount(0);
    await page.reload();
    await expect(page.getByText("Cadastro aguardando aprovação", { exact: true })).toBeVisible();
    if (width > 600) {
      const avatar = page.getByRole("img", { name: "Foto de Nova Participante" });
      await expect(avatar).toBeVisible();
      await expect(avatar).toHaveAttribute("src", /storage\/v1\/object\/sign/);
    }
  });
}

test("editing an unknown phone returns to lookup and opens the existing profile without duplicating it", async ({ page,request }) => {
  test.setTimeout(120_000);
  await request.post(`${fixture}usability`, { data: { bound: false,noGame: true } });
  await page.goto("/volei/meu-cadastro");
  await page.getByLabel("Celular com DDD").fill("(61) 99999-4321");
  await page.getByRole("button", { name: "Continuar com meu celular" }).click();
  await expect(page.getByLabel("Seu nome completo")).toBeVisible();
  await page.getByLabel("Celular com DDD").fill("(61) 99999-9999");
  await expect(page.getByLabel("Seu nome completo")).toHaveCount(0);
  await page.getByRole("button", { name: "Continuar com meu celular" }).click();
  await expect(page.getByRole("button", { name: "Salvar dados do cadastro" })).toBeVisible();
  await expect(page.getByLabel("Data de nascimento", { exact: true })).toHaveValue("1995-01-01");
  await expect(page.getByText("Cadastro aguardando aprovação", { exact: true })).toHaveCount(0);
});

test("an existing phone on another device never exposes a new registration form", async ({ page,request }) => {
  test.setTimeout(120_000);
  await request.post(`${fixture}usability`, { data: { bound: true } });
  await page.goto("/volei/meu-cadastro");
  await page.getByLabel("Celular com DDD").fill("(61) 99999-9999");
  await page.getByRole("button", { name: "Continuar com meu celular" }).click();
  await expect(page.getByRole("main").getByRole("alert").filter({ hasText: "Peça a liberação ao responsável" })).toBeVisible();
  await expect(page.getByLabel("Seu nome completo")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Solicitar aprovação do cadastro" })).toHaveCount(0);
});
