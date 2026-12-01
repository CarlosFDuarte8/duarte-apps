import { VoleiLogin } from "@/components/volei/login";
import { configured } from "@/lib/escalas/supabase";
import { VolleyHero } from "@/components/volei/page-frame";
import styles from "@/components/volei/login.module.css";
import { checkInDestination } from "@/lib/volei/check-in";
import { currentVoleiAccess } from "@/lib/volei/access";
import { canAccess } from "@/lib/volei/permissions";
import { redirect } from "next/navigation";

export default async function Page({searchParams}:{searchParams:Promise<{next?:string}>}) {
  const target = checkInDestination((await searchParams).next);
  if (target && configured()) {
    const session = await currentVoleiAccess();
    if (session && canAccess(session.access,"court.manage")) redirect(target);
  }
  return (
    <div className={styles.page}>
      <VolleyHero
        id="volley-login-hero-title"
        eyebrow="FORA DA QUADRA, TUDO ORGANIZADO"
        title={<>Quem organiza também <span>joga.</span></>}
        description="Seu espaço para cuidar dos membros, dos jogos e das próximas partidas."
        underline
      />
      {configured() ? (
        <VoleiLogin returnTo={target} />
      ) : (
        <section className={styles.setup}>
          Configure o Supabase para acessar o painel administrativo.
        </section>
      )}
    </div>
  );
}
