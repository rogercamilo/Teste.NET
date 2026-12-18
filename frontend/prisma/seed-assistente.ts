/**
 * Seed da base de conhecimento do ASSISTENTE DE AJUDA (Fase 1, sem LLM).
 * Projeta o manual único (`src/lib/ajuda/conteudo.ts`) na tabela `AssistenteArtigo`.
 *
 * Idempotente: upsert por `slug` + poda de slugs removidos. Rode sempre que o
 * conteúdo do manual mudar.
 *
 * Uso (local):   DATABASE_URL=... npx tsx prisma/seed-assistente.ts
 * Uso (produção): via `railway run npx tsx prisma/seed-assistente.ts` (one-off).
 */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AJUDA_ARTIGOS,
  aplicarTokens,
  textoBuscavel,
  type AjudaTermos,
} from "../src/lib/ajuda/conteudo";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// Termos PADRÃO para o texto de busca (tokens expandidos). A exibição continua
// usando os tokens, substituídos pela terminologia real do tenant no cliente.
const TERMOS_PADRAO: AjudaTermos = {
  grupoFormacao: "Morada",
  formando: "Formando",
  formacaoEspecifica: "Formação Específica",
};

function montarCorpo(paragrafos: string[], passos?: string[]): string {
  const blocos = [...paragrafos];
  if (passos && passos.length) blocos.push(passos.map((p) => `• ${p}`).join("\n"));
  return blocos.join("\n\n");
}

async function main() {
  const slugs: string[] = [];

  for (let i = 0; i < AJUDA_ARTIGOS.length; i++) {
    const a = AJUDA_ARTIGOS[i];
    slugs.push(a.slug);

    const corpo = montarCorpo(a.paragrafos, a.passos);
    // Texto de busca: título + corpo + tags, com os tokens expandidos p/ os padrões.
    const busca = aplicarTokens(
      [textoBuscavel(a), ...(a.tags ?? [])].join(" "),
      TERMOS_PADRAO,
    );

    const dados = {
      secao: a.secao,
      titulo: a.titulo,
      corpo,
      busca,
      deepLink: a.deepLink ?? null,
      tags: a.tags ?? [],
      gatedModulo: a.gatedModulo ?? null,
      ordem: i,
      ativo: true,
    };

    await prisma.assistenteArtigo.upsert({
      where: { slug: a.slug },
      create: { slug: a.slug, ...dados },
      update: dados,
    });
  }

  // Poda artigos que saíram do manual.
  const removidos = await prisma.assistenteArtigo.deleteMany({
    where: { slug: { notIn: slugs } },
  });

  console.log(`✓ KB do assistente: ${slugs.length} artigos (upsert), ${removidos.count} removidos.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
