import { VolleyCard, VolleyPageHeader } from "@/components/volei/page-frame";
import Link from "next/link";
import { helpSections } from "@/lib/volei/help";
import styles from "./help.module.css";

export function VoleiHelp({ admin = false, helper = false }: { admin?: boolean; helper?: boolean }) {
  return (
    <>
      <VolleyPageHeader
        eyebrow="ACESSO E ORIENTAÇÕES"
        title="Como podemos ajudar?"
        description="Dicas para acessar o grupo e resolver os problemas mais comuns."
      />
      {helper && <VolleyCard as="section" className={styles.section}>
        <h2>Seu acesso de auxiliar</h2>
        <p>O painel mostra as tarefas liberadas no seu perfil. Para alterar essas permissões, fale com o administrador principal. Use sua própria conta e saia ao terminar em um aparelho compartilhado.</p>
        <p>A prioridade dos membros e as regras para entrada de convidados continuam valendo nas ações dos auxiliares.</p>
      </VolleyCard>}
      <VolleyCard as="section" className={styles.section}>
        <h2>Seus dados e sua privacidade</h2>
        <p>Saiba quais informações são utilizadas no cadastro e nos jogos, o que fica público e como falar sobre seus dados.</p>
        <Link className="volley-link" href="/volei/privacidade">Ler a Política de Privacidade</Link>
      </VolleyCard>
      {admin && (
        <Link className="sc-button" href="/admin/volei/membros">
          Abrir membros para liberar acesso
        </Link>
      )}
      {admin && (
        <VolleyCard as="section" className={styles.section}>
          <h2>Avisos no computador</h2>
          <p>
            No sino do painel, escolha Ativar avisos neste navegador e autorize.
            Você receberá novos pedidos de cadastro e confirmações de presença
            mesmo com a aba fechada. Use Testar aviso para conferir a entrega.
          </p>
          <p>
            É necessário ativar o serviço no servidor primeiro. Se não receber,
            confira a permissão do site, as notificações do navegador no sistema
            e o modo Não Perturbe. Sair da conta tenta desligar os avisos neste
            navegador; para garantir, desative-os pelo sino antes de sair de um
            computador compartilhado.
          </p>
        </VolleyCard>
      )}
      {helpSections.map((section) => (
        <VolleyCard as="section"
          className={styles.section}
          key={section.title}
        >
          <h2>{section.title}</h2>
          <div>
            {section.items.map(([question, answer]) => (
              <details className={styles.item} key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </VolleyCard>
      ))}
      <Link className="volley-link" href={admin || helper ? "/admin/volei" : "/volei"}>
        ← Voltar aos jogos
      </Link>
    </>
  );
}
