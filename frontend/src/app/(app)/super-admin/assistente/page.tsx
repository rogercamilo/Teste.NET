import { getAuthSession } from "@/lib/request-context";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth-helpers";
import { agregarLacunas, type LogEntrada } from "@/lib/assistente/lacunas";
import { AJUDA_ARTIGOS } from "@/lib/ajuda/conteudo";
import { Sparkles, TriangleAlert, ThumbsDown, HelpCircle, ShieldCheck } from "lucide-react";

/**
 * Painel de CURADORIA do assistente (super-admin). Plano GLOBAL: só métricas
 * AGREGADAS e ANONIMIZADAS — nunca a pergunta crua de um tenant. As lacunas
 * respeitam k-anonimato (≥2 tenants) e passam por scrubbing de PII (ver
 * lib/assistente/lacunas.ts). O humano revisa e decide o que vira artigo novo do
 * manual (lib/ajuda/conteudo.ts) — a melhoria do KB é manual e revisada.
 */
export default async function AssistenteCuradoriaPage() {
  let session;
  try {
    session = await getAuthSession();
  } catch {
    session = null;
  }
  const user = session?.user as SessionUser | undefined;
  if (!user || user.role !== "super_admin") redirect("/acesso-plataforma");

  // Seleciona SÓ campos seguros — a `perguntaCrua` nem é carregada aqui.
  const logs = (await prisma.assistentePerguntaLog.findMany({
    select: { organizacaoId: true, perguntaNormalizada: true, artigoSlug: true, casou: true, avaliacao: true },
    orderBy: { criadoEm: "desc" },
    take: 5000,
  })) as LogEntrada[];

  const resumo = agregarLacunas(logs, { kMin: 2 });
  const tituloPorSlug = new Map(AJUDA_ARTIGOS.map((a) => [a.slug, a.titulo]));
  const pct = (n: number) => `${Math.round(n * 100)}%`;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8">
      <header className="space-y-1">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-title font-semibold tracking-tight">Assistente — curadoria</h1>
            <p className="text-sm text-muted-foreground">
              Aprendizado do assistente: lacunas e desempenho do manual.
            </p>
          </div>
        </div>
      </header>

      {/* Nota de isolamento */}
      <div className="flex items-start gap-2 rounded-xl border border-border bg-muted/30 p-4 text-sm">
        <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-success" aria-hidden />
        <p className="text-muted-foreground">
          Apenas dados <strong>agregados e anonimizados</strong>. Perguntas sem resposta só aparecem
          quando ocorrem em <strong>2 ou mais comunidades</strong> (k-anonimato) e com dados pessoais
          removidos. Nenhuma pergunta crua de um tenant é exibida aqui.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kpi label="Perguntas (total)" valor={String(resumo.totalPerguntas)} icon={<HelpCircle className="h-4 w-4" />} />
        <Kpi label="Sem resposta" valor={String(resumo.semResposta)} icon={<TriangleAlert className="h-4 w-4 text-warning" />} />
        <Kpi label="Taxa sem resposta" valor={pct(resumo.taxaSemResposta)} icon={<TriangleAlert className="h-4 w-4 text-warning" />} />
      </div>

      {/* Lacunas (perguntas sem resposta, k-anon) */}
      <section className="space-y-3">
        <h2 className="text-heading font-semibold text-foreground">Lacunas do manual</h2>
        <p className="text-sm text-muted-foreground">
          Perguntas recorrentes (em ≥2 comunidades) que o assistente não soube responder — candidatas
          a virar artigo novo do manual.
        </p>
        <div className="rounded-xl border border-border bg-card shadow-sm">
          {resumo.lacunas.length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground">
              Ainda sem lacunas recorrentes o suficiente (ou dados demais ainda não acumulados).
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {resumo.lacunas.map((l) => (
                <li key={l.termo} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0 flex-1 truncate text-foreground">“{l.termo}”</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {l.ocorrencias}× · {l.tenants} comunidades
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Desempenho por artigo */}
      <section className="space-y-3">
        <h2 className="text-heading font-semibold text-foreground">Artigos com mais 👎</h2>
        <p className="text-sm text-muted-foreground">
          Respostas que foram dadas mas avaliadas como pouco úteis — candidatas a reescrita.
        </p>
        <div className="rounded-xl border border-border bg-card shadow-sm">
          {resumo.piores.filter((a) => a.negativos > 0).length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground">Sem avaliações negativas registradas.</p>
          ) : (
            <ul className="divide-y divide-border">
              {resumo.piores
                .filter((a) => a.negativos > 0)
                .map((a) => (
                  <li key={a.slug} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="min-w-0 flex-1 truncate text-foreground">
                      {tituloPorSlug.get(a.slug) ?? a.slug}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 text-warning">
                        <ThumbsDown className="h-3.5 w-3.5" /> {a.negativos}
                      </span>
                      <span>de {a.total} ({pct(a.taxaNegativa)})</span>
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function Kpi({ label, valor, icon }: { label: string; valor: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-1 text-muted-foreground">{icon}</div>
      <div className="text-2xl font-bold text-foreground">{valor}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
