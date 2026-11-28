import { it, expect } from "vitest";
import { buildGateList, buildGateWaitingList } from "./gate-list";
import type { VoleiMember } from "./domain";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GateListTables } from "../../components/volei/gate-list-tables";
const member = (
  id: string,
  status: "approved" | "pending" = "approved",
): VoleiMember => ({
  id,
  name: id,
  token: "",
  points: 0,
  blocked: false,
  blocked_reason: "",
  is_active: true,
  membership_status: status,
});
it("a portaria lista membros confirmados e convidados inscritos, separando a liberação para jogar", () => {
  const rows = buildGateList(
    [member("Ana"), member("Reservado"), member("Pendente", "pending")],
    [
      { member_id: "Ana", status: "confirmado" },
      { member_id: "Reservado", status: "reservado" },
      { member_id: "Pendente", status: "confirmado" },
    ],
    [
      { id: "g1", member_id: "Ana", name: "Zeca", status: "confirmado" },
      { id: "g2", member_id: "Ana", name: "Espera", status: "espera" },
      {
        id: "g3",
        member_id: "Pendente",
        name: "Não aprovado",
        status: "confirmado",
      },
    ],
  );
  expect(rows.map((r) => r.name)).toEqual(["Ana", "Espera", "Zeca"]);
  expect(rows[1].responsible).toBe("Ana");
  expect(rows[1].waitingForRelease).toBe(true);
  expect(rows[2].waitingForRelease).toBe(false);
});

it("convidados desativados deixam a espera fora da portaria e preservam quem já foi liberado", () => {
  const rows = buildGateList([member("Ana")], [{ member_id: "Ana", status: "confirmado" }], [
    { id: "g1", member_id: "Ana", name: "Liberado", status: "confirmado" },
    { id: "g2", member_id: "Ana", name: "Aguardando", status: "espera" },
  ], { allowGuests: false });
  expect(rows.map(row => row.name)).toEqual(["Ana", "Liberado"]);
});

it("lista a espera separadamente sem incluir reservas, cadastros bloqueados ou dados privados", () => {
  const members = [
    member("Confirmado"),
    { ...member("Espera"), phone: "privado", birth_date: "2000-01-01" },
    member("Reserva"),
    { ...member("Bloqueado"), blocked: true },
    { ...member("Inativo"), is_active: false },
    member("Pendente", "pending"),
  ];
  const attendance = members.map((person) => ({
    member_id: person.id,
    status:
      person.id === "Confirmado"
        ? ("confirmado" as const)
        : person.id === "Reserva"
          ? ("reservado" as const)
          : ("espera" as const),
  }));
  const rows = buildGateList(members, attendance, []);
  const waitingRows = buildGateWaitingList(members, attendance);
  expect(rows.map((row) => row.name)).toEqual(["Confirmado"]);
  expect(waitingRows.map((row) => row.name)).toEqual(["Espera"]);
  expect(JSON.stringify(waitingRows)).not.toMatch(/privado|2000-01-01/);
  const html = renderToStaticMarkup(
    createElement(GateListTables, { rows, waitingRows }),
  );
  expect(html).toContain("Lista de espera — sem vaga confirmada.");
  expect(html).toContain("Lista de espera · 1");
  expect(html).toContain("Preenchimento manual · 17");
  expect(html.indexOf("Preenchimento manual · 17")).toBeLessThan(
    html.indexOf("Lista de espera · 1"),
  );
});

it("imprime membros antes dos convidados, com assinatura, campo livre e checkbox, sem coluna Tipo", () => {
  const members = [
    member("Zélia"),
    ...Array.from({ length: 9 }, (_, index) => member(`Membro ${index + 1}`)),
  ];
  const rows = buildGateList(
    members,
    members.map((person) => ({
      member_id: person.id,
      status: "confirmado" as const,
    })),
    [
      { id: "guest", member_id: "Zélia", name: "Ana", status: "espera" },
      { id: "guest-2", member_id: "Membro 1", name: "Bia", status: "espera" },
    ],
  );
  const html = renderToStaticMarkup(createElement(GateListTables, { rows }));
  expect(html.indexOf("Zélia</td>")).toBeLessThan(html.indexOf("Ana<small>"));
  expect(html).toContain("Membros · 10");
  expect(html).toContain("Convidados · 2");
  expect(html).toContain("Preenchimento manual · 6");
  expect(html.indexOf("Convidados · 2")).toBeLessThan(
    html.indexOf("Preenchimento manual · 6"),
  );
  expect(html).toContain("Assinatura");
  expect(html).toContain("Observações");
  expect(html).not.toContain("Tipo / responsável");
  expect(html.match(/class="gate-checkbox"/g)).toHaveLength(12);
  expect(html).toContain("Responsável: Zélia");
  expect(html).toContain("Convidados — participação condicionada.");
  expect(html).toContain("Convidados só jogam após a saída de um membro");
  expect(html.match(/Aguarda liberação para jogar/g)).toHaveLength(2);
  expect(html.match(/data-slot="blank-print-row"/g)).toHaveLength(6);
  expect(html).toContain("<td>11</td>");
  expect(html).toContain("<td>18</td>");
  expect(html).not.toContain("<td>19</td>");
});
