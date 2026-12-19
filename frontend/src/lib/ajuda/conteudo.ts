/**
 * FONTE ÚNICA do manual de uso da Formattio. Consumido por:
 *  - a página `/ajuda` (renderiza as seções), e
 *  - o seed do assistente (`prisma/seed-assistente.ts`), que projeta cada artigo
 *    na base de conhecimento (`AssistenteArtigo`) para a busca.
 *
 * ⚠️ SEM imports de React/lucide: precisa ser importável por um script Node (o
 * seed). O ícone é um NOME (string) que a página mapeia para o componente lucide.
 *
 * O texto usa TOKENS no lugar da terminologia do tenant ({{grupoFormacao}},
 * {{formando}}…), substituídos em tempo de render/resposta por `aplicarTokens`.
 * Assim o mesmo conteúdo serve qualquer tenant sem guardar dado de tenant no KB.
 */

export interface AjudaTermos {
  grupoFormacao: string; // ex.: "Morada"
  formando: string; // ex.: "Formando"
  formacaoEspecifica: string; // ex.: "Formação Específica"
}

export interface AjudaArtigo {
  /** slug estável — chave do KB e referência nos logs. Não renomear. */
  slug: string;
  secao: string;
  /** nome do ícone lucide (a página mapeia para o componente). */
  icon: string;
  titulo: string;
  /** rota do app para a ação principal (deep-link do assistente). */
  deepLink?: string;
  /** módulo do qual o artigo depende — oculto se não estiver ativo no tenant. */
  gatedModulo?: "vocacional" | "formacao_especifica";
  /** nota do selo "Disponível para…" (quando o acesso é condicional). */
  gatedNota?: string;
  paragrafos: string[];
  passos?: string[];
  tags?: string[];
}

export interface AjudaSecao {
  secao: string;
  itens: AjudaArtigo[];
}

/** Substitui os tokens de terminologia pelo vocabulário do tenant. */
export function aplicarTokens(texto: string, t: AjudaTermos): string {
  const map: Record<string, string> = {
    "{{grupoFormacao}}": t.grupoFormacao,
    "{{grupoFormacaoPlural}}": `${t.grupoFormacao}s`,
    "{{grupoFormacaoLower}}": t.grupoFormacao.toLowerCase(),
    "{{grupoFormacaoPluralLower}}": `${t.grupoFormacao}s`.toLowerCase(),
    "{{formando}}": t.formando,
    "{{formandoPlural}}": `${t.formando}s`,
    "{{formandoLower}}": t.formando.toLowerCase(),
    "{{formandoPluralLower}}": `${t.formando}s`.toLowerCase(),
    "{{formacaoEspecifica}}": t.formacaoEspecifica,
  };
  return texto.replace(/\{\{\w+\}\}/g, (m) => map[m] ?? m);
}

/** Texto plano de um artigo (título + parágrafos + passos) para indexar/buscar. */
export function textoBuscavel(a: AjudaArtigo): string {
  return [a.titulo, ...a.paragrafos, ...(a.passos ?? [])].join(" ");
}

export const AJUDA_CONTEUDO: AjudaSecao[] = [
  {
    secao: "Primeiros passos",
    itens: [
      {
        slug: "navegar",
        secao: "Primeiros passos",
        icon: "Compass",
        titulo: "Como navegar na plataforma",
        tags: ["menu", "busca", "tema", "tema escuro", "tema claro", "modo escuro", "notificações", "sino", "navegação"],
        paragrafos: [
          "O menu da esquerda reúne todas as áreas, agrupadas por seção (Principal, Formativo, Gestão Comunitária e Sistema). O que aparece ali depende do seu perfil e do plano da comunidade — por isso você pode não ver todos os itens descritos neste manual.",
          "No topo da tela ficam os atalhos: a Busca, o botão de tema claro/escuro, o menu de Ajuda e o sino de notificações. A trilha ao lado do menu (o “caminho de pão”) mostra onde você está e deixa voltar com um clique.",
        ],
        passos: [
          "Busca: clique em “Buscar...” ou aperte Ctrl K para ir a qualquer área ou registro rapidamente.",
          "Tema: use o botão de sol/lua para alternar entre o modo claro e o escuro. Sua escolha fica salva neste aparelho.",
          "Notificações: o sino mostra avisos (novos encontros, lembretes, acompanhamentos). O número vermelho é a quantidade de não lidos.",
          "Para recolher o menu lateral e ganhar espaço, use o botão de recolher no canto superior esquerdo.",
        ],
      },
      {
        slug: "conta",
        secao: "Primeiros passos",
        icon: "LifeBuoy",
        titulo: "Sua conta e segurança",
        deepLink: "/configuracoes?tab=perfil",
        tags: ["perfil", "senha", "trocar senha", "alterar senha", "foto", "foto de perfil", "mudar foto", "lgpd", "mfa", "dois fatores", "verificação em duas etapas", "privacidade", "segurança", "minha conta"],
        paragrafos: [
          "Seus dados pessoais, foto e senha ficam em Configurações › Perfil. Ali você também encontra as opções de privacidade (LGPD) para exportar ou solicitar a exclusão dos seus dados.",
          "Recomendamos ativar a verificação em duas etapas (MFA) quando disponível para a sua conta, pela aba Perfil, reforçando a proteção do acesso.",
        ],
      },
    ],
  },
  {
    secao: "Principal",
    itens: [
      {
        slug: "dashboard",
        secao: "Principal",
        icon: "LayoutDashboard",
        titulo: "Dashboard",
        deepLink: "/dashboard",
        tags: ["início", "painel", "visão geral", "indicadores"],
        paragrafos: [
          "É a tela inicial. Reúne um panorama do que exige sua atenção — próximos encontros, pendências de acompanhamento e indicadores da sua área.",
          "O conteúdo se adapta ao seu perfil: a gestão vê números da comunidade inteira; o formador comunitário vê a situação da sua {{grupoFormacao}}.",
        ],
      },
      {
        slug: "agenda",
        secao: "Principal",
        icon: "Calendar",
        titulo: "Agenda",
        deepLink: "/agenda",
        tags: ["calendário", "encontros", "eventos", "compromissos", "retiro", "marcar retiro", "novo evento", "remarcar"],
        paragrafos: [
          "Mostra, em calendário, os encontros formativos (por status/cor) e seus compromissos pessoais. É onde você acompanha a cadência dos encontros e marca eventos.",
        ],
        passos: [
          "Alterne entre a lista e a visão de mês nas abas do topo.",
          "Para criar, use o botão de novo evento e escolha o tipo na lista (encontro, retiro, compromisso pessoal etc.).",
          "Clique em um evento para ver detalhes, confirmar, remarcar ou cancelar.",
        ],
      },
      {
        slug: "relatorios",
        secao: "Principal",
        icon: "FileBarChart",
        titulo: "Relatórios",
        deepLink: "/relatorios",
        tags: ["relatório", "pdf", "csv", "exportar", "acompanhamento"],
        paragrafos: [
          "Área de relatórios estruturados de acompanhamento, pensados por perfil. Cada relatório pode ser visto na tela, exportado em PDF (para imprimir/arquivar) e em CSV (para planilha).",
        ],
        passos: [
          "Escolha o relatório na lista.",
          "Ajuste os filtros (período, área) quando disponíveis.",
          "Use Exportar para gerar o PDF ou o CSV.",
        ],
      },
    ],
  },
  {
    secao: "Gestão Comunitária",
    itens: [
      {
        slug: "grupos",
        secao: "Gestão Comunitária",
        icon: "Home",
        titulo: "{{grupoFormacaoPlural}}",
        deepLink: "/grupos-formacao",
        tags: ["grupo", "morada", "criar grupo", "formador responsável"],
        paragrafos: [
          "Cada {{grupoFormacao}} é um grupo de formação. Aqui você cria e organiza os grupos, define os formadores responsáveis e acompanha a visão geral de cada um.",
        ],
        passos: [
          "Use “Nova {{grupoFormacao}}” para criar um grupo.",
          "Abra uma {{grupoFormacao}} para ver seus {{formandoPluralLower}}, encontros e materiais liberados.",
        ],
      },
      {
        slug: "formandos",
        secao: "Gestão Comunitária",
        icon: "Users",
        titulo: "{{formandoPlural}}",
        deepLink: "/formandos",
        tags: ["ficha", "presença", "progresso", "parecer", "acompanhamento", "1:1", "registrar acompanhamento", "como acompanhar", "fazer acompanhamento"],
        paragrafos: [
          "É o coração do acompanhamento. Cada {{formando}} tem uma ficha com dados, foto, presença, progresso na etapa, pareceres e o histórico da sua caminhada.",
          "A presença nos encontros alimenta automaticamente o progresso da etapa. O quadro geral da ficha reúne frequência, requisitos cumpridos e o parecer consolidado das perspectivas.",
        ],
        passos: [
          "Clique em um {{formando}} para abrir a ficha completa.",
          "Registre o acompanhamento 1:1 na cadência definida pela comunidade (o sinal mostra se está em dia ou atrasado).",
          "Use a busca da lista para localizar alguém rapidamente.",
        ],
      },
      {
        slug: "documentos",
        secao: "Gestão Comunitária",
        icon: "FolderOpen",
        titulo: "Auditoria Documental",
        deepLink: "/documentos",
        tags: ["documentos", "entregas", "auditoria"],
        paragrafos: [
          "Reúne os documentos exigidos ao longo da formação, organizados por {{grupoFormacao}}. Serve para conferir, de forma auditável, o que já foi entregue e o que falta.",
        ],
      },
      {
        slug: "jornada",
        secao: "Gestão Comunitária",
        icon: "ScrollText",
        titulo: "Jornada Vocacional",
        gatedModulo: "vocacional",
        gatedNota: "Disponível para novas comunidades e institutos religiosos.",
        tags: ["processos eclesiásticos", "admissão", "promessas", "ministérios", "termos", "gerar termo", "emitir termo", "termo de promessa", "formulário", "canônico"],
        paragrafos: [
          "Conduz os processos eclesiásticos da caminhada (admissões, promessas, ministérios e demais atos), com formulários reais e geração dos termos.",
          "O registro segue a prudência que decorre do direito canônico — a plataforma orienta e documenta; a autoridade competente decide.",
        ],
      },
      {
        slug: "vocacional",
        secao: "Gestão Comunitária",
        icon: "Sprout",
        titulo: "Módulo Vocacional",
        gatedModulo: "vocacional",
        gatedNota: "Depende de a comunidade ter o módulo vocacional habilitado.",
        deepLink: "/configuracoes?tab=comunidade",
        tags: ["vocacionado", "discernimento", "portal do vocacionado", "habilitar vocacional"],
        paragrafos: [
          "Acompanha o discernimento dos vocacionados em paralelo à formação, incluindo o portal próprio do vocacionado.",
          "Se ainda não aparecer, um gestor pode habilitá-lo em Configurações › Comunidade › Período Vocacional.",
        ],
      },
      {
        slug: "formacao-especifica",
        secao: "Gestão Comunitária",
        icon: "GraduationCap",
        titulo: "{{formacaoEspecifica}}",
        gatedModulo: "formacao_especifica",
        gatedNota: "Depende de a Formação Específica estar habilitada no plano/configuração.",
        deepLink: "/configuracoes?tab=comunidade",
        tags: ["curso avulso", "ministério", "equipe", "habilitar"],
        paragrafos: [
          "Para cursos avulsos, ministérios ou equipes — uma formação paralela, sem o caminho canônico principal. Tem agenda e chamada próprias.",
          "Um gestor habilita em Configurações › Comunidade.",
        ],
      },
      {
        slug: "livros",
        secao: "Gestão Comunitária",
        icon: "BookMarked",
        titulo: "Livro de Registro, Livro de Promessas e Documentos Eclesiásticos",
        gatedModulo: "vocacional",
        gatedNota: "Áreas ligadas ao módulo vocacional/canônico.",
        tags: ["livro de registro", "livro de promessas", "certidões", "termos"],
        paragrafos: [
          "O Livro de Registro e o Livro de Promessas guardam, de forma durável, os marcos oficiais da caminhada. Documentos Eclesiásticos reúne os termos e certidões emitidos, prontos para impressão sob a identidade da comunidade.",
        ],
      },
    ],
  },
  {
    secao: "Formativo",
    itens: [
      {
        slug: "planos",
        secao: "Formativo",
        icon: "BookOpen",
        titulo: "Planos Formativos",
        deepLink: "/planos",
        tags: ["plano", "etapas", "eixos", "requisitos"],
        paragrafos: [
          "O plano é a espinha dorsal da formação: define as etapas, os eixos e os requisitos de cada fase. É o molde que as grades e os encontros seguem.",
        ],
        passos: [
          "Use “Novo Plano” para criar.",
          "Dentro do plano, organize etapas e eixos e defina os requisitos de progresso.",
        ],
      },
      {
        slug: "grades",
        secao: "Formativo",
        icon: "Library",
        titulo: "Grades Formativas",
        deepLink: "/grades",
        tags: ["grade", "cronograma", "formações", "encontros"],
        paragrafos: [
          "A grade é o cronograma que projeta o plano no tempo: distribui as formações pelos eixos e encontros. As formações são reconciliadas automaticamente a partir do plano, evitando perdas.",
        ],
      },
      {
        slug: "formacoes",
        secao: "Formativo",
        icon: "GraduationCap",
        titulo: "Formações (Encontros)",
        deepLink: "/formacoes",
        tags: ["formação", "encontro", "material", "anexo", "portal"],
        paragrafos: [
          "Cada formação é um encontro com seu conteúdo. Pode ter dois anexos: o material do {{formando}} (que aparece no portal) e o material do formador (visível só na plataforma).",
        ],
        passos: [
          "Use “Nova Formação” para criar o encontro.",
          "Anexe os materiais e vincule a formação à grade/plano.",
        ],
      },
    ],
  },
  {
    secao: "Sistema",
    itens: [
      {
        slug: "configuracoes",
        secao: "Sistema",
        icon: "Settings",
        titulo: "Configurações",
        deepLink: "/configuracoes",
        tags: ["configurações", "usuários", "comunidade", "e-mail", "plano", "cobrança", "terminologia"],
        paragrafos: [
          "Central de ajustes, organizada em abas (o que você vê depende do seu perfil):",
        ],
        passos: [
          "Perfil: seus dados, foto, senha, verificação em duas etapas e privacidade (LGPD).",
          "Usuários: criar e gerenciar formadores e seus papéis (gestão).",
          "Comunidade: identidade, terminologia ({{grupoFormacao}}/{{formando}}), módulos (vocacional, Formação Específica) e serviços/ministérios.",
          "E-mail: remetente e integração de envios da comunidade.",
          "Plano: assinatura, cobrança, recibos e troca de cartão.",
          "Notificações e Privacidade: preferências de aviso e tratamento de dados.",
        ],
      },
      {
        slug: "portal",
        secao: "Sistema",
        icon: "Smartphone",
        titulo: "Portal do formando",
        tags: ["portal", "celular", "pwa", "aplicativo", "materiais", "avisos"],
        paragrafos: [
          "Além da plataforma de gestão, cada {{formando}} tem um portal próprio, pensado para o celular. Nele acessa materiais liberados, agenda, avisos, leitura dos livros e, quando aplicável, solicitações (como licença).",
          "Para avisos em tempo real no iPhone, o portal precisa ser instalado como aplicativo (PWA) — há um guia visual no próprio portal.",
        ],
      },
    ],
  },
];

/** Lista achatada dos artigos (p/ seed e busca). */
export const AJUDA_ARTIGOS: AjudaArtigo[] = AJUDA_CONTEUDO.flatMap((g) => g.itens);
