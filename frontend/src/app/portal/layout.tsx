import type { Metadata } from "next";
import { getPortalSession } from "@/lib/portal-auth";
import { getPublicBranding } from "@/lib/public-branding";
import { getThemeInlineCss } from "@/lib/themes";
import { getAvisoCobranca } from "@/lib/aviso-cobranca";
import AvisoCobrancaBanner from "@/components/cobranca/AvisoCobrancaBanner";

// Manifest por porta: no iPhone, "Adicionar à Tela de Início" salva o `start_url`
// do manifest da página atual. O manifest global (`/site.webmanifest`) aponta
// para "/", o que faria o atalho abrir a home da plataforma, não o portal. Aqui
// escolhemos o manifest da porta pela sessão do portal — cobre o dashboard, que
// é onde o guia de instalação aparece. As landings de cada porta reforçam o seu
// próprio manifest no metadata da página (mais específico que o do layout).
export async function generateMetadata(): Promise<Metadata> {
  const session = await getPortalSession();
  const manifest =
    session?.audiencia === "vocacional"
      ? "/portal-vocacional.webmanifest"
      : "/portal-formando.webmanifest";
  return { manifest };
}

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  // Em rotas autenticadas (dashboard) o cookie de sessão dá a org → tema do tenant correto.
  // Em rotas anônimas (landing, ativar/recuperar) não há sessão → DEFAULT_ORG_ID.
  const session = await getPortalSession();
  const branding = await getPublicBranding(session?.organizacaoId);
  const themeCss = getThemeInlineCss(branding.temaCor);
  // Formando/vocacionado não gerencia plano — canal "portal" só traz o aviso de
  // fim de teste, e o banner fica sem CTA (sem link de gestão).
  const aviso = session?.organizacaoId ? await getAvisoCobranca(session.organizacaoId, "portal") : null;
  return (
    <>
      {themeCss && <style dangerouslySetInnerHTML={{ __html: themeCss }} />}
      {aviso && <AvisoCobrancaBanner aviso={aviso} />}
      {children}
    </>
  );
}
