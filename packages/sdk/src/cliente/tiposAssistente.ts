/**
 * 1.69: catálogo do assistente (`GET /catalogo-assistente`), o que um app pode fazer em nome do usuário logado. Só app
 * interno da Botzetta usa; cada operação já vem filtrada pelos acessos daquele usuário.
 */
import type { LocalParametroAgente } from "./tiposAgente";

/** Extensão `x-assistente` de uma operação da API pública. */
export interface XAssistente {
  /** snake_case, até 48, único na origem. */
  nome: string;
  /** Texto para o modelo. */
  descricao: string;
  /** Texto para o usuário (cartão de confirmação). */
  rotulo: string;
  /** Rótulo de cada parâmetro, para o usuário; em escrita, todos os campos do corpo têm. */
  rotulos?: Record<string, string>;
  /** Caminhos da resposta que o assistente lê. */
  campos: string[];
}

export interface OperacaoAssistente extends XAssistente {
  /** `"nucleo"` ou o slug do app interno. */
  origem: string;
  /** Major da API pública do app; null no núcleo. */
  versao: number | null;
  metodo: "GET" | "POST" | "PUT" | "PATCH";
  /** Relativo à base da origem (`/plataforma` ou `/plataforma/apps/<slug>`, com a versão no `X-API-Version`), com `{param}`. */
  caminho: string;
  escopos: string[];
  /** Acesso do usuário que a operação exige (quem recebe o catálogo o tem). */
  acesso: string;
  escrita: boolean;
  idempotencyKey: boolean;
  rotulos: Record<string, string>;
  /** JSON Schema (objeto) da entrada. */
  entrada: Record<string, unknown>;
  /** Onde cada parâmetro da entrada vai na chamada. */
  parametros: Record<string, LocalParametroAgente>;
}

export interface CatalogoAssistente {
  versaoApi: string;
  /** Muda com o usuário: nunca reaproveite o de um para outro. */
  operacoes: OperacaoAssistente[];
  /** Apps habilitados cuja especificação não pôde ser lida agora (as operações deles ficam de fora). */
  indisponiveis: string[];
}
