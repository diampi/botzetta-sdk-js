// Tipos dos campos personalizados e dos grupos (definições), API 1.6 + 1.20.

/** 1.20: os 12 tipos de campo da tela. */
export type TipoCampoPersonalizado =
  | "texto" | "numero" | "data" | "booleano" | "lista" | "email" | "telefone" | "url" | "cpf" | "cnpj" | "cep" | "moeda";

export interface CampoPersonalizado {
  id: number;
  /** 1.20 */
  entidade: "pessoa" | "oportunidade";
  /** Identificador (único na entidade, não muda depois de criado). */
  nome: string;
  rotulo: string;
  tipo: string;
  obrigatorio: boolean;
  opcoes: unknown[] | null;
  /** 1.20: grupo (seção da ficha); null = sem grupo. */
  grupoId: number | null;
  /** 1.20 */
  ordem: number;
  /** 1.20 */
  exibirNaGrade: boolean;
  /** 1.20 */
  valorPadrao: string | null;
  /** 1.20 */
  ativo: boolean;
}

/** 1.20: filtro de `camposPersonalizados.listar` e `camposPersonalizados.grupos.listar`. */
export interface ListarCamposPersonalizadosParams {
  /**
   * `"oportunidade"` é obsoleto desde a API 1.38: ainda é aceito, mas os campos da oportunidade são do app CRM
   * e o valor sai na `/v2`. Use `"pessoa"`.
   */
  entidade: "pessoa" | "oportunidade";
  /** true (padrão): só os ativos; false: só os inativos. */
  ativo?: boolean;
}

/**
 * 1.20, pessoas:escrever: `camposPersonalizados.criar` (só campos de pessoa). `nome`: letras minúsculas sem
 * acento, números, - e _; único na entidade. `lista` exige ao menos uma opção.
 */
export interface CriarCampoPersonalizado {
  entidade?: "pessoa";
  nome: string;
  rotulo: string;
  tipo: TipoCampoPersonalizado;
  grupoId?: number | null;
  obrigatorio?: boolean;
  opcoes?: string[];
  ordem?: number;
  exibirNaGrade?: boolean;
  valorPadrao?: string | null;
}
/** 1.20, pessoas:escrever: `camposPersonalizados.atualizar` (ao menos um campo). `nome` e `entidade` não mudam. */
export type DadosCampoPersonalizado = Partial<Omit<CriarCampoPersonalizado, "entidade" | "nome">> & { ativo?: boolean };

/** 1.20: grupo de campos personalizados (seção da ficha). */
export interface GrupoCampoPersonalizado {
  id: number;
  entidade: "pessoa" | "oportunidade";
  nome: string;
  descricao: string | null;
  cor: string | null;
  icone: string | null;
  ordem: number;
  expandidoPadrao: boolean;
  ativo: boolean;
}
/** 1.20, pessoas:escrever: `camposPersonalizados.grupos.criar` (só grupos de pessoa). Nome único na entidade. */
export interface CriarGrupoCampoPersonalizado {
  entidade?: "pessoa";
  nome: string;
  descricao?: string | null;
  /** `#RGB`, `#RRGGBB` ou `#RRGGBBAA` (como a tela). */
  cor?: string | null;
  icone?: string | null;
  ordem?: number;
  expandidoPadrao?: boolean;
}
/** 1.20, pessoas:escrever: `camposPersonalizados.grupos.atualizar` (ao menos um campo). */
export type DadosGrupoCampoPersonalizado = Partial<Omit<CriarGrupoCampoPersonalizado, "entidade">> & { ativo?: boolean };
