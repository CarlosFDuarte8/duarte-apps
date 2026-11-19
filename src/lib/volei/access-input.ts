import { z } from "zod";
import { volleyPermissionCatalog, type VolleyPermission } from "./permissions";

const known = new Set<string>(volleyPermissionCatalog.map(permission => permission.id));
export const accessProfileSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().trim().min(2,"Informe o nome do perfil.").max(60),
  permissions: z.array(z.string().refine(permission => known.has(permission),"Permissão inválida.").transform(permission => permission as VolleyPermission)).min(1,"Escolha pelo menos uma permissão.").max(volleyPermissionCatalog.length),
  active: z.boolean(),
});
export const staffAssignmentSchema = z.object({ memberId: z.uuid(), profileId: z.uuid(), email: z.string().trim().toLowerCase().pipe(z.email().max(254)) });
