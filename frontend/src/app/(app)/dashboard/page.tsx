import { getAuthSession } from "@/lib/request-context";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { subMonths, startOfMonth, endOfMonth, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { DashboardClient } from "./DashboardClient";
import { carregarCaminhoFormativo, construirGrafoCaminho, type GrafoCaminho } from "@/lib/caminho-formativo-data";
import { toAgendamento } from "@/lib/converters";
import { SessionUser } from "@/lib/auth-helpers";
import { getUserName } from "@/lib/current-user";
import { aniversariantesNaJanela } from "@/lib/dashboard-semana";
import { totalRequerido, REQUISITOS_ETAPAS, hasVocacionalAccess } from "@/types";
import { progressoNaEtapa, avaliarRiscoFormando } from "@/lib/jornada-progresso";
import { avaliarCadenciaAcompanhamento, normalizarCadencia } from "@/lib/acompanhamento-cadencia";
import { construirSankeyJornada } from "@/lib/jornada-sankey";
import type { DashboardStats, NivelFormativo, NotaAdesao, PerfilUsuario, ProgressoEtapa, TipoOrganizacao } from "@/types";

const PERFIL_FC = "formador_comunitario" as const;

async function getDashboardData(
  organizacaoId: string,
  grupoFormacaoId: string | null = null,
  userId: string | null = null,
  perfil: PerfilUsuario = "formador_comunitario",
): Promise<DashboardStats> {
  const now = new Date();
  const thisMonthStart = startOfMonth(now);
  const thisMonthEnd = endOfMonth(now);
  const sixMonthsAgo = startOfMonth(subMonths(now, 5));

  // formador_comunitario: escopo reduzido à morada e às sessões que conduz
  const formandoBase = grupoFormacaoId
    ? { organizacaoId, grupoFormacaoId, deletedAt: null }
    : { organizacaoId, deletedAt: null };
  const agendamentoBase = (userId && grupoFormacaoId) ? { organizacaoId, formadorId: userId } : { organizacaoId };

  const [
    totalFormandos,
    formandosAtivos,
    formandosPorNivel,
    agendadasMes,
    realizadasMes,
    canceladasMes,
    agendamentosEvolucao,
    proximasRaw,
    formandosSemana,
  ] = await Promise.all([
    prisma.formando.count({ where: formandoBase }),
    prisma.formando.count({ where: { ...formandoBase, ativo: true } }),
    prisma.formando.groupBy({
      by: ["nivelFormativo"],
      where: formandoBase,
      _count: { nivelFormativo: true },
    }),
    prisma.agendamento.count({
      where: { ...agendamentoBase, status: "agendada", dataInicio: { gte: thisMonthStart, lte: thisMonthEnd } },
    }),
    prisma.agendamento.count({
      where: { ...agendamentoBase, status: "realizada", dataInicio: { gte: thisMonthStart, lte: thisMonthEnd } },
    }),
    prisma.agendamento.count({
      where: { ...agendamentoBase, status: "cancelada", dataInicio: { gte: thisMonthStart, lte: thisMonthEnd } },
    }),
    prisma.agendamento.findMany({
      where: { ...agendamentoBase, dataInicio: { gte: sixMonthsAgo } },
      select: { dataInicio: true, status: true },
    }),
    prisma.agendamento.findMany({
      where: { ...agendamentoBase, status: { in: ["agendada", "confirmada"] }, dataInicio: { gte: now } },
      orderBy: { dataInicio: "asc" },
      take: 5,
    }),
    // "Minha semana": base para aniversariantes + marcos formativos (select mínimo)
    prisma.formando.findMany({
      where: { ...formandoBase, ativo: true },
      select: { id: true, nome: true, dataNascimento: true, nivelFormativo: true, formacoesRealizadas: true, totalFormacoes: true },
    }),
  ]);

  // ── Aniversariantes da semana + marcos formativos (≥80% e <100% da etapa) ──
  const aniversariantesSemana = aniversariantesNaJanela(formandosSemana, now, 7)
    .slice(0, 5)
    .map((a) => ({ id: a.id, nome: a.nome, quando: a.quando }));

  const marcosFormativos = formandosSemana
    .map((f) => {
      const total = f.totalFormacoes > 0 ? f.totalFormacoes : totalRequerido(f.nivelFormativo as NivelFormativo);
      const progresso = total > 0 ? Math.round((f.formacoesRealizadas / total) * 100) : 0;
      return { id: f.id, nome: f.nome, nivelFormativo: f.nivelFormativo as NivelFormativo, progresso };
    })
    .filter((m) => m.progresso >= 80 && m.progresso < 100)
    .sort((a, b) => b.progresso - a.progresso)
    .slice(0, 5);

  // ── Evolução mensal ────────────────────────────────────────────────────────
  const months: { yearMonth: string; label: string }[] = [];
  for (let i = 5; i >= 0; i--) {
    const m = subMonths(now, i);
    const lbl = format(m, "MMM", { locale: ptBR });
    months.push({
      yearMonth: format(m, "yyyy-MM"),
      label: lbl.charAt(0).toUpperCase() + lbl.slice(1),
    });
  }
  const buckets: Record<string, { agendadas: number; realizadas: number }> = {};
  for (const { yearMonth } of months) buckets[yearMonth] = { agendadas: 0, realizadas: 0 };
  for (const ag of agendamentosEvolucao) {
    const ym = format(ag.dataInicio, "yyyy-MM");
    if (!buckets[ym]) continue;
    if (ag.status === "agendada" || ag.status === "confirmada") buckets[ym].agendadas++;
    else if (ag.status === "realizada") buckets[ym].realizadas++;
  }
  const evolucaoMensal = months.map(({ yearMonth, label }) => ({ mes: label, ...buckets[yearMonth] }));

  // ── Por nível ──────────────────────────────────────────────────────────────
  const ORDEM: NivelFormativo[] = [
    "pre-discipulado", "discipulado", "primeiras-promessas", "formacao-permanente",
  ];
  const totalNivel = formandosPorNivel.reduce((s, g) => s + g._count.nivelFormativo, 0);
  const porNivel = ORDEM.map((nivel) => {
    const g = formandosPorNivel.find((x) => x.nivelFormativo === nivel);
    const quantidade = g?._count.nivelFormativo ?? 0;
    return { nivel, quantidade, percentual: totalNivel > 0 ? Math.round((quantidade / totalNivel) * 100) : 0 };
  }).filter((n) => n.quantidade > 0);

  const totalDecididas = realizadasMes + canceladasMes;
  const taxaRealizacao = totalDecididas > 0 ? Math.round((realizadasMes / totalDecididas) * 100) : 0;

  const baseStats: DashboardStats = {
    totalAgendadas: agendadasMes,
    totalRealizadas: realizadasMes,
    totalCanceladas: canceladasMes,
    taxaRealizacao,
    totalFormandos,
    formandosAtivos,
    evolucaoMensal,
    porNivel,
    proximasFormacoes: proximasRaw.map(toAgendamento),
    aniversariantesSemana,
    marcosFormativos,
  };

  // ── FC: presença e acompanhamento ─────────────────────────────────────────
  if (perfil === PERFIL_FC && grupoFormacaoId) {
    const threeMonthsAgo = subMonths(now, 3);
    const [formandosDaMorada, presencas90d, avaliacoesPerspectiva, orgCadencia, ultimoAcompPorFormando] = await Promise.all([
      prisma.formando.findMany({
        where: { organizacaoId, grupoFormacaoId, ativo: true },
        select: {
          id: true, nome: true, nivelFormativo: true,
          progressoEtapas: {
            select: {
              nivelFormativo: true,
              formacoesComunitariasRealizadas: true,
              retirosComunitariosRealizados: true,
              retirosPessoaisRealizados: true,
              iniciouEm: true,
            },
          },
        },
        orderBy: { nome: "asc" },
      }),
      prisma.presencaFormacao.findMany({
        where: { organizacaoId, data: { gte: threeMonthsAgo, lte: now }, formando: { grupoFormacaoId } },
        select: { formandoId: true, data: true, presente: true, statusFormador: true },
      }),
      // Última avaliação de adesão por formando × perspectiva
      prisma.eventoFormando.findMany({
        where: {
          organizacaoId,
          tipo: "avaliacao-adesao",
          perspectiva: { not: null },
          formando: { grupoFormacaoId },
        },
        select: { formandoId: true, perspectiva: true, notaAdesao: true, criadoEm: true },
        orderBy: { criadoEm: "desc" },
      }),
      // Cadência do dever de acompanhamento (tenant) + último acompanhamento 1:1 por
      // formando da morada — base do sinal "em dia / atrasado" no painel do FC.
      prisma.organizacao.findUnique({ where: { id: organizacaoId }, select: { cadenciaAcompanhamentoMeses: true } }),
      prisma.acompanhamentoFormando.groupBy({
        by: ["formandoId"],
        where: { organizacaoId, formando: { grupoFormacaoId } },
        _max: { data: true },
      }),
    ]);

    // Monta mapa: formandoId → { humana, espiritual, comunitaria } com nota mais recente
    type PerspectivaMap = { humana?: NotaAdesao; espiritual?: NotaAdesao; comunitaria?: NotaAdesao };
    const perspMap = new Map<string, PerspectivaMap>();
    for (const ev of avaliacoesPerspectiva) {
      if (!ev.perspectiva || !ev.notaAdesao) continue;
      const entry: PerspectivaMap = perspMap.get(ev.formandoId) ?? {};
      const key = ev.perspectiva as keyof PerspectivaMap;
      if (!entry[key]) entry[key] = ev.notaAdesao as NotaAdesao;
      perspMap.set(ev.formandoId, entry);
    }

    // Só sessões efetivamente marcadas (presente/ausente) entram no denominador;
    // "justificado" e não marcadas ficam de fora (falta avisada não é falta).
    const presMap = new Map<string, { total: number; com: number }>();
    for (const p of presencas90d) {
      if (p.statusFormador !== "presente" && p.statusFormador !== "ausente") continue;
      const e = presMap.get(p.formandoId) ?? { total: 0, com: 0 };
      e.total++;
      if (p.statusFormador === "presente") e.com++;
      presMap.set(p.formandoId, e);
    }

    const formandosPresenca = formandosDaMorada.map((f) => {
      const p = presMap.get(f.id);
      const totalSessoes = p?.total ?? 0;
      const sessoesCom = p?.com ?? 0;
      return {
        id: f.id, nome: f.nome,
        nivelFormativo: f.nivelFormativo as NivelFormativo,
        totalSessoes, sessoesCom,
        taxa: totalSessoes > 0 ? Math.round((sessoesCom / totalSessoes) * 100) : -1,
        perspectivas: perspMap.get(f.id) ?? {},
      };
    });

    const marcadas90d = presencas90d.filter((p) => p.statusFormador === "presente" || p.statusFormador === "ausente");
    const totalS = marcadas90d.length;
    const totalP = marcadas90d.filter((p) => p.statusFormador === "presente").length;

    // ── Jornada da morada — motor unificado (lib/jornada-progresso) ──
    // Mesma régua da tela da morada: progresso na etapa, risco (atraso no ritmo
    // e/ou presença baixa) e "pronto para avançar" (cumpriu os requisitos).
    const presParaRisco = presencas90d.map((p) => ({
      formandoId: p.formandoId,
      data: p.data.toISOString(),
      presente: p.presente,
      statusFormador: p.statusFormador,
    }));
    const formandosAtencao: NonNullable<DashboardStats["formandosAtencao"]> = [];
    const formandosProntos: NonNullable<DashboardStats["formandosProntos"]> = [];
    let somaPct = 0;
    for (const f of formandosDaMorada) {
      const nivel = f.nivelFormativo as NivelFormativo;
      const prog: ProgressoEtapa[] = f.progressoEtapas.map((p) => ({
        nivel: p.nivelFormativo as NivelFormativo,
        formacoesComunitariasRealizadas: p.formacoesComunitariasRealizadas,
        retirosComunitariosRealizados: p.retirosComunitariosRealizados,
        retirosPessoaisRealizados: p.retirosPessoaisRealizados,
        iniciouEm: p.iniciouEm?.toISOString(),
      }));
      const { done, total, pct } = progressoNaEtapa(nivel, prog);
      somaPct += pct;

      // Pronto para avançar: cumpriu os requisitos da etapa atual (mesma lógica
      // de podeAvancarEtapa, aplicada aos campos de progresso carregados).
      const req = REQUISITOS_ETAPAS[nivel];
      const progAtual = prog.find((p) => p.nivel === nivel);
      const podeAvancar =
        nivel !== "formacao-permanente" &&
        !!progAtual &&
        progAtual.formacoesComunitariasRealizadas >= req.formacoesComunitarias &&
        progAtual.retirosComunitariosRealizados >= req.retirosComunitarios &&
        progAtual.retirosPessoaisRealizados >= req.retirosPessoais;

      if (podeAvancar) {
        formandosProntos.push({ id: f.id, nome: f.nome, nivelFormativo: nivel, done, total });
      } else {
        const { emRisco, motivos } = avaliarRiscoFormando(
          { nivelFormativo: nivel, progressoEtapas: prog },
          presParaRisco.filter((p) => p.formandoId === f.id),
          now,
          f.id,
        );
        if (emRisco) formandosAtencao.push({ id: f.id, nome: f.nome, nivelFormativo: nivel, pct, motivos });
      }
    }
    formandosAtencao.sort((a, b) => a.pct - b.pct);
    formandosProntos.sort((a, b) => b.done - a.done);
    const progressoMedioEtapa = formandosDaMorada.length
      ? Math.round(somaPct / formandosDaMorada.length)
      : 0;

    // ── Dever de acompanhamento 1:1 na cadência do tenant ──────────────────────
    const cadenciaMeses = normalizarCadencia(orgCadencia?.cadenciaAcompanhamentoMeses);
    const ultimoAcompMap = new Map(
      ultimoAcompPorFormando.map((r) => [r.formandoId, r._max.data ?? null]),
    );
    const SEVERIDADE: Record<string, number> = { nunca: 0, atrasado: 1 };
    const acompPendentes = formandosDaMorada
      .map((f) => {
        const cad = avaliarCadenciaAcompanhamento(cadenciaMeses, ultimoAcompMap.get(f.id) ?? null, now);
        return { id: f.id, nome: f.nome, status: cad.status, diasAtraso: cad.diasAtraso, precisaAcao: cad.precisaAcao };
      })
      .filter((x) => x.precisaAcao)
      .sort((a, b) => (SEVERIDADE[a.status] ?? 9) - (SEVERIDADE[b.status] ?? 9) || b.diasAtraso - a.diasAtraso)
      .map(({ id, nome, status, diasAtraso }) => ({ id, nome, status, diasAtraso }));

    return {
      ...baseStats,
      taxaPresencaGrupoFormacao: totalS > 0 ? Math.round((totalP / totalS) * 100) : null,
      formandosPresenca,
      progressoMedioEtapa,
      formandosAtencao,
      formandosProntos,
      acompanhamentoCadencia: {
        cadenciaMeses,
        total: formandosDaMorada.length,
        pendentes: acompPendentes.length,
        formandos: acompPendentes,
      },
    };
  }

  // ── FG/Admin/Fundador: visão estratégica ──────────────────────────────────
  // O Fundador reaproveita todo o cômputo estratégico e recebe, por cima, um
  // delta executivo (crescimento, retenção, presença global, progresso médio).
  if (perfil === "formador_geral" || perfil === "administrador" || perfil === "fundador") {
    const threeMonthsAgo = subMonths(now, 3);
    const [moradasData, formandosAtivosGrp, totalPlanosAtivos, gruposFormacaoSemPlano, gruposFormacaoSemGrade, gruposFormacaoComGradeExpirada, fcsSemGrupoFormacao, presencasPorGrupoFormacao, presencaPorMoradaMes] =
      await Promise.all([
        prisma.grupoFormacao.findMany({
          where: { organizacaoId, ativo: true },
          select: {
            id: true, nome: true, tipo: true, nivelFormativo: true, planoId: true, gradeId: true,
            vigenciaFim: true,
            formador: { select: { nome: true } },
            _count: { select: { formandos: true } },
          },
          orderBy: { nome: "asc" },
        }),
        prisma.formando.groupBy({
          by: ["grupoFormacaoId"],
          where: { organizacaoId, ativo: true, grupoFormacaoId: { not: null } },
          _count: { id: true },
        }),
        prisma.planoFormativo.count({
          where: { OR: [{ organizacaoId }, { isGlobal: true }], status: "ativo" },
        }),
        prisma.grupoFormacao.count({ where: { organizacaoId, ativo: true, planoId: null } }),
        prisma.grupoFormacao.count({ where: { organizacaoId, ativo: true, gradeId: null } }),
        // Moradas que têm grade mas a etapa foi encerrada (vigenciaFim definida)
        prisma.grupoFormacao.count({ where: { organizacaoId, ativo: true, gradeId: { not: null }, vigenciaFim: { not: null } } }),
        prisma.usuario.count({
          where: { organizacaoId, perfil: "formador_comunitario", ativo: true, grupoFormacaoId: null },
        }),
        // Taxa de presença por morada nos últimos 90 dias. A agregação roda no
        // Postgres (COUNT/FILTER + GROUP BY), devolvendo UMA linha por morada em
        // vez de trazer todas as presenças da org para agregar em memória —
        // groupBy do Prisma não agrupa por campo de relação (morada fica em Formando).
        prisma.$queryRaw<{ grupoFormacaoId: string; total: number; presentes: number }[]>`
          SELECT f.morada_id AS "grupoFormacaoId",
                 COUNT(*)::int AS total,
                 COUNT(*) FILTER (WHERE p.presente)::int AS presentes
          FROM "PresencaFormacao" p
          JOIN "Formando" f ON f.id = p."formandoId"
          WHERE p."organizacaoId" = ${organizacaoId}
            AND p.data >= ${threeMonthsAgo}
            AND p.data <= ${now}
            AND f.morada_id IS NOT NULL
          GROUP BY f.morada_id
        `,
        // Heatmap morada × mês (6 meses): mesma métrica (p.presente), agregada por
        // mês no Postgres. Uma linha por (morada, mês) com sessão registrada.
        prisma.$queryRaw<{ grupoFormacaoId: string; ym: string; total: number; presentes: number }[]>`
          SELECT f.morada_id AS "grupoFormacaoId",
                 to_char(date_trunc('month', p.data), 'YYYY-MM') AS ym,
                 COUNT(*)::int AS total,
                 COUNT(*) FILTER (WHERE p.presente)::int AS presentes
          FROM "PresencaFormacao" p
          JOIN "Formando" f ON f.id = p."formandoId"
          WHERE p."organizacaoId" = ${organizacaoId}
            AND p.data >= ${sixMonthsAgo}
            AND p.data <= ${now}
            AND f.morada_id IS NOT NULL
          GROUP BY f.morada_id, ym
        `,
      ]);

    const ativosMap = new Map(formandosAtivosGrp.map((g) => [g.grupoFormacaoId!, g._count.id]));

    // Presença por morada já vem agregada do banco (uma linha por morada).
    const presencaGrupoFormacaoMap = new Map(
      presencasPorGrupoFormacao.map((r) => [
        r.grupoFormacaoId,
        { total: Number(r.total), presentes: Number(r.presentes) },
      ])
    );

    // ── Heatmap morada × mês (6 meses) ──
    // Reaproveita `months` (mesma janela do gráfico de evolução). Só moradas com
    // ao menos uma sessão na janela entram — evita linhas vazias em orgs grandes.
    const heatmapMap = new Map(
      presencaPorMoradaMes.map((r) => [
        `${r.grupoFormacaoId}|${r.ym}`,
        { total: Number(r.total), presentes: Number(r.presentes) },
      ])
    );
    const moradasComHistorico = moradasData.filter((m) =>
      months.some(({ yearMonth }) => heatmapMap.has(`${m.id}|${yearMonth}`))
    );
    const presencaHeatmap = moradasComHistorico.length > 0
      ? {
          meses: months.map((mo) => mo.label),
          moradas: moradasComHistorico.map((m) => ({ id: m.id, nome: m.nome })),
          celulas: moradasComHistorico.flatMap((m, yi) =>
            months.map((mo, xi) => {
              const cell = heatmapMap.get(`${m.id}|${mo.yearMonth}`);
              return {
                x: xi,
                y: yi,
                taxa: cell && cell.total > 0 ? Math.round((cell.presentes / cell.total) * 100) : null,
              };
            })
          ),
        }
      : undefined;

    // ── Sankey da jornada formativa (transições de→para + ramo vocacional) ──
    // ProgressoEtapa não tem organizacaoId → escopo pelo formando. Participações
    // vocacionais têm organizacaoId direto. O termo vocacional respeita o tenant.
    const [progressoEtapasOrg, participacoesVoc, orgTermos] = await Promise.all([
      prisma.progressoEtapa.findMany({
        where: { formando: { organizacaoId, deletedAt: null } },
        select: { formandoId: true, nivelFormativo: true },
      }),
      prisma.participacaoVocacional.findMany({
        where: { organizacaoId },
        select: { formandoId: true, status: true },
      }),
      prisma.organizacao.findUnique({ where: { id: organizacaoId }, select: { termoVocacional: true } }),
    ]);
    const sankeyJornada = construirSankeyJornada(
      progressoEtapasOrg,
      participacoesVoc,
      orgTermos?.termoVocacional || "Período Vocacional",
    );

    // ── Fundador: delta executivo (60% da visão) ───────────────────────────
    // Só roda para o perfil fundador (não penaliza FG/Admin). Reusa as agregações
    // de presença já carregadas + motor de jornada (progressoNaEtapa).
    let executivo: DashboardStats["executivo"] | undefined;
    if (perfil === "fundador") {
      const [ingressos, totalInativos, formandosJornada] = await Promise.all([
        prisma.formando.findMany({
          where: { organizacaoId, deletedAt: null, dataIngresso: { gte: sixMonthsAgo } },
          select: { dataIngresso: true },
        }),
        prisma.formando.count({ where: { organizacaoId, deletedAt: null, ativo: false } }),
        prisma.formando.findMany({
          where: { organizacaoId, deletedAt: null, ativo: true },
          select: {
            nivelFormativo: true,
            progressoEtapas: {
              select: {
                nivelFormativo: true,
                formacoesComunitariasRealizadas: true,
                retirosComunitariosRealizados: true,
                retirosPessoaisRealizados: true,
                iniciouEm: true,
              },
            },
          },
        }),
      ]);

      // Crescimento: ingressos por mês (mesma janela/rótulos do gráfico de evolução).
      const cresc: Record<string, number> = {};
      for (const { yearMonth } of months) cresc[yearMonth] = 0;
      for (const f of ingressos) {
        const ym = format(f.dataIngresso, "yyyy-MM");
        if (cresc[ym] !== undefined) cresc[ym]++;
      }
      const crescimentoMensal = months.map(({ yearMonth, label }) => ({ mes: label, novos: cresc[yearMonth] }));

      const retencaoPct = totalFormandos > 0 ? Math.round((formandosAtivos / totalFormandos) * 100) : 0;

      // Presença global = soma das agregações por morada (90d).
      let gTot = 0, gPres = 0;
      for (const r of presencasPorGrupoFormacao) { gTot += Number(r.total); gPres += Number(r.presentes); }
      const taxaPresencaGlobal = gTot > 0 ? Math.round((gPres / gTot) * 100) : null;

      // Tendência mensal (org inteira) a partir do heatmap morada×mês já consultado.
      const tend: Record<string, { total: number; pres: number }> = {};
      for (const { yearMonth } of months) tend[yearMonth] = { total: 0, pres: 0 };
      for (const r of presencaPorMoradaMes) {
        const b = tend[r.ym];
        if (b) { b.total += Number(r.total); b.pres += Number(r.presentes); }
      }
      const presencaTendencia = months.map(({ yearMonth, label }) => {
        const b = tend[yearMonth];
        return { mes: label, taxa: b.total > 0 ? Math.round((b.pres / b.total) * 100) : null };
      });

      // Progresso médio da jornada na org (mesma régua de lib/jornada-progresso).
      let somaJornada = 0;
      for (const f of formandosJornada) {
        const nivel = f.nivelFormativo as NivelFormativo;
        const prog: ProgressoEtapa[] = f.progressoEtapas.map((p) => ({
          nivel: p.nivelFormativo as NivelFormativo,
          formacoesComunitariasRealizadas: p.formacoesComunitariasRealizadas,
          retirosComunitariosRealizados: p.retirosComunitariosRealizados,
          retirosPessoaisRealizados: p.retirosPessoaisRealizados,
          iniciouEm: p.iniciouEm?.toISOString(),
        }));
        somaJornada += progressoNaEtapa(nivel, prog).pct;
      }
      const progressoMedioJornada = formandosJornada.length
        ? Math.round(somaJornada / formandosJornada.length)
        : 0;

      executivo = {
        crescimentoMensal,
        retencaoPct,
        inativos: totalInativos,
        taxaPresencaGlobal,
        presencaTendencia,
        progressoMedioJornada,
      };
    }

    return {
      ...baseStats,
      executivo,
      presencaHeatmap,
      sankeyJornada,
      totalGruposFormacao: moradasData.length,
      totalPlanosAtivos,
      gruposFormacaoSemPlano,
      gruposFormacaoSemGrade,
      gruposFormacaoComGradeExpirada,
      fcsSemGrupoFormacao,
      gruposFormacaoResumo: moradasData.map((m) => {
        const pres = presencaGrupoFormacaoMap.get(m.id);
        const taxaPresenca = pres && pres.total > 0
          ? Math.round((pres.presentes / pres.total) * 100)
          : null;
        return {
          id: m.id, nome: m.nome,
          tipo: m.tipo as import("@/types").TipoGrupoFormacao,
          nivelFormativo: m.nivelFormativo ? m.nivelFormativo as NivelFormativo : undefined,
          totalFormandos: m._count.formandos,
          formandosAtivos: ativosMap.get(m.id) ?? 0,
          temPlano: !!m.planoId,
          temGrade: !!m.gradeId,
          formadorNome: m.formador?.nome,
          taxaPresenca,
          // grade vigente = tem grade E etapa não foi encerrada (vigenciaFim nula)
          gradeVigente: !!m.gradeId && !m.vigenciaFim,
        };
      }),
    };
  }

  // ── Formador Pedagógico: elaboração do caminho formativo ───────────────────
  // Escopo: conteúdo da PRÓPRIA organização (exclui o conteúdo global da
  // plataforma, que não é do tenant para elaborar/revisar).
  if (perfil === "formador_pedagogico") {
    const [planos, grades, formacoesGrade] = await Promise.all([
      prisma.planoFormativo.findMany({
        where: { organizacaoId },
        select: {
          id: true, nome: true, status: true, vigenciaFim: true,
          objetivos: true, fundamentacao: true,
          _count: { select: { eixos: true } },
        },
      }),
      prisma.gradeFormativa.findMany({
        where: { organizacaoId },
        select: {
          id: true, nome: true, ativo: true, revisadoEm: true,
          eixos: { select: { _count: { select: { etapas: true } } } },
        },
      }),
      prisma.formacao.findMany({
        where: { organizacaoId, gradeId: { not: null }, deletedAt: null },
        select: {
          id: true, tema: true, gradeId: true, objetivo: true, descricao: true,
          documentoAnexo: true, materialFormadorAnexo: true, revisadoEm: true,
        },
      }),
    ]);

    // Formações elaboradas por grade (para "vazias" e "incompletas").
    const elaboradasPorGrade = new Map<string, number>();
    for (const f of formacoesGrade) {
      if (f.gradeId) elaboradasPorGrade.set(f.gradeId, (elaboradasPorGrade.get(f.gradeId) ?? 0) + 1);
    }

    const atencao: NonNullable<DashboardStats["conteudo"]>["atencao"] = [];

    // Planos
    const planosRascunho = planos.filter((p) => p.status === "rascunho").length;
    const planosEmRevisao = planos.filter((p) => p.status === "em-revisao").length;
    const planosAtivos = planos.filter((p) => p.status === "ativo").length;
    const planosIncompletos = planos.filter(
      (p) => p._count.eixos === 0 || !p.objetivos.trim() || !p.fundamentacao.trim(),
    ).length;
    const planosVigenciaExpirada = planos.filter(
      (p) => p.status === "ativo" && p.vigenciaFim < now,
    ).length;
    for (const p of planos) {
      if (p._count.eixos === 0) atencao.push({ tipo: "plano", id: p.id, nome: p.nome, motivo: "Plano sem eixos" });
      else if (p.status === "rascunho") atencao.push({ tipo: "plano", id: p.id, nome: p.nome, motivo: "Em rascunho" });
    }

    // Grades
    let gradesInativas = 0, gradesVazias = 0, gradesIncompletas = 0, gradesNaoRevisadas = 0;
    for (const g of grades) {
      if (!g.ativo) gradesInativas++;
      if (!g.revisadoEm) gradesNaoRevisadas++;
      const elaboradas = elaboradasPorGrade.get(g.id) ?? 0;
      const previstas = g.eixos.reduce((s, e) => s + e._count.etapas, 0);
      if (elaboradas === 0) {
        gradesVazias++;
        atencao.push({ tipo: "grade", id: g.id, nome: g.nome, motivo: "Grade sem formações" });
      } else if (previstas > 0 && elaboradas < previstas) {
        gradesIncompletas++;
        atencao.push({ tipo: "grade", id: g.id, nome: g.nome, motivo: `Faltam formações (${elaboradas}/${previstas})` });
      } else if (!g.revisadoEm) {
        atencao.push({ tipo: "grade", id: g.id, nome: g.nome, motivo: "Não revisada" });
      }
    }

    // Formações (vinculadas à grade)
    let formEsboco = 0, formSemMaterial = 0, formNaoRevisadas = 0;
    for (const f of formacoesGrade) {
      const esboco = !f.objetivo.trim() || !f.descricao.trim();
      if (esboco) {
        formEsboco++;
        atencao.push({ tipo: "formacao", id: f.id, nome: f.tema, motivo: "Conteúdo em esboço" });
      }
      if (!f.documentoAnexo && !f.materialFormadorAnexo) formSemMaterial++;
      if (!f.revisadoEm) formNaoRevisadas++;
    }

    return {
      ...baseStats,
      conteudo: {
        planos: {
          total: planos.length,
          rascunho: planosRascunho,
          emRevisao: planosEmRevisao,
          ativos: planosAtivos,
          incompletos: planosIncompletos,
          vigenciaExpirada: planosVigenciaExpirada,
        },
        grades: {
          total: grades.length,
          inativas: gradesInativas,
          vazias: gradesVazias,
          incompletas: gradesIncompletas,
          naoRevisadas: gradesNaoRevisadas,
        },
        formacoes: {
          totalElaboradas: formacoesGrade.length,
          esboco: formEsboco,
          semMaterial: formSemMaterial,
          naoRevisadas: formNaoRevisadas,
        },
        atencao: atencao.slice(0, 8),
      },
    };
  }

  return baseStats;
}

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
