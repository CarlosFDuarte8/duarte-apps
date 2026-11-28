import { VoleiHelp } from "@/components/volei/help";
import { requireVoleiPermission } from "@/lib/volei/access";

export const metadata = { title: "Ajuda do administrador | Quadra" };

export default async function Page() {
  const { access } = await requireVoleiPermission();
  return <VoleiHelp admin={access.owner} helper={!access.owner} />;
}
