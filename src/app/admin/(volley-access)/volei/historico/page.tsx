import Link from "next/link";
import { z } from "zod";
import { requireVoleiAdmin } from "@/lib/volei/auth";
import { eventAudit } from "@/lib/volei/organization-repository";
import { auditActionLabel } from "@/lib/volei/organization";
import { formatDate } from "@/lib/volei/domain";
import { VolleyCard, VolleyPageHeader } from "@/components/volei/page-frame";
import { Button } from "@/components/ui/button";
import styles from "@/components/volei/organization.module.css";
const fields: Record<string, string> = {
  title: "Título",
  date: "Data",
  start_time: "Horário",
  location: "Local",
  closed: "Inscrições fechadas",
  allow_minors: "Permite menores",
  allow_guests: "Permite convidados",
  max_teams: "Times",
  registration_deadline: "Prazo de confirmação",
  guests_open_at: "Liberação de convidados",
  presence_closed_at: "Chamada concluída",
  reconfirm_requested_at: "Reconfirmação solicitada",
  calendar_enabled: "Calendário",
  directions_enabled: "Link do local",
};
function value(input: unknown) {
  return input === true
    ? "Sim"
    : input === false
      ? "Não"
      : input == null
        ? "Não informado"
        : String(input);
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ jogo?: string; pagina?: string }>;
}) {
  const { client } = await requireVoleiAdmin();
  const params = await searchParams;
  const eventId = z.uuid().safeParse(params.jogo).success ? params.jogo! : null;
  const page = Math.min(10000, Math.max(0, Number(params.pagina) || 0)) | 0;
  const { entries, hasMore } = await eventAudit(client, eventId, page);
  const href = (index: number) =>
    `/admin/volei/historico?pagina=${index}${eventId ? `&jogo=${eventId}` : ""}`;
  return (
    <>
      <VolleyPageHeader
        eyebrow="Organização · acesso do administrador"
        title="Histórico de ações"
        description="Registros a partir da ativação desta função. Ações pelo painel identificam o administrador ou auxiliar. Rotinas automáticas e ações públicas aparecem como participante / sistema."
        actions={
          <Button asChild variant="outline">
            <Link href={eventId ? `/admin/volei/${eventId}` : "/admin/volei"}>
              Voltar
            </Link>
          </Button>
        }
      />
      <VolleyCard as="section" className={styles.stack}>
        <ul className={styles.rows}>
          {entries.map((entry) => {
            const before = entry.details.before as Record<
              string,
              unknown
            > | null;
            const after = entry.details.after as Record<string, unknown> | null;
            return (
              <li key={entry.id} className={styles.row}>
                <strong>
                  {auditActionLabel(entry.action)}
                  {entry.participant_name ? ` · ${entry.participant_name}` : ""}
                </strong>
                <span>
                  {entry.actor_name} ·{" "}
                  {new Date(entry.created_at).toLocaleString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })}{" "}
                  · Encontro: {formatDate(entry.event_date)}
                </span>
                {entry.action.startsWith("event.") ? (
                  <details>
                    <summary>Ver alterações</summary>
                    <ul>
                      {Object.entries(fields)
                        .filter(([key]) => before?.[key] !== after?.[key])
                        .map(([key, label]) => (
                          <li key={key}>
                            {label}: {value(before?.[key])} →{" "}
                            {value(after?.[key])}
                          </li>
                        ))}
                    </ul>
                  </details>
                ) : entry.details.after &&
                  typeof entry.details.after === "string" ? (
                  <span>
                    {value(entry.details.before)} → {value(entry.details.after)}
                  </span>
                ) : null}
                {entry.event_id && (
                  <Link href={`/admin/volei/${entry.event_id}`}>
                    Abrir encontro
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
        {!entries.length && <p>Nenhuma ação registrada neste período.</p>}
        <nav className={styles.actions} aria-label="Páginas do histórico">
          {page > 0 && (
            <Button asChild variant="outline">
              <Link href={href(page - 1)}>Anterior</Link>
            </Button>
          )}
          <span>Página {page + 1}</span>
          {hasMore && (
            <Button asChild variant="outline">
              <Link href={href(page + 1)}>Próxima</Link>
            </Button>
          )}
        </nav>
      </VolleyCard>
    </>
  );
}
