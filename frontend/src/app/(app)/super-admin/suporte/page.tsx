import { getAuthSession } from "@/lib/request-context";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth-helpers";
import { SuporteClient, type ChamadoAdmin } from "./SuporteClient";

/**
 * Área de SUPORTE do super-admin: recebe os chamados abertos pelos usuários via
 * Mira IA (todos os tenants), permite mudar status e responder. Plano da
 * plataforma — gated a super_admin (padrão das demais páginas super-admin).
 */
export default async function SuporteSuperAdminPage() {
  let session;
  try {
    session = await getAuthSession();
  } catch {
    session = null;
  }
  const user = session?.user as SessionUser | undefined;
  if (!user || user.role !== "super_admin") redirect("/acesso-plataforma");

  const rows = await prisma.chamadoSuporte.findMany({
    select: {
      id: true,
      numero: true,
      nome: true,
      email: true,
      categoria: true,
      assunto: true,
      descricao: true,
      paginaOrigem: true,
      status: true,
      respostaSuporte: true,
      respondidoEm: true,
      criadoEm: true,
      organizacao: { select: { nome: true } },
    },
    orderBy: [{ status: "asc" }, { criadoEm: "desc" }],
    take: 500,
  });

  const chamados: ChamadoAdmin[] = rows.map((c) => ({
    id: c.id,
    numero: c.numero,
    nome: c.nome,
    email: c.email,
    organizacao: c.organizacao?.nome ?? "—",
    categoria: c.categoria,
    assunto: c.assunto,
    descricao: c.descricao,
    paginaOrigem: c.paginaOrigem,
    status: c.status,
    respostaSuporte: c.respostaSuporte,
    respondidoEm: c.respondidoEm ? c.respondidoEm.toISOString() : null,
    criadoEm: c.criadoEm.toISOString(),
  }));

  return <SuporteClient chamadosIniciais={chamados} />;
}
