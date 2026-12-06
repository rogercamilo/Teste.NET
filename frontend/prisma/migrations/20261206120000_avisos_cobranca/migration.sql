-- AlterTable
ALTER TABLE "Organizacao" ADD COLUMN     "assinaturaIntervalo" TEXT,
ADD COLUMN     "assinaturaRenovaEm" TIMESTAMP(3),
ADD COLUMN     "pagamentoFalhouEm" TIMESTAMP(3);
