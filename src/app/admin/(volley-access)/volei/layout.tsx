import type { Metadata } from "next";
import { requireVoleiPermission } from "@/lib/volei/access";
import { VoleiShell } from "@/components/volei/shell";
export const metadata: Metadata = {
  title: "Painel do vôlei | Quadra",
  description: "Gestão de membros, jogos e inscrições do grupo de vôlei.",
  robots: { index: false, follow: false },
};
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { access } = await requireVoleiPermission();
  return <VoleiShell admin access={access}>{children}</VoleiShell>;
}
