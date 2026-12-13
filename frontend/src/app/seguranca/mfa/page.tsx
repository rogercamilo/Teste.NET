import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { mfaObrigatorio } from "@/types";
import MfaEnrollmentClient from "./MfaEnrollmentClient";

export const metadata = { title: "Proteja seu acesso — Formattio" };

/**
 * Tela de enrolamento OBRIGATÓRIO de MFA. Alcançada quando o proxy barra um
 * usuário de gestão/super_admin que ainda não ativou o 2º fator. Se por algum
 * motivo não for mais necessário (já ativou, ou papel mudou), devolve ao destino.
 */
export default async function MfaObrigatorioPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const role = (session.user as { role?: string }).role;
  const mfaEnabled = (session.user as { mfaEnabled?: boolean }).mfaEnabled;
  const destino = role === "super_admin" ? "/super-admin" : "/dashboard";

  if (mfaEnabled || !mfaObrigatorio(role)) {
    redirect(destino);
  }

  return <MfaEnrollmentClient email={session.user.email ?? ""} destino={destino} />;
}
