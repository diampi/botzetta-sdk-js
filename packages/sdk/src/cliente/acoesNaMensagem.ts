import type { Chamadas } from "./conversas";
import type { AcaoNaMensagem, RespostaEvento } from "./tiposInteracoes";

/**
 * API 1.58, mensagens:enviar e conversas:ler: o que a empresa faz com uma mensagem que já existe, recebida ou enviada. Não cria
 * mensagem nem abre atendimento. Repetir o estado atual não envia de novo, e retirar o que não existe não é erro.
 *
 * Canal que não faz (veja `recursos` da conexão) → 422 ERR_CANAL_NAO_SUPORTADO. Mensagem que não aceita mais a ação → 422
 * ERR_ACAO_INDISPONIVEL, com o porquê em `NucleoErro.motivo`.
 */
export const criarAcoesNaMensagem = ({ escrever }: Pick<Chamadas, "escrever">) => {
  const fazer = (id: number, acao: string, corpo: object) => escrever<AcaoNaMensagem>("PUT", `/mensagens/${id}/${acao}`, corpo);
  const retirar = (id: number, acao: string) => escrever<void>("DELETE", `/mensagens/${id}/${acao}`);
  return {
    /** Exatamente um emoji. Substitui a reação anterior da empresa. Na Meta, só dentro das 24 h de resposta. */
    reagir: (id: number, emoji: string) => fazer(id, "reacao", { emoji }),
    retirarReacao: (id: number) => retirar(id, "reacao"),
    /** `opcoes`: os `id` de `conteudo.opcoes` da enquete, até `maximoEscolhas`. Substitui o voto anterior da empresa. */
    votar: (id: number, opcoes: string[]) => fazer(id, "voto", { opcoes }),
    retirarVoto: (id: number) => retirar(id, "voto"),
    /** Até 10 acompanhantes. Dá para trocar a resposta, não para retirá-la. */
    responderEvento: (id: number, resposta: RespostaEvento, o: { acompanhantes?: number } = {}) =>
      fazer(id, "resposta-evento", { resposta, ...o }),
    /** Fixa na conversa, para todos, por 1, 7 ou 30 dias. */
    fixar: (id: number, duracaoSegundos: 86400 | 604800 | 2592000) => fazer(id, "fixacao", { duracaoSegundos }),
    /** Desafixa também a que o cliente fixou. */
    desafixar: (id: number) => retirar(id, "fixacao"),
    /**
     * API 1.64, mensagens:ler: pede de novo os itens de um pedido. Responde logo; quando chegam, sai `mensagem.atualizada` com
     * `conteudo` em `campos`. Já completo → `completo`, sem nova consulta. 422 ERR_CONTA_NAO_BUSINESS: a conexão não é de conta
     * Business. 429: espere 1 minuto entre dois pedidos da mesma mensagem.
     */
    buscarItensDoPedido: (id: number) =>
      escrever<{ itensSituacao: "buscando" | "completo" }>("POST", `/mensagens/${id}/itens-do-pedido`)
  };
};
