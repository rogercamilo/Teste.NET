-- CreateEnum
CREATE TYPE "StatusInscricaoEspecifica" AS ENUM ('ativa', 'concluida', 'cancelada');

-- AlterEnum
ALTER TYPE "TipoGrupoFormacao" ADD VALUE 'especifica';

-- AlterTable
ALTER TABLE "Organizacao" ADD COLUMN     "formacaoEspecificaHabilitado" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "termoFormacaoEspecifica" TEXT NOT NULL DEFAULT 'Formação Específica';

-- AlterTable
ALTER TABLE "morada" ADD COLUMN     "categoriaEspecifica" TEXT;

-- CreateTable
CREATE TABLE "InscricaoFormacaoEspecifica" (
    "id" TEXT NOT NULL,
    "organizacaoId" TEXT NOT NULL,
    "estruturaId" TEXT NOT NULL,
    "formandoId" TEXT NOT NULL,
    "status" "StatusInscricaoEspecifica" NOT NULL DEFAULT 'ativa',
    "dataInscricao" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dataConclusao" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InscricaoFormacaoEspecifica_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InscricaoFormacaoEspecifica_organizacaoId_idx" ON "InscricaoFormacaoEspecifica"("organizacaoId");

-- CreateIndex
CREATE INDEX "InscricaoFormacaoEspecifica_estruturaId_idx" ON "InscricaoFormacaoEspecifica"("estruturaId");

-- CreateIndex
CREATE INDEX "InscricaoFormacaoEspecifica_organizacaoId_status_idx" ON "InscricaoFormacaoEspecifica"("organizacaoId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "InscricaoFormacaoEspecifica_estruturaId_formandoId_key" ON "InscricaoFormacaoEspecifica"("estruturaId", "formandoId");

-- AddForeignKey
ALTER TABLE "InscricaoFormacaoEspecifica" ADD CONSTRAINT "InscricaoFormacaoEspecifica_organizacaoId_fkey" FOREIGN KEY ("organizacaoId") REFERENCES "Organizacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscricaoFormacaoEspecifica" ADD CONSTRAINT "InscricaoFormacaoEspecifica_estruturaId_fkey" FOREIGN KEY ("estruturaId") REFERENCES "morada"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InscricaoFormacaoEspecifica" ADD CONSTRAINT "InscricaoFormacaoEspecifica_formandoId_fkey" FOREIGN KEY ("formandoId") REFERENCES "Formando"("id") ON DELETE CASCADE ON UPDATE CASCADE;
