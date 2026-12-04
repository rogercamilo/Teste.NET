import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logAction, logError, getClientIp } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";
import { UpdateOrganizacaoSchema, parseJson } from "@/lib/schemas";
import type { ComunidadeConfig } from "@/types";
import { orgBrandingTag } from "@/lib/org-cache";
import { BLOCO_IDS, BLOCO_MAX } from "@/lib/documentos-eclesiasticos/blocos";

/** Mantém só blocos conhecidos, não-vazios e dentro do limite. */
function sanitizeDocumentosTextos(input: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, texto] of Object.entries(input)) {
    if (!BLOCO_IDS.has(id)) continue;
    const t = (texto ?? "").trim();
    if (t) out[id] = t.slice(0, BLOCO_MAX);
  }
  return out;
}

import { isGestao, SessionUser as SU } from "@/lib/auth-helpers";

export async function GET() {
  const session = await auth();
  const user = session?.user as SU | undefined;
  if (!user?.organizacaoId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  try {
    const org = await prisma.organizacao.findUnique({
      where: { id: user.organizacaoId },
      select: { tipoOrganizacao: true, nome: true, descricao: true, endereco: true, missao: true, anoFundacao: true, termoGrupoFormacao: true, termoFormando: true, termoFormador: true, termoPreDiscipulado: true, termoDiscipulado: true, termoPrimeirasPromessas: true, termoFormacaoPermanente: true, termoPromessa: true, termoConsagracao: true, termoConsagrado: true, documentosTextos: true, vocacionalHabilitado: true, termoVocacional: true, termoAcompanhamentoVocacional: true, vocacionalDuracaoPadraoMeses: true, formacaoEspecificaHabilitado: true, termoFormacaoEspecifica: true, emailAgendamentoAtivo: true, cadenciaAcompanhamentoMeses: true, ministerios: true, instagramHandle: true, youtubeUrl: true, nomePlataforma: true, logoUrl: true, temaCor: true },
    });
    if (!org) return NextResponse.json({ error: "Organização não encontrada" }, { status: 404 });

    const config: ComunidadeConfig = {
      tipoOrganizacao: org.tipoOrganizacao as ComunidadeConfig["tipoOrganizacao"],
      nome: org.nome,
      descricao: org.descricao ?? "",
      endereco: org.endereco ?? "",
      missao: org.missao ?? "",
      anoFundacao: org.anoFundacao ?? "",
      termoGrupoFormacao: org.termoGrupoFormacao,
      termoFormando: org.termoFormando,
      termoFormador: org.termoFormador,
      termoPreDiscipulado: org.termoPreDiscipulado,
      termoDiscipulado: org.termoDiscipulado,
      termoPrimeirasPromessas: org.termoPrimeirasPromessas,
      termoFormacaoPermanente: org.termoFormacaoPermanente,
      termoPromessa: org.termoPromessa,
      termoConsagracao: org.termoConsagracao,
      termoConsagrado: org.termoConsagrado,
      documentosTextos: (org.documentosTextos as Record<string, string> | null) ?? undefined,
      vocacionalHabilitado: org.vocacionalHabilitado,
      termoVocacional: org.termoVocacional,
      termoAcompanhamentoVocacional: org.termoAcompanhamentoVocacional,
      vocacionalDuracaoPadraoMeses: org.vocacionalDuracaoPadraoMeses,
      formacaoEspecificaHabilitado: org.formacaoEspecificaHabilitado,
      termoFormacaoEspecifica: org.termoFormacaoEspecifica,
      emailAgendamentoAtivo: org.emailAgendamentoAtivo,
      cadenciaAcompanhamentoMeses: org.cadenciaAcompanhamentoMeses,
      ministerios: org.ministerios,
      instagramHandle: org.instagramHandle ?? undefined,
      youtubeUrl: org.youtubeUrl ?? undefined,
      nomePlataforma: org.nomePlataforma ?? undefined,
      logoUrl: org.logoUrl ?? undefined,
      temaCor: org.temaCor,
    };
    return NextResponse.json(config);
  } catch (err) {
    logError("organizacao GET", err);
    return NextResponse.json({ error: "Falha ao carregar organização" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const session = await auth();
  const user = session?.user as SU | undefined;
  if (!user?.organizacaoId) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (!isGestao(user.role)) return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
  const rl = await limiters.mutation(user.id ?? "unknown");
  if (!rl.allowed) return NextResponse.json({ error: "Muitas requisições. Tente novamente em breve." }, { status: 429 });

  try {
    const parsed = await parseJson(request, UpdateOrganizacaoSchema);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const body = parsed.data;

    // tipoOrganizacao só pode ser alterado antes do onboarding ser concluído
    const current = await prisma.organizacao.findUnique({
      where: { id: user.organizacaoId },
      select: { onboardingConcluido: true },
    });
    const podeMudarTipo = body.tipoOrganizacao && current && !current.onboardingConcluido;

    const updated = await prisma.organizacao.update({
      where: { id: user.organizacaoId },
      data: {
        ...(podeMudarTipo ? { tipoOrganizacao: body.tipoOrganizacao } : {}),
        nome: body.nome?.trim() || undefined,
        descricao: body.descricao || null,
        endereco: body.endereco || null,
        missao: body.missao || null,
        anoFundacao: body.anoFundacao || null,
        termoGrupoFormacao: body.termoGrupoFormacao || undefined,
        termoFormando: body.termoFormando || undefined,
        termoFormador: body.termoFormador || undefined,
        termoPreDiscipulado: body.termoPreDiscipulado || undefined,
        termoDiscipulado: body.termoDiscipulado || undefined,
        termoPrimeirasPromessas: body.termoPrimeirasPromessas || undefined,
        termoFormacaoPermanente: body.termoFormacaoPermanente || undefined,
        termoPromessa: body.termoPromessa || undefined,
        termoConsagracao: body.termoConsagracao || undefined,
        termoConsagrado: body.termoConsagrado || undefined,
        ...(body.documentosTextos !== undefined
          ? { documentosTextos: sanitizeDocumentosTextos(body.documentosTextos) }
          : {}),
        ...(body.vocacionalHabilitado !== undefined ? { vocacionalHabilitado: body.vocacionalHabilitado } : {}),
        termoVocacional: body.termoVocacional || undefined,
        termoAcompanhamentoVocacional: body.termoAcompanhamentoVocacional || undefined,
        ...(body.vocacionalDuracaoPadraoMeses !== undefined ? { vocacionalDuracaoPadraoMeses: body.vocacionalDuracaoPadraoMeses } : {}),
        ...(body.formacaoEspecificaHabilitado !== undefined ? { formacaoEspecificaHabilitado: body.formacaoEspecificaHabilitado } : {}),
        termoFormacaoEspecifica: body.termoFormacaoEspecifica || undefined,
        ...(body.emailAgendamentoAtivo !== undefined ? { emailAgendamentoAtivo: body.emailAgendamentoAtivo } : {}),
        ...(body.cadenciaAcompanhamentoMeses !== undefined ? { cadenciaAcompanhamentoMeses: body.cadenciaAcompanhamentoMeses } : {}),
        ...(body.ministerios !== undefined
          ? { ministerios: [...new Set(body.ministerios.map((m) => m.trim()).filter(Boolean))] }
          : {}),
        // Handle sem "@" nem espaços; vazio → null. YouTube: URL crua ou null.
        ...(body.instagramHandle !== undefined
          ? { instagramHandle: body.instagramHandle?.replace(/^@+/, "").trim() || null }
          : {}),
        ...(body.youtubeUrl !== undefined ? { youtubeUrl: body.youtubeUrl?.trim() || null } : {}),
        nomePlataforma: body.nomePlataforma?.trim() || null,
        logoUrl: body.logoUrl !== undefined ? (body.logoUrl || null) : undefined,
        temaCor: body.temaCor || undefined,
        ...(body.onboardingConcluido === true ? { onboardingConcluido: true } : {}),
      },
      select: { tipoOrganizacao: true, nome: true, descricao: true, endereco: true, missao: true, anoFundacao: true, termoGrupoFormacao: true, termoFormando: true, termoFormador: true, termoPreDiscipulado: true, termoDiscipulado: true, termoPrimeirasPromessas: true, termoFormacaoPermanente: true, termoPromessa: true, termoConsagracao: true, termoConsagrado: true, documentosTextos: true, vocacionalHabilitado: true, termoVocacional: true, termoAcompanhamentoVocacional: true, vocacionalDuracaoPadraoMeses: true, formacaoEspecificaHabilitado: true, termoFormacaoEspecifica: true, emailAgendamentoAtivo: true, cadenciaAcompanhamentoMeses: true, ministerios: true, instagramHandle: true, youtubeUrl: true, onboardingConcluido: true, nomePlataforma: true, logoUrl: true, temaCor: true },
    });
    revalidateTag(orgBrandingTag(user.organizacaoId), { expire: 0 });
    logAction("organizacao_updated", user.id, getClientIp(request), {}, user.organizacaoId);
    const config: ComunidadeConfig = {
      tipoOrganizacao: updated.tipoOrganizacao as ComunidadeConfig["tipoOrganizacao"],
      nome: updated.nome,
      descricao: updated.descricao ?? "",
      endereco: updated.endereco ?? "",
      missao: updated.missao ?? "",
      anoFundacao: updated.anoFundacao ?? "",
      termoGrupoFormacao: updated.termoGrupoFormacao,
      termoFormando: updated.termoFormando,
      termoFormador: updated.termoFormador,
      termoPreDiscipulado: updated.termoPreDiscipulado,
      termoDiscipulado: updated.termoDiscipulado,
      termoPrimeirasPromessas: updated.termoPrimeirasPromessas,
      termoFormacaoPermanente: updated.termoFormacaoPermanente,
      termoPromessa: updated.termoPromessa,
      termoConsagracao: updated.termoConsagracao,
      termoConsagrado: updated.termoConsagrado,
      documentosTextos: (updated.documentosTextos as Record<string, string> | null) ?? undefined,
      vocacionalHabilitado: updated.vocacionalHabilitado,
      termoVocacional: updated.termoVocacional,
      termoAcompanhamentoVocacional: updated.termoAcompanhamentoVocacional,
      vocacionalDuracaoPadraoMeses: updated.vocacionalDuracaoPadraoMeses,
      formacaoEspecificaHabilitado: updated.formacaoEspecificaHabilitado,
      termoFormacaoEspecifica: updated.termoFormacaoEspecifica,
      emailAgendamentoAtivo: updated.emailAgendamentoAtivo,
      cadenciaAcompanhamentoMeses: updated.cadenciaAcompanhamentoMeses,
      ministerios: updated.ministerios,
      instagramHandle: updated.instagramHandle ?? undefined,
      youtubeUrl: updated.youtubeUrl ?? undefined,
      nomePlataforma: updated.nomePlataforma ?? undefined,
      logoUrl: updated.logoUrl ?? undefined,
      temaCor: updated.temaCor,
    };
    return NextResponse.json({ ...config, onboardingConcluido: updated.onboardingConcluido });
  } catch (err) {
    logError("organizacao PUT", err);
    return NextResponse.json({ error: "Falha ao atualizar organização" }, { status: 500 });
  }
}
