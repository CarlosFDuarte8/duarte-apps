import { buildGateList, buildGateWaitingList } from "@/lib/volei/gate-list";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireVoleiPermission } from "@/lib/volei/access";
import {
  managementEvent,
  managementMembers,
} from "@/lib/volei/management-data";
import { getEvent, listMembers } from "@/lib/volei/repository";
import { formatDate } from "@/lib/volei/domain";
import { PrintGateList } from "@/components/volei/print-gate-list";
import { publicWhatsAppGroup } from "@/lib/volei/group-settings";
import { WhatsAppGroupPrint } from "@/components/volei/whatsapp-group";
import { VolleyLogo } from "@/components/volei/logo";
import { publicNotices } from "@/lib/volei/notice-repository";
import { NoticePrint } from "@/components/volei/notice-print";
import "@/components/volei/gate-list.css";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { client, access } = await requireVoleiPermission("gate.print");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [found, members, group, notices] = await Promise.all([
    access.owner ? getEvent(client, id) : managementEvent(client, id),
    access.owner ? listMembers(client) : managementMembers(client),
    publicWhatsAppGroup(),
    publicNotices(),
  ]);
  if (!found) notFound();
  const rows = buildGateList(members, found.attendance, found.guests, { allowGuests: found.event.allow_guests !== false });
  const waitingRows = buildGateWaitingList(members, found.attendance);
  return (
    <PrintGateList
      rows={rows}
      waitingRows={waitingRows}
      backHref={`/admin/volei/${id}`}
      header={
        <header>
          <VolleyLogo print />
          <div className="gate-title">
            <span>CONTROLE DE ACESSO · PORTARIA</span>
            <h1>{found.event.title}</h1>
            <h2>{formatDate(found.event.date)}</h2>
            <p>
              {[found.event.start_time, found.event.location]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <strong>
              Conferir nome e situação antes de autorizar a entrada
            </strong>
            {found.event.allow_guests === false && <p>Convidados desativados: novas inclusões e liberações não estão autorizadas. Convidados ainda na espera não constam nesta folha.</p>}
          </div>
          <WhatsAppGroupPrint group={group} />
        </header>
      }
      notices={<NoticePrint notices={notices} />}
      issuedAt={new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date())}
    />
  );
}
