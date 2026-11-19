"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { saveNotice } from "@/app/admin/volei-notice-actions";
import { noticeModes,noticeAudiences,noticeStatuses,isPublicNotice,type ManagedNotice,type NoticeRecipient } from "@/lib/volei/notices";
import { NoticeRichText } from "./notice-rich-text";
import { NoticeRecipients } from "./notice-recipients";
import { today } from "@/lib/volei/domain";
import { VolleyCard,VolleyFormCard,VolleySectionHeader } from "./page-frame";
import { useRun } from "./use-run";
import "./notices.css";
const NoticeEditor = dynamic(() => import("./notice-editor"),{ ssr: false,loading: () => <p role="status">Carregando editor…</p> });

function blank(): Omit<ManagedNotice,"id"> & { id: string | null } {
  return { id: null,title: "",body: "",body_document: null,member_ids: [],guest_ids: [],audience: "all",mode: "inform",status: "draft",starts_on: today(),ends_on: null,document_url: null,print_at_game: false,revision: 1 };
}
export function NoticeManager({ notices,recipients = [] }: { notices: ManagedNotice[]; recipients?: NoticeRecipient[] }) {
  const [draft,setDraft] = useState(blank);
  const [editorKey,setEditorKey] = useState(0);
  function reset(notice = blank()) { setDraft(notice); setEditorKey(key => key+1); }
  const { run,pending,feedback } = useRun({ revalidated: true,successMessage: "Aviso salvo." });
  function set<K extends keyof typeof draft>(key: K,value: (typeof draft)[K]) { setDraft(current => ({ ...current,[key]: value })); }
  return <div className="volley-form">
    <VolleyCard as="section"><VolleySectionHeader title="Avisos cadastrados" description="Edite para publicar, mudar a exigência ou arquivar. Cada alteração cria uma versão; a leitura da nova versão precisa ser registrada novamente quando exigida." />
      <div className="vn-list">{notices.map(notice => <article key={notice.id} className="vn-item">
        <div><strong>{notice.title}</strong><p>{noticeAudiences[notice.audience]} · {noticeModes[notice.mode]}</p><Badge variant="outline">{noticeStatuses[notice.status]}</Badge></div>
        <Button variant="outline" disabled={pending} onClick={() => reset(notice)}>Editar {notice.title}</Button>
      </article>)}</div>
    </VolleyCard>
    <VolleyFormCard className="volley-form" onSubmit={event => {
      event.preventDefault(); run(() => saveNotice(draft),() => reset());
    }}>
      <VolleySectionHeader title={draft.id ? "Editar aviso" : "Novo aviso"} description="Escreva a orientação, escolha quem deve recebê-la e confira a prévia antes de publicar. Avisos para convidados são informativos; a liberação para jogar continua com a organização." />
      <label>Título *<Input required maxLength={120} value={draft.title} disabled={pending} onChange={event => set("title",event.target.value)} /></label>
      <div className="volley-form"><strong>Texto do aviso *</strong><NoticeEditor key={editorKey} initial={draft.body_document} body={draft.body} disabled={pending} onChange={(document,body) => setDraft(current => ({ ...current,body,body_document: document }))} /></div>
      <div className="vn-fields">
        <label>Público *<NativeSelect disabled={pending} value={draft.audience} onChange={event => setDraft(current => ({ ...current,audience: event.target.value as ManagedNotice["audience"],member_ids: [],guest_ids: [],print_at_game: isPublicNotice(event.target.value) && current.print_at_game,mode: event.target.value !== "minors" && current.mode === "clearance" || event.target.value === "guests" ? "inform" : current.mode }))}>{Object.entries(noticeAudiences).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></label>
        <label>Exigência *<NativeSelect disabled={pending} value={draft.mode} onChange={event => set("mode",event.target.value as ManagedNotice["mode"])}>{Object.entries(noticeModes).filter(([value]) => (value !== "clearance" || draft.audience === "minors") && (draft.audience !== "guests" && !draft.guest_ids?.length || value === "inform")).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></label>
        <label>Exibir a partir de *<Input type="date" required disabled={pending} value={draft.starts_on} onChange={event => set("starts_on",event.target.value)} /></label>
        <label>Exibir até (opcional)<Input type="date" min={draft.starts_on} disabled={pending} value={draft.ends_on ?? ""} onChange={event => set("ends_on",event.target.value || null)} /></label>
      </div>
      {draft.audience === "selected" && <NoticeRecipients options={recipients} members={draft.member_ids ?? []} guests={draft.guest_ids ?? []} disabled={pending} onChange={(members,guests) => setDraft(current => ({ ...current,member_ids: members,guest_ids: guests,mode: guests.length ? "inform" : current.mode }))} />}
      {!isPublicNotice(draft.audience) && <p className="game-notice">Aviso privado: aparece somente no acesso pessoal dos destinatários. Convidados usam seu link pessoal de cadastro ou avisos. Não aparece na central pública, na quadra ou na impressão.</p>}
      <p className="volley-muted">Um aviso não suspende nem aprova um cadastro. Para mudar a participação de um membro, use a administração de membros.</p>
      <label>Link da declaração (opcional)<Input type="url" placeholder="https://…" maxLength={2000} disabled={pending} value={draft.document_url ?? ""} onChange={event => set("document_url",event.target.value.trim() || null)} /></label>
      <label className="vl-check"><Checkbox checked={draft.print_at_game} disabled={pending || !isPublicNotice(draft.audience)} onCheckedChange={checked => set("print_at_game",checked === true)} /><span>Destacar na quadra e incluir na folha da portaria (apenas avisos públicos)</span></label>
      <VolleyCard as="section"><VolleySectionHeader eyebrow="PRÉVIA" title={draft.title || "Título do aviso"} /><NoticeRichText document={draft.body_document} body={draft.body || "O texto do aviso aparece aqui."} /></VolleyCard>
      <label>Situação *<NativeSelect disabled={pending} value={draft.status} onChange={event => set("status",event.target.value as ManagedNotice["status"])}>{Object.entries(noticeStatuses).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></label>
      {draft.mode !== "inform" && <p className="game-notice is-warning">Ao publicar, esta exigência será aplicada às novas inscrições do público selecionado. Vagas já confirmadas serão mantidas. Cancelamentos continuam disponíveis.</p>}
      {feedback}<div className="vl-actions"><Button disabled={pending || draft.body.length > 4000}>Salvar aviso</Button>{draft.id && <Button type="button" variant="outline" disabled={pending} onClick={() => reset()}>Criar outro aviso</Button>}</div>
    </VolleyFormCard>
  </div>;
}
