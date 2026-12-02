import { ReportExportControls } from "./report-export-controls";
import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { VolleyLogo } from "./logo";
import { formatDate, formatMonth } from "@/lib/volei/domain";
import {
  monthlyReportCsv,
  type MonthlyReport as Report,
} from "@/lib/volei/monthly-report";
import styles from "./organization.module.css";
export function MonthlyReport({ report }: { report: Report }) {
  return (
    <>
      <ReportExportControls
        csv={monthlyReportCsv(report)}
        filename={`privaty-volei-${report.month}.csv`}
      />
      <VolleyCard as="section" className={`${styles.stack} ${styles.report}`}>
        <header className={styles.printHeader}>
          <VolleyLogo print />
          <div>
            <h2>Privaty Volleyball · {formatMonth(report.month)}</h2>
            <p>Relatório mensal de participação</p>
          </div>
        </header>
        <p>
          {report.completed} chamadas concluídas · {report.pending} pendentes ·{" "}
          {report.members} presenças de membros · {report.guests} presenças de
          convidados.
        </p>
        <p>
          Os totais consideram apenas chamadas concluídas. Cada comparecimento
          conta uma presença. Rodízios e entradas após saídas podem gerar mais
          presenças do que o número de vagas.
        </p>
        <div className={styles.scroll}>
          <table className={styles.table}>
            <caption>Encontros do mês</caption>
            <thead>
              <tr>
                <th>Encontro</th>
                <th>Chamada</th>
                <th>Vagas</th>
                <th>Membros</th>
                <th>Convidados</th>
                <th>Ausentes</th>
                <th>Presenças / vagas</th>
              </tr>
            </thead>
            <tbody>
              {report.days.map((day) => (
                <tr key={day.date}>
                  <td>
                    {formatDate(day.date)} · {day.title}
                  </td>
                  <td>{day.closed ? "Concluída" : "Pendente"}</td>
                  <td>{day.capacity}</td>
                  <td>{day.closed ? day.members : "—"}</td>
                  <td>{day.closed ? day.guests : "—"}</td>
                  <td>{day.closed ? day.absences : "—"}</td>
                  <td>
                    {day.closed
                      ? `${Math.round(((day.members + day.guests) / day.capacity) * 100)}%`
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!report.days.length && <p>Nenhum encontro neste mês.</p>}
        <VolleySectionHeader
          title="Frequência dos membros"
          description="Nomes e comparecimentos. Telefones, datas de nascimento e informações privadas não fazem parte deste relatório."
        />
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Membro</th>
                <th>Presenças</th>
                <th>Ausências</th>
              </tr>
            </thead>
            <tbody>
              {report.people.map((person, index) => (
                <tr key={index}>
                  <td>{person.name}</td>
                  <td>{person.presences}</td>
                  <td>{person.absences}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!report.people.length && <p>Ainda não há frequência contabilizada.</p>}
      </VolleyCard>
    </>
  );
}
