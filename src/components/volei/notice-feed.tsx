"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { acknowledgeNotice } from "@/app/volei/notice-actions";
import { noticeAudiences, type NoticeContext, type VolleyNotice } from "@/lib/volei/notices";
import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { useRun } from "./use-run";
import "./notices.css";
import { NoticeRichText } from "./notice-rich-text";

function NoticeCard({ notice, identified, token,readOnly }: { notice: VolleyNotice; identified: boolean; token?: string; readOnly?: boolean }) {
  const [read,setRead] = useState(false);
  const { run,pending,feedback } = useRun({ revalidated: true,successMessage: "Leitura registrada." });
  return <VolleyCard as="article" className="volley-form vn-notice">
    <VolleySectionHeader title={notice.title} eyebrow={noticeAudiences[notice.audience]} />
    <NoticeRichText document={notice.body_document} body={notice.body} />
    {notice.document_url && <Button asChild variant="outline"><a href={notice.document_url} target="_blank" rel="noopener noreferrer">Abrir declaração ou documento ↗</a></Button>}
    {!readOnly && notice.mode !== "inform" && (notice.acknowledged ? <Badge variant="outline">Leitura registrada</Badge> : identified ? <>
      <label className="vl-check"><Checkbox checked={read} disabled={pending} onCheckedChange={checked => setRead(checked === true)} /><span>Li e estou ciente desta orientação</span></label>
      {feedback}
      <Button disabled={pending || !read} onClick={() => run(() => acknowledgeNotice({ id: notice.id,revision: notice.revision,token }))}>Registrar minha ciência</Button>
    </> : <p><Link className="underline" href="/volei/meu-cadastro">Acesse com seu celular</Link> para registrar a leitura antes de se inscrever.</p>)}
    {notice.mode === "clearance" && <p className="volley-muted">A ciência registra a leitura. A apresentação do responsável e o recebimento da declaração são conferidos separadamente pela organização.</p>}
  </VolleyCard>;
}

export function NoticeFeed({ context, identified = false, token, showEmpty = false,readOnly = false }: { context: NoticeContext; identified?: boolean; token?: string; showEmpty?: boolean; readOnly?: boolean }) {
  if (!context.notices.length && !showEmpty) return null;
  return <section className="volley-form" aria-label="Avisos da organização">
    {context.issue && <p role="status" className="game-notice is-warning">{context.issue} Vagas já confirmadas e cancelamentos são preservados.</p>}
    {context.notices.map(notice => <NoticeCard key={`${notice.id}:${notice.revision}`} notice={notice} identified={identified} token={token} readOnly={readOnly} />)}
    {!context.notices.length && <VolleyCard>Nenhum aviso em vigor para você no momento.</VolleyCard>}
  </section>;
}

export function RegistrationNotices({ notices }: { notices: VolleyNotice[] }) {
  return <div className="volley-form">{notices.map(notice => <div key={notice.id} className="game-notice vn-notice">
    <strong>{notice.title}</strong><NoticeRichText document={notice.body_document} body={notice.body} />
    {notice.document_url && <a className="underline" href={notice.document_url} target="_blank" rel="noopener noreferrer">Abrir declaração ou documento ↗</a>}
    {notice.mode !== "inform" && <p>Após salvar seus dados, registre a leitura na Central de avisos antes de se inscrever em um jogo.</p>}
  </div>)}</div>;
}
