-- Assistente de ajuda (Fase 1, sem LLM): base de conhecimento global +
-- log de perguntas por tenant. Busca por FTS português + trigram.

-- CreateTable: base de conhecimento GLOBAL (sem organizacaoId)
CREATE TABLE "AssistenteArtigo" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "secao" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "corpo" TEXT NOT NULL,
    "busca" TEXT NOT NULL DEFAULT '',
    "deepLink" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "gatedModulo" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssistenteArtigo_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AssistenteArtigo_slug_key" ON "AssistenteArtigo"("slug");
CREATE INDEX "AssistenteArtigo_ativo_idx" ON "AssistenteArtigo"("ativo");

-- CreateTable: log de perguntas por TENANT (cascata na exclusão da org)
CREATE TABLE "AssistentePerguntaLog" (
    "id" TEXT NOT NULL,
    "organizacaoId" TEXT NOT NULL,
    "usuarioId" TEXT,
    "perguntaCrua" TEXT NOT NULL,
    "perguntaNormalizada" TEXT NOT NULL,
    "artigoSlug" TEXT,
    "score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "casou" BOOLEAN NOT NULL DEFAULT false,
    "avaliacao" INTEGER,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssistentePerguntaLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AssistentePerguntaLog_organizacaoId_criadoEm_idx" ON "AssistentePerguntaLog"("organizacaoId", "criadoEm");
CREATE INDEX "AssistentePerguntaLog_casou_criadoEm_idx" ON "AssistentePerguntaLog"("casou", "criadoEm");

ALTER TABLE "AssistentePerguntaLog" ADD CONSTRAINT "AssistentePerguntaLog_organizacaoId_fkey"
    FOREIGN KEY ("organizacaoId") REFERENCES "Organizacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Full-text search (português, sem acento). pg_trgm já existe (migração anterior);
-- unaccent precisa ser criada. A busca por expressão exige uma função IMUTÁVEL
-- (unaccent cru não é imutável e não poderia ir num índice de expressão).
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE OR REPLACE FUNCTION f_unaccent(text)
    RETURNS text
    LANGUAGE sql
    IMMUTABLE
    PARALLEL SAFE
    STRICT
AS $$ SELECT public.unaccent('public.unaccent', $1) $$;

-- Índice GIN sobre o tsvector do texto de busca (tokens já expandidos, sem acento).
CREATE INDEX "AssistenteArtigo_busca_fts_idx" ON "AssistenteArtigo"
    USING GIN (to_tsvector('portuguese', f_unaccent("busca")));

-- Índice trigram no texto de busca para tolerância a erro de digitação.
CREATE INDEX "AssistenteArtigo_busca_trgm_idx" ON "AssistenteArtigo" USING GIN ("busca" gin_trgm_ops);
