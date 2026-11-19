import { isPublicNotice,type VolleyNotice } from "@/lib/volei/notices";
import { NoticeRichText } from "./notice-rich-text";
import "./notices.css";

/** Only public instructions are printed; individual ages and reviews stay private. */
export function NoticePrint({ notices }: { notices: VolleyNotice[] }) {
  const selected = notices.filter(notice => notice.print_at_game && isPublicNotice(notice.audience));
  if (!selected.length) return null;
  return <aside className="vn-print" aria-label="Orientações da organização">{selected.map(notice => <div key={notice.id}><strong>{notice.title}</strong><NoticeRichText document={notice.body_document} body={notice.body} /></div>)}</aside>;
}
