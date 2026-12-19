import { getAuthSession } from "@/lib/request-context";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { DashboardClient } from "./DashboardClient";
import { carregarCaminhoFormativo, construirGrafoCaminho, type GrafoCaminho } from "@/lib/caminho-formativo-data";
import { SessionUser } from "@/lib/auth-helpers";
import { getUserName } from "@/lib/current-user";
import { hasVocacionalAccess } from "@/types";
import type { PerfilUsuario, TipoOrganizacao } from "@/types";
import { getDashboardData } from "@/lib/dashboard-data";

export default async function DashboardPage() {
  const session = await getAuthSession();
  const user = session?.user as SessionUser | undefined;
  if (!user?.organizacaoId) redirect("/login");

  const perfil = (user.role ?? "formador_comunitario") as PerfilUsuario;
  const isFormadorComunitario = perfil === "formador_comunitario";
  const grupoFormacaoId = isFormadorComunitario ? (user.grupoFormacaoId ?? null) : null;
  const semMorada = isFormadorComunitario && !grupoFormacaoId;

  // Caminho formativo (grafo do dashboard): só para comunidades com o módulo
  // vocacional habilitado. Capability lida da organização.
  const orgFlags = await prisma.organizacao.findUnique({
    where: { id: user.organizacaoId },
    select: { tipoOrganizacao: true, vocacionalHabilitado: true },
  });
  // Orgs canônicas têm o módulo nativo; as demais dependem do flag. Usa o mesmo
  // helper do menu/guards (hasVocacionalAccess) para não divergir.
  const vocacional = hasVocacionalAccess(orgFlags?.tipoOrganizacao as TipoOrganizacao | null | undefined, orgFlags?.vocacionalHabilitado);

  const [grupoFormacao, stats, nomeBanco, caminho] = await Promise.all([
    grupoFormacaoId
      ? prisma.grupoFormacao.findUnique({ where: { id: grupoFormacaoId, organizacaoId: user.organizacaoId }, select: { nome: true } })
      : Promise.resolve(null),
    semMorada
      ? Promise.resolve(null)
      : getDashboardData(user.organizacaoId, grupoFormacaoId, user.id ?? null, perfil).catch(() => null),
    // Nome do banco (fonte da verdade) — o JWT não reflete edições do perfil.
    getUserName(user.id),
    vocacional
      ? carregarCaminhoFormativo(user.organizacaoId).then(construirGrafoCaminho).catch(() => null)
      : Promise.resolve<GrafoCaminho | null>(null),
  ]);
  const grupoFormacaoNome = grupoFormacao?.nome ?? null;
  const nomeUsuario = nomeBanco ?? user.name ?? null;

  return <DashboardClient stats={stats} perfil={perfil} grupoFormacaoId={grupoFormacaoId} grupoFormacaoNome={grupoFormacaoNome} semMorada={semMorada} nomeUsuario={nomeUsuario} caminho={caminho} />;
}
