"use client";

import Link from "next/link";
import {
  BookHeart,
  BookMarked,
  BookOpen,
  Calendar,
  Compass,
  FileBarChart,
  FolderOpen,
  GraduationCap,
  Home,
  LayoutDashboard,
  Library,
  LifeBuoy,
  ScrollText,
  Settings,
  Smartphone,
  Sprout,
  Stamp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useComunidade, useTermos } from "@/lib/data-store";

/**
 * Manual de uso de toda a aplicação. Página interna, aberta pelo botão de Ajuda
 * (?) do topbar. O conteúdo acompanha a terminologia do tenant (Morada/Formando)
 * e sinaliza, com ícone + palavra, quais áreas dependem de plano ou perfil. Texto
 * em linguagem simples para um público de letramento digital intermediário.
 */
export default function AjudaPage() {
  const { grupoFormacao, formando } = useTermos();
  const [comunidade] = useComunidade();

  const gf = grupoFormacao || "Morada";
  const gfPlural = `${gf}s`;
  const fm = formando || "Formando";
  const fmPlural = `${fm}s`;
  const termoFE = comunidade.termoFormacaoEspecifica || "Formação Específica";
  const vocacionalOn = comunidade.vocacionalHabilitado ?? false;
  const feOn = comunidade.formacaoEspecificaHabilitado ?? false;

  type Secao = {
    id: string;
    titulo: string;
    icon: LucideIcon;
    gated?: string;
    paragrafos?: string[];
    passos?: string[];
  };

  type Grupo = { secao: string; itens: Secao[] };

  const grupos: Grupo[] = [
    {
      secao: "Primeiros passos",
      itens: [
        {
          id: "navegar",
          titulo: "Como navegar na plataforma",
          icon: Compass,
          paragrafos: [
            "O menu da esquerda reúne todas as áreas, agrupadas por seção (Principal, Formativo, Gestão Comunitária e Sistema). O que aparece ali depende do seu perfil e do plano da comunidade — por isso você pode não ver todos os itens descritos neste manual.",
            "No topo da tela ficam os atalhos: a Busca, o botão de tema claro/escuro, este menu de Ajuda e o sino de notificações. A trilha ao lado do menu (o “caminho de pão”) mostra onde você está e deixa voltar com um clique.",
          ],
          passos: [
            "Busca: clique em “Buscar...” ou aperte Ctrl K para ir a qualquer área ou registro rapidamente.",
            "Tema: use o botão de sol/lua para alternar entre o modo claro e o escuro. Sua escolha fica salva neste aparelho.",
            "Notificações: o sino mostra avisos (novos encontros, lembretes, acompanhamentos). O número vermelho é a quantidade de não lidos.",
            "Para recolher o menu lateral e ganhar espaço, use o botão de recolher no canto superior esquerdo.",
          ],
        },
        {
          id: "conta",
          titulo: "Sua conta e segurança",
          icon: LifeBuoy,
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
          id: "dashboard",
          titulo: "Dashboard",
          icon: LayoutDashboard,
          paragrafos: [
            "É a tela inicial. Reúne um panorama do que exige sua atenção — próximos encontros, pendências de acompanhamento e indicadores da sua área.",
            `O conteúdo se adapta ao seu perfil: a gestão vê números da comunidade inteira; o formador comunitário vê a situação da sua ${gf}.`,
          ],
        },
        {
          id: "agenda",
          titulo: "Agenda",
          icon: Calendar,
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
          id: "relatorios",
          titulo: "Relatórios",
          icon: FileBarChart,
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
          id: "grupos",
          titulo: `${gfPlural}`,
          icon: Home,
          paragrafos: [
            `Cada ${gf} é um grupo de formação. Aqui você cria e organiza os grupos, define os formadores responsáveis e acompanha a visão geral de cada um.`,
          ],
          passos: [
            `Use “Nova ${gf}” para criar um grupo.`,
            `Abra uma ${gf} para ver seus ${fmPlural.toLowerCase()}, encontros e materiais liberados.`,
          ],
        },
        {
          id: "formandos",
          titulo: `${fmPlural}`,
          icon: Users,
          paragrafos: [
            `É o coração do acompanhamento. Cada ${fm} tem uma ficha com dados, foto, presença, progresso na etapa, pareceres e o histórico da sua caminhada.`,
            `A presença nos encontros alimenta automaticamente o progresso da etapa. O quadro geral da ficha reúne frequência, requisitos cumpridos e o parecer consolidado das perspectivas.`,
          ],
          passos: [
            `Clique em um ${fm} para abrir a ficha completa.`,
            "Registre o acompanhamento 1:1 na cadência definida pela comunidade (o sinal mostra se está em dia ou atrasado).",
            "Use a busca da lista para localizar alguém rapidamente.",
          ],
        },
        {
          id: "documentos",
          titulo: "Auditoria Documental",
          icon: FolderOpen,
          paragrafos: [
            `Reúne os documentos exigidos ao longo da formação, organizados por ${gf}. Serve para conferir, de forma auditável, o que já foi entregue e o que falta.`,
          ],
        },
        {
          id: "jornada",
          titulo: "Jornada Vocacional",
          icon: ScrollText,
          gated: "Disponível para novas comunidades e institutos religiosos.",
          paragrafos: [
            "Conduz os processos eclesiásticos da caminhada (admissões, promessas, ministérios e demais atos), com formulários reais e geração dos termos.",
            "O registro segue a prudência que decorre do direito canônico — a plataforma orienta e documenta; a autoridade competente decide.",
          ],
        },
        {
          id: "vocacional",
          titulo: "Módulo Vocacional",
          icon: Sprout,
          gated: "Depende de a comunidade ter o módulo vocacional habilitado.",
          paragrafos: [
            `Acompanha o discernimento dos vocacionados em paralelo à formação, incluindo o portal próprio do vocacionado${vocacionalOn ? "" : " (ative-o em Configurações › Comunidade)"}.`,
          ],
        },
        {
          id: "formacao-especifica",
          titulo: termoFE,
          icon: GraduationCap,
          gated: "Depende de a Formação Específica estar habilitada no plano/configuração.",
          paragrafos: [
            `Para cursos avulsos, ministérios ou equipes — uma formação paralela, sem o caminho canônico principal. Tem agenda e chamada próprias.${feOn ? "" : " Habilite em Configurações › Comunidade."}`,
          ],
        },
        {
          id: "livros",
          titulo: "Livro de Registro, Livro de Promessas e Documentos Eclesiásticos",
          icon: BookMarked,
          gated: "Áreas ligadas ao módulo vocacional/canônico.",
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
          id: "planos",
          titulo: "Planos Formativos",
          icon: BookOpen,
          paragrafos: [
            "O plano é a espinha dorsal da formação: define as etapas, os eixos e os requisitos de cada fase. É o molde que as grades e os encontros seguem.",
          ],
          passos: [
            "Use “Novo Plano” para criar.",
            "Dentro do plano, organize etapas e eixos e defina os requisitos de progresso.",
          ],
        },
        {
          id: "grades",
          titulo: "Grades Formativas",
          icon: Library,
          paragrafos: [
            "A grade é o cronograma que projeta o plano no tempo: distribui as formações pelos eixos e encontros. As formações são reconciliadas automaticamente a partir do plano, evitando perdas.",
          ],
        },
        {
          id: "formacoes",
          titulo: "Formações (Encontros)",
          icon: GraduationCap,
          paragrafos: [
            "Cada formação é um encontro com seu conteúdo. Pode ter dois anexos: o material do formando (que aparece no portal) e o material do formador (visível só na plataforma).",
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
          id: "configuracoes",
          titulo: "Configurações",
          icon: Settings,
          paragrafos: [
            "Central de ajustes, organizada em abas (o que você vê depende do seu perfil):",
          ],
          passos: [
            "Perfil: seus dados, foto, senha, verificação em duas etapas e privacidade (LGPD).",
            "Usuários: criar e gerenciar formadores e seus papéis (gestão).",
            "Comunidade: identidade, terminologia (Morada/Formando), módulos (vocacional, Formação Específica) e serviços/ministérios.",
            "E-mail: remetente e integração de envios da comunidade.",
            "Plano: assinatura, cobrança, recibos e troca de cartão.",
            "Notificações e Privacidade: preferências de aviso e tratamento de dados.",
          ],
        },
        {
          id: "portal",
          titulo: "Portal do formando",
          icon: Smartphone,
          paragrafos: [
            `Além da plataforma de gestão, cada ${fm} tem um portal próprio, pensado para o celular. Nele acessa materiais liberados, agenda, avisos, leitura dos livros e, quando aplicável, solicitações (como licença).`,
            "Para avisos em tempo real no iPhone, o portal precisa ser instalado como aplicativo (PWA) — há um guia visual no próprio portal.",
          ],
        },
      ],
    },
  ];

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      {/* Cabeçalho */}
      <header className="space-y-2">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <BookOpen className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-title font-semibold tracking-tight">Manual de uso</h1>
            <p className="text-sm text-muted-foreground">
              Guia completo de todas as áreas da plataforma.
            </p>
          </div>
        </div>
      </header>

      {/* Índice */}
      <nav
        aria-label="Índice do manual"
        className="rounded-xl border-0 bg-card p-4 shadow-sm md:p-5"
      >
        <p className="mb-3 text-sm font-semibold text-foreground">Neste manual</p>
        <div className="space-y-4">
          {grupos.map((grupo) => (
            <div key={grupo.secao}>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {grupo.secao}
              </p>
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
                {grupo.itens.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="inline-flex items-center gap-1.5 text-sm text-foreground hover:text-primary hover:underline underline-offset-4"
                    >
                      <item.icon className="h-3.5 w-3.5 text-muted-foreground" />
                      {item.titulo}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      {/* Seções */}
      <div className="space-y-10">
        {grupos.map((grupo) => (
          <section key={grupo.secao} className="space-y-5">
            <h2 className="text-heading font-semibold text-foreground">{grupo.secao}</h2>
            <div className="space-y-4">
              {grupo.itens.map((item) => (
                <article
                  key={item.id}
                  id={item.id}
                  className="scroll-mt-20 rounded-xl border-0 bg-card p-5 shadow-sm md:p-6"
                >
                  <div className="mb-3 flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <item.icon className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-foreground">{item.titulo}</h3>
                      {item.gated && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Stamp className="h-3 w-3" />
                          {item.gated}
                        </p>
                      )}
                    </div>
                  </div>

                  {item.paragrafos?.map((p, i) => (
                    <p key={i} className="mb-2 text-sm leading-relaxed text-muted-foreground">
                      {p}
                    </p>
                  ))}

                  {item.passos && (
                    <ul className="mt-3 space-y-1.5">
                      {item.passos.map((passo, i) => (
                        <li key={i} className="flex gap-2 text-sm text-foreground">
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                          <span className="leading-relaxed">{passo}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Rodapé: suporte */}
      <div className="rounded-xl border-0 bg-primary/5 p-5 text-sm shadow-sm md:p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <LifeBuoy className="h-4.5 w-4.5" />
          </span>
          <div>
            <p className="font-semibold text-foreground">Precisa de mais ajuda?</p>
            <p className="mt-1 text-muted-foreground">
              Não encontrou o que procurava? Fale com a gente pelo e-mail{" "}
              <a
                href="mailto:contato@formattio.com.br?subject=Ajuda%20Formattio"
                className="font-medium text-primary hover:underline underline-offset-4"
              >
                contato@formattio.com.br
              </a>
              .
            </p>
            <p className="mt-3">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline underline-offset-4"
              >
                <Home className="h-4 w-4" />
                Voltar ao início
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
