-- Capacidade de usuários contratada no plano PERSONALIZADO self-service.
-- null = PERSONALIZADO gerido pelo time (ilimitado) ou plano padrão.
ALTER TABLE "Organizacao" ADD COLUMN "usuariosContratados" INTEGER;
