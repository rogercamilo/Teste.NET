export type NivelFormativo =
  | "pre-discipulado"
  | "discipulado"
  | "primeiras-promessas"
  | "formacao-permanente"
  // Pré-formativo: o Período Vocacional é um nível selecionável em planos/grades,
  // mas NÃO faz parte de SEQUENCIA_ETAPAS (a escada de promoção automática) — seu
  // ciclo é governado por ParticipacaoVocacional + processo de admissão.
  | "vocacional";

export type TipoOrganizacao =
  | "nova_comunidade"
  | "grupo_oracao"
  | "instituto_religioso"
  | "centro_formativo";

export type TipoGrupoFormacao = "estruturado" | "livre";

export type StatusPlano = "rascunho" | "em-revisao" | "ativo" | "arquivado";
export type StatusFormacao =
  | "agendada"
  | "confirmada"
  | "realizada"
  | "cancelada"
  | "reagendada";
export type Modalidade = "presencial" | "online" | "hibrida";
export type PerfilUsuario = "formador_geral" | "administrador" | "formador_comunitario" | "formador_pedagogico" | "fundador" | "super_admin";
export type PlanoAssinatura = "GRATUITO" | "BASICO" | "INTERMEDIARIO" | "AVANCADO" | "PERSONALIZADO";
export type StatusOrganizacao = "TRIAL" | "ATIVO" | "SUSPENSO" | "CANCELADO";
export type TipoComentario = "adesao" | "dificuldade" | "progresso" | "observacao";
export type PerspectivaFormativa = "humana" | "espiritual" | "comunitaria";
export type TipoCompromisso = "reuniao" | "visita" | "formacao_pessoal" | "outro";
export type TipoFormacao = "comunitaria" | "retiro-comunitario" | "retiro-pessoal" | "atividade-extra";
/** Origem da formação no plano (G4). "prevista" = constava do plano; "complementar" = acréscimo posterior governado. */
export type OrigemFormacao = "prevista" | "complementar";
/** Estado de realização da formação pontual (G5/G6). */
export type StatusRealizacao = "registrada" | "realizada";
/**
 * Natureza do evento na Agenda. "formacao" é amarrado a uma Formação;
 * "formacao_complementar" é uma formação avulsa (título livre, fora da grade)
 * que só FG/FC agendam; retiro/outro são coletivos avulsos; "convocacao"
 * (Convocação Geral) e "reuniao" (Reunião/Assembleia Geral) são org-wide (toda a
 * org, todos os níveis) e só FG/Admin agendam — entram na Presença de TODOS os
 * grupos; "acompanhamento_comunitario" é um encontro 1:1 (partilha e oração) com
 * uma pessoa específica.
 */
export type TipoEvento =
  | "formacao"
  | "formacao_complementar"
  | "retiro"
  | "convocacao"
  | "reuniao"
  | "outro"
  | "acompanhamento_comunitario";

export interface ProgressoEtapa {
  nivel: NivelFormativo;
  formacoesComunitariasRealizadas: number;
  retirosComunitariosRealizados: number;
  retirosPessoaisRealizados: number;
  iniciouEm?: string;
  concluiuEm?: string;
  dataMissaCompromisso?: string;
}

export interface RequisitosEtapa {
  nivel: NivelFormativo;
  formacoesComunitarias: number;
  retirosComunitarios: number;
  retirosPessoais: number;
  duracaoAnos: number;
}

export interface GrupoFormacao {
  id: string;
  nome: string;
  localReuniao?: string;
  tipo: TipoGrupoFormacao;
  nivelFormativo?: NivelFormativo;
  formadorId?: string;
  planoId?: string;
  gradeId?: string;
  vigenciaInicio?: string;
  vigenciaFim?: string;
  imagemUrl?: string;
  ativo: boolean;
  criadoEm: string;
}

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil: PerfilUsuario;
  avatar?: string;
  foto?: string | null;
  ativo: boolean;
  criadoEm: string;
  grupoFormacaoId?: string;
}

export interface Formando {
  id: string;
  nome: string;
  /**
   * Data de nascimento (YYYY-MM-DD). Opcional: no cadastro mínimo o formador
   * informa só nome + e-mail + nível + grupo; o próprio formando/vocacionado
   * completa os dados pessoais no portal (/portal/perfil).
   */
  dataNascimento?: string;
  estadoCivil: EstadoCivil;
  modalidade: Modalidade;
  nivelFormativo: NivelFormativo;
  dataIngresso: string;
  telefone: string;
  email: string;
  ativo: boolean;
  motivoInatividade?: "desligamento-voluntario" | "desligamento-compulsorio" | "licenca";
  /** Já criou a senha do Portal (passwordHash != null) — i.e., ativou o acesso. */
  portalAtivado?: boolean;
  /** Último acesso ao Portal (ISO); ausente = nunca acessou ou anterior ao registro. */
  ultimoAcessoEm?: string;
  foto?: string;
  turmaId?: string;
  grupoFormacaoId?: string;
  totalFormacoes: number;
  formacoesRealizadas: number;
  progressoEtapas: ProgressoEtapa[];
  // Campos canônicos (jornada vocacional)
  nomeSocial?: string;
  nacionalidade?: string;
  rg?: string;
  orgaoEmissor?: string;
  cep?: string;
  paroquiaReferencia?: string;
  numFilhos?: number;
  // Endereço residencial (auto-declarado no portal)
  endereco?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  paisResidencia?: string;
}

export interface PlanoFormativo {
  id: string;
  nome: string;
  objetivos: string;
  fundamentacao: string;
  eixos: EixoPlano[];
  retiros?: RetiroPlano[];
  nivelFormativo: NivelFormativo;
  vigenciaInicio?: string;
  vigenciaFim?: string;
  status: StatusPlano;
  documentoAnexo?: string;
  documentoAnexoId?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface Eixo {
  id: string;
  nome: string;
  descricao: string;
  gradeId: string;
  ordem: number;
  cor?: string;
  eixoPlanoId?: string;
}

export interface RetiroPlano {
  id: string;
  planoId: string;
  tipo: "comunitario" | "pessoal";
  numero: number;
  tema: string;
  trechoBiblico?: string;
  objetivo: string;
  quandoRealizar: string;
  cargaHoraria: number;
  // Material de direcionamento (retiro comunitário) — uso do formador.
  materialAnexo?: string;
  materialAnexoId?: string;
  // Material de direcionamento destinado ao formando — liberado por grupo.
  materialFormandoAnexo?: string;
  materialFormandoAnexoId?: string;
}

export interface EixoPlano {
  id: string;
  nome: string;
  nomeEtapa?: string;
  objetivo: string;
  intervaloEncontros: string;
  cargaHoraria: number;
  areaFormacao: string;
  ordem?: number;
}

export interface Etapa {
  id: string;
  nome: string;
  descricao: string;
  eixoId: string;
  ordem: number;
  cargaHoraria: number;
}

export interface GradeFormativa {
  id: string;
  nome: string;
  planoId: string;
  planoNome: string;
  nivelFormativo: NivelFormativo;
  vigenciaInicio: string;
  vigenciaFim: string;
  versao: string;
  eixos: Eixo[];
  etapas: Etapa[];
  totalFormacoes: number;
  objetivos?: string;
  fundamentacao?: string;
  documentoAnexo?: string;
  documentoAnexoId?: string;
  ativo: boolean;
  revisadoEm?: string;
  revisadoPor?: string;
  criadoEm: string;
}

export interface Formacao {
  id: string;
  tema: string;
  objetivo: string;
  descricao: string;
  nivelFormativo: NivelFormativo;
  tipoFormacao: TipoFormacao;
  // Vínculo com o caminho formativo (Plano → Grade → Eixo). FK é a fonte de
  // verdade; os nomes chegam resolvidos por join na leitura (não persistidos).
  planoId?: string;
  planoNome?: string;
  gradeId?: string;
  gradeNome?: string;
  eixoId?: string;
  eixoNome?: string;
  numero?: number;
  // Origem no plano (G4): "prevista" ou "complementar" (acréscimo governado).
  origem: OrigemFormacao;
  origemPor?: string;
  origemEm?: string;
  // Governança da formação PONTUAL (G5 — fora do caminho).
  codigo?: string;
  responsavelInstitucional?: string;
  dataRealizacao?: string;
  contextoRealizacao?: string;
  statusRealizacao: StatusRealizacao;
  cargaHoraria: number;
  modalidade: Modalidade;
  materialApoio?: string;
  // Anexo para o FORMANDO — também exibido no Portal do Formando.
  documentoAnexo?: string;
  documentoAnexoId?: string;
  // Anexo para o FORMADOR — só na aplicação.
  materialFormadorAnexo?: string;
  materialFormadorAnexoId?: string;
  observacoesFormador?: string;
  revisadoEm?: string;
  revisadoPor?: string;
  // Realizações derivadas de Agendamento (G6). Presente quando o read path conta.
  realizacoes?: number;
  criadoEm: string;
}

export interface Agendamento {
  id: string;
  formacaoId?: string;
  formacaoTema: string;
  nivelFormativo: NivelFormativo;
  tipoFormacao: TipoFormacao;
  tipoEvento: TipoEvento;
  formadorId: string;
  formadorNome: string;
  dataInicio: string;
  dataFim: string;
  /** Evento de dia inteiro (sem horário): a UI oculta a hora e exibe "Dia inteiro". */
  diaInteiro?: boolean;
  local?: string;
  linkOnline?: string;
  status: StatusFormacao;
  participantes: number;
  grupoFormacaoId?: string;
  /** Grupos-alvo (item 1.7). Vazio = org inteira; 1+ = esses grupos. */
  grupoFormacaoIds?: string[];
  /** Acompanhamento Comunitário (1:1): alvo formando (fluxo FC) ou usuário-formador (fluxo FG). */
  acompanhadoFormandoId?: string;
  acompanhadoUsuarioId?: string;
  /** Nome do acompanhado, resolvido no servidor para exibição. */
  acompanhadoNome?: string;
  observacoes?: string;
  googleCalendarEventId?: string;
  criadoEm: string;
}

export interface HistoricoFormando {
  id: string;
  formandoId: string;
  agendamentoId?: string;
  formacaoTema: string;
  data: string;
  status: StatusFormacao;
  presente: boolean;
  observacao?: string;
}

export interface PresencaFormacao {
  id: string;
  agendamentoId: string;
  formacaoTema: string;
  data: string;
  formandoId: string;
  formandoNome: string;
  nivelFormativo: NivelFormativo;
  presente: boolean;
  // Estado da chamada pelo formador; undefined = ainda não marcado (≠ ausente).
  statusFormador?: StatusPresenca;
  justificativa?: string;
  // RSVP do formando (portal / deep link): null/undefined = sem resposta,
  // true = confirmou presença, false = avisou ausência (com justificativaFormando).
  confirmacaoFormando?: boolean | null;
  justificativaFormando?: string;
}

/** Estado da chamada registrado pelo formador. */
export type StatusPresenca = "presente" | "ausente" | "justificado";

export interface ComentarioFormando {
  id: string;
  formandoId: string;
  formandoNome: string;
  formadorId: string;
  formadorNome?: string;
  texto: string;
  tipo: TipoComentario;
  criadoEm: string;
}

export type TipoEventoFormando =
  | "avaliacao-adesao"
  | "solicitacao-desligamento"
  | "desligamento"
  | "licenca"
  | "retiro"
  | "aprofundamento"
  | "vigilia"
  | "missao";

export type NotaAdesao = "otima" | "boa" | "regular" | "insuficiente";

export type TipoDesligamento = "voluntario" | "compulsorio";

export interface DocumentoAnexo {
  id: string;
  nome: string;
  tamanho: number;
  tipo: string;
  criadoEm: string;
}

export interface EventoFormando {
  id: string;
  formandoId: string;
  formadorId: string;
  tipo: TipoEventoFormando;
  criadoEm: string;
  /** avaliacao-adesao */
  periodoInicio?: string;
  periodoFim?: string;
  notaAdesao?: NotaAdesao;
  perspectiva?: PerspectivaFormativa;
  textoAvaliacao?: string;
  /** solicitacao-desligamento / desligamento / licenca */
  motivo?: string;
  /** desligamento */
  tipoDesligamento?: TipoDesligamento;
  dataEfetiva?: string;
  /** checklist compartilhado: solicitacao-desligamento e desligamento */
  checklistDevolveuEstatuto?: boolean;
  checklistDevolveuSacramental?: boolean;
  /** solicitacao-desligamento */
  checklistApresentouCarta?: boolean;
  /** desligamento compulsorio */
  checklistAcompanhadoModerador?: boolean;
  /** licenca */
  dataInicioLicenca?: string;
  dataFimLicenca?: string;
  /** documentos anexados */
  documentos?: DocumentoAnexo[];
}

export type StatusRelatorio = "rascunho" | "finalizado";
export type RecomendacaoEtapa = "avanca" | "repete" | "licenca" | "desligamento";

export interface RelatorioEtapa {
  id: string;
  formandoId: string;
  formadorId: string;
  /** Nome do formador autor — para transparência de autoria no parecer. */
  formadorNome?: string;
  nivelFormativo: NivelFormativo;
  avaliacaoHumana?: NotaAdesao;
  avaliacaoEspiritual?: NotaAdesao;
  avaliacaoComunitaria?: NotaAdesao;
  textoNarrativo?: string;
  pontosForteza?: string;
  desafios?: string;
  recomendacao?: RecomendacaoEtapa;
  textoRecomendacao?: string;
  status: StatusRelatorio;
  criadoEm: string;
  atualizadoEm: string;
}

export interface Compromisso {
  id: string;
  formadorId: string;
  titulo: string;
  descricao?: string;
  dataInicio: string;
  dataFim: string;
  /** Compromisso de dia inteiro (sem horário) — ver Agendamento.diaInteiro. */
  diaInteiro?: boolean;
  local?: string;
  linkOnline?: string;
  tipo: TipoCompromisso;
  formandoId?: string;
  formandoNome?: string;
  googleCalendarEventId?: string;
  criadoEm: string;
}

export const TIPO_COMPROMISSO_LABELS: Record<TipoCompromisso, string> = {
  reuniao: "Reunião",
  visita: "Visita",
  formacao_pessoal: "Formação pessoal",
  outro: "Outro",
};

export const TIPO_COMPROMISSO_CORES: Record<TipoCompromisso, string> = {
  reuniao: "bg-blue-100 text-blue-700",
  visita: "bg-emerald-100 text-emerald-700",
  formacao_pessoal: "bg-violet-100 text-violet-700",
  outro: "bg-slate-100 text-slate-600",
};

export const TIPOS_COMPROMISSO: TipoCompromisso[] = ["reuniao", "visita", "formacao_pessoal", "outro"];

export const TIPO_EVENTO_AGENDA_LABELS: Record<TipoEvento, string> = {
  formacao: "Formação Comunitária",
  formacao_complementar: "Formação - Complementar",
  retiro: "Retiro Comunitário",
  convocacao: "Convocação Geral",
  reuniao: "Reunião / Assembleia Geral",
  outro: "Outros Compromissos",
  acompanhamento_comunitario: "Acompanhamento Comunitário",
};

export const TIPO_EVENTO_AGENDA_CORES: Record<TipoEvento, string> = {
  formacao: "bg-slate-100 text-slate-700",
  formacao_complementar: "bg-teal-100 text-teal-700",
  retiro: "bg-violet-100 text-violet-700",
  convocacao: "bg-amber-100 text-amber-800",
  reuniao: "bg-blue-100 text-blue-700",
  outro: "bg-gray-100 text-gray-700",
  acompanhamento_comunitario: "bg-rose-100 text-rose-700",
};

export interface DashboardStats {
  totalAgendadas: number;
  totalRealizadas: number;
  totalCanceladas: number;
  taxaRealizacao: number;
  totalFormandos: number;
  formandosAtivos: number;
  evolucaoMensal: { mes: string; agendadas: number; realizadas: number }[];
  porNivel: { nivel: NivelFormativo; quantidade: number; percentual: number }[];
  proximasFormacoes: Agendamento[];

  // "Minha semana" (item 2.2) — destaques humanos/formativos, escopados por perfil
  aniversariantesSemana?: { id: string; nome: string; quando: string }[];
  marcosFormativos?: { id: string; nome: string; nivelFormativo: NivelFormativo; progresso: number }[];

  // FC — jornada da morada (motor unificado com a tela da morada:
  // lib/jornada-progresso). Progresso médio na etapa, quem precisa de atenção
  // (atraso no ritmo e/ou presença baixa) e quem já cumpriu os requisitos.
  progressoMedioEtapa?: number;
  formandosAtencao?: {
    id: string; nome: string; nivelFormativo: NivelFormativo; pct: number; motivos: string[];
  }[];
  formandosProntos?: {
    id: string; nome: string; nivelFormativo: NivelFormativo; done: number; total: number;
  }[];

  // FC — presença e acompanhamento (últimos 90 dias)
  taxaPresencaGrupoFormacao?: number | null;
  formandosPresenca?: {
    id: string; nome: string; nivelFormativo: NivelFormativo;
    totalSessoes: number; sessoesCom: number;
    taxa: number; // -1 = sem dados
    perspectivas: {
      humana?: NotaAdesao;
      espiritual?: NotaAdesao;
      comunitaria?: NotaAdesao;
    };
  }[];

  // FC — dever de acompanhamento 1:1 na cadência do tenant
  acompanhamentoCadencia?: {
    cadenciaMeses: number;
    total: number;      // formandos ativos da morada
    pendentes: number;  // precisam de ação (nunca acompanhados + atrasados)
    formandos: {
      id: string; nome: string;
      status: "nunca" | "atrasado" | "vence_em_breve" | "em_dia";
      diasAtraso: number;
    }[]; // só os que precisam de ação, mais severos primeiro
  };

  // FG/Admin — visão estratégica
  totalGruposFormacao?: number;
  totalPlanosAtivos?: number;
  gruposFormacaoSemPlano?: number;
  gruposFormacaoSemGrade?: number;
  gruposFormacaoComGradeExpirada?: number;
  fcsSemGrupoFormacao?: number;
  gruposFormacaoResumo?: {
    id: string; nome: string; tipo: TipoGrupoFormacao; nivelFormativo?: NivelFormativo;
    totalFormandos: number; formandosAtivos: number;
    temPlano: boolean; temGrade: boolean; formadorNome?: string;
    taxaPresenca?: number | null;   // últimos 90 dias, null = sem registros
    gradeVigente?: boolean;         // false = grade expirada ou sem grade
  }[];
  // Heatmap morada × mês (6 meses): taxa de presença por mês de cada morada.
  // Só moradas com ≥1 sessão na janela entram. Célula null = sem sessão no mês.
  presencaHeatmap?: {
    meses: string[];                              // rótulos cronológicos (ex.: "Jun")
    moradas: { id: string; nome: string }[];
    celulas: { x: number; y: number; taxa: number | null }[]; // x=mês, y=morada
  };
  // Sankey da jornada formativa (transições de→para derivadas de ProgressoEtapa +
  // ramo vocacional). Shape alinhado a lib/jornada-sankey (inline p/ evitar ciclo
  // de import). undefined quando não há nenhuma transição registrada.
  sankeyJornada?: {
    nodes: { nome: string; kind: "ingresso" | "etapa" | "vocacional" | "concluido" | "arquivado" }[];
    links: { source: string; target: string; value: number }[];
  };

  // Formador Pedagógico — indicadores de elaboração do caminho formativo.
  // Escopo: conteúdo da própria organização (exclui o conteúdo global da plataforma).
  conteudo?: {
    planos: {
      total: number;
      rascunho: number;      // status = rascunho (a finalizar)
      emRevisao: number;     // status = em-revisao (aguardando revisão)
      ativos: number;        // status = ativo
      incompletos: number;   // 0 eixos OU objetivos/fundamentação vazios
      vigenciaExpirada: number; // ativo com vigenciaFim < hoje
    };
    grades: {
      total: number;
      inativas: number;      // ativo = false
      vazias: number;        // nenhuma formação viva vinculada
      incompletas: number;   // formações elaboradas < previstas (etapas / meta)
      naoRevisadas: number;  // revisadoEm nulo
    };
    formacoes: {
      totalElaboradas: number; // vinculadas à grade
      esboco: number;          // vinculadas mas com objetivo ou descrição vazios
      semMaterial: number;     // vinculadas sem nenhum anexo de apoio
      naoRevisadas: number;    // vinculadas com revisadoEm nulo
    };
    // "O que precisa da minha atenção" — itens acionáveis com link direto.
    atencao: {
      tipo: "plano" | "grade" | "formacao";
      id: string;
      nome: string;
      motivo: string;
    }[];
  };

  // Fundador — delta executivo (60% executivo da visão). Computado SOBRE o ramo
  // estratégico (FG/Admin), reusando os motores existentes. Só preenchido para o
  // perfil `fundador`. Tendências usam a mesma janela de 6 meses do resto.
  executivo?: {
    // Novos formandos por mês (6 meses) por dataIngresso — crescimento da comunidade.
    crescimentoMensal: { mes: string; novos: number }[];
    // Retenção = ativos / total (0–100). Inativos = ativo=false (acumulado; não há
    // data de inativação no modelo para janelar com precisão).
    retencaoPct: number;
    inativos: number;
    // Presença global (org inteira) nos últimos 90 dias + série mensal (6 meses).
    taxaPresencaGlobal: number | null;
    presencaTendencia: { mes: string; taxa: number | null }[];
    // Progresso médio da jornada na org (mesma régua de lib/jornada-progresso).
    progressoMedioJornada: number;
  };
}

export const NIVEL_FORMATIVO_LABELS: Record<NivelFormativo, string> = {
  "pre-discipulado": "Pré-Discipulado",
  discipulado: "Discipulado",
  "primeiras-promessas": "Primeiras Promessas",
  "formacao-permanente": "Formação Permanente",
  vocacional: "Período Vocacional",
};

export const STATUS_PLANO_LABELS: Record<StatusPlano, string> = {
  rascunho: "Rascunho",
  "em-revisao": "Em Revisão",
  ativo: "Ativo",
  arquivado: "Arquivado",
};

export const STATUS_FORMACAO_LABELS: Record<StatusFormacao, string> = {
  agendada: "Agendada",
  confirmada: "Confirmada",
  realizada: "Realizada",
  cancelada: "Cancelada",
  reagendada: "Reagendada",
};

export const MODALIDADE_LABELS: Record<Modalidade, string> = {
  presencial: "Presencial",
  online: "Online",
  hibrida: "Híbrida",
};

export const PERFIL_USUARIO_LABELS: Record<PerfilUsuario, string> = {
  formador_geral: "Formador Geral",
  administrador: "Administrador",
  formador_comunitario: "Formador Comunitário",
  formador_pedagogico: "Formador Pedagógico",
  fundador: "Fundador",
  super_admin: "Super Admin",
};

export const PLANO_ASSINATURA_LABELS: Record<PlanoAssinatura, string> = {
  GRATUITO: "Sem assinatura",
  BASICO: "Básico",
  INTERMEDIARIO: "Intermediário",
  AVANCADO: "Avançado",
  PERSONALIZADO: "Personalizado",
};

/** Preços de referência para MRR estimado (R$/mês por organização). */
export const MRR_PRICE: Record<PlanoAssinatura, number> = {
  GRATUITO:     0,
  BASICO:       97,
  INTERMEDIARIO:197,
  AVANCADO:     397,
  PERSONALIZADO:890,
};

/** Retorna true para tipos de org que têm acesso às features canônicas (Jornada Vocacional, documentos). */
export function hasCanonicalAccess(tipoOrganizacao: TipoOrganizacao | null | undefined): boolean {
  return tipoOrganizacao === "nova_comunidade" || tipoOrganizacao === "instituto_religioso";
}

/**
 * Retorna true se a org pode usar o módulo Período Vocacional (e, por extensão,
 * o Livro de Registro): tipos canônicos têm acesso nativo; qualquer outra org
 * (ex.: grupo de oração que amadurece) precisa do flag `vocacionalHabilitado`.
 */
export function hasVocacionalAccess(
  tipoOrganizacao: TipoOrganizacao | null | undefined,
  vocacionalHabilitado: boolean | null | undefined,
): boolean {
  return hasCanonicalAccess(tipoOrganizacao) || vocacionalHabilitado === true;
}

/**
 * Retorna true se a org pode usar o módulo Formação Específica. Diferente do
 * vocacional, NÃO tem acesso canônico nativo por tipo de org: é um módulo leve
 * disponível a qualquer tenant, habilitado por flag próprio em Configurações. A
 * quantidade de estruturas é limitada pela cota do plano (lib/plan-limits).
 */
export function hasFormacaoEspecificaAccess(
  formacaoEspecificaHabilitado: boolean | null | undefined,
): boolean {
  return formacaoEspecificaHabilitado === true;
}

export const STATUS_ORGANIZACAO_LABELS: Record<StatusOrganizacao, string> = {
  TRIAL: "Trial",
  ATIVO: "Ativo",
  SUSPENSO: "Suspenso",
  CANCELADO: "Cancelado",
};

/** Retorna true se `role` tem ao menos o mesmo nível que `required`. */
export function temPermissao(
  role: string | undefined,
  required: PerfilUsuario
): boolean {
  const nivel: Record<PerfilUsuario, number> = {
    formador_comunitario: 1,
    // Formador Pedagógico é um papel ESPECIALISTA (autor de conteúdo), ortogonal
    // à hierarquia de campo. Fica no nível 1 para nunca satisfazer checagens de
    // GESTÃO (>= formador_geral); seu acesso ao conteúdo é resolvido por
    // CAPACIDADE (`podeElaborarConteudo`), não por este nível linear.
    formador_pedagogico: 1,
    formador_geral: 2,
    // Fundador (visão executiva do tenant) herda o nível do Formador Geral — mesma
    // autoridade de leitura; o que muda é a VISÃO (dashboard), não o poder.
    fundador: 2,
    administrador: 3,
    super_admin: 99,
  };
  return (nivel[role as PerfilUsuario] ?? 0) >= nivel[required];
}

export function isSuperAdmin(role: string | undefined): boolean {
  return role === "super_admin";
}

export function isGestao(role: string | undefined): boolean {
  return role === "administrador" || role === "formador_geral" || role === "fundador";
}

/**
 * Papéis para quem a verificação em dois fatores (MFA) é OBRIGATÓRIA.
 * = super_admin (dono da plataforma, exigência de NÍVEL-PLATAFORMA, decoplada de
 * qualquer config de tenant) + gestão do tenant (administrador, formador_geral,
 * fundador) — contas com acesso amplo/cruzado, export em massa e gestão de
 * usuários/cobrança. Formador comunitário e pedagógico seguem opt-in (não aqui),
 * para não criar barreira a voluntários de campo pouco letrados digitalmente.
 */
export function mfaObrigatorio(role: string | undefined): boolean {
  return role === "super_admin" || isGestao(role);
}

/**
 * Capacidade de ELABORAR conteúdo formativo (planos, grades, formações).
 * É uma checagem por capacidade, não por nível: além da gestão (Admin/FG), o
 * Formador Pedagógico — especialista de conteúdo — também pode criar/editar,
 * embora não tenha acesso às áreas operacionais (moradas, formandos, vocacional).
 */
export function podeElaborarConteudo(role: string | undefined): boolean {
  return role === "administrador" || role === "formador_geral" || role === "formador_pedagogico" || role === "fundador";
}

/**
 * Áreas operacionais/comunitárias que o Formador Pedagógico NÃO acessa: moradas,
 * formandos, presença, jornada/período vocacional, livros, vitrine, auditoria
 * documental. Fonte única usada pelo `proxy` (confinamento) e pela navegação.
 * Deny-list: o papel vê "todo o resto" (dashboard, agenda, planos, grades,
 * formações, configurações) — o oposto do super_admin, que é allow-list.
 */
export const FORMADOR_PEDAGOGICO_ROTAS_BLOQUEADAS: string[] = [
  "/grupos-formacao",
  "/formandos",
  "/relatorios",
  "/documentos",
  "/jornada-vocacional",
  "/vocacional",
  "/livro-registro",
  "/livro-promessas",
  "/vitrine",
];

export const STATUS_PLANO_STYLES: Record<StatusPlano, string> = {
  rascunho: "bg-slate-100 text-slate-600 border-slate-200",
  "em-revisao": "bg-amber-100 text-amber-700 border-amber-200",
  ativo: "bg-emerald-100 text-emerald-700 border-emerald-200",
  arquivado: "bg-slate-100 text-slate-400 border-slate-200",
};

export const STATUS_FORMACAO_STYLES: Record<StatusFormacao, string> = {
  agendada: "bg-blue-100 text-blue-700 border-blue-200",
  confirmada: "bg-emerald-100 text-emerald-700 border-emerald-200",
  realizada: "bg-slate-100 text-slate-600 border-slate-200",
  cancelada: "bg-red-100 text-red-600 border-red-200",
  reagendada: "bg-amber-100 text-amber-700 border-amber-200",
};

export type EstadoCivil = "solteiro" | "casado" | "divorciado" | "viuvo";

export const ESTADO_CIVIL_LABELS: Record<EstadoCivil, string> = {
  solteiro: "Solteiro(a)",
  casado: "Casado(a)",
  divorciado: "Divorciado(a)",
  viuvo: "Viúvo(a)",
};

export const EIXO_COLORS: string[] = [
  "bg-violet-100 text-violet-700",
  "bg-blue-100 text-blue-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-700",
];

export function isAdminOrAbove(role: string | undefined): boolean {
  return role === "administrador" || role === "formador_geral" || role === "fundador" || role === "super_admin";
}

// Perfis de gestão: concedem (ou representam) acesso administrativo. Criar, atribuir
// ou editar uma conta desse nível é privilégio de administrador/super_admin — impede
// que formador_geral (que fica ABAIXO de administrador) escale privilégios, promova a
// si mesmo ou tome uma conta de administrador via redefinição de senha.
export function isPerfilGestaoElevado(perfil: string | undefined): boolean {
  return perfil === "administrador" || perfil === "formador_geral" || perfil === "fundador" || perfil === "super_admin";
}

export function podeGerenciarGestao(actorRole: string | undefined): boolean {
  return actorRole === "administrador" || actorRole === "super_admin";
}

export const TIPO_COMENTARIO_LABELS: Record<TipoComentario, string> = {
  adesao: "Adesão ao Plano Formativo/Carisma",
  dificuldade: "Dificuldade",
  progresso: "Progresso",
  observacao: "Observação",
};

/** Descrição curta de cada tipo de comentário (orienta o formador na escolha). */
export const TIPO_COMENTARIO_DESC: Record<TipoComentario, string> = {
  adesao: "Compromisso com o plano e o carisma",
  dificuldade: "Ponto de atenção a acompanhar",
  progresso: "Avanço ou fruto na caminhada",
  observacao: "Registro geral",
};

export const TIPO_COMENTARIO_CORES: Record<TipoComentario, string> = {
  adesao: "bg-emerald-100 text-emerald-700",
  dificuldade: "bg-red-100 text-red-700",
  progresso: "bg-blue-100 text-blue-700",
  observacao: "bg-amber-100 text-amber-700",
};

export const NIVEL_CORES: Record<NivelFormativo, string> = {
  "pre-discipulado": "bg-violet-100 text-violet-700",
  discipulado: "bg-blue-100 text-blue-700",
  "primeiras-promessas": "bg-emerald-100 text-emerald-700",
  "formacao-permanente": "bg-amber-100 text-amber-700",
  vocacional: "bg-rose-100 text-rose-700",
};

export const TIPO_FORMACAO_LABELS: Record<TipoFormacao, string> = {
  comunitaria: "Formação Comunitária",
  "retiro-comunitario": "Retiro Comunitário",
  "retiro-pessoal": "Retiro Pessoal",
  "atividade-extra": "Atividade Extra",
};

/** Coluna central do caminho (regra 4): a formação comunitária é a espinha; os demais tipos são auxiliares. */
export function isColunaCentral(tipo: TipoFormacao): boolean {
  return tipo === "comunitaria";
}

/** Cores do badge de tipo — a central (comunitária) recebe destaque; auxiliares ficam neutras. */
export const TIPO_FORMACAO_CORES: Record<TipoFormacao, string> = {
  comunitaria: "bg-primary/10 text-primary border-primary/20",
  "retiro-comunitario": "bg-muted text-muted-foreground border-border",
  "retiro-pessoal": "bg-muted text-muted-foreground border-border",
  "atividade-extra": "bg-muted text-muted-foreground border-border",
};

export const ORIGEM_FORMACAO_LABELS: Record<OrigemFormacao, string> = {
  prevista: "Prevista no plano",
  complementar: "Complementar ao plano",
};

export const STATUS_REALIZACAO_LABELS: Record<StatusRealizacao, string> = {
  registrada: "Registrada",
  realizada: "Realizada",
};

export const REQUISITOS_ETAPAS: Record<NivelFormativo, RequisitosEtapa> = {
  "pre-discipulado": {
    nivel: "pre-discipulado",
    formacoesComunitarias: 104,
    retirosComunitarios: 2,
    retirosPessoais: 8,
    duracaoAnos: 2,
  },
  discipulado: {
    nivel: "discipulado",
    formacoesComunitarias: 104,
    retirosComunitarios: 2,
    retirosPessoais: 8,
    duracaoAnos: 2,
  },
  "primeiras-promessas": {
    nivel: "primeiras-promessas",
    formacoesComunitarias: 52,
    retirosComunitarios: 1,
    retirosPessoais: 4,
    duracaoAnos: 1,
  },
  "formacao-permanente": {
    nivel: "formacao-permanente",
    formacoesComunitarias: 52,
    retirosComunitarios: 1,
    retirosPessoais: 4,
    duracaoAnos: 1,
  },
  // Pré-formativo: não há requisitos de etapa no sentido da formação comunitária
  // (o discernimento é acompanhado via ParticipacaoVocacional). Mantido neutro
  // por exaustividade do Record — fora da escada de promoção.
  vocacional: {
    nivel: "vocacional",
    formacoesComunitarias: 0,
    retirosComunitarios: 0,
    retirosPessoais: 0,
    duracaoAnos: 1,
  },
};

export const TIPO_EVENTO_LABELS: Record<TipoEventoFormando, string> = {
  "avaliacao-adesao": "Parecer do Formador",
  "solicitacao-desligamento": "Solicitação de Desligamento",
  desligamento: "Desligamento Compulsório",
  licenca: "Registro de Licença",
  retiro: "Retiro",
  aprofundamento: "Aprofundamento",
  vigilia: "Vigília",
  missao: "Missão",
};

export const TIPO_EVENTO_CORES: Record<TipoEventoFormando, string> = {
  "avaliacao-adesao": "bg-blue-100 text-blue-700",
  "solicitacao-desligamento": "bg-amber-100 text-amber-700",
  desligamento: "bg-red-100 text-red-700",
  licenca: "bg-violet-100 text-violet-700",
  retiro: "bg-orange-100 text-orange-700",
  aprofundamento: "bg-teal-100 text-teal-700",
  vigilia: "bg-indigo-100 text-indigo-700",
  missao: "bg-rose-100 text-rose-700",
};

export const NOTA_ADESAO_LABELS: Record<NotaAdesao, string> = {
  otima: "Ótima",
  boa: "Boa",
  regular: "Regular",
  insuficiente: "Insuficiente",
};

export const NOTA_ADESAO_CORES: Record<NotaAdesao, string> = {
  otima: "bg-emerald-100 text-emerald-700",
  boa: "bg-blue-100 text-blue-700",
  regular: "bg-amber-100 text-amber-700",
  insuficiente: "bg-red-100 text-red-700",
};

export const PERSPECTIVA_LABELS: Record<PerspectivaFormativa, string> = {
  humana: "Humana",
  espiritual: "Espiritual",
  comunitaria: "Comunitária",
};

export const NOTA_ADESAO_DOT: Record<NotaAdesao, string> = {
  otima: "bg-emerald-500",
  boa: "bg-blue-500",
  regular: "bg-amber-400",
  insuficiente: "bg-red-500",
};

export const SEQUENCIA_ETAPAS: NivelFormativo[] = [
  "pre-discipulado",
  "discipulado",
  "primeiras-promessas",
  "formacao-permanente",
];

/**
 * Níveis oferecidos nos seletores de plano/grade. Inclui o `vocacional`, que é
 * selecionável mas vive FORA de SEQUENCIA_ETAPAS (não há promoção automática a
 * partir dele). Use este conjunto para popular dropdowns; use SEQUENCIA_ETAPAS
 * apenas para a progressão formal entre etapas.
 */
export const NIVEIS_FORMATIVOS_SELECIONAVEIS: NivelFormativo[] = [
  ...SEQUENCIA_ETAPAS,
  "vocacional",
];

export function totalRequerido(nivel: NivelFormativo): number {
  const req = REQUISITOS_ETAPAS[nivel];
  return req.formacoesComunitarias + req.retirosComunitarios + req.retirosPessoais;
}

export function getProximaEtapa(nivel: NivelFormativo): NivelFormativo | null {
  const idx = SEQUENCIA_ETAPAS.indexOf(nivel);
  // Níveis fora da escada formal (ex.: vocacional) não têm "próxima etapa".
  if (idx === -1) return null;
  return idx < SEQUENCIA_ETAPAS.length - 1 ? SEQUENCIA_ETAPAS[idx + 1] : null;
}

export function podeAvancarEtapa(formando: Formando): boolean {
  if (formando.nivelFormativo === "formacao-permanente") return false;
  const req = REQUISITOS_ETAPAS[formando.nivelFormativo];
  const prog = (formando.progressoEtapas ?? []).find(
    (p) => p.nivel === formando.nivelFormativo
  );
  if (!prog) return false;
  return (
    prog.formacoesComunitariasRealizadas >= req.formacoesComunitarias &&
    prog.retirosComunitariosRealizados >= req.retirosComunitarios &&
    prog.retirosPessoaisRealizados >= req.retirosPessoais
  );
}

export const STATUS_RELATORIO_LABELS: Record<StatusRelatorio, string> = {
  rascunho: "Rascunho",
  finalizado: "Finalizado",
};

export const STATUS_RELATORIO_CORES: Record<StatusRelatorio, string> = {
  rascunho: "bg-amber-100 text-amber-700 border-amber-200",
  finalizado: "bg-emerald-100 text-emerald-700 border-emerald-200",
};

export const RECOMENDACAO_LABELS: Record<RecomendacaoEtapa, string> = {
  avanca: "Avança para próxima etapa",
  repete: "Repete a etapa atual",
  licenca: "Entra em licença",
  desligamento: "Desligamento",
};

export const RECOMENDACAO_CORES: Record<RecomendacaoEtapa, string> = {
  avanca: "bg-emerald-100 text-emerald-700",
  repete: "bg-amber-100 text-amber-700",
  licenca: "bg-violet-100 text-violet-700",
  desligamento: "bg-red-100 text-red-700",
};

export const TIPO_ORGANIZACAO_LABELS: Record<TipoOrganizacao, string> = {
  nova_comunidade: "Nova Comunidade",
  grupo_oracao: "Grupo de Oração",
  instituto_religioso: "Instituto Religioso",
  centro_formativo: "Centro Formativo",
};

export const TIPO_GRUPO_FORMACAO_LABELS: Record<TipoGrupoFormacao, string> = {
  estruturado: "Estruturado",
  livre: "Livre",
};

// ==========================================================
// JORNADA VOCACIONAL
// ==========================================================

export type TipoProcessoEclesiastico =
  | "inicio_vocacional"
  | "admissao_etapa"
  | "promessas_iniciais"
  | "renovacao_promessas"
  | "promessas_definitivas"
  | "ministerio"
  | "missao"
  | "licenca"
  | "transferencia"
  | "desligamento"
  | "falecimento";

export type StatusProcessoEclesiastico =
  | "rascunho"
  | "em_andamento"
  | "em_revisao"
  | "aprovado"
  | "rejeitado"
  | "concluido"
  | "arquivado"
  | "cancelado";

export type TipoDocumentoEclesiastico =
  | "ato_admissao"
  | "informacoes_pastorais"
  | "declaracao_responsavel"
  | "ciencia_politicas_internas"
  | "termo_cerimonial"
  | "termo_consagracao"
  | "requerimento_renovacao"
  | "parecer_formativo"
  | "ato_admissao_renovacao"
  | "termo_renovacao"
  | "carta_missao"
  | "carta_transferencia"
  | "carta_licenca"
  | "termo_desligamento"
  | "dispensa_promessas";

export type StatusDocumentoEclesiastico = "pendente" | "gerado" | "assinado" | "arquivado" | "substituido";

export type TipoRegistroPromessa = "iniciais_temporarias" | "renovacao" | "definitivas" | "dispensa";

export const TIPO_REGISTRO_PROMESSA_LABELS: Record<TipoRegistroPromessa, string> = {
  iniciais_temporarias: "Primeiras Promessas",
  renovacao:            "Renovação de Promessas",
  definitivas:          "Promessas Definitivas",
  dispensa:             "Dispensa de Promessas",
};

/** Resumo do assento no Livro de Promessas (uso em componentes client). */
export interface RegistroPromessaResumo {
  id: string;
  tipo: TipoRegistroPromessa;
  tomo: string;
  folha: number;
  numero: number;
  numeroRegistro: string;
  dataVigenciaInicio: string;
  dataVigenciaFim: string | null;
  celebrante: string;
  localCelebracao: string;
  moderadorGeral: string;
  formadorGeralLocal: string | null;
  assistenteEclesiastico: string | null;
  secretario: string;
  formulaTexto: string;
  formandoId?: string;
  formandoNome?: string | null;
  criadoEm?: string;
}

export const TIPO_PROCESSO_LABELS: Record<TipoProcessoEclesiastico, string> = {
  inicio_vocacional:     "Início Vocacional",
  admissao_etapa:        "Admissão à Etapa Formativa",
  promessas_iniciais:    "Promessas Iniciais",
  renovacao_promessas:   "Renovação de Promessas",
  promessas_definitivas: "Promessas Definitivas",
  ministerio:            "Ministério",
  missao:                "Missão",
  licenca:               "Licença",
  transferencia:         "Transferência",
  desligamento:          "Desligamento",
  falecimento:           "Falecimento",
};

export const STATUS_PROCESSO_LABELS: Record<StatusProcessoEclesiastico, string> = {
  rascunho:    "Rascunho",
  em_andamento: "Em andamento",
  em_revisao:  "Em revisão",
  aprovado:    "Aprovado",
  rejeitado:   "Rejeitado",
  concluido:   "Concluído",
  arquivado:   "Arquivado",
  cancelado:   "Cancelado",
};

export const STATUS_PROCESSO_COLORS: Record<StatusProcessoEclesiastico, string> = {
  rascunho:    "bg-muted text-muted-foreground",
  em_andamento: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  em_revisao:  "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  aprovado:    "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  rejeitado:   "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  concluido:   "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  arquivado:   "bg-gray-100 text-gray-600 dark:bg-gray-900/30 dark:text-gray-400",
  cancelado:   "bg-gray-100 text-gray-500 dark:bg-gray-900/30 dark:text-gray-500",
};

export interface ProcessoEclesiastico {
  id: string;
  organizacaoId: string;
  formandoId: string;
  formandoNome?: string;
  tipo: TipoProcessoEclesiastico;
  nivelFormativo: NivelFormativo;
  status: StatusProcessoEclesiastico;
  dadosFormulario: Record<string, unknown>;
  favoravelRenovacao?: boolean | null;
  numeroRenovacao?: number | null;
  criadoPorId: string;
  criadoPorNome?: string;
  criadoEm: string;
  atualizadoEm: string;
  documentos?: DocumentoEclesiastico[];
}

export interface DocumentoEclesiastico {
  id: string;
  processoId: string;
  tipo: TipoDocumentoEclesiastico;
  status: StatusDocumentoEclesiastico;
  versao: number;
  arquivoId?: string | null;
  substituiDocumentoId?: string | null;
  geradoEm?: string | null;
  geradoPorId?: string | null;
  observacoes?: string | null;
  criadoEm: string;
}

// ── Livro de Registro Geral da Jornada Vocacional ──────────────────────────

export type StatusTomo = "aberto" | "encerrado";

export type CondicaoMembro =
  | "candidato"
  | "membro_em_experiencia"
  | "membro_em_formacao"
  | "membro_primeiras_promessas"
  | "membro_consagrado"
  | "membro_definitivas"
  | "desligado"
  | "falecido";

export type TipoTermoRegistro =
  | "admissao_etapa"
  | "conclusao_etapa"
  | "primeiras_promessas"
  | "renovacao_promessas"
  | "promessas_definitivas"
  | "ministerio"
  | "missao"
  | "transferencia"
  | "licenca_inicio"
  | "licenca_termino"
  | "desligamento"
  | "dispensa"
  | "falecimento"
  | "retificacao"
  | "ingresso_vocacional"
  | "termino_vocacional";

export const CONDICAO_MEMBRO_LABELS: Record<CondicaoMembro, string> = {
  candidato:                  "Candidato",
  membro_em_experiencia:      "Membro em Experiência",
  membro_em_formacao:         "Membro em Formação",
  membro_primeiras_promessas: "Membro de Primeiras Promessas",
  membro_consagrado:          "Membro Consagrado",
  membro_definitivas:         "Membro de Promessas Definitivas",
  desligado:                  "Desligado",
  falecido:                   "Falecido",
};

export const TIPO_TERMO_LABELS: Record<TipoTermoRegistro, string> = {
  admissao_etapa:        "Admissão a Etapa",
  conclusao_etapa:       "Conclusão de Etapa",
  primeiras_promessas:   "Primeiras Promessas",
  renovacao_promessas:   "Renovação de Promessas",
  promessas_definitivas: "Promessas Definitivas",
  ministerio:            "Conferição de Ministério",
  missao:                "Envio em Missão",
  transferencia:         "Transferência de Núcleo",
  licenca_inicio:        "Início de Licença",
  licenca_termino:       "Término de Licença",
  desligamento:          "Desligamento",
  dispensa:              "Dispensa de Promessas",
  falecimento:           "Falecimento",
  retificacao:           "Retificação",
  ingresso_vocacional:   "Ingresso no Período Vocacional",
  termino_vocacional:    "Término do Período Vocacional",
};

/** Etiqueta curta exibida ao lado do título do termo (espelha o mock-up). */
export const TIPO_TERMO_TAGS: Record<TipoTermoRegistro, string> = {
  admissao_etapa:        "ETAPA · INGRESSO",
  conclusao_etapa:       "ETAPA · CONCLUSÃO",
  primeiras_promessas:   "PROMESSAS · INICIAIS",
  renovacao_promessas:   "PROMESSAS · RENOVAÇÃO",
  promessas_definitivas: "PROMESSAS · DEFINITIVAS",
  ministerio:            "MINISTÉRIO",
  missao:                "MISSÃO",
  transferencia:         "TRANSFERÊNCIA",
  licenca_inicio:        "LICENÇA · INÍCIO",
  licenca_termino:       "LICENÇA · TÉRMINO",
  desligamento:          "DESLIGAMENTO",
  dispensa:              "DISPENSA",
  falecimento:           "FALECIMENTO",
  retificacao:           "RETIFICAÇÃO",
  ingresso_vocacional:   "VOCACIONAL · INGRESSO",
  termino_vocacional:    "VOCACIONAL · TÉRMINO",
};

/** Tipos de termo que o administrador lavra manualmente (sem processo de origem). */
export const TIPOS_TERMO_MANUAIS: TipoTermoRegistro[] = [
  "conclusao_etapa",
  "licenca_termino",
  "dispensa",
  "falecimento",
  "retificacao",
];

export interface TermoRegistro {
  id: string;
  tomoId: string;
  numero: number;
  tipo: TipoTermoRegistro;
  formandoId?: string | null;
  formandoNome?: string | null;
  dataEvento: string;
  dataLavratura: string;
  corpoTexto: string;
  condicaoResultante?: CondicaoMembro | null;
  processoId?: string | null;
  registroPromessaId?: string | null;
  arquivoRefId?: string | null;
  retificaTermoId?: string | null;
  lavradoAutomaticamente: boolean;
  criadoPorId?: string | null;
}

export interface LivroRegistroTomo {
  id: string;
  numero: number;
  totalFolhas: number;
  status: StatusTomo;
  aberturaData: string;
  aberturaModerador: string;
  aberturaSecretario: string;
  aberturaTexto: string;
  aberturaArquivoId?: string | null;
  encerramentoData?: string | null;
  encerramentoTexto?: string | null;
  encerramentoArquivoId?: string | null;
}

export interface ComunidadeConfig {
  nome: string;
  tipoOrganizacao?: TipoOrganizacao;
  descricao: string;
  endereco: string;
  missao: string;
  anoFundacao: string;
  /** Termo personalizado para "Morada" (ex.: Grupo, Célula, Casa) */
  termoGrupoFormacao?: string;
  /** Termo personalizado para "Formando" (ex.: Membro, Participante) */
  termoFormando?: string;
  /** Termo personalizado para "Formador Comunitário" (ex.: Líder, Coordenador) */
  termoFormador?: string;
  /** Termos personalizados para as etapas formativas */
  termoPreDiscipulado?: string;
  termoDiscipulado?: string;
  termoPrimeirasPromessas?: string;
  termoFormacaoPermanente?: string;
  /** Glossário dos documentos da Jornada (promessa + consagração) */
  termoPromessa?: string;
  termoConsagracao?: string;
  termoConsagrado?: string;
  /** Blocos de texto editáveis dos documentos (Fase 3): bloco.id -> texto. */
  documentosTextos?: Record<string, string>;
  /** Período Vocacional — módulo opcional, desacoplado do tipoOrganizacao */
  vocacionalHabilitado?: boolean;
  termoVocacional?: string;
  termoAcompanhamentoVocacional?: string;
  vocacionalDuracaoPadraoMeses?: number;
  /** Formação Específica — módulo leve, independente e sem caminho canônico */
  formacaoEspecificaHabilitado?: boolean;
  termoFormacaoEspecifica?: string;
  /** Opt-out do FG: envia e-mails de agenda (criação + lembretes) aos formandos. Push/bell não afetados. */
  emailAgendamentoAtivo?: boolean;
  /** Cadência do dever de acompanhar cada formando (1:1), em meses: 1/2/3 = Mensal/Bimestral/Trimestral. */
  cadenciaAcompanhamentoMeses?: number;
  /** Catálogo de ministérios/serviços comunitários do tenant (não canônicos). */
  ministerios?: string[];
  /** @ do Instagram da comunidade (sem "@") — usado na evangelização da Travessia. */
  instagramHandle?: string;
  /** URL do canal/perfil no YouTube da comunidade. */
  youtubeUrl?: string;
  /** Nome da instância da plataforma nesta organização (ex.: "Portal Formativo da Diocese") */
  nomePlataforma?: string;
  /** Logo da organização em base64 ou URL */
  logoUrl?: string;
  /** Chave da paleta de cores (ex.: "azul", "verde") */
  temaCor?: string;
}

// ==========================================================
// TRAVESSIA DE LEITURA — Frutos da Travessia (gamificação)
// ==========================================================

/**
 * Catálogo tipado de ações que rendem Frutos. Espelha o enum `TipoAcaoLeitura`
 * do schema; novos frutos entram aqui e no enum sem mexer nas tabelas. Fatia 2
 * usa apenas `leitura`.
 */
export type TipoAcaoLeitura =
  | "leitura"
  | "partilha"
  | "evangelizacao_instagram"
  | "evangelizacao_youtube";

/**
 * Valor em Frutos de cada ação — FIXADO pelo sistema (não configurável por
 * turma). É a fonte da verdade usada ao registrar a ação; o valor é copiado
 * para a linha de `AcaoLeitura` no momento, então mudanças aqui não reescrevem
 * o histórico já conquistado.
 */
export const FRUTOS_POR_ACAO: Record<TipoAcaoLeitura, number> = {
  leitura: 1,
  partilha: 3,
  // Evangelização é POR CAPÍTULO (uma vez por rede em cada capítulo). Valor
  // enxuto para não ofuscar leitura/partilha — o histórico já lavrado mantém o
  // valor da linha (mudanças aqui não reescrevem Frutos conquistados).
  evangelizacao_instagram: 2,
  evangelizacao_youtube: 2,
};

/** Marcos da trilha (frações do total de capítulos) e o rótulo comemorativo. */
export const MARCOS_TRAVESSIA = [
  { fracao: 0.25, chave: "um_quarto", label: "Primeiro quarto da travessia" },
  { fracao: 0.5, chave: "metade", label: "Metade do caminho" },
  { fracao: 0.75, chave: "tres_quartos", label: "Três quartos vencidos" },
  { fracao: 1, chave: "completo", label: "Travessia concluída" },
] as const;
