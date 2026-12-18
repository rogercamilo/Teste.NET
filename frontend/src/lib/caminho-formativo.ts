/**
 * Caminho formativo (dashboard) — fluxo de ETAPAS (níveis) → GRADES (ativa/inativa)
 * → GRUPOS, com layout em faixas. O motor é PURO (testável) e separado do loader
 * Prisma e da camada de apresentação (o componente cliente converte em opção ECharts).
 *
 * Vínculo grade↔grupo = `GrupoFormacao.gradeId` (já existe no schema). Esta visão
 * só expõe a atribuição; a escrita vai por /api/grupos-formacao/[id]/grade.
 *
 * Módulo PURO (sem Prisma) — seguro para importar no cliente (tipos, builder,
 * permissão). O loader com Prisma vive em `caminho-formativo-data.ts`.
 */
import {
  NIVEL_FORMATIVO_LABELS,
  SEQUENCIA_ETAPAS,
  type NivelFormativo,
} from "@/types";

// ── Tipos de domínio (payload do loader) ────────────────────────────────────
export interface CaminhoGrade {
  id: string;
  nome: string;
  nivel: string;
  ativo: boolean;
  planoNome: string;
}
export interface CaminhoGrupo {
  id: string;
  nome: string;
  nivel: string | null;
  gradeId: string | null;
}
export interface CaminhoPayload {
  grades: CaminhoGrade[];
  grupos: CaminhoGrupo[];
  /**
   * Rótulos das etapas configurados pelo tenant (Config → Comunidade). Mapeia
   * `nivel` → nome; quando ausente, cai no rótulo padrão. Garante que o caminho
   * reflita os nomes cadastrados em vez dos defaults globais.
   */
  etapaLabels?: Record<string, string>;
  /**
   * Módulo Período Vocacional DISPONÍVEL na org — habilitado pelo flag OU nativo
   * por tipo canônico (ver `hasVocacionalAccess`). Quando true, a etapa
   * `vocacional` entra na escada mesmo sem grade/grupo.
   */
  vocacionalHabilitado?: boolean;
}

// ── Saída do motor (semântica + coordenadas; estilo fica no cliente) ─────────
export type GrafoKind = "etapa" | "grade" | "grupo";
export interface GrafoNode {
  id: string; // "etapa:<nivel>" | "grade:<id>" | "grupo:<id>"
  name: string;
  kind: GrafoKind;
  refId?: string; // id real da grade/grupo
  nivel?: string;
  ativo?: boolean;
  gradeId?: string | null;
  vinculado?: boolean; // grupo: tem grade?
  ordem?: number; // etapa: posição no caminho (1-based, só p/ nós de etapa)
  x: number;
  y: number;
}
export interface GrafoLink {
  source: string;
  target: string;
  tipo: "etapa-grade" | "grade-grupo" | "etapa-grupo" | "etapa-sequencia";
}
export interface GrafoCaminho {
  nodes: GrafoNode[];
  links: GrafoLink[];
  niveis: { nivel: string; label: string }[];
  grupos: CaminhoGrupo[];
  /** Grades por nível, para o seletor de vínculo (inclui ativas e inativas). */
  gradesPorNivel: Record<string, CaminhoGrade[]>;
  nivelLabels: Record<string, string>;
  vazio: boolean;
}

/** Perfis que podem EDITAR o caminho (demais = somente leitura). FG + FP (+ fundador ≡ FG, super_admin). */
export function podeEditarCaminho(perfil: string | null | undefined): boolean {
  return (
    perfil === "formador_geral" ||
    perfil === "formador_pedagogico" ||
    perfil === "fundador" ||
    perfil === "super_admin"
  );
}

/** Rótulo do nível: prioriza os nomes configurados pelo tenant; cai no padrão. */
function rotuloNivel(nivel: string, labels?: Record<string, string>): string {
  return (
    labels?.[nivel]?.trim() ||
    NIVEL_FORMATIVO_LABELS[nivel as NivelFormativo] ||
    nivel
  );
}

// Geometria do layout em faixas (coordenadas para layout "none" do ECharts).
const COL = { etapa: 0, grade: 340, grupo: 700 };
const ROW = 92;
const BAND_PAD = 64;

/** Motor PURO: monta nós/arestas/coordenadas a partir do payload. */
export function construirGrafoCaminho(payload: CaminhoPayload): GrafoCaminho {
  const { grades, grupos, etapaLabels, vocacionalHabilitado } = payload;

  // Backbone = TODAS as etapas configuradas (a escada canônica), para o caminho
  // espelhar a aba Comunidade mesmo com etapas ainda sem grade/grupo. O nível
  // `vocacional` entra quando o módulo está habilitado; demais níveis presentes
  // nos dados (fora da escada) são anexados ao fim para não ocultar nada.
  const presentes = new Set<string>();
  for (const g of grades) presentes.add(g.nivel);
  for (const g of grupos) if (g.nivel) presentes.add(g.nivel);

  // Ordem de EXIBIÇÃO do caminho: Período Vocacional PRIMEIRO, depois as etapas da
  // escada canônica na sequência configurada. É só a ordem visual — NÃO altera
  // `SEQUENCIA_ETAPAS` (a escada de promoção formal, usada por proximaEtapa etc.).
  const backbone: string[] = [];
  if (vocacionalHabilitado || presentes.has("vocacional")) backbone.push("vocacional");
  backbone.push(...SEQUENCIA_ETAPAS);

  const niveisOrdenados = [
    ...backbone,
    ...[...presentes].filter((n) => !backbone.includes(n)).sort(),
  ];

  const gradesPorNivel: Record<string, CaminhoGrade[]> = {};
  for (const n of niveisOrdenados) gradesPorNivel[n] = grades.filter((g) => g.nivel === n);

  const gradeNodeIds = new Set(grades.map((g) => `grade:${g.id}`));

  const nodes: GrafoNode[] = [];
  const links: GrafoLink[] = [];
  let y = 0;
  let ordem = 0;
  let prevEtapaId: string | null = null;

  for (const nivel of niveisOrdenados) {
    ordem++;
    const gs = gradesPorNivel[nivel];
    const grs = grupos.filter((g) => g.nivel === nivel);
    const rows = Math.max(gs.length, grs.length, 1);
    const bandTop = y;
    const centerY = bandTop + ((rows - 1) * ROW) / 2;

    const etapaId = `etapa:${nivel}`;
    nodes.push({ id: etapaId, name: rotuloNivel(nivel, etapaLabels), kind: "etapa", nivel, ordem, x: COL.etapa, y: centerY });
    // Espinha do caminho: liga a etapa anterior à atual (sequência de cima p/ baixo).
    if (prevEtapaId) links.push({ source: prevEtapaId, target: etapaId, tipo: "etapa-sequencia" });
    prevEtapaId = etapaId;

    gs.forEach((g, i) => {
      const id = `grade:${g.id}`;
      nodes.push({
        id, name: g.nome, kind: "grade", refId: g.id, nivel, ativo: g.ativo,
        x: COL.grade, y: bandTop + i * ROW,
      });
      links.push({ source: etapaId, target: id, tipo: "etapa-grade" });
    });

    grs.forEach((gr, j) => {
      const id = `grupo:${gr.id}`;
      const temGrade = !!gr.gradeId && gradeNodeIds.has(`grade:${gr.gradeId}`);
      nodes.push({
        id, name: gr.nome, kind: "grupo", refId: gr.id, nivel, gradeId: gr.gradeId,
        vinculado: temGrade, x: COL.grupo, y: bandTop + j * ROW,
      });
      if (temGrade) {
        links.push({ source: `grade:${gr.gradeId}`, target: id, tipo: "grade-grupo" });
      } else {
        links.push({ source: etapaId, target: id, tipo: "etapa-grupo" });
      }
    });

    y = bandTop + rows * ROW + BAND_PAD;
  }

  const nivelLabels: Record<string, string> = {};
  for (const n of niveisOrdenados) nivelLabels[n] = rotuloNivel(n, etapaLabels);

  return {
    nodes,
    links,
    niveis: niveisOrdenados.map((n) => ({ nivel: n, label: rotuloNivel(n, etapaLabels) })),
    grupos,
    gradesPorNivel,
    nivelLabels,
    // "Vazio" = nada cadastrado ainda; a escada de etapas sozinha não conta.
    vazio: grades.length === 0 && grupos.length === 0,
  };
}
