import { z } from "zod";
import { parseRichText,richTextPlain,type RichNode } from "./rich-text";

export const noticeModes = { inform: "Somente informar", acknowledge: "Exigir ciência para novas inscrições", clearance: "Exigir ciência e conferência presencial" } as const;
export const noticeAudiences = { all: "Todos os participantes (público)", minors: "Menores de 18 anos (público)",members: "Somente membros (privado)",guests: "Somente convidados (privado)",selected: "Pessoas selecionadas (privado)" } as const;
export const isPublicNotice = (audience: string) => audience === "all" || audience === "minors";
export const noticeStatuses = { draft: "Rascunho", published: "Publicado", archived: "Arquivado" } as const;
export type VolleyNotice = {
  id: string; title: string; body: string; audience: keyof typeof noticeAudiences;
  mode: keyof typeof noticeModes; revision: number; document_url: string | null; print_at_game: boolean;
  acknowledged?: boolean;
  body_document?: RichNode | null;
};
export type ManagedNotice = VolleyNotice & { status: keyof typeof noticeStatuses; starts_on: string; ends_on: string | null; member_ids?: string[]; guest_ids?: string[] };
export type NoticeRecipient = { id: string; name: string; kind: "member" | "guest"; detail: string };
export type NoticeContext = { notices: VolleyNotice[]; issue: string | null };
export type GuardianReview = { guardian_presented: boolean; declaration_received: boolean; updated_at?: string };
export const emptyNoticeContext: NoticeContext = { notices: [],issue: null };
const date = z.iso.date();
export const noticeInputSchema = z.object({
  id: z.uuid().nullable(),revision: z.number().int().positive(),
  title: z.string().trim().min(3,"Informe um título para o aviso.").max(120),
  body: z.string().trim().min(3,"Escreva a orientação do aviso.").max(4000),
  body_document: z.unknown().optional().nullable(),
  member_ids: z.array(z.uuid()).max(200).default([]),guest_ids: z.array(z.uuid()).max(200).default([]),
  audience: z.enum(["all","minors","members","guests","selected"]),mode: z.enum(["inform","acknowledge","clearance"]),status: z.enum(["draft","published","archived"]),
  starts_on: date,ends_on: date.nullable(),
  document_url: z.url().max(2000).refine(value => value.startsWith("https://"),"Use um link HTTPS para o documento.").nullable(),
  print_at_game: z.boolean(),
}).refine(value => !value.ends_on || value.ends_on >= value.starts_on,{ message: "O término deve ser igual ou posterior ao início.",path: ["ends_on"] })
  .refine(value => value.mode !== "clearance" || value.audience === "minors",{ message: "A conferência presencial se aplica aos avisos para menores.",path: ["mode"] })
  .refine(value => value.audience !== "selected" || value.member_ids.length + value.guest_ids.length > 0,{ message: "Selecione pelo menos uma pessoa.",path: ["member_ids"] })
  .refine(value => value.member_ids.length + value.guest_ids.length <= 200,{ message: "Selecione até 200 pessoas por aviso.",path: ["member_ids"] })
  .refine(value => (value.audience !== "guests" && !value.guest_ids.length) || value.mode === "inform",{ message: "Avisos para convidados são informativos; a participação depende da liberação da organização.",path: ["mode"] })
  .refine(value => !value.body_document || !!parseRichText(value.body_document),{ message: "Confira a formatação e os links do aviso (até 4.000 caracteres).",path: ["body_document"] })
  .transform(value => {
    const document = parseRichText(value.body_document);
    return { ...value,body_document: document,body: document ? richTextPlain(document) : value.body,
      print_at_game: isPublicNotice(value.audience) && value.print_at_game,
      member_ids: value.audience === "selected" ? [...new Set(value.member_ids)] : [],guest_ids: value.audience === "selected" ? [...new Set(value.guest_ids)] : [] };
  }).refine(value => value.body.length >= 3 && value.body.length <= 4000,{ message: "Escreva de 3 a 4.000 caracteres no aviso.",path: ["body"] });
