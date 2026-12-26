// API 1.48: busca, edição e leitura de mensagens, e o que uma mensagem pode levar além de texto e mídia.
import type { HistoricoParams } from "./tipos";

/** 1.48: o que `conteudo` de `mensagens.enviar` aceita além de texto e mídia. */
export interface ConteudoExtra {
  /** Responde citando esta mensagem. Só com destino `{ conversaId }`, e a mensagem tem de ser da mesma conversa. */
  citadaId?: number | null;
  /** Manda o cartão deste contato (vCard), sozinho. Exige `contatos:ler`. */
  cartaoContatoId?: number | null;
  /** Encaminha esta mensagem (texto e mídia), sozinha. Exige `mensagens:ler`. Canal que não faz → 422 ERR_CANAL_NAO_SUPORTADO. */
  encaminharId?: number | null;
}

/** 1.48: localização enviada na conversa. */
export interface LocalizacaoMensagem {
  latitude: number;
  longitude: number;
  descricao: string | null;
}

export interface BuscarMensagensParams extends HistoricoParams {
  /** De 3 a 100 caracteres. Procura no texto e na transcrição, sem acento e sem caixa. */
  busca: string;
  /** Só a partir desta data (ISO 8601 com fuso). Padrão: os últimos 365 dias. */
  desde?: string;
  /** Padrão 50, máximo 500. */
  limite?: number;
}

/** Só os ids: o texto vem do histórico da conversa. */
export interface MensagemEncontrada {
  id: number;
  conversaId: number;
  criadoEm: string;
}

export interface HistoricoConversaParams extends HistoricoParams {
  /** Só app interno (parceiro e chave → 403): traz também as apagadas, com `apagada: true`. */
  incluirApagadas?: boolean;
}

/** `mensagens.editar`. */
export interface MensagemEditada {
  id: number;
  texto: string;
  editada: true;
}
