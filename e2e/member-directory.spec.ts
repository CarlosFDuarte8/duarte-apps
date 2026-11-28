import { expect, test } from "@playwright/test";
import { fixtureAdminSession } from "./admin-session";

test.afterEach(async ({ request }) => {
  await request.post("http://127.0.0.1:3101/__test__/member-list", {
    data: { reset: true },
  });
});

for (const theme of ["light", "dark", "system"] as const) {
  test(`${theme}: member directory fits all requested widths and retains accessible layouts`, async ({
    page,
    context,
    request,
  }, info) => {
    test.setTimeout(150000);
    await request.post("http://127.0.0.1:3101/__test__/member-list", {
      data: { layout: true },
    });
    await context.addCookies([
      {
        name: "sb-127-auth-token",
        value: fixtureAdminSession(),
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
    await page.emulateMedia({
      colorScheme: theme === "light" ? "light" : "dark",
    });
    await page.addInitScript((value) => {
      localStorage.setItem("volley-theme", value);
      Object.defineProperty(navigator, "onLine", { get: () => true });
    }, theme);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/admin/volei/membros");
    const panel = page.getByRole("region", { name: "Lista de membros" });
    await expect(panel.getByRole("status")).toHaveText("45 de 45 membros");
    for (const width of [
      320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920,
    ]) {
      await page.setViewportSize({ width, height: 950 });
      await page.evaluate(() => window.scrollTo(0, 0));
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${theme} ${width}px overflow`,
      ).toBe(true);
      const hero = await page
        .locator('[data-slot="volley-hero"]')
        .boundingBox();
      expect(hero!.height, `hero at ${width}`).toBeLessThanOrEqual(
        width < 768 ? 190 : 170,
      );
      const metric = await page
        .getByRole("button", { name: "Todos 45", exact: true })
        .boundingBox();
      expect(metric!.height).toBeLessThanOrEqual(width < 768 ? 68 : 96);
      const numericTextSpace = await panel
        .getByLabel("Itens por página", { exact: true })
        .evaluate((element) => {
          const style = getComputedStyle(element);
          const context = document.createElement("canvas").getContext("2d")!;
          context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
          return (
            element.clientWidth -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight) -
            context.measureText("50").width
          );
        });
      expect(
        numericTextSpace,
        `page-size text at ${width}`,
      ).toBeGreaterThanOrEqual(2);
      if (width < 768) {
        const cards = panel
          .getByRole("list", { name: "Membros nesta página" })
          .getByRole("listitem");
        await expect(cards).toHaveCount(10);
        await expect(cards.first().getByLabel(/menor de idade/)).toBeVisible();
        for (const name of [
          "Bruno Turma Quarta",
          "Carla Turma Pendente",
          "Daniel Sem Turma",
        ]) {
          await expect(
            cards
              .filter({ has: page.getByRole("link", { name, exact: true }) })
              .getByLabel("Idade não informada"),
          ).toHaveText("N/I");
        }
        await expect(panel.getByRole("table")).toHaveCount(0);
        await expect(
          page.getByRole("button", { name: "Novo membro", exact: true }),
        ).toBeVisible();
        const fab = await page
          .getByRole("button", { name: "Novo membro", exact: true })
          .boundingBox();
        const nav = await page
          .getByRole("navigation", { name: "Navegação do vôlei" })
          .boundingBox();
        expect(fab!.y + fab!.height).toBeLessThan(nav!.y);
      } else {
        await expect(panel.getByRole("table")).toBeVisible();
        await expect(
          panel.getByRole("columnheader", { name: /nível/i }),
        ).toBeVisible();
        const headingColor = await panel
          .getByRole("button", {
            name: "Ordenar por nome em ordem decrescente",
            exact: true,
          })
          .evaluate((element) => getComputedStyle(element).color);
        expect(headingColor).toBe(
          theme === "light" ? "rgb(0, 31, 59)" : "rgb(250, 250, 250)",
        );
        await expect(
          panel.getByRole("rowgroup").last().getByRole("row"),
        ).toHaveCount(10);
        await expect(
          panel.getByRole("list", { name: "Membros nesta página" }),
        ).toHaveCount(0);
      }
      if (width <= 1024) {
        await expect(
          page
            .locator(".volley-mobile-logout")
            .getByRole("button", { name: "Sair", exact: true }),
        ).toBeVisible();
        const header = await page.locator(".volley-top").boundingBox();
        expect(hero!.y).toBeGreaterThanOrEqual(header!.y + header!.height);
      }
      if ([390, 1440].includes(width))
        await page.screenshot({
          path: info.outputPath(`members-${theme}-${width}.png`),
          fullPage: true,
        });
    }
    if (theme === "system") {
      await expect(page.locator("html")).toHaveAttribute(
        "data-volley-theme",
        "dark",
      );
      await page.emulateMedia({ colorScheme: "light" });
      await expect(page.locator("html")).toHaveAttribute(
        "data-volley-theme",
        "light",
      );
    }
    expect(errors).toEqual([]);
  });
}

for (const width of [320, 1440]) {
  test(`${width}px: local pagination composes with search, sorting, filters and existing actions`, async ({
    page,
    context,
    request,
  }) => {
    await request.post("http://127.0.0.1:3101/__test__/member-list", {
      data: { layout: true, pendingSkills: true },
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
    await page.goto("/admin/volei/membros");
    const panel = page.getByRole("region", { name: "Lista de membros" });
    await panel
      .getByRole("button", { name: "Avaliar pendentes (44)", exact: true })
      .click();
    await expect(
      page
        .getByRole("dialog", { name: "Avaliar pendentes", exact: true })
        .getByRole("status"),
    ).toContainText("Membro 1 de 44");
    await page
      .getByRole("button", { name: "Fechar janela", exact: true })
      .click();
    await expect(
      panel.getByText("Exibindo 1–10 de 45", { exact: true }),
    ).toBeVisible();
    await panel
      .getByRole("button", { name: "Próxima página", exact: true })
      .click();
    await expect(
      panel.getByText("Exibindo 11–20 de 45", { exact: true }),
    ).toBeVisible();
    await panel
      .getByLabel("Itens por página", { exact: true })
      .selectOption("5");
    await expect(
      panel.getByText("Exibindo 1–5 de 45", { exact: true }),
    ).toBeVisible();
    await panel
      .getByRole("button", { name: "Próxima página", exact: true })
      .click();
    await panel
      .getByLabel("Buscar membro", { exact: true })
      .fill("Membro de Teste");
    await expect(
      panel.getByText("Exibindo 1–5 de 41", { exact: true }),
    ).toBeVisible();
    await panel
      .getByRole("button", { name: "Próxima página", exact: true })
      .click();
    await expect(
      panel.getByLabel("Buscar membro", { exact: true }),
    ).toHaveValue("Membro de Teste");
    await panel
      .getByLabel("Ordenar por", { exact: true })
      .selectOption("name:desc");
    await expect(
      panel.getByText("Exibindo 1–5 de 41", { exact: true }),
    ).toBeVisible();
    await panel
      .getByLabel("Itens por página", { exact: true })
      .selectOption("50");
    await expect(
      panel.getByText("Exibindo 1–41 de 41", { exact: true }),
    ).toBeVisible();
    await panel
      .getByRole("button", { name: "Limpar filtros", exact: true })
      .click();
    await expect(
      panel.getByText("Exibindo 1–45 de 45", { exact: true }),
    ).toBeVisible();
    await panel.getByLabel("Buscar membro", { exact: true }).fill("Bruno");
    const actions = panel.getByRole("button", {
      name: "Ações de Bruno Turma Quarta",
      exact: true,
    });
    await actions.focus();
    await page.keyboard.press("Enter");
    const edit = page.getByRole("menuitem", {
      name: "Editar Bruno Turma Quarta",
      exact: true,
    });
    await expect(edit).toBeFocused();
    await expect(edit).toHaveAttribute(
      "href",
      "/admin/volei/membros/66666666-6666-4666-8666-666666666666",
    );
    await page.keyboard.press("Escape");
    await expect(actions).toBeFocused();
    await panel.getByRole("button", { name: /Alterar nível de Bruno/ }).click();
    await expect(
      page.getByRole("dialog", {
        name: "Nível de Bruno Turma Quarta",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Fechar janela", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Novo membro", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Cadastrar membro", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByLabel("Nome completo", { exact: true }),
    ).toBeFocused();
    await expect(
      page.getByLabel("Telefone do novo membro", { exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const form = page.locator("#vm-create-member");
    await form
      .getByLabel("Nome completo", { exact: true })
      .fill("novo membro de teste");
    await form
      .getByLabel("Data de nascimento", { exact: true })
      .fill("1998-01-01");
    await form.getByRole("checkbox", { name: "É aluno", exact: true }).check();
    await form
      .getByRole("checkbox", { name: "Aula de terça", exact: true })
      .check();
    await form
      .getByLabel("Hora de início da aula", { exact: true })
      .selectOption("18");
    await form
      .getByLabel("Minutos de início da aula", { exact: true })
      .selectOption("00");
    await form
      .getByRole("button", { name: "Cadastrar membro", exact: true })
      .click();
    await expect(form).toHaveCount(0);
    const state = await (
      await request.get("http://127.0.0.1:3101/__test__/member-list")
    ).json();
    expect(state.writes.at(-1)).toMatchObject({
      operation: "create",
      name: "Novo Membro de Teste",
      birth_date: "1998-01-01",
      student_weekdays: [2],
      student_class_time: "18:00",
    });
    await panel
      .getByLabel("Buscar membro", { exact: true })
      .fill("inexistente");
    await expect(
      panel.getByRole("heading", {
        name: "Nenhum membro encontrado",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      panel.getByText("Exibindo 0–0 de 0", { exact: true }),
    ).toBeVisible();
    await expect(
      panel.getByRole("button", { name: "Próxima página", exact: true }),
    ).toBeDisabled();
  });
}
