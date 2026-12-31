import type { OpcaoInterativa } from "./cliente/tiposConteudo";

/** O que `textoDeReserva` lê de uma mensagem `interativa`, enviada ou recebida. */
export interface MensagemComOpcoes {
  titulo?: string | null;
  texto?: string | null;
  rodape?: string | null;
  opcoes?: Pick<OpcaoInterativa, "titulo" | "descricao" | "acao" | "valor" | "secao">[];
  cartoes?: Omit<MensagemComOpcoes, "cartoes">[];
}

/**
 * O texto que sai no lugar dos botões em quem não os mostra, e que fica em `texto` da mensagem: título, texto, uma linha por
 * opção e rodapé. Só `responder` tem número, que é o que a pessoa pode digitar; as outras ações mostram o `valor`.
 * É a mesma função que a API usa: serve para a prévia de uma tela. Não troca as variáveis (`{{nome}}`) nem põe a assinatura.
 */
export const textoDeReserva = (mensagem: MensagemComOpcoes): string => {
  let numero = 0;
  const parte = (m: Omit<MensagemComOpcoes, "cartoes">): (string | null | undefined)[] => {
    let secao: string | undefined;
    const linhas = (m.opcoes ?? []).flatMap(o => {
      const titulo = o.descricao ? `${o.titulo} - ${o.descricao}` : o.titulo;
      const linha = o.acao === "responder" ? `${++numero}. ${titulo}` : o.valor ? `${titulo}: ${o.valor}` : titulo;
      const nova = o.secao && o.secao !== secao ? [`${o.secao}:`] : [];
      secao = o.secao;
      return [...nova, linha];
    });
    return [m.titulo, m.texto, ...linhas, m.rodape];
  };
  return [...parte(mensagem), ...(mensagem.cartoes ?? []).flatMap(parte)].filter(Boolean).join("\n");
};
