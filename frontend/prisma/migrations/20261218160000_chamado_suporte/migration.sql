-- Suporte: chamados abertos pelo usuário via Mira IA.

-- CreateEnum
CREATE TYPE "CategoriaChamado" AS ENUM ('bug', 'duvida', 'sugestao');
CREATE TYPE "StatusChamado" AS ENUM ('aberto', 'em_andamento', 'resolvido');

-- CreateTable
CREATE TABLE "ChamadoSuporte" (
    "id" TEXT NOT NULL,
    "organizacaoId" TEXT NOT NULL,
    "usuarioId" TEXT,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "categoria" "CategoriaChamado" NOT NULL DEFAULT 'duvida',
    "assunto" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "paginaOrigem" TEXT,
    "status" "StatusChamado" NOT NULL DEFAULT 'aberto',
    "respostaSuporte" TEXT,
    "respondidoEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChamadoSuporte_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ChamadoSuporte_organizacaoId_criadoEm_idx" ON "ChamadoSuporte"("organizacaoId", "criadoEm");
CREATE INDEX "ChamadoSuporte_status_criadoEm_idx" ON "ChamadoSuporte"("status", "criadoEm");

ALTER TABLE "ChamadoSuporte" ADD CONSTRAINT "ChamadoSuporte_organizacaoId_fkey"
    FOREIGN KEY ("organizacaoId") REFERENCES "Organizacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
