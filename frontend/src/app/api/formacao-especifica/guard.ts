import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import type { SessionUser } from "@/lib/auth-helpers";
import { hasFormacaoEspecificaAccess, temPermissao, type PerfilUsuario } from "@/types";

export interface FormacaoEspecificaAccess {
  user: SessionUser;
  organizacaoId: string;
}

/**
 * Valida acesso ao módulo Formação Específica: autenticado + org com o módulo
 * habilitado (`formacaoEspecificaHabilitado`, flag próprio controlado em
 * Configurações) + papel mínimo. Diferente do vocacional, NÃO há acesso canônico
 * por tipo de org. Retorna { error } em caso de bloqueio, ou { access } se ok.
 */
export async function requireFormacaoEspecificaAccess(opts: {
  minPapel: PerfilUsuario;
}): Promise<{ error: NextResponse } | { access: FormacaoEspecificaAccess }> {
  const session = await auth();
  const user = session?.user as SessionUser | undefined;
  if (!user?.organizacaoId || !user.id) {
    return { error: NextResponse.json({ error: "Não autenticado" }, { status: 401 }) };
  }

  if (!temPermissao(user.role, opts.minPapel)) {
    return { error: NextResponse.json({ error: "Sem permissão" }, { status: 403 }) };
  }

  const org = await prisma.organizacao.findUnique({
    where: { id: user.organizacaoId },
    select: { formacaoEspecificaHabilitado: true },
  });
  if (!hasFormacaoEspecificaAccess(org?.formacaoEspecificaHabilitado)) {
    return { error: NextResponse.json({ error: "Módulo Formação Específica indisponível para esta organização" }, { status: 403 }) };
  }

  return { access: { user, organizacaoId: user.organizacaoId } };
}
