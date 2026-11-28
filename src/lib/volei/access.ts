import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { sessionClient } from "@/lib/escalas/supabase";
import { canAccess, ownerVolleyAccess, volleyPermissionCatalog, type VolleyAccess, type VolleyPermission } from "./permissions";

export const currentVoleiAccess = cache(async () => {
  const client = await sessionClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError || !user) return null;
  const { data, error } = await client.rpc("volei_access_context");
  if (error) throw new Error("Não foi possível conferir suas permissões de acesso.");
  if (!data || typeof data.owner !== "boolean") return null;
  const validPermissions = new Set<string>(volleyPermissionCatalog.map(permission => permission.id));
  const access: VolleyAccess = data.owner ? ownerVolleyAccess : {
    owner: false,
    permissions: Array.isArray(data.permissions) ? data.permissions.filter((permission: unknown): permission is VolleyPermission => typeof permission === "string" && validPermissions.has(permission)) : [],
    name: typeof data.name === "string" ? data.name : undefined,
    profileName: typeof data.profileName === "string" ? data.profileName : undefined,
  };
  if (!access.owner && !access.permissions.length) return null;
  return { client, user, access };
});

export async function requireVoleiPermission(...permissions: VolleyPermission[]) {
  const session = await currentVoleiAccess();
  if (!session) redirect("/volei/entrar?denied=1");
  if (permissions.length && !permissions.some(permission => canAccess(session.access, permission))) redirect("/admin/volei?denied=1");
  return session;
}
