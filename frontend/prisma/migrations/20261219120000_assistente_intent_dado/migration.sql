-- Mira IA: discrimina artigos do manual × intenções de dado (resposta computada).
ALTER TABLE "AssistenteArtigo" ADD COLUMN "tipo" TEXT NOT NULL DEFAULT 'artigo';
ALTER TABLE "AssistenteArtigo" ADD COLUMN "intentId" TEXT;
