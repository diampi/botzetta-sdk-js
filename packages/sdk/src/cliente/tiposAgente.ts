/**
 * 1.28 (RFC agente-api-publica, F1): extensão `x-agente` de uma operação da API pública e o catálogo do agente
 * (`GET /catalogo-agente`). Só app interno da Botzetta usa o catálogo.
 */

/** Fonte da conversa que preenche um parâmetro travado (o modelo não o vê). */
export type FonteVinculoAgente =
  | "sessao.pessoaId"
  | "sessao.ticketId"
  | "sessao.whatsappId"
  | "sessao.contatoId"
  | "sessao.contato.numero";

/** Conjunto da conversa de onde o modelo escolhe o valor (o motor recusa valor fora dele). */
export type ConjuntoRestritoAgente = "sessao.oportunidades" | "sessao.pessoas";

export interface XAgente {
  /** snake_case, até 48, único na origem. */
  nome: string;
  /** Texto para o modelo. */
  descricao: string;
  vinculo?: Record<string, FonteVinculoAgente>;
  restrito?: Record<string, ConjuntoRestritoAgente>;
  /** O que a resposta acrescenta à conversa (caminho na resposta). */
  sessao?: { "sessao.pessoaId"?: string; "sessao.oportunidades"?: string };
  /** A 1ª chamada só registra a pendência; executa quando o cliente confirma. */
  confirmar?: boolean;
  /** Caminhos da resposta devolvidos ao modelo (padrão `["id"]`). */
  campos?: string[];
  /** Catálogo sem dado pessoal: dispensa vínculo. */
  catalogo?: boolean;
  /** Leitura ligada por padrão ao criar agente. */
  sugerida?: boolean;
}

export type LocalParametroAgente = "caminho" | "consulta" | "corpo";

export interface OperacaoAgente {
  /** Nome da tool: núcleo = `x-agente.nome`; app = `<slug>__<nome>`. */
  nome: string;
  /** `"nucleo"` ou o slug do app interno. */
  origem: string;
  /** Major da API pública do app; null no núcleo. */
  versao: number | null;
  metodo: "GET" | "POST" | "PUT" | "PATCH";
  /** Relativo à base da origem (`/plataforma` ou `/plataforma/apps/<slug>`, com a versão no `X-API-Version`), com `{param}`. */
  caminho: string;
  escopos: string[];
  escrita: boolean;
  idempotencyKey: boolean;
  /** JSON Schema (objeto) da entrada da tool, já sem os parâmetros de vínculo. */
  entrada: Record<string, unknown>;
  /** Onde cada parâmetro da entrada vai na chamada. */
  parametros: Record<string, LocalParametroAgente>;
  agente: XAgente;
}

export interface CatalogoAgente {
  versaoApi: string;
  operacoes: OperacaoAgente[];
  /** Apps habilitados cuja especificação não pôde ser lida agora (as operações deles ficam de fora). */
  indisponiveis: string[];
}
