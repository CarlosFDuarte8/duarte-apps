"use client";

import { useState } from "react";
import { EditorContent,useEditor,useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold,Italic,Underline,Heading2,List,ListOrdered,Link2,Unlink,Undo2,Redo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { safeNoticeLink,plainRichText,richTextPlain,type RichNode } from "@/lib/volei/rich-text";

export default function NoticeEditor({ initial,body,disabled,onChange }: { initial?: RichNode | null; body: string; disabled: boolean; onChange: (doc: RichNode,plain: string) => void }) {
  const [link,setLink] = useState<string | null>(null);
  const [linkError,setLinkError] = useState("");
  const editor = useEditor({
    immediatelyRender: false,editable: !disabled,
    extensions: [StarterKit.configure({ code: false,codeBlock: false,horizontalRule: false,strike: false,heading: { levels: [2,3] },
      link: { openOnClick: false,autolink: false,linkOnPaste: false,isAllowedUri: url => safeNoticeLink(url) } })],
    content: initial ?? plainRichText(body),
    editorProps: { attributes: { role: "textbox","aria-label": "Texto do aviso","aria-multiline": "true",class: "vn-editor-content vn-rich" } },
    // ProseMirror attributes may have a null prototype. Server Actions require plain serializable objects.
    onUpdate: ({ editor: current }) => { const doc = JSON.parse(JSON.stringify(current.getJSON())) as RichNode; onChange(doc,richTextPlain(doc)); },
  });
  const state = useEditorState({ editor,selector: ({ editor: current }) => ({ bold: current?.isActive("bold"),italic: current?.isActive("italic"),underline: current?.isActive("underline"),heading: current?.isActive("heading"),bullet: current?.isActive("bulletList"),ordered: current?.isActive("orderedList"),link: current?.isActive("link"),undo: current?.can().undo(),redo: current?.can().redo() }) });
  if (!editor) return <p role="status">Carregando editor…</p>;
  function applyLink() {
    if (!link || !safeNoticeLink(link)) { setLinkError("Use um link HTTPS ou um endereço da área /volei."); return; }
    editor!.chain().focus().extendMarkRange("link").setLink({ href: link }).run(); setLink(null); setLinkError("");
  }
  return <div className="vn-editor" aria-disabled={disabled}>
    <div role="group" aria-label="Formatação do aviso" className="vn-toolbar">
      <Button type="button" size="icon" variant="outline" title="Negrito" aria-label="Negrito" disabled={disabled} aria-pressed={!!state?.bold} onClick={() => editor.chain().focus().toggleBold().run()}><Bold /></Button>
      <Button type="button" size="icon" variant="outline" title="Itálico" aria-label="Itálico" disabled={disabled} aria-pressed={!!state?.italic} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic /></Button>
      <Button type="button" size="icon" variant="outline" title="Sublinhar" aria-label="Sublinhar" disabled={disabled} aria-pressed={!!state?.underline} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline /></Button>
      <Button type="button" size="icon" variant="outline" title="Subtítulo" aria-label="Subtítulo" disabled={disabled} aria-pressed={!!state?.heading} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 /></Button>
      <Button type="button" size="icon" variant="outline" title="Lista com marcadores" aria-label="Lista com marcadores" disabled={disabled} aria-pressed={!!state?.bullet} onClick={() => editor.chain().focus().toggleBulletList().run()}><List /></Button>
      <Button type="button" size="icon" variant="outline" title="Lista numerada" aria-label="Lista numerada" disabled={disabled} aria-pressed={!!state?.ordered} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered /></Button>
      <Button type="button" size="icon" variant="outline" title="Link" aria-label="Link" disabled={disabled} aria-pressed={!!state?.link} onClick={() => { setLink(editor.getAttributes("link").href ?? "https://"); setLinkError(""); }}><Link2 /></Button>
      {state?.link && <Button type="button" size="icon" variant="outline" title="Remover link" aria-label="Remover link" disabled={disabled} onClick={() => editor.chain().focus().unsetLink().run()}><Unlink /></Button>}
      <Button type="button" size="icon" variant="outline" title="Desfazer" aria-label="Desfazer" disabled={disabled || !state?.undo} onClick={() => editor.chain().focus().undo().run()}><Undo2 /></Button>
      <Button type="button" size="icon" variant="outline" title="Refazer" aria-label="Refazer" disabled={disabled || !state?.redo} onClick={() => editor.chain().focus().redo().run()}><Redo2 /></Button>
    </div>
    {link !== null && <div className="volley-form vn-link-form">
      <label>Endereço do link<Input value={link} disabled={disabled} onChange={event => setLink(event.target.value.trim())} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); applyLink(); } }} /></label>
      <p>Selecione um trecho do texto antes de inserir o link.</p>
      {linkError && <p role="alert">{linkError}</p>}
      <div className="vl-actions"><Button type="button" disabled={disabled} onClick={applyLink}>Aplicar link</Button><Button type="button" variant="outline" onClick={() => setLink(null)}>Cancelar</Button></div>
    </div>}
    <EditorContent editor={editor} />
    <div className="vn-editor-footer"><span>{body.length} / 4.000 caracteres</span><Button type="button" variant="outline" disabled={disabled} onClick={() => editor.chain().focus().insertContent({ type: "paragraph",content: [{ type: "text",text: "Solicitar meu cadastro no grupo",marks: [{ type: "link",attrs: { href: "/volei/meu-cadastro" } }] }] }).run()}>Inserir link de cadastro</Button></div>
  </div>;
}
