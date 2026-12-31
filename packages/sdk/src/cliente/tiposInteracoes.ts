// API 1.56: o que as pessoas fazem com uma mensagem. Não cria mensagem nova.

export type RespostaEvento = "vou" | "nao_vou" | "talvez";

/** O estado atual: cada pessoa conta uma vez, com a última escolha. `deMim` = a empresa está entre elas. */
export interface InteracoesMensagem {
  reacoes: { emoji: string; total: number; deMim: boolean }[];
  /** `null` = ninguém votou. `opcaoId` é o de `conteudo.opcoes`; `outra` = opção acrescentada depois à enquete. */
  votos: { votantes: number; opcoes: { opcaoId: string; total: number; deMim: boolean }[] } | null;
  /** `null` = ninguém respondeu ao evento. 1.58: `minha` é a da empresa. */
  respostas: { vou: number; naoVou: number; talvez: number; minha: RespostaEvento | null } | null;
  /** `ate: null` = até desafixarem. */
  fixada: { em: string; ate: string | null } | null;
}

/** 1.58: como a mensagem ficou depois da ação. `interacoes: null` = nada valendo, ou a ação saiu e ainda não foi gravada. */
export interface AcaoNaMensagem {
  mensagemId: number;
  interacoes: InteracoesMensagem | null;
}

/** 1.58: o `motivo` de `ERR_ACAO_INDISPONIVEL`. Podem surgir novos. */
export type MotivoAcaoIndisponivel =
  /** O WhatsApp não deixa responder a esta enquete ou evento pela API. */
  | "sem_segredo"
  | "enquete_encerrada"
  | "evento_cancelado"
  /** A mensagem não chegou a sair. */
  | "nao_enviada"
  /** Antiga demais para o canal: na Meta, reação só em mensagem de até 30 dias. */
  | "prazo"
  | (string & {});

/** Quem reagiu, votou ou respondeu. `contatoId: null` com `deMim` = a empresa. */
export type InteracaoDeMensagem = { contatoId: number | null; deMim: boolean; em: string } & (
  | { tipo: "reacao"; emoji: string }
  | { tipo: "voto"; opcoes: string[] }
  | { tipo: "resposta_evento"; resposta: RespostaEvento; acompanhantes: number }
);
