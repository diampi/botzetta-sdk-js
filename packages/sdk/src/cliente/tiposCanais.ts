import type { ConteudoDoCanal } from "./tiposConteudo";

// API 1.47: canal de conversa trazido por um app (só app interno, escopo canais:receber).

export type StatusConexaoCanal = "conectada" | "desconectada" | "conectando";

/** Conexão do canal do app nesta empresa. */
export interface ConexaoCanal {
  /** O mesmo id de `Whatsapp` e de `conexaoId` nas conversas. */
  id: number;
  nome: string;
  status: StatusConexaoCanal;
}

export interface MensagemDoCanal {
  /** Id da mensagem no provedor. Só precisa ser único dentro da conversa. */
  mensagemId: string;
  /** Id da conversa no provedor (conversa individual: o do contato). */
  conversa: { id: string };
  contato: { nome: string };
  /** Texto, ou a legenda da mídia. Obrigatório sem `midiaId`. */
  texto?: string;
  /** Mídia já enviada por este app em `midias.enviar`. */
  midiaId?: number;
  /** O áudio é mensagem de voz. */
  voz?: boolean;
  /** Id, no provedor, da mensagem respondida (recebida ou enviada). */
  citadaId?: string;
  /**
   * 1.55: mensagem estruturada. Sem `midiaId`, `texto` continua obrigatório: é o que lê quem não conhece o tipo.
   * `video_redondo`, `figurinha` e `visualizacao_unica` com `midia` só com `midiaId`. Até 64 KB.
   */
  conteudo?: ConteudoDoCanal;
  /** Data e hora ISO 8601 com fuso. */
  enviadaEm: string;
}

export interface SituacaoDoCanal {
  /** O `mensagemId` que o Botzetta mandou na Ação `canal-enviar`. */
  mensagemId: string;
  situacao: "entregue" | "lida" | "falhou";
}
