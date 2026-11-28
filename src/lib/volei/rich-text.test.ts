import { expect,it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { safeNoticeLink,parseRichText,plainRichText,richTextPlain } from "./rich-text";
import { noticeInputSchema } from "./notices";
import { NoticeRichText } from "../../components/volei/notice-rich-text";
import { NoticePrint } from "../../components/volei/notice-print";

it("limits links to safe HTTPS addresses and paths within volleyball",() => {
  for (const url of ["https://example.com/convite?q=abc#grupo","/volei/meu-cadastro"]) expect(safeNoticeLink(url)).toBe(true);
  for (const url of ["javascript:alert(1)","data:text/html,bad","//evil.com","http://evil.com","https://user:secret@example.com","/voleix","/volei\\evil","https://example.com/\n"]) expect(safeNoticeLink(url)).toBe(false);
});
it("validates bounded structured text, supports legacy content and escapes markup",() => {
  const doc = plainRichText("Olá <script>alert(1)</script>\nSegundo parágrafo");
  expect(richTextPlain(parseRichText(doc)!)).toContain("\nSegundo parágrafo");
  const html = renderToStaticMarkup(createElement(NoticeRichText,{ document: doc,body: "fallback" }));
  expect(html).toContain("&lt;script&gt;"); expect(html).not.toContain("<script>");
  expect(parseRichText({ type: "doc",content: [{ type: "iframe" }] })).toBeNull();
  expect(parseRichText(plainRichText("x".repeat(4001)))).toBeNull();
  const cycle: { type: string; content?: unknown[] } = { type: "doc" }; cycle.content = [cycle];
  expect(parseRichText(cycle)).toBeNull();
  expect(parseRichText({ type: "doc",content: Array.from({ length: 501 },() => ({ type: "paragraph" })) })).toBeNull();
  expect(parseRichText({ type: "doc",content: [{ type: "paragraph",content: [{ type: "text",text: "Abrir",marks: [{ type: "link",attrs: { href: "javascript:alert(1)" } }] }] }] })).toBeNull();
  expect(renderToStaticMarkup(createElement(NoticeRichText,{ document: { type: "script" },body: "Texto antigo" }))).toContain("Texto antigo");
});
it("derives the body server-side, validates recipients and suppresses private printing",() => {
  const base = { id: null,revision: 1,title: "Aviso privado",body: "Texto forjado",audience: "selected",mode: "inform",status: "published",starts_on: "2026-11-18",ends_on: null,document_url: null,print_at_game: true,member_ids: ["11111111-1111-4111-8111-111111111111"],body_document: plainRichText("Conteúdo verdadeiro") };
  const parsed = noticeInputSchema.parse(base);
  expect(parsed.body).toBe("Conteúdo verdadeiro"); expect(parsed.print_at_game).toBe(false);
  expect(noticeInputSchema.safeParse({ ...base,member_ids: [] }).success).toBe(false);
  expect(noticeInputSchema.safeParse({ ...base,guest_ids: base.member_ids,mode: "acknowledge" }).success).toBe(false);
  const html = renderToStaticMarkup(createElement(NoticePrint,{ notices: [{ ...parsed,id: base.member_ids[0],print_at_game: true }] }));
  expect(html).toBe("");
});
