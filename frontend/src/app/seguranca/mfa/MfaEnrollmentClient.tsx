"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ShieldCheck,
  Smartphone,
  KeyRound,
  Copy,
  Check,
  Download,
  AlertCircle,
  LifeBuoy,
} from "lucide-react";

type Etapa = "intro" | "configurar" | "codigos";

export default function MfaEnrollmentClient({
  email,
  destino,
}: {
  email: string;
  destino: string;
}) {
  const { update } = useSession();

  const [etapa, setEtapa] = useState<Etapa>("intro");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [secret, setSecret] = useState<string>("");
  const [codigo, setCodigo] = useState("");
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [copiado, setCopiado] = useState(false);
  const [guardou, setGuardou] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function iniciarConfiguracao() {
    setLoading(true);
    setErro(null);
    try {
      const res = await fetch("/api/auth/mfa/setup", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.error ?? "Não foi possível iniciar a configuração. Tente novamente.");
        return;
      }
      setQrDataUrl(data.qrDataUrl);
      setSecret(data.secret);
      setEtapa("configurar");
    } catch {
      setErro("Falha de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  async function ativar(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErro(null);
    try {
      const res = await fetch("/api/auth/mfa/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ totp: codigo }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.error ?? "Código inválido. Confira o aplicativo e tente de novo.");
        return;
      }
      setRecoveryCodes(data.recoveryCodes ?? []);
      setEtapa("codigos");
    } catch {
      setErro("Falha de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  function copiarCodigos() {
    navigator.clipboard?.writeText(recoveryCodes.join("\n")).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    });
  }

  function baixarCodigos() {
    const conteudo =
      `Códigos de recuperação — Formattio\nConta: ${email}\n\n` +
      recoveryCodes.join("\n") +
      `\n\nGuarde em local seguro. Cada código funciona uma única vez.\n`;
    const blob = new Blob([conteudo], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "formattio-codigos-recuperacao.txt";
    a.click();
    URL.revokeObjectURL(url);
    setGuardou(true);
  }

  async function concluir() {
    setLoading(true);
    // Força o refresh do token: update() SEM argumento no NextAuth v5 só refaz o
    // fetch da sessão — NÃO dispara o branch trigger==="update" do jwt que relê o
    // banco. Passar um objeto força o POST e o re-read (mfaEnabled→true). Depois,
    // navegação REAL (o proxy relê o cookie novo e libera o destino).
    await update({ mfaJustEnabled: true });
    window.location.assign(destino);
  }

  return (
    <div className="w-full max-w-md">
      <div className="rounded-2xl border border-border bg-card shadow-sm p-6 sm:p-8">
        {/* Cabeçalho */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 mb-3">
            <ShieldCheck className="h-6 w-6 text-primary" />
          </div>
          <h1 className="text-xl font-bold text-foreground">Proteja seu acesso</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Seu perfil tem acesso a dados sensíveis. Para a segurança da comunidade,
            ative a verificação em duas etapas antes de continuar.
          </p>
        </div>

        {erro && (
          <div className="flex items-start gap-2 p-3 mb-4 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{erro}</span>
          </div>
        )}

        {/* ── Etapa 1: introdução ─────────────────────────────────────────── */}
        {etapa === "intro" && (
          <div className="space-y-5">
            <ol className="space-y-4">
              <PassoItem icone={<Smartphone className="h-5 w-5" />} n={1} titulo="Instale um aplicativo autenticador">
                No celular, baixe o <strong>Google Authenticator</strong> ou o{" "}
                <strong>Microsoft Authenticator</strong> (gratuitos).
              </PassoItem>
              <PassoItem icone={<KeyRound className="h-5 w-5" />} n={2} titulo="Leia o código na próxima tela">
                O aplicativo passará a gerar um código de 6 dígitos que muda a cada 30 segundos.
              </PassoItem>
              <PassoItem icone={<LifeBuoy className="h-5 w-5" />} n={3} titulo="Guarde os códigos de recuperação">
                Eles destravam seu acesso caso você perca o celular. Depois disso, não pediremos
                o código em todo login — só em aparelhos novos.
              </PassoItem>
            </ol>
            <Button className="w-full h-11" onClick={iniciarConfiguracao} disabled={loading}>
              {loading ? "Aguarde..." : "Começar"}
            </Button>
          </div>
        )}

        {/* ── Etapa 2: QR + verificação ───────────────────────────────────── */}
        {etapa === "configurar" && (
          <form onSubmit={ativar} className="space-y-5">
            <div className="flex flex-col items-center">
              {qrDataUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt="QR Code para o aplicativo autenticador"
                  className="w-44 h-44 rounded-lg border border-border bg-white p-1"
                />
              )}
              <p className="text-xs text-muted-foreground mt-3 text-center">
                Não consegue ler o QR? Digite esta chave no aplicativo:
              </p>
              <code className="mt-1 text-xs font-mono bg-muted px-2 py-1 rounded break-all text-center">
                {secret}
              </code>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="codigo" className="text-sm font-medium">
                Digite o código de 6 dígitos do aplicativo
              </Label>
              <Input
                id="codigo"
                inputMode="numeric"
                pattern="[0-9]{6}"
                placeholder="000000"
                className="h-12 text-center text-2xl tracking-[0.4em] font-mono"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))}
                maxLength={6}
                autoFocus
                autoComplete="one-time-code"
                required
              />
            </div>

            <Button type="submit" className="w-full h-11" disabled={loading || codigo.length !== 6}>
              {loading ? "Verificando..." : "Ativar e continuar"}
            </Button>
          </form>
        )}

        {/* ── Etapa 3: códigos de recuperação ─────────────────────────────── */}
        {etapa === "codigos" && (
          <div className="space-y-5">
            <div className="flex items-start gap-2 p-3 rounded-lg bg-warning/10 border border-warning/30 text-sm">
              <LifeBuoy className="h-4 w-4 shrink-0 mt-0.5 text-warning" />
              <span className="text-foreground">
                <strong>Guarde estes códigos agora.</strong> São sua única forma de entrar se
                perder o celular. Cada um funciona uma vez. Não mostraremos de novo.
              </span>
            </div>

            <ul className="grid grid-cols-2 gap-2">
              {recoveryCodes.map((c) => (
                <li
                  key={c}
                  className="font-mono text-sm text-center bg-muted rounded-md py-2 tracking-wider"
                >
                  {c}
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" className="h-10 gap-2" onClick={copiarCodigos}>
                {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiado ? "Copiado" : "Copiar"}
              </Button>
              <Button type="button" variant="outline" className="h-10 gap-2" onClick={baixarCodigos}>
                <Download className="h-4 w-4" />
                Baixar
              </Button>
            </div>

            <label className="flex items-start gap-2 text-sm text-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                checked={guardou}
                onChange={(e) => setGuardou(e.target.checked)}
              />
              <span>Guardei os códigos em um local seguro.</span>
            </label>

            <Button className="w-full h-11" onClick={concluir} disabled={loading || !guardou}>
              {loading ? "Entrando..." : "Concluir e acessar a plataforma"}
            </Button>
          </div>
        )}
      </div>

      <p className="text-center text-xs text-muted-foreground mt-4">
        {email}
      </p>
    </div>
  );
}

function PassoItem({
  icone,
  n,
  titulo,
  children,
}: {
  icone: React.ReactNode;
  n: number;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
        {icone}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">
          {n}. {titulo}
        </p>
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
    </li>
  );
}
