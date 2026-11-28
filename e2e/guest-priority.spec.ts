import { expect as baseExpect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";

const expect = baseExpect.configure({ timeout: 30000 });
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator,"onLine",{ get: () => true }));
});
const id = "11111111-1111-4111-8111-111111111111";
const guestName = "Convidado de teste com nome comprido";
for (const [width, theme] of [[320, "dark"], [1280, "light"]] as const) {
  test(`${width}px ${theme}: guests stay separate, admin explains refused release and print includes the condition`, async ({ page, context, request }, testInfo) => {
    test.setTimeout(150000);
    await request.post("http://127.0.0.1:3101/__test__/usability", { data: { guestScenario: true } });
    await page.setViewportSize({ width, height: 950 });
    await page.addInitScript(value => localStorage.setItem("volley-theme", value), theme);
    await page.goto(`/volei/jogo/${id}`);
    const roster = page.locator(".game-roster");
    await expect(roster.getByText(guestName, { exact: true })).toHaveCount(0);
    await roster.getByRole("button", { name: /Convidados/ }).click();
    await expect(roster.getByText(guestName, { exact: true })).toBeVisible();
    await expect(roster.getByText("Convidado · aguarda saída de membro e liberação", { exact: true })).toBeVisible();
    await expect(roster).toContainText("Estar na lista da portaria não garante participação no jogo.");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath("public-guests.png"), fullPage: true });

    await context.addCookies([{ name: "sb-127-auth-token", value: fixtureAdminSession(), domain: "127.0.0.1", path: "/" }]);
    await page.goto(`/admin/volei/${id}`);
    await page.getByRole("button", { name: `Liberar ${guestName} para jogar` }).click();
    await expect(page.getByText("O convidado só pode jogar após a saída de um membro registrada na quadra.", { exact: true }).first()).toBeVisible();

    await page.goto(`/admin/volei/${id}/portaria`);
    const sheet = page.locator(".gate-sheet");
    await expect(sheet.getByRole("cell", { name: new RegExp(guestName) })).toBeVisible();
    await expect(sheet).toContainText("Convidados só jogam após a saída de um membro");
    await expect(sheet.getByText("Aguarda liberação para jogar", { exact: true })).toBeVisible();
    await expect(sheet.locator('[data-slot="volley-print-logo"]')).toBeVisible();
    await expect(sheet.locator('[data-slot="blank-print-row"]')).toHaveCount(16);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".gate-guest-notice")).toBeVisible();
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.screenshot({ path: testInfo.outputPath("printed-guests.png"), fullPage: true });
    await request.post("http://127.0.0.1:3101/__test__/usability", { data: { reset: true } });
  });
}
