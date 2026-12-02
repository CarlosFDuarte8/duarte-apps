import { expect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";

const endpoint = "http://127.0.0.1:3101/__test__/usability";
const route = "/admin/volei/11111111-1111-4111-8111-111111111111/portaria";

test.afterEach(async ({ request }) => {
  await request.post(endpoint, { data: { reset: true } });
});

for (const [width, theme] of [
  [390, "dark"],
  [1280, "light"],
] as const) {
  test(`${width}px ${theme}: waiting list is optional in the preview and printed sheet`, async ({
    page,
    context,
    request,
  }) => {
    await request.post(endpoint, { data: { status: "espera" } });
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
    await page.goto(route);
    const toggle = page.getByRole("checkbox", {
      name: "Incluir lista de espera na impressão (1)",
      exact: true,
    });
    const sheet = page.locator(".gate-sheet");
    const waiting = sheet.getByRole("table", {
      name: "Lista de espera · 1",
      exact: true,
    });
    await expect(toggle).not.toBeChecked();
    await expect(waiting).toHaveCount(0);
    await expect(sheet.locator('[data-slot="blank-print-row"]')).toHaveCount(
      17,
    );
    await toggle.check();
    await expect(waiting.locator("tbody tr")).toHaveCount(1);
    await expect(sheet).toContainText("Lista de espera — sem vaga confirmada.");
    await expect(sheet).toContainText("Total na lista da portaria: 1 pessoas");
    await expect(sheet.locator('[data-slot="blank-print-row"]')).toHaveCount(
      17,
    );
    await expect(sheet).not.toContainText(
      /5561999999999|1995-01-01|Contato de emergência/,
    );
    await page.evaluate(() => {
      window.print = () => {
        document.documentElement.dataset.printRequested = "true";
      };
    });
    await page
      .getByRole("button", { name: "Imprimir lista da portaria", exact: true })
      .click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-print-requested",
      "true",
    );
    await page.emulateMedia({ media: "print" });
    await expect(waiting).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Opções de impressão" }),
    ).toBeHidden();
    await expect(page.locator(".gate-guest-notice").first()).toBeVisible();
    await expect(
      sheet.locator('[data-slot="volley-print-logo"]'),
    ).toBeVisible();
    await page.emulateMedia({ media: "screen" });
    await toggle.uncheck();
    await page.emulateMedia({ media: "print" });
    await expect(waiting).toHaveCount(0);
    await expect(
      sheet.getByRole("table", { name: "Convidados · 1", exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
}
