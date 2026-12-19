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
import { INTENTS_DADOS } from "../src/lib/assistente/intents-dados";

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
      tipo: "artigo",
      intentId: null,
      ordem: i,
      ativo: true,
    };

    await prisma.assistenteArtigo.upsert({
      where: { slug: a.slug },
      create: { slug: a.slug, ...dados },
      update: dados,
    });
  }

  // Intenções de dado (resposta COMPUTADA pelo gateway): linhas pesquisáveis
  // tipo "intent_dado". A busca sai dos exemplos+tags; o corpo não é renderizado.
  for (let j = 0; j < INTENTS_DADOS.length; j++) {
    const it = INTENTS_DADOS[j];
    const slug = `intent-${it.id}`;
    slugs.push(slug);
    const busca = aplicarTokens([it.titulo, ...it.exemplos, ...it.tags].join(" "), TERMOS_PADRAO);
    const dados = {
      secao: "Dados",
      titulo: it.titulo,
      corpo: it.titulo,
      busca,
      deepLink: null,
      tags: it.tags,
      gatedModulo: null,
      tipo: "intent_dado",
      intentId: it.id,
      ordem: 1000 + j,
      ativo: true,
    };
    await prisma.assistenteArtigo.upsert({
      where: { slug },
      create: { slug, ...dados },
      update: dados,
    });
  }

  // Poda linhas que saíram (artigos ou intents).
  const removidos = await prisma.assistenteArtigo.deleteMany({
    where: { slug: { notIn: slugs } },
  });

  console.log(`✓ KB do assistente: ${slugs.length} linhas (${AJUDA_ARTIGOS.length} artigos + ${INTENTS_DADOS.length} intents de dado), ${removidos.count} removidas.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
