import { VolleyCard, VolleySectionHeader } from "./page-frame";
import { MemberAccessForm } from "./member-access-form";

export function PhoneAccessForm() {
  return <VolleyCard as="section">
    <VolleySectionHeader title="Entre ou solicite seu cadastro" description="Comece pelo seu celular, com DDD." />
    <MemberAccessForm />
  </VolleyCard>;
}
