"use client";

/**
 * Assistente de ajuda da Formattio — widget flutuante (Fase 1, SEM LLM).
 * Conversa baseada em RECUPERAÇÃO: a pergunta vai para /api/assistente/perguntar,
 * que devolve o melhor artigo do manual ou um fallback. Persona de "especialista
 * sênior", apresentada honestamente como assistente baseado no manual (não "IA").
 *
 * Acessível/inclusivo: cor sempre com ícone + palavra, alvos grandes, linguagem
 * simples, aria-live para novas mensagens, teclado (Enter envia). Abre pelo botão
 * flutuante ou pelo evento "abrir-assistente" (disparado pelo menu de Ajuda).
 */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Sparkles, X, Send, Loader2, ThumbsUp, ThumbsDown, ArrowRight, BookOpen, Mail,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTermos, useComunidade } from "@/lib/data-store";

interface Sugestao {
  slug: string;
  titulo: string;
  deepLink: string | null;
}
interface RespostaApi {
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
  casou?: boolean;
  avaliado?: "util" | "nao";
}

let _id = 0;
const novoId = () => `m${++_id}`;

export function AssistenteWidget() {
  const { grupoFormacao, formando } = useTermos();
  const [comunidade] = useComunidade();
  const gf = (grupoFormacao || "Morada").toLowerCase();
  const fm = (formando || "Formando").toLowerCase();

  const [aberto, setAberto] = useState(false);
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

  // Abre pelo menu de Ajuda (evento global).
  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener("abrir-assistente", abrir);
    return () => window.removeEventListener("abrir-assistente", abrir);
  }, []);

  // Rola para a última mensagem.
  useEffect(() => {
    if (aberto) fimRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensagens, aberto, carregando]);

  // Foca o campo ao abrir.
  useEffect(() => {
    if (aberto) inputRef.current?.focus();
  }, [aberto]);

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
      setMensagens((m) => [
        ...m,
        data.casou && data.resposta
          ? {
              id: novoId(),
              autor: "assistente",
              texto: data.resposta.corpo,
              titulo: data.resposta.titulo,
              deepLink: data.resposta.deepLink,
              sugestoes: data.sugestoes,
              logId: data.logId,
              casou: true,
            }
          : {
              id: novoId(),
              autor: "assistente",
              texto:
                "Não encontrei isso no manual com segurança. Veja se uma destas opções ajuda, ou fale com o suporte.",
              sugestoes: data.sugestoes,
              logId: data.logId,
              casou: false,
            },
      ]);
    } catch {
      setMensagens((m) => [
        ...m,
        { id: novoId(), autor: "assistente", texto: "Tive um problema para responder agora. Tente novamente em instantes.", casou: false },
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
      /* feedback é best-effort */
    }
  }

  return (
    <>
      {/* Botão flutuante */}
      {!aberto && (
        <button
          type="button"
          onClick={() => setAberto(true)}
          aria-label="Abrir o assistente de ajuda"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Sparkles className="h-5 w-5" aria-hidden />
          <span className="hidden sm:inline">Precisa de ajuda?</span>
        </button>
      )}

      {/* Painel */}
      {aberto && (
        <div
          role="dialog"
          aria-label="Assistente de ajuda da Formattio"
          className="fixed bottom-5 right-5 z-50 flex h-[min(70vh,560px)] w-[min(92vw,380px)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl animate-in-fast"
        >
          {/* Cabeçalho */}
          <div className="flex items-center gap-3 border-b border-border bg-primary/5 px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Sparkles className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Assistente Formattio</p>
              <p className="text-xs text-muted-foreground">Tira dúvidas sobre o uso da plataforma</p>
            </div>
            <button
              type="button"
              onClick={() => setAberto(false)}
              aria-label="Fechar o assistente"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <X className="h-4.5 w-4.5" aria-hidden />
            </button>
          </div>

          {/* Mensagens */}
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {/* Saudação do especialista */}
            <BolhaAssistente>
              <p>
                Olá! Sou o assistente de ajuda da Formattio. Explico <strong>como usar a plataforma</strong> com
                base no manual — pergunte à vontade.
              </p>
            </BolhaAssistente>

            {mensagens.length === 0 && (
              <div className="space-y-1.5">
                <p className="px-1 text-xs font-medium text-muted-foreground">Dúvidas frequentes</p>
                <div className="flex flex-col gap-1.5">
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
                <BolhaAssistente key={m.id}>
                  {m.titulo && <p className="mb-1 font-semibold text-foreground">{m.titulo}</p>}
                  <p className="whitespace-pre-line text-foreground/90">{m.texto}</p>

                  {m.deepLink && (
                    <Link
                      href={m.deepLink}
                      onClick={() => setAberto(false)}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary transition hover:bg-primary/10"
                    >
                      Abrir no app <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  )}

                  {m.sugestoes && m.sugestoes.length > 0 && (
                    <div className="mt-2.5 space-y-1.5">
                      <p className="text-xs font-medium text-muted-foreground">
                        {m.casou ? "Veja também" : "Talvez você queira"}
                      </p>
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

                  {!m.casou && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <Link
                        href="/ajuda"
                        onClick={() => setAberto(false)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline underline-offset-4"
                      >
                        <BookOpen className="h-3.5 w-3.5" aria-hidden /> Abrir o manual
                      </Link>
                      <a
                        href="mailto:contato@formattio.com.br?subject=Ajuda%20Formattio"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline underline-offset-4"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden /> Falar com o suporte
                      </a>
                    </div>
                  )}

                  {m.casou && m.logId && (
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
                </BolhaAssistente>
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

          {/* Entrada */}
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
      )}
    </>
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
