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
  /** 1.64: a mensagem não é um pedido recebido. */
  | "nao_e_pedido"
  /** 1.64: o WhatsApp não mandou, ou o Botzetta não guardou, o que é preciso para buscar os itens. */
  | "sem_dados_do_pedido"
  /** 1.65: conversa de grupo não se bloqueia. */
  | "grupo"
  /** 1.65: a conexão da conversa foi removida. */
  | "conexao_removida"
  /** 1.65: o WhatsApp não diz quem é o cliente (falta o par de telefone e id interno). */
  | "sem_identificacao"
  | (string & {});

/** Quem reagiu, votou ou respondeu. `contatoId: null` com `deMim` = a empresa. */
export type InteracaoDeMensagem = { contatoId: number | null; deMim: boolean; em: string } & (
  | { tipo: "reacao"; emoji: string }
  | { tipo: "voto"; opcoes: string[] }
  | { tipo: "resposta_evento"; resposta: RespostaEvento; acompanhantes: number }
);
