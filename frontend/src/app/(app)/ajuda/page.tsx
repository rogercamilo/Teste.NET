"use client";

import Link from "next/link";
import {
  Bell,
  Bot,
  BookHeart,
  BookMarked,
  BookOpen,
  Building2,
  Calendar,
  Compass,
  FileBarChart,
  FileText,
  FolderOpen,
  GraduationCap,
  Home,
  KeyRound,
  LayoutDashboard,
  Library,
  LifeBuoy,
  Lock,
  Mail,
  Network,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sprout,
  Stamp,
  TrendingUp,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useComunidade, useTermos } from "@/lib/data-store";
import { AJUDA_CONTEUDO, aplicarTokens, type AjudaTermos } from "@/lib/ajuda/conteudo";

/**
 * Manual de uso de toda a aplicação. Página interna, aberta pelo menu de Ajuda
 * (?) do topbar. O CONTEÚDO é a fonte única `lib/ajuda/conteudo.ts` (compartilhada
 * com o seed do assistente); aqui só renderizamos, substituindo os tokens pela
 * terminologia do tenant (Morada/Formando) via `aplicarTokens`. Texto em linguagem
 * simples para um público de letramento digital intermediário.
 */

// Mapa nome-do-ícone (string no conteúdo) → componente lucide.
const ICONES: Record<string, LucideIcon> = {
  Compass,
  LifeBuoy,
  LayoutDashboard,
  Calendar,
  FileBarChart,
  Home,
  Users,
  FolderOpen,
  ScrollText,
  Sprout,
  GraduationCap,
  BookMarked,
  BookOpen,
  Library,
  Settings,
  Smartphone,
  Bell,
  Bot,
  BookHeart,
  Building2,
  FileText,
  KeyRound,
  Lock,
  Mail,
  Network,
  Search,
  ShieldCheck,
  Stamp,
  TrendingUp,
  User,
};

export default function AjudaPage() {
  const { grupoFormacao, formando } = useTermos();
  const [comunidade] = useComunidade();

  const termos: AjudaTermos = {
    grupoFormacao: grupoFormacao || "Grupo de Formação",
    formando: formando || "Formando",
    formacaoEspecifica: comunidade.termoFormacaoEspecifica || "Formação Específica",
  };
  const tk = (texto: string) => aplicarTokens(texto, termos);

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
          {AJUDA_CONTEUDO.map((grupo) => (
            <div key={grupo.secao}>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {grupo.secao}
              </p>
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
                {grupo.itens.map((item) => {
                  const Icon = ICONES[item.icon] ?? BookOpen;
                  return (
                    <li key={item.slug}>
                      <a
                        href={`#${item.slug}`}
                        className="inline-flex items-center gap-1.5 text-sm text-foreground hover:text-primary hover:underline underline-offset-4"
                      >
                        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                        {tk(item.titulo)}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      {/* Seções */}
      <div className="space-y-10">
        {AJUDA_CONTEUDO.map((grupo) => (
          <section key={grupo.secao} className="space-y-5">
            <h2 className="text-heading font-semibold text-foreground">{grupo.secao}</h2>
            <div className="space-y-4">
              {grupo.itens.map((item) => {
                const Icon = ICONES[item.icon] ?? BookOpen;
                return (
                  <article
                    key={item.slug}
                    id={item.slug}
                    className="scroll-mt-20 rounded-xl border-0 bg-card p-5 shadow-sm md:p-6"
                  >
                    <div className="mb-3 flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-foreground">{tk(item.titulo)}</h3>
                        {item.gatedNota && (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Stamp className="h-3 w-3" />
                            {item.gatedNota}
                          </p>
                        )}
                      </div>
                    </div>

                    {item.paragrafos.map((p, i) => (
                      <p key={i} className="mb-2 text-sm leading-relaxed text-muted-foreground">
                        {tk(p)}
                      </p>
                    ))}

                    {item.passos && (
                      <ul className="mt-3 space-y-1.5">
                        {item.passos.map((passo, i) => (
                          <li key={i} className="flex gap-2 text-sm text-foreground">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                            <span className="leading-relaxed">{tk(passo)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                );
              })}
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
