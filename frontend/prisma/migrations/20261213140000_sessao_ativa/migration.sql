-- CreateTable
CREATE TABLE "SessaoAtiva" (
    "id" TEXT NOT NULL,
    "organizacaoId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "label" TEXT,
    "ip" TEXT,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessaoAtiva_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SessaoAtiva_usuarioId_idx" ON "SessaoAtiva"("usuarioId");

-- CreateIndex
CREATE INDEX "SessaoAtiva_organizacaoId_usuarioId_idx" ON "SessaoAtiva"("organizacaoId", "usuarioId");

-- AddForeignKey
ALTER TABLE "SessaoAtiva" ADD CONSTRAINT "SessaoAtiva_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
