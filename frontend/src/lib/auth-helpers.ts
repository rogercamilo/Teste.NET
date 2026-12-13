export type SessionUser = {
  id?: string;
  name?: string | null;
  email?: string;
  role?: string;
  organizacaoId?: string;
  grupoFormacaoId?: string | null;
  primeiroAcesso?: boolean;
  mfaEnabled?: boolean;
};

export { isGestao, isAdminOrAbove, podeElaborarConteudo, isPerfilGestaoElevado, podeGerenciarGestao, mfaObrigatorio } from "@/types";
