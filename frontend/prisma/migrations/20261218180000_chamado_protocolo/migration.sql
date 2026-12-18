-- Protocolo sequencial legível do chamado (#000123) + tipo de notificação de
-- resposta ao usuário. SERIAL cria a sequência, default e NOT NULL, e numera as
-- linhas existentes.

ALTER TABLE "ChamadoSuporte" ADD COLUMN "numero" SERIAL;
CREATE UNIQUE INDEX "ChamadoSuporte_numero_key" ON "ChamadoSuporte"("numero");

ALTER TYPE "TipoNotificacao" ADD VALUE IF NOT EXISTS 'chamado_respondido';
