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
 *
 * Objetivo de cada artigo: a partir do FUNCIONAMENTO e do OBJETIVO reais da
 * página, trazer uma descrição clara e direta do que é feito ali e para quê
 * (não um passo-a-passo exaustivo). Cobre cada módulo, página e sub-funcionalidade
 * — para a Mira ser um assistente real de uso.
 */

export interface AjudaTermos {
  // Termos RESOLVIDOS por tenant (useTermos/route). O genérico da plataforma é
  // "Grupo de Formação"/"Formando"; cada comunidade pode personalizar (ex.: a
  // Dom Bosco usa "Morada"). NÃO cravar termo de tenant aqui — usar os tokens.
  grupoFormacao: string; // genérico: "Grupo de Formação"
  formando: string; // genérico: "Formando"
  formacaoEspecifica: string; // genérico: "Formação Específica"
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
        tags: ["menu", "busca", "tema", "tema escuro", "tema claro", "modo escuro", "notificações", "sino", "navegação", "sidebar", "recolher menu"],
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
        slug: "busca-atalhos",
        secao: "Primeiros passos",
        icon: "Search",
        titulo: "Busca rápida (Ctrl K)",
        tags: ["busca", "buscar", "atalho", "ctrl k", "command palette", "paleta de comandos", "ir para", "pesquisar"],
        paragrafos: [
          "A busca do topo é o caminho mais rápido para chegar a qualquer lugar: abra com o atalho Ctrl K (ou clicando em “Buscar...”) e comece a digitar.",
          "Ela lista as áreas da plataforma que você tem acesso e permite saltar direto para elas, sem percorrer o menu — pensada para quem já sabe aonde quer ir.",
        ],
      },
      {
        slug: "notificacoes-sino",
        secao: "Primeiros passos",
        icon: "Bell",
        titulo: "Notificações (o sino)",
        tags: ["notificações", "sino", "avisos", "lembretes", "não lidos", "alertas"],
        paragrafos: [
          "O sino no topo reúne seus avisos: novos encontros e remarcações, lembretes da agenda, pendências de acompanhamento e comunicados da comunidade. O número vermelho indica quantos ainda não foram lidos.",
          "O objetivo é você não perder o que exige atenção, mesmo sem abrir cada área. Abra o sino para ver a lista e marcar como lido.",
        ],
      },
      {
        slug: "mira-assistente",
        secao: "Primeiros passos",
        icon: "Bot",
        titulo: "Mira — sua assistente de uso",
        tags: ["mira", "assistente", "ajuda", "dúvida", "chamado", "suporte", "como usar", "ia"],
        paragrafos: [
          "A Mira é a assistente que explica como usar a plataforma. Pergunte em linguagem natural (“como funciona a ficha do formando?”, “onde habilito o módulo vocacional?”) e ela responde com base neste manual, indicando a área certa.",
          "Ela também responde perguntas práticas sobre os seus dados (como “quantos {{formandoPluralLower}} ativos?”), sempre dentro do que o seu perfil pode ver. Quando não encontra a resposta, oferece abrir um chamado para o suporte.",
        ],
        passos: [
          "Abra a Mira pelo botão flutuante ou pelo destaque no menu lateral.",
          "Digite sua dúvida e use as sugestões de “Veja também” para se aprofundar.",
          "Se precisar de atendimento humano, use a opção de abrir chamado — você recebe um protocolo e o aviso da resposta dentro da plataforma.",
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
          "Recomendamos ativar a verificação em duas etapas (MFA) quando disponível para a sua conta, pela aba Segurança, reforçando a proteção do acesso.",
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
        tags: ["início", "painel", "visão geral", "indicadores", "tela inicial", "cards"],
        paragrafos: [
          "É a tela inicial e o seu ponto de partida. Reúne, em cards, um panorama do que exige atenção — próximos encontros, pendências de acompanhamento, {{formandoPluralLower}} que precisam de cuidado e indicadores da sua área.",
          "O conteúdo se adapta ao seu perfil: a gestão vê números da comunidade inteira; o formador comunitário vê a situação da sua {{grupoFormacao}}; o perfil Fundador tem um painel executivo com a leitura mais estratégica.",
        ],
      },
      {
        slug: "caminho-formativo",
        secao: "Principal",
        icon: "Network",
        titulo: "Caminho formativo (no Dashboard)",
        deepLink: "/dashboard",
        tags: ["caminho formativo", "grafo", "etapa", "grade", "grupo", "jornada", "mapa", "vínculo"],
        paragrafos: [
          "No painel da gestão, o “Caminho formativo” é um mapa visual que liga etapas → grades → {{grupoFormacaoPluralLower}}, mostrando como a jornada está estruturada e onde cada grupo se encaixa.",
          "Serve para enxergar, de relance, a coerência do percurso: quais grades estão ativas, quais grupos usam cada uma e onde há lacunas (por exemplo, grupos sem grade vinculada).",
        ],
      },
      {
        slug: "agenda",
        secao: "Principal",
        icon: "Calendar",
        titulo: "Agenda",
        deepLink: "/agenda",
        tags: ["calendário", "encontros", "eventos", "compromissos", "retiro", "marcar retiro", "novo evento", "remarcar", "visão de mês", "lista"],
        paragrafos: [
          "Mostra, em calendário, os encontros formativos (por status e cor) e seus compromissos pessoais. É onde você acompanha a cadência dos encontros e organiza os eventos da comunidade.",
          "Tem duas visões: a lista (próximos eventos em sequência) e o mês (o calendário completo, com os encontros e compromissos no dia).",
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
          "Área de relatórios estruturados de acompanhamento, pensados por perfil. O objetivo é transformar os dados da formação em documentos prontos para ler, imprimir ou analisar.",
          "Cada relatório pode ser visto na tela, exportado em PDF (para imprimir/arquivar) e em CSV (para abrir em planilha).",
        ],
        passos: [
          "Escolha o relatório na lista.",
          "Ajuste os filtros (período, área) quando disponíveis.",
          "Use Exportar para gerar o PDF ou o CSV.",
        ],
      },
      {
        slug: "relatorio-etapa",
        secao: "Principal",
        icon: "FileText",
        titulo: "Relatório de Etapa e Carômetro",
        tags: ["relatório de etapa", "dossiê", "discernimento", "carômetro", "foto", "perspectivas", "parecer", "grupo"],
        paragrafos: [
          "O Relatório de Etapa é um dossiê de discernimento de um {{formando}}: reúne, sob uma mesma régua de perspectivas, a leitura da sua fase formativa — com foto e identidade — para apoiar decisões sobre a caminhada.",
          "O Carômetro é a versão consolidada do grupo: uma grade com todos os ativos (não um a um), útil para a reunião de formadores enxergar a {{grupoFormacao}} inteira de uma vez. Ambos saem também em PDF.",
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
        tags: ["grupo", "grupo formativo", "criar grupo", "novo grupo", "formador responsável", "lista de grupos"],
        paragrafos: [
          "Cada {{grupoFormacao}} é um grupo de formação. Aqui você cria e organiza os grupos, define os formadores responsáveis e acompanha a visão geral de cada um — é a estrutura em que os {{formandoPluralLower}} caminham juntos.",
        ],
        passos: [
          "Use “Nova {{grupoFormacao}}” para criar um grupo.",
          "Abra uma {{grupoFormacao}} para ver seus {{formandoPluralLower}}, encontros e materiais liberados.",
        ],
      },
      {
        slug: "grupo-detalhe",
        secao: "Gestão Comunitária",
        icon: "Home",
        titulo: "Detalhe de uma {{grupoFormacao}}",
        tags: ["grupo formativo", "detalhe do grupo", "visão geral do grupo", "integrantes", "encontros do grupo", "materiais liberados", "grade do grupo"],
        paragrafos: [
          "Ao abrir uma {{grupoFormacao}}, você vê a visão geral daquele grupo: quem são os seus {{formandoPluralLower}}, os encontros realizados e previstos, a grade formativa vinculada e os materiais liberados para ele.",
          "É a central do dia a dia do formador: de onde se acompanha a vida do grupo e se libera, por grupo, o material de leitura ou de retiro para o portal dos {{formandoPluralLower}}.",
        ],
      },
      {
        slug: "formandos",
        secao: "Gestão Comunitária",
        icon: "Users",
        titulo: "{{formandoPlural}}",
        deepLink: "/formandos",
        tags: ["lista de formandos", "buscar formando", "cadastro", "acompanhamento"],
        paragrafos: [
          "A lista de todos os {{formandoPluralLower}} sob seu acesso. Serve para localizar uma pessoa rapidamente e abrir a sua ficha — é a porta de entrada do acompanhamento individual.",
          "A busca filtra por nome; a gestão vê a comunidade inteira, o formador comunitário vê a sua {{grupoFormacao}}.",
        ],
      },
      {
        slug: "ficha-formando",
        secao: "Gestão Comunitária",
        icon: "Users",
        titulo: "Ficha do {{formando}} — Visão geral",
        tags: ["ficha", "quadro geral", "visão geral", "presença", "progresso", "parecer consolidado", "frequência", "requisitos"],
        paragrafos: [
          "A ficha é o coração do acompanhamento. A aba Visão geral é o quadro que resume a caminhada do {{formando}}: presença unificada (frequência em % e número de encontros), progresso na etapa (requisitos cumpridos) e o parecer consolidado das perspectivas.",
          "O objetivo é dar, numa olhada, o estado atual da pessoa antes de entrar nos detalhes das demais abas.",
        ],
      },
      {
        slug: "ficha-jornada",
        secao: "Gestão Comunitária",
        icon: "Users",
        titulo: "Ficha — Jornada Formativa (presença e progresso)",
        tags: ["jornada formativa", "presença", "frequência", "progresso da etapa", "grade", "encontros", "registrar presença"],
        paragrafos: [
          "A aba Jornada Formativa mostra o avanço do {{formando}} na etapa atual. A presença nos encontros alimenta automaticamente o progresso — marcar quem esteve presente é o que faz a barra de progresso andar.",
          "Dá para ver a frequência numa visão geral e encontro por encontro, acompanhando a grade que o grupo segue.",
        ],
      },
      {
        slug: "ficha-perspectivas",
        secao: "Gestão Comunitária",
        icon: "Users",
        titulo: "Ficha — Perspectivas (pareceres)",
        tags: ["perspectivas", "parecer", "pareceres", "discernimento", "consolidado", "formador", "responsável", "três perspectivas"],
        paragrafos: [
          "A aba Perspectivas reúne os pareceres sobre o {{formando}} a partir de diferentes olhares (por exemplo, formador comunitário e responsáveis), cada um registrando adesão, progresso, dificuldades e observações.",
          "O “parecer consolidado” é a média geral dessas perspectivas, dando uma leitura equilibrada do discernimento — base para o relatório de etapa.",
        ],
      },
      {
        slug: "acompanhamento-1a1",
        secao: "Gestão Comunitária",
        icon: "Users",
        titulo: "Acompanhamento 1:1 (cadência)",
        tags: ["acompanhamento", "1 a 1", "um a um", "cadência", "atrasado", "em dia", "registrar acompanhamento", "conversa pessoal"],
        paragrafos: [
          "A aba Acompanhamento registra as conversas pessoais (1:1) com o {{formando}}. A comunidade define uma cadência (mensal, bimestral ou trimestral) e a plataforma sinaliza, com cor e palavra, se o acompanhamento está em dia ou atrasado.",
          "O objetivo é garantir que ninguém fique sem ser acompanhado — o sinal aparece também na lista e no dashboard do formador.",
        ],
      },
      {
        slug: "ficha-dados",
        secao: "Gestão Comunitária",
        icon: "Users",
        titulo: "Ficha — Dados Pessoais e solicitações",
        tags: ["dados pessoais", "foto", "cadastro", "registro de solicitações", "licença", "histórico de evolução", "comentários do formador"],
        paragrafos: [
          "A aba Dados Pessoais guarda o cadastro e a foto do {{formando}}. A ficha ainda traz o Histórico de evolução (a linha do tempo da caminhada), os Comentários do formador e o Registro de solicitações (como pedidos de licença, acompanhados até a decisão da autoridade).",
          "Juntas, essas abas mantêm o retrato completo e auditável de cada pessoa.",
        ],
      },
      {
        slug: "documentos",
        secao: "Gestão Comunitária",
        icon: "FolderOpen",
        titulo: "Auditoria Documental",
        deepLink: "/documentos",
        tags: ["documentos", "entregas", "auditoria", "pendências documentais"],
        paragrafos: [
          "Reúne os documentos exigidos ao longo da formação, organizados por {{grupoFormacao}}. Serve para conferir, de forma auditável, o que já foi entregue e o que falta — sem procurar papel por papel.",
        ],
      },
      {
        slug: "jornada",
        secao: "Gestão Comunitária",
        icon: "ScrollText",
        titulo: "Jornada Vocacional",
        gatedModulo: "vocacional",
        gatedNota: "Disponível para novas comunidades e institutos religiosos.",
        tags: ["jornada vocacional", "processos eclesiásticos", "admissão", "promessas", "ministérios", "canônico"],
        paragrafos: [
          "Conduz os processos eclesiásticos da caminhada (admissões, promessas, ministérios e demais atos oficiais). É onde a vida canônica da comunidade é acompanhada e registrada.",
          "O registro segue a prudência que decorre do direito canônico — a plataforma orienta e documenta; a autoridade competente decide.",
        ],
      },
      {
        slug: "processos-eclesiasticos",
        secao: "Gestão Comunitária",
        icon: "Stamp",
        titulo: "Processos eclesiásticos e termos",
        gatedModulo: "vocacional",
        gatedNota: "Ligado ao módulo vocacional/canônico.",
        tags: ["processo eclesiástico", "termo", "gerar termo", "emitir termo", "admissão", "promessa", "ministério", "formulário", "data do termo"],
        paragrafos: [
          "Cada processo (admissão, promessa, ministério…) tem um formulário real que conduz o ato e gera o termo correspondente, com a data do próprio formulário. Os ministérios usam os serviços comunitários cadastrados pela comunidade.",
          "O objetivo é padronizar e dar validade documental aos marcos oficiais, substituindo controles soltos em papel ou planilha.",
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
        tags: ["vocacionado", "discernimento", "período vocacional", "habilitar vocacional"],
        paragrafos: [
          "Acompanha o discernimento dos vocacionados em paralelo à formação, com turmas, retiros e um portal próprio do vocacionado.",
          "Se ainda não aparecer, um gestor pode habilitá-lo em Configurações › Comunidade › Período Vocacional.",
        ],
      },
      {
        slug: "portal-vocacionado",
        secao: "Gestão Comunitária",
        icon: "Smartphone",
        titulo: "Portal do vocacionado",
        gatedModulo: "vocacional",
        gatedNota: "Ligado ao módulo vocacional.",
        tags: ["portal do vocacionado", "vocacionado", "celular", "acompanhamento vocacional"],
        paragrafos: [
          "Assim como o {{formando}} tem o seu portal, o vocacionado tem um espaço próprio no celular para acompanhar o seu período de discernimento: materiais, agenda e avisos pertinentes à sua caminhada.",
          "Mantém o vocacionado próximo do processo sem misturá-lo com a formação regular.",
        ],
      },
      {
        slug: "turmas-retiros",
        secao: "Gestão Comunitária",
        icon: "Users",
        titulo: "Turmas e retiros vocacionais",
        gatedModulo: "vocacional",
        gatedNota: "Ligado ao módulo vocacional.",
        tags: ["turma vocacional", "retiro", "material de retiro", "leitura vocacional", "período vocacional"],
        paragrafos: [
          "O período vocacional é organizado em turmas, com os seus retiros e materiais de direcionamento. O material do formador fica no plano do retiro; o material do vocacionado é liberado por grupo e chega ao portal.",
          "Há também a leitura vocacional — indicações de livros para a turma. Tudo pensado para conduzir o discernimento de forma estruturada.",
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
        tags: ["curso avulso", "ministério", "equipe", "habilitar", "formação paralela", "inscrição", "chamada"],
        paragrafos: [
          "Para cursos avulsos, ministérios ou equipes — uma formação paralela, sem o caminho canônico principal. O {{formando}} participa dela além da formação regular, com inscrições, agenda e chamada próprias.",
          "O número de formações específicas disponível depende do plano. Um gestor habilita o módulo em Configurações › Comunidade.",
        ],
      },
      {
        slug: "livro-registro",
        secao: "Gestão Comunitária",
        icon: "BookMarked",
        titulo: "Livro de Registro",
        gatedModulo: "vocacional",
        gatedNota: "Área ligada ao módulo vocacional/canônico.",
        tags: ["livro de registro", "marcos oficiais", "assentamento", "histórico canônico"],
        paragrafos: [
          "O Livro de Registro guarda, de forma durável, os marcos oficiais da caminhada da comunidade — o assentamento que dá memória e validade aos atos ao longo do tempo.",
        ],
      },
      {
        slug: "livro-promessas",
        secao: "Gestão Comunitária",
        icon: "BookHeart",
        titulo: "Livro de Promessas",
        gatedModulo: "vocacional",
        gatedNota: "Área ligada ao módulo vocacional/canônico.",
        tags: ["livro de promessas", "promessas", "compromisso", "data da promessa"],
        paragrafos: [
          "O Livro de Promessas concentra o registro das promessas assumidas — quem, quando e em que termos — preservando esse marco central da vida comunitária de modo oficial e consultável.",
        ],
      },
      {
        slug: "documentos-eclesiasticos",
        secao: "Gestão Comunitária",
        icon: "Stamp",
        titulo: "Documentos Eclesiásticos",
        gatedModulo: "vocacional",
        gatedNota: "Área ligada ao módulo vocacional/canônico.",
        deepLink: "/vitrine",
        tags: ["documentos eclesiásticos", "certidões", "termos emitidos", "imprimir", "identidade da comunidade"],
        paragrafos: [
          "Reúne os termos e certidões emitidos, prontos para impressão sob a identidade da comunidade (logo e dados). É a “vitrine” dos documentos oficiais, de onde se recupera e imprime cada ato quando necessário.",
        ],
      },
      {
        slug: "leitura-livros",
        secao: "Gestão Comunitária",
        icon: "BookOpen",
        titulo: "Leitura de livros",
        tags: ["leitura", "livros", "capítulos", "indicação de leitura", "portal", "perguntas", "material de leitura"],
        paragrafos: [
          "A leitura de livros é organizada por grupo de formação: a comunidade cadastra livros (com capítulos, materiais, perguntas e capa) e os indica a cada {{grupoFormacao}}.",
          "As indicações chegam ao portal do {{formando}}, que lê e responde — integrando o estudo pessoal à caminhada do grupo.",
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
        tags: ["plano", "etapas", "eixos", "requisitos", "espinha dorsal"],
        paragrafos: [
          "O plano é a espinha dorsal da formação: define as etapas, os eixos (as grandes dimensões trabalhadas) e os requisitos de cada fase. É o molde que as grades e os encontros seguem.",
          "Ajustar o plano é definir COMO a formação acontece; as demais áreas se apoiam nele.",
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
        tags: ["grade", "cronograma", "formações", "encontros", "projeção do plano"],
        paragrafos: [
          "A grade é o cronograma que projeta o plano no tempo: distribui as formações pelos eixos e encontros de uma turma. As formações são reconciliadas automaticamente a partir do plano, evitando que algo se perca ao editar.",
          "Enquanto o plano diz o quê, a grade diz quando — e é ela que cada {{grupoFormacao}} segue.",
        ],
      },
      {
        slug: "formacoes",
        secao: "Formativo",
        icon: "GraduationCap",
        titulo: "Formações (Encontros)",
        deepLink: "/formacoes",
        tags: ["formação", "encontro", "conteúdo", "tema"],
        paragrafos: [
          "Cada formação é um encontro com o seu conteúdo e tema. É a unidade concreta da jornada — o que de fato acontece com o grupo em cada data da grade.",
        ],
        passos: [
          "Use “Nova Formação” para criar o encontro.",
          "Vincule a formação à grade/plano e anexe os materiais.",
        ],
      },
      {
        slug: "formacoes-materiais",
        secao: "Formativo",
        icon: "BookOpen",
        titulo: "Materiais da formação (formador e {{formando}})",
        tags: ["material", "anexo", "apostila", "material do formador", "material do formando", "portal"],
        paragrafos: [
          "Cada formação pode ter dois anexos distintos: o material do {{formando}} — que aparece no portal dele — e o material do formador, visível apenas na plataforma.",
          "Essa separação garante que o preparo do formador não vaze para o {{formando}}, e que cada um receba exatamente o que lhe cabe.",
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
        tags: ["configurações", "ajustes", "abas", "central de configurações"],
        paragrafos: [
          "Central de ajustes da plataforma, organizada em abas. O que você vê depende do seu perfil: todos têm Perfil, Segurança, Notificações e Permissões; a gestão tem ainda Privacidade, Usuários, Comunidade e E-mail; o Administrador tem também Plano.",
        ],
      },
      {
        slug: "config-perfil",
        secao: "Sistema",
        icon: "User",
        titulo: "Configurações › Perfil",
        deepLink: "/configuracoes?tab=perfil",
        tags: ["perfil", "meus dados", "foto", "nome", "senha"],
        paragrafos: [
          "Onde você gerencia a sua própria conta: dados pessoais, foto e troca de senha. É a aba disponível a todos os perfis para manter o cadastro em dia.",
        ],
      },
      {
        slug: "config-seguranca",
        secao: "Sistema",
        icon: "ShieldCheck",
        titulo: "Configurações › Segurança",
        deepLink: "/configuracoes?tab=seguranca",
        tags: ["segurança", "mfa", "dois fatores", "verificação em duas etapas", "autenticação", "sessões"],
        paragrafos: [
          "Reúne a proteção do acesso: a verificação em duas etapas (MFA), que adiciona um segundo fator ao login, e o cuidado com a sua sessão.",
          "Para perfis de gestão, a verificação em duas etapas é obrigatória, por lidarem com dados sensíveis e amplos.",
        ],
      },
      {
        slug: "config-privacidade",
        secao: "Sistema",
        icon: "Lock",
        titulo: "Configurações › Privacidade (LGPD)",
        deepLink: "/configuracoes?tab=privacidade",
        tags: ["privacidade", "lgpd", "exportar dados", "exclusão de conta", "dados pessoais", "conformidade"],
        paragrafos: [
          "Área de conformidade com a LGPD: exportação dos dados e solicitação de exclusão, além das informações sobre o tratamento de dados da comunidade.",
          "O objetivo é dar transparência e controle sobre os dados pessoais, atendendo à lei.",
        ],
      },
      {
        slug: "config-usuarios",
        secao: "Sistema",
        icon: "Users",
        titulo: "Configurações › Usuários",
        deepLink: "/configuracoes?tab=usuarios",
        tags: ["usuários", "formadores", "papéis", "perfil", "criar usuário", "convidar", "permissões de conta"],
        paragrafos: [
          "Onde a gestão cria e administra as contas da equipe (formadores) e define o papel de cada um — que determina o que a pessoa pode acessar.",
          "Contas de nível de gestão só podem ser criadas/alteradas pelo Administrador, para evitar escalada de privilégios.",
        ],
      },
      {
        slug: "config-comunidade",
        secao: "Sistema",
        icon: "Building2",
        titulo: "Configurações › Comunidade",
        deepLink: "/configuracoes?tab=comunidade",
        tags: ["comunidade", "terminologia", "grupo formativo", "formando", "módulos", "vocacional", "formação específica", "ministérios", "identidade", "logo", "cor do tema"],
        paragrafos: [
          "Define a identidade e as regras da comunidade: a terminologia (como você chama {{grupoFormacao}} e {{formando}}), a identidade visual (logo e cor do tema), os módulos ativos (vocacional, {{formacaoEspecifica}}) e os serviços/ministérios do catálogo.",
          "É aqui que a plataforma é moldada ao vocabulário e à realidade da sua comunidade.",
        ],
      },
      {
        slug: "config-email",
        secao: "Sistema",
        icon: "Mail",
        titulo: "Configurações › E-mail",
        deepLink: "/configuracoes?tab=email",
        tags: ["e-mail", "remetente", "envio", "smtp", "notificações por e-mail"],
        paragrafos: [
          "Configura o envio de e-mails da comunidade — o remetente e a integração usada para as mensagens transacionais (convites, avisos).",
          "Garante que as comunicações saiam com a identidade da comunidade.",
        ],
      },
      {
        slug: "config-plano",
        secao: "Sistema",
        icon: "TrendingUp",
        titulo: "Configurações › Plano",
        deepLink: "/configuracoes?tab=plano",
        tags: ["plano", "assinatura", "cobrança", "cartão", "recibo", "fatura", "upgrade", "limites", "uso"],
        paragrafos: [
          "Área exclusiva do Administrador para a assinatura: plano atual, uso dos limites (usuários, armazenamento), cobrança, troca de cartão e recibos.",
          "É onde se acompanha e se ajusta a parte comercial da conta.",
        ],
      },
      {
        slug: "config-notificacoes",
        secao: "Sistema",
        icon: "Bell",
        titulo: "Configurações › Notificações",
        deepLink: "/configuracoes?tab=notificacoes",
        tags: ["notificações", "push", "avisos", "lembretes", "preferências", "dispositivo"],
        paragrafos: [
          "Controla os alertas instantâneos (push) nos seus dispositivos — sem instalar aplicativo — e, para a gestão, o envio de avisos à comunidade.",
          "Ative neste aparelho para receber lembretes de encontros e acompanhamentos em tempo real.",
        ],
      },
      {
        slug: "config-permissoes",
        secao: "Sistema",
        icon: "KeyRound",
        titulo: "Configurações › Permissões",
        deepLink: "/configuracoes?tab=permissoes",
        tags: ["permissões", "aba de permissões", "aba permissões", "módulos", "perfis", "quem pode", "gerir", "operar", "ver", "matriz de acesso", "nível de acesso"],
        paragrafos: [
          "Uma visão transparente de todas as funcionalidades da plataforma e do nível de acesso de cada perfil (Gerir, Operar, Ver ou Sem acesso), agrupada por módulo.",
          "Serve para entender, de forma clara, o que cada papel pode fazer — é informativa (somente leitura) e visível a todos os perfis.",
        ],
      },
      {
        slug: "portal",
        secao: "Sistema",
        icon: "Smartphone",
        titulo: "Portal do {{formando}}",
        tags: ["portal", "celular", "pwa", "aplicativo", "materiais", "avisos", "leitura", "solicitações", "instalar no iphone"],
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
