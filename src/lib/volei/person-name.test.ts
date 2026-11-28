import { expect, it } from "vitest";
import { formatPersonName, personInitials } from "./person-name";

it("padroniza nomes preservando partículas em minúsculas e acentos", () => {
  expect(formatPersonName("  abigail  de JESUS ")).toBe("Abigail de Jesus");
  expect(formatPersonName("JOÃO DOS SANTOS E SILVA")).toBe("João dos Santos e Silva");
  expect(formatPersonName("ana-maria d’ávila")).toBe("Ana-Maria D’Ávila");
  expect(formatPersonName("")).toBe("");
});
it("usa a primeira e a última inicial significativas sempre em maiúsculas", () => {
  expect(personInitials("abigail de jesus")).toBe("AJ");
  expect(personInitials("joão pedro da silva")).toBe("JS");
  expect(personInitials("  ágata   dos   anjos ")).toBe("ÁA");
  expect(personInitials("abigail")).toBe("A");
  expect(personInitials("De")).toBe("D");
  expect(personInitials("")).toBe("");
});
