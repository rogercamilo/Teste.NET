/**
 * Registry de INTENÇÕES DE DADO da Mira (camada "ferramentas"/MCP-ready, PURA).
 * Cada intent é um contrato: id, exemplos/tags (alimentam a busca via seed),
 * papéis que podem usá-la e um APRESENTADOR puro (`responder`) que transforma o
 * `DashboardStats` já escopado em uma frase humana + deep-link.
 *
 * A EXECUÇÃO escopada (chamar o loader com a sessão, checar papel, auditar) fica no
 * gateway `ferramentas.ts`. O `responder` NÃO faz query — só formata o que o loader
 * (mesmo do dashboard) já trouxe, respeitando o acesso: se o campo exigido não veio
 * para aquele perfil, retorna `null` (→ "disponível para o perfil X").
 */
import type { DashboardStats, PerfilUsuario } from "@/types";
import type { AjudaTermos } from "@/lib/ajuda/conteudo";

export interface RespostaIntent {
  texto: string;
  deepLink: string | null;
}

export interface IntentDado {
  id: string;
  /** título amigável (confirmação/sugestão). */
  titulo: string;
  /** frases de exemplo + sinônimos (para o seed/busca). */
  exemplos: string[];
  tags: string[];
  /** papéis que podem executar (gate na busca e no gateway). */
  papeis: PerfilUsuario[];
  /**
   * apresentador puro: stats escopado → frase humana. `null` = não se aplica ao
   * perfil. `pergunta` (crua) habilita EXTRAÇÃO DE ENTIDADE (ex.: nome da morada).
   */
  responder: (stats: DashboardStats, termos: AjudaTermos, perfil: PerfilUsuario, pergunta: string) => RespostaIntent | null;
}

const GESTAO: PerfilUsuario[] = ["formador_geral", "administrador", "fundador"];
const TODOS: PerfilUsuario[] = ["formador_comunitario", ...GESTAO];

/** Lista curta de nomes ("Ana, Bruno e +3"). */
function nomes(lista: { nome: string }[], max = 3): string {
  const ns = lista.map((x) => x.nome);
  if (ns.length <= max) return ns.join(", ");
  return `${ns.slice(0, max).join(", ")} e +${ns.length - max}`;
}

const pl = (t: string) => `${t}s`;
const low = (t: string) => t.toLowerCase();

/** Normaliza para casar nomes sem acento/caixa (extração de entidade sem LLM). */
function normalizar(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Acha o item cujo `nome` aparece na pergunta (match por substring normalizada;
 *  nome mais longo vence, p/ preferir o específico). Mínimo 3 chars p/ evitar ruído. */
export function acharPorNome<T extends { nome: string }>(pergunta: string, itens: T[]): T | null {
  const q = normalizar(pergunta);
  const ord = [...itens].sort((a, b) => b.nome.length - a.nome.length);
  return ord.find((it) => it.nome.trim().length >= 3 && q.includes(normalizar(it.nome))) ?? null;
}

export const INTENTS_DADOS: IntentDado[] = [
  {
    id: "formandos_ativos",
    titulo: "Formandos ativos",
    exemplos: ["quantos formandos ativos eu tenho", "número de formandos ativos", "total de formandos", "quantos membros ativos"],
    tags: ["formandos", "ativos", "quantos", "total", "números"],
    papeis: TODOS,
    responder: (s, t, perfil) => {
      const escopo = perfil === "formador_comunitario" ? `na sua ${t.grupoFormacao}` : "na comunidade";
      return {
        texto: `Você tem ${s.formandosAtivos} ${low(pl(t.formando))} ativos ${escopo} (de ${s.totalFormandos} no total).`,
        deepLink: "/formandos",
      };
    },
  },
  {
    id: "formandos_atencao",
    titulo: "Quem precisa de atenção",
    exemplos: ["quais formandos precisam de atenção", "quem está em risco", "formandos em risco", "quem está atrasado na jornada"],
    tags: ["atenção", "risco", "atrasados", "jornada"],
    papeis: ["formador_comunitario"],
    responder: (s, t) => {
      if (!s.formandosAtencao) return null;
      const n = s.formandosAtencao.length;
      if (n === 0) return { texto: `Ótimo: nenhum ${low(t.formando)} em situação de atenção na sua ${t.grupoFormacao} agora.`, deepLink: "/formandos" };
      return {
        texto: `${n} ${low(pl(t.formando))} precisam de atenção (atraso no ritmo e/ou presença baixa): ${nomes(s.formandosAtencao)}.`,
        deepLink: "/formandos",
      };
    },
  },
  {
    id: "acompanhamento_atrasado",
    titulo: "Acompanhamentos 1:1 pendentes",
    exemplos: ["quem está com acompanhamento atrasado", "acompanhamentos pendentes", "quem preciso acompanhar", "quais acompanhamentos estão atrasados", "formandos sem acompanhamento recente"],
    tags: ["acompanhamento atrasado", "pendente", "atrasados", "quem acompanhar", "cadência"],
    papeis: ["formador_comunitario"],
    responder: (s, t) => {
      if (!s.acompanhamentoCadencia) return null;
      const { pendentes, formandos } = s.acompanhamentoCadencia;
      if (pendentes === 0) return { texto: `Tudo em dia: nenhum acompanhamento 1:1 pendente na sua ${t.grupoFormacao}.`, deepLink: "/formandos" };
      return {
        texto: `${pendentes} ${low(pl(t.formando))} com acompanhamento 1:1 pendente (nunca feito ou atrasado): ${nomes(formandos)}.`,
        deepLink: "/formandos",
      };
    },
  },
  {
    id: "minha_semana",
    titulo: "Minha semana",
    exemplos: ["o que tenho essa semana", "quais encontros essa semana", "próximos encontros", "agenda da semana", "aniversariantes da semana"],
    tags: ["semana", "encontros", "agenda", "próximos", "aniversariantes"],
    papeis: TODOS,
    responder: (s) => {
      const enc = s.proximasFormacoes?.length ?? 0;
      const aniv = s.aniversariantesSemana?.length ?? 0;
      const partes: string[] = [];
      partes.push(enc > 0 ? `${enc} encontro(s) nos próximos dias` : "nenhum encontro agendado nos próximos dias");
      if (aniv > 0) partes.push(`${aniv} aniversariante(s) nesta semana`);
      return { texto: `Na sua semana: ${partes.join(" e ")}.`, deepLink: "/agenda" };
    },
  },
  {
    id: "pendencias_gestao",
    titulo: "Pendências de gestão",
    exemplos: ["o que preciso resolver", "pendências da comunidade", "moradas sem plano", "grupos sem grade", "o que precisa da minha atenção"],
    tags: ["pendências", "gestão", "sem plano", "sem grade", "atenção"],
    papeis: GESTAO,
    responder: (s, t) => {
      if (s.totalGruposFormacao === undefined) return null;
      const itens: string[] = [];
      if (s.gruposFormacaoSemPlano) itens.push(`${s.gruposFormacaoSemPlano} sem plano`);
      if (s.gruposFormacaoSemGrade) itens.push(`${s.gruposFormacaoSemGrade} sem grade`);
      if (s.gruposFormacaoComGradeExpirada) itens.push(`${s.gruposFormacaoComGradeExpirada} com grade expirada`);
      if (s.fcsSemGrupoFormacao) itens.push(`${s.fcsSemGrupoFormacao} formador(es) sem ${low(t.grupoFormacao)}`);
      if (itens.length === 0) return { texto: `Nada pendente na estrutura: ${pl(t.grupoFormacao)}, planos e grades em ordem.`, deepLink: "/grupos-formacao" };
      return { texto: `Pontos de atenção na gestão: ${itens.join(", ")}.`, deepLink: "/grupos-formacao" };
    },
  },
  {
    id: "visao_moradas",
    titulo: "Visão das moradas",
    exemplos: [
      "quais são as moradas ativas na comunidade", "quais moradas eu tenho", "lista de moradas",
      "nomes das moradas", "quantas moradas eu tenho", "resumo das moradas",
      "quantos grupos de formação", "visão geral das moradas",
    ],
    tags: ["moradas", "grupos", "quais moradas", "lista de moradas", "nomes", "ativas", "quantas", "resumo", "visão geral"],
    papeis: GESTAO,
    responder: (s, t) => {
      if (s.totalGruposFormacao === undefined) return null;
      const resumo = s.gruposFormacaoResumo ?? [];
      const vigentes = resumo.filter((m) => m.temPlano && m.gradeVigente).length;
      const lista = resumo.length ? `: ${nomes(resumo, 6)}` : "";
      return {
        texto: `Sua comunidade tem ${s.totalGruposFormacao} ${low(pl(t.grupoFormacao))} ativas${lista}. ${vigentes} com plano e grade vigente.`,
        deepLink: "/grupos-formacao",
      };
    },
  },
  {
    id: "detalhe_morada",
    titulo: "Detalhe de uma morada",
    exemplos: [
      "quantos formandos tem na morada", "como está a morada", "detalhe da morada",
      "situação da morada", "formandos da morada", "quem é o formador da morada",
      "presença da morada",
    ],
    tags: ["morada específica", "detalhe morada", "formandos da morada", "formador da morada", "presença da morada"],
    papeis: GESTAO,
    // EXTRAÇÃO DE ENTIDADE: acha, na pergunta, o nome de uma morada real do tenant.
    responder: (s, t, _perfil, pergunta) => {
      if (s.gruposFormacaoResumo === undefined) return null;
      const resumo = s.gruposFormacaoResumo;
      const alvo = acharPorNome(pergunta, resumo);
      if (!alvo) {
        return {
          texto: `De qual ${t.grupoFormacao} você quer saber? As ativas são: ${nomes(resumo, 8)}.`,
          deepLink: "/grupos-formacao",
        };
      }
      const partes: string[] = [`${alvo.formandosAtivos} ${low(pl(t.formando))} ativos (de ${alvo.totalFormandos})`];
      if (alvo.formadorNome) partes.push(`formador: ${alvo.formadorNome}`);
      partes.push(
        alvo.temPlano && alvo.gradeVigente
          ? "com plano e grade vigente"
          : !alvo.temPlano
            ? "sem plano"
            : !alvo.temGrade
              ? "sem grade"
              : "grade expirada",
      );
      if (alvo.taxaPresenca != null) partes.push(`presença ${alvo.taxaPresenca}% (90 dias)`);
      return { texto: `${t.grupoFormacao} ${alvo.nome}: ${partes.join("; ")}.`, deepLink: "/grupos-formacao" };
    },
  },
];

export function getIntentDado(id: string | null | undefined): IntentDado | undefined {
  if (!id) return undefined;
  return INTENTS_DADOS.find((i) => i.id === id);
}
