import { devices, expect, test } from "@playwright/test";
import { networkInterfaces } from "node:os";
import { fixtureAdminSession } from "./admin-session";

const endpoint = "http://127.0.0.1:3101/__test__/court";
const route = "/admin/volei/11111111-1111-4111-8111-111111111111/quadra";
const name = "Ana de Albuquerque Nome Extenso para Conferir a Quadra";
// Exercise the same LAN origin used by phones instead of only localhost.
const host =
  process.env.VOLLEY_E2E_LAN_HOST ??
  Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .find((address) => !address.internal && address.family === "IPv4")
    ?.address ??
  "127.0.0.1";
test.use({ browserName: "webkit", launchOptions: {} });

for (const device of ["iPhone 13", "iPad (gen 7)"]) {
  test.describe(device, () => {
    const options = devices[device];
    test.use({
      viewport: options.viewport,
      userAgent: options.userAgent,
      deviceScaleFactor: options.deviceScaleFactor,
      isMobile: options.isMobile,
      hasTouch: options.hasTouch,
    });

    test("touch opens arrivals, live mode and nested dialogs repeatedly", async ({
      page,
      context,
      request,
    }) => {
      await request.post(endpoint, { data: {} });
      await context.addCookies([
        {
          name: "sb-127-auth-token",
          value: fixtureAdminSession(),
          domain: host,
          path: "/",
        },
      ]);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (
          message.type() === "error" &&
          message.text().includes("Each child in a list")
        )
          errors.push(message.text());
      });
      await page.goto(`http://${host}:3100${route}`);
      if (process.env.VOLLEY_E2E_PRODUCTION !== "1") {
        const script = await page
          .locator('script[src*="/_next/static/"]')
          .first()
          .getAttribute("src");
        expect(script).toBeTruthy();
        const url = new URL(script!, page.url()).href;
        const allowed = await request.get(url, {
          headers: { Origin: `http://${host}:3100` },
        });
        expect(allowed.status()).toBe(200);
        const blocked = await request.get(url, {
          headers: { Origin: "http://untrusted.example" },
        });
        expect(blocked.status()).toBe(403);
      }
      for (let attempt = 0; attempt < 2; attempt++) {
        await page
          .getByRole("button", { name: "Registrar chegadas", exact: true })
          .tap();
        await expect(
          page.getByRole("heading", {
            name: "Registrar chegadas",
            exact: true,
          }),
        ).toBeVisible();
        await page
          .getByRole("button", { name: `Emergência de ${name}`, exact: true })
          .tap();
        await expect(
          page.getByRole("dialog", {
            name: `Emergência de ${name}`,
            exact: true,
          }),
        ).toBeVisible();
        await page
          .getByRole("button", { name: "Fechar janela", exact: true })
          .tap();
        await page
          .getByRole("button", {
            name: "Voltar à gestão da quadra",
            exact: true,
          })
          .tap();
        await page
          .getByRole("button", { name: "Abrir modo jogo", exact: true })
          .tap();
        const mode = page.getByRole("dialog", {
          name: "Modo jogo",
          exact: true,
        });
        await expect(mode).toBeVisible();
        await mode.getByRole("button", { name: "Chegadas", exact: true }).tap();
        await mode
          .getByRole("button", {
            name: new RegExp(`^Alterar nível de ${name}:`),
          })
          .tap();
        await expect(
          page.getByRole("dialog", { name: /nível/i }).last(),
        ).toBeVisible();
        await page
          .getByRole("button", { name: "Fechar janela", exact: true })
          .tap();
        await mode.getByRole("button", { name: "Sair", exact: true }).tap();
        await expect(mode).toHaveCount(0);
      }
      expect(errors).toEqual([]);
      await request.post(endpoint, { data: { reset: true } });
    });
  });
}
