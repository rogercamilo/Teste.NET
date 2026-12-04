import { getAuthSession } from "@/lib/request-context";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { toComentario, toFormando } from "@/lib/converters";
import ComentariosClient from "./ComentariosClient";

export default async function ComentariosPage() {
  const session = await getAuthSession();
  if (!session?.user) redirect("/login");

  const user = session.user as { role?: string; organizacaoId?: string; grupoFormacaoId?: string | null };
  if (!user.organizacaoId) redirect("/login");

  const comentariosWhere: Record<string, unknown> = { organizacaoId: user.organizacaoId };
  const formandosWhere: Record<string, unknown> = { organizacaoId: user.organizacaoId, deletedAt: null };

  if (user.role === "formador_comunitario" && user.grupoFormacaoId) {
    comentariosWhere.formando = { grupoFormacaoId: user.grupoFormacaoId };
    formandosWhere.grupoFormacaoId = user.grupoFormacaoId;
  }

  const [comentariosRaw, formandosRaw] = await Promise.all([
    prisma.comentarioFormando.findMany({
      where: comentariosWhere,
      orderBy: { criadoEm: "desc" },
    }),
    prisma.formando.findMany({
      where: formandosWhere,
      include: { progressoEtapas: true },
      orderBy: { nome: "asc" },
    }),
  ]);

  return (
    <ComentariosClient
      initialComentarios={comentariosRaw.map(toComentario)}
      initialFormandos={formandosRaw.map(toFormando)}
    />
  );
}
