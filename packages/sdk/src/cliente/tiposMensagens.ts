// API 1.48: busca, edição e leitura de mensagens, e o que uma mensagem pode levar além de texto e mídia.
import type { NivelTranscricao } from "./tiposAtendimento";

export interface HistoricoParams {
  cursor?: string;
  /** Padrão 50, máximo 200. */
  limite?: number;
}

/** 1.48: o que `conteudo` de `mensagens.enviar` aceita além de texto e mídia. */
export interface ConteudoExtra {
  /** Responde citando esta mensagem. Só com destino `{ conversaId }`, e a mensagem tem de ser da mesma conversa. */
  citadaId?: number | null;
  /** Manda o cartão deste contato (vCard), sozinho. Exige `contatos:ler`. */
  cartaoContatoId?: number | null;
  /** Encaminha esta mensagem (texto e mídia), sozinha. Exige `mensagens:ler`. Canal que não faz → 422 ERR_CANAL_NAO_SUPORTADO. */
  encaminharId?: number | null;
  /**
   * Junta de 2 a 10 imagens ou vídeos de `midiaIds` num álbum; `texto` é a legenda da primeira. Só com destino
   * `{ conversaId }`. Canal que não faz → 422 ERR_CANAL_NAO_SUPORTADO. A resposta traz `itens`: confira o que não saiu.
   */
  album?: boolean;
}

/** 1.48: resultado de uma mídia do álbum ou, desde 1.57, de uma das duas mensagens do pedido de localização. */
export interface ItemAlbum {
  /** `null` no pedido de localização, que não tem mídia. */
  midiaId: number | null;
  /** 1.57: id da mensagem no Botzetta. */
  mensagemId?: number | null;
  /** `null` = esta não saiu. Repetir a chamada com a mesma chave não a envia. */
  whatsappMensagemId: string | null;
}

/** 1.48: resumo da mensagem citada, da mesma conversa. */
export interface MensagemCitada {
  id: number;
  tipo: string;
  /** `null` na apagada, salvo com `incluirApagadas`. */
  texto: string | null;
  deMim: boolean;
  apagada: boolean;
}

/** `mensagens.pedirTranscricao`. */
export interface TranscricaoPedida {
  id: number;
  transcricao: string;
  /** De 0 a 1; `null` = sem indicador. */
  confianca: number | null;
  nivel: NivelTranscricao | null;
  /** O que baixou a confiança. */
  sinais: string[];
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
