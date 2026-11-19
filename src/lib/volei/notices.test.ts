import { expect,it } from "vitest";
import { noticeInputSchema } from "./notices";

const notice = { id: null,revision: 1,title: "Orientação do encontro",body: "Procure a organização ao chegar.",audience: "minors",mode: "inform",status: "draft",starts_on: "2026-11-18",ends_on: null,document_url: null,print_at_game: true };
it("validates all modes and keeps clearance scoped to minors",() => {
  for (const mode of ["inform","acknowledge","clearance"]) expect(noticeInputSchema.safeParse({ ...notice,mode }).success).toBe(true);
  expect(noticeInputSchema.safeParse({ ...notice,mode: "clearance",audience: "all" }).success).toBe(false);
  expect(noticeInputSchema.safeParse({ ...notice,mode: "owner-override" }).success).toBe(false);
});
it("accepts only HTTPS document links and real date ranges",() => {
  expect(noticeInputSchema.safeParse({ ...notice,document_url: "https://example.com/declaracao.pdf" }).success).toBe(true);
  for (const document_url of ["javascript:alert(1)","data:text/html,test","http://example.com/doc","/private/file"])
    expect(noticeInputSchema.safeParse({ ...notice,document_url }).success).toBe(false);
  for (const dates of [{ starts_on: "2026-02-30" },{ ends_on: "2026-11-17" }]) expect(noticeInputSchema.safeParse({ ...notice,...dates }).success).toBe(false);
});
it("requires complete content and optimistic revisions without accepting privilege fields",() => {
  expect(noticeInputSchema.safeParse({ ...notice,title: "  " }).success).toBe(false);
  expect(noticeInputSchema.safeParse({ ...notice,body: "x".repeat(4001) }).success).toBe(false);
  expect(noticeInputSchema.safeParse({ ...notice,revision: 0 }).success).toBe(false);
  expect(noticeInputSchema.parse({ ...notice,updated_by: "forged",permissions: ["access.manage"] })).not.toHaveProperty("updated_by");
});
