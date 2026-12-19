"use client";

/**
 * Conversa da Mira IA — núcleo compartilhado pelo widget flutuante e pela página
 * própria (/mira). Baseado em RECUPERAÇÃO (Fase 1, sem LLM): pergunta →
 * /api/assistente/perguntar → melhor artigo do manual ou fallback. Preenche a
 * altura do contêiner pai (flex-col: mensagens rolam, entrada fixa embaixo).
 *
 * Acessível/inclusivo: cor sempre com ícone + palavra, alvos grandes, aria-live,
 * teclado (Enter envia). `onNavegar` deixa o widget fechar ao abrir um deep-link.
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Send, Loader2, ThumbsUp, ThumbsDown, ArrowRight, BookOpen, Mail } from "lucide-react";
import { useTermos } from "@/lib/data-store";

interface Sugestao {
  slug: string;
  titulo: string;
  deepLink: string | null;
}
type Confianca = "alta" | "media" | "baixa";
interface RespostaApi {
  confianca: Confianca;
  casou: boolean;
  logId: string;
  resposta: { slug: string; titulo: string; corpo: string; deepLink: string | null } | null;
  sugestoes: Sugestao[];
}
interface Mensagem {
  id: string;
  autor: "user" | "assistente";
  texto: string;
  titulo?: string;
  deepLink?: string | null;
  sugestoes?: Sugestao[];
  logId?: string;
  confianca?: Confianca;
  revelado?: boolean; // média: usuário confirmou "é isso"
  recusado?: boolean; // média: usuário disse "não era isso"
  avaliado?: "util" | "nao";
}

let _id = 0;
const novoId = () => `m${++_id}`;

export function MiraChat({ variant = "widget", onNavegar }: { variant?: "widget" | "pagina"; onNavegar?: () => void }) {
  // Termos da própria tenant (useTermos já garante defaults canônicos não-vazios).
  const { grupoFormacao, formando } = useTermos();
  const gf = grupoFormacao.toLowerCase();
  const fm = formando.toLowerCase();

  const [carregando, setCarregando] = useState(false);
  const [texto, setTexto] = useState("");
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const fimRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const sugestoesIniciais = [
    `Como crio uma ${gf}?`,
    `Como acompanho um ${fm}?`,
    "Como exporto um relatório?",
    "Como ativo a verificação em duas etapas?",
  ];

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensagens, carregando]);

  async function perguntar(pergunta: string) {
    const q = pergunta.trim();
    if (!q || carregando) return;
    setTexto("");
    setMensagens((m) => [...m, { id: novoId(), autor: "user", texto: q }]);
    setCarregando(true);
    try {
      const r = await fetch("/api/assistente/perguntar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pergunta: q }),
      });
      if (!r.ok) throw new Error("falha");
      const data: RespostaApi = await r.json();
      const base = { id: novoId(), autor: "assistente" as const, logId: data.logId, sugestoes: data.sugestoes };
      setMensagens((m) => [
        ...m,
        data.resposta && (data.confianca === "alta" || data.confianca === "media")
          ? {
              ...base,
              confianca: data.confianca,
              titulo: data.resposta.titulo,
              texto: data.resposta.corpo,
              deepLink: data.resposta.deepLink,
            }
          : {
              ...base,
              confianca: "baixa",
              texto: "Não encontrei isso no manual com segurança. Veja se uma destas opções ajuda, ou abra um chamado para o suporte.",
            },
      ]);
    } catch {
      setMensagens((m) => [
        ...m,
        { id: novoId(), autor: "assistente", texto: "Tive um problema para responder agora. Tente novamente em instantes.", confianca: "baixa" },
      ]);
    } finally {
      setCarregando(false);
    }
  }

  async function avaliar(msgId: string, logId: string, util: boolean) {
    setMensagens((m) => m.map((x) => (x.id === msgId ? { ...x, avaliado: util ? "util" : "nao" } : x)));
    try {
      await fetch("/api/assistente/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logId, util }),
      });
    } catch {
      /* best-effort */
    }
  }

  // Resposta de confiança MÉDIA: o usuário confirma ("é isso") ou recusa.
  function confirmar(msgId: string, sim: boolean) {
    setMensagens((m) => m.map((x) => (x.id === msgId ? { ...x, revelado: sim, recusado: !sim } : x)));
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        <BolhaAssistente>
          <p>
            Olá! Sou a <strong>Mira</strong>, sua guia na Formattio. Explico <strong>como usar a plataforma</strong>{" "}
            com base no manual — pergunte à vontade.
          </p>
        </BolhaAssistente>

        {mensagens.length === 0 && (
          <div className="space-y-1.5">
            <p className="px-1 text-xs font-medium text-muted-foreground">Dúvidas frequentes</p>
            <div className={variant === "pagina" ? "grid gap-1.5 sm:grid-cols-2" : "flex flex-col gap-1.5"}>
              {sugestoesIniciais.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => perguntar(s)}
                  className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-left text-sm text-foreground transition hover:border-primary/40 hover:bg-primary/5"
                >
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {mensagens.map((m) =>
          m.autor === "user" ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-sm text-primary-foreground">
                {m.texto}
              </div>
            </div>
          ) : (
            (() => {
              const conf = m.confianca ?? "baixa";
              const confirmando = conf === "media" && !m.revelado && !m.recusado;
              const mostrarResposta = conf === "alta" || (conf === "media" && m.revelado);
              const mostrarFallback = conf === "baixa" || (conf === "media" && m.recusado);
              return (
                <BolhaAssistente key={m.id}>
                  {/* MÉDIA: confirma antes de afirmar (evita resposta errada com convicção). */}
                  {confirmando && (
                    <>
                      <p className="text-foreground/90">
                        Não tenho certeza. Você quer saber sobre <strong className="text-foreground">{m.titulo}</strong>?
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => confirmar(m.id, true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10"
                        >
                          <ThumbsUp className="h-3.5 w-3.5" aria-hidden /> Sim, é isso
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmar(m.id, false)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted/50"
                        >
                          <ThumbsDown className="h-3.5 w-3.5" aria-hidden /> Não era isso
                        </button>
                      </div>
                    </>
                  )}

                  {/* ALTA ou MÉDIA confirmada: mostra a resposta. */}
                  {mostrarResposta && (
                    <>
                      {m.titulo && <p className="mb-1 font-semibold text-foreground">{m.titulo}</p>}
                      <p className="whitespace-pre-line text-foreground/90">{m.texto}</p>
                      {m.deepLink && (
                        <Link
                          href={m.deepLink}
                          onClick={() => onNavegar?.()}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary transition hover:bg-primary/10"
                        >
                          Abrir no app <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      )}
                      {m.sugestoes && m.sugestoes.length > 0 && (
                        <div className="mt-2.5 space-y-1.5">
                          <p className="text-xs font-medium text-muted-foreground">Veja também</p>
                          {m.sugestoes.map((s) => (
                            <button
                              key={s.slug}
                              type="button"
                              onClick={() => perguntar(s.titulo)}
                              className="flex w-full items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-left text-xs text-foreground transition hover:border-primary/40 hover:bg-primary/5"
                            >
                              <ArrowRight className="h-3 w-3 shrink-0 text-primary" aria-hidden />
                              {s.titulo}
                            </button>
                          ))}
                        </div>
                      )}
                      {m.logId && (
                        <div className="mt-2.5 flex items-center gap-2 border-t border-border pt-2">
                          {m.avaliado ? (
                            <span className="text-xs text-muted-foreground">
                              {m.avaliado === "util" ? "Obrigado pelo retorno!" : "Obrigado — vamos melhorar isso."}
                            </span>
                          ) : (
                            <>
                              <span className="text-xs text-muted-foreground">Isto ajudou?</span>
                              <button
                                type="button"
                                onClick={() => avaliar(m.id, m.logId!, true)}
                                aria-label="Sim, ajudou"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-success/10 hover:text-success"
                              >
                                <ThumbsUp className="h-4 w-4" aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => avaliar(m.id, m.logId!, false)}
                                aria-label="Não ajudou"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition hover:bg-warning/10 hover:text-warning"
                              >
                                <ThumbsDown className="h-4 w-4" aria-hidden />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </>
                  )}

                  {/* BAIXA (ou MÉDIA recusada): fallback honesto. */}
                  {mostrarFallback && (
                    <>
                      <p className="whitespace-pre-line text-foreground/90">
                        {conf === "media"
                          ? "Sem problema. Veja se uma destas opções ajuda, ou abra um chamado para o suporte."
                          : m.texto}
                      </p>
                      {m.sugestoes && m.sugestoes.length > 0 && (
                        <div className="mt-2.5 space-y-1.5">
                          <p className="text-xs font-medium text-muted-foreground">Talvez você queira</p>
                          {m.sugestoes.map((s) => (
                            <button
                              key={s.slug}
                              type="button"
                              onClick={() => perguntar(s.titulo)}
                              className="flex w-full items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-left text-xs text-foreground transition hover:border-primary/40 hover:bg-primary/5"
                            >
                              <ArrowRight className="h-3 w-3 shrink-0 text-primary" aria-hidden />
                              {s.titulo}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <Link
                          href="/ajuda"
                          onClick={() => onNavegar?.()}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline underline-offset-4"
                        >
                          <BookOpen className="h-3.5 w-3.5" aria-hidden /> Abrir o manual
                        </Link>
                        <Link
                          href="/mira?chamado=1"
                          onClick={() => onNavegar?.()}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline underline-offset-4"
                        >
                          <Mail className="h-3.5 w-3.5" aria-hidden /> Abrir um chamado
                        </Link>
                      </div>
                    </>
                  )}
                </BolhaAssistente>
              );
            })()
          ),
        )}

        {carregando && (
          <BolhaAssistente>
            <span className="inline-flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Procurando no manual…
            </span>
          </BolhaAssistente>
        )}
        <div ref={fimRef} />
      </div>

      <form
        className="flex items-end gap-2 border-t border-border p-3"
        onSubmit={(e) => {
          e.preventDefault();
          perguntar(texto);
        }}
      >
        <textarea
          ref={inputRef}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              perguntar(texto);
            }
          }}
          rows={1}
          maxLength={500}
          placeholder="Escreva sua dúvida…"
          aria-label="Escreva sua dúvida"
          className="max-h-28 min-h-[40px] flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          disabled={!texto.trim() || carregando}
          aria-label="Enviar pergunta"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition hover:brightness-110 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {carregando ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Send className="h-5 w-5" aria-hidden />}
        </button>
      </form>
    </div>
  );
}

function BolhaAssistente({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex justify-start">
      <div className="max-w-[90%] rounded-2xl rounded-bl-sm bg-muted px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
        {children}
      </div>
    </div>
  );
}
