// API 1.56: o que as pessoas fazem com uma mensagem. Não cria mensagem nova.

export type RespostaEvento = "vou" | "nao_vou" | "talvez";

/** O estado atual: cada pessoa conta uma vez, com a última escolha. `deMim` = a empresa está entre elas. */
export interface InteracoesMensagem {
  reacoes: { emoji: string; total: number; deMim: boolean }[];
  /** `null` = ninguém votou. `opcaoId` é o de `conteudo.opcoes`; `outra` = opção acrescentada depois à enquete. */
  votos: { votantes: number; opcoes: { opcaoId: string; total: number; deMim: boolean }[] } | null;
  /** `null` = ninguém respondeu ao evento. */
  respostas: { vou: number; naoVou: number; talvez: number } | null;
  /** `ate: null` = até desafixarem. */
  fixada: { em: string; ate: string | null } | null;
}

/** Quem reagiu, votou ou respondeu. `contatoId: null` com `deMim` = a empresa. */
export type InteracaoDeMensagem = { contatoId: number | null; deMim: boolean; em: string } & (
  | { tipo: "reacao"; emoji: string }
  | { tipo: "voto"; opcoes: string[] }
  | { tipo: "resposta_evento"; resposta: RespostaEvento; acompanhantes: number }
);
