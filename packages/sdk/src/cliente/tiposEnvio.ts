// API 1.57: os tipos de `conteudo` que `mensagens.enviar` aceita. O que cada conexão faz está em `Whatsapp.recursos`.
import type { FormasConteudo } from "./tiposConteudo";
import type { ConteudoExtra } from "./tiposMensagens";

/** Nomes de `Whatsapp.recursos`. Podem surgir novos. */
export type RecursoConexao =
  | "album"
  | "encaminhar"
  | "editar"
  | "apagar"
  | "localizacao"
  | "pedido_localizacao"
  | "enquete"
  | "evento"
  | "figurinha"
  | "video_redondo"
  | "visualizacao_unica"
  | "gif"
  | "mencoes"
  | "reacao"
  | "voto"
  | "resposta_evento"
  | "fixacao"
  | (string & {});

/** O que muda no texto ou na mídia comum. Não vale com `album`, `cartaoContatoId` nem `encaminharId`. */
export interface MarcasEnvio {
  /** A mídia (exatamente 1, MP4 ou `.gif`) toca sozinha e em repetição. O `.gif`, de até 10 MB e 30 s, vira MP4. */
  gif?: true;
  /**
   * Ids de contatos avisados pelo nome, só em grupo e só de quem participa dele. Cada um tem de aparecer em `texto` como
   * `@[<contatoId>]`. Exige `contatos:ler`.
   */
  mencoes?: number[];
}

/** Texto, uma mídia, álbum, cartão ou encaminhamento: `conteudo` sem `tipo`. */
export interface ConteudoComum extends ConteudoExtra {
  tipo?: undefined;
  texto?: string | null;
  parametros?: Record<string, string | number> | null;
  /** No máximo 1 mídia. */
  midiaIds?: number[] | null;
  /** 1.25: a mídia (exatamente 1, `audio/*`; prefira OGG/Opus) sai como mensagem de voz. Senão → 400. */
  voz?: boolean;
  /** 1.25, só com `voz`: texto do áudio, gravado como transcrição na conversa do ticket (até 4096). */
  transcricao?: string | null;
  /** 1.57. */
  marcas?: MarcasEnvio;
}

/** Responde citando esta mensagem. Só com destino `{ conversaId }`, e a mensagem tem de ser da mesma conversa. */
type Citavel = Pick<ConteudoExtra, "citadaId">;

/** 1.57: `conteudo` com `tipo`. Conexão que não o tem em `recursos` → 422 `ERR_CANAL_NAO_SUPORTADO`. */
export type ConteudoTipado =
  /** `nome` até 100 caracteres e `endereco` até 300. */
  | ({ tipo: "localizacao" } & Omit<FormasConteudo["localizacao"], "precisaoMetros"> & Citavel)
  /**
   * Pede a localização da pessoa, com um botão. `texto` até 1024 caracteres. No WhatsApp por QR Code saem duas mensagens, o texto e o
   * pedido: a resposta traz `itens` com as duas. O que a pessoa manda chega como `localizacao` ou `localizacao_ao_vivo`, sempre
   * citando o pedido.
   */
  | { tipo: "pedido_localizacao"; texto: string; parametros?: Record<string, string | number> | null }
  /** De 2 a 12 opções diferentes, de até 100 caracteres. Sem `maximoEscolhas`, a pessoa marca quantas quiser. */
  | ({ tipo: "enquete"; pergunta: string; opcoes: { texto: string }[]; maximoEscolhas?: number | null } & Citavel)
  /** `inicioEm` no futuro, em ISO 8601 com fuso. `latitude` e `longitude` do local vão juntas. */
  | ({
      tipo: "evento";
      nome: string;
      descricao?: string;
      inicioEm: string;
      fimEm?: string;
      local?: { nome: string; endereco?: string; latitude?: number; longitude?: number };
      aceitaAcompanhantes?: boolean;
    } & Citavel)
  /** Exatamente 1 mídia: WebP (até 100 KB; animada, 500 KB), JPG ou PNG, que viram figurinha de 512 × 512. */
  | ({ tipo: "figurinha"; midiaIds: [number] } & Citavel)
  /** Exatamente 1 vídeo MP4. */
  | ({ tipo: "video_redondo"; midiaIds: [number] } & Citavel)
  /** Exatamente 1 imagem JPG ou PNG, vídeo MP4 ou áudio. `texto` é a legenda; `voz` faz do áudio uma mensagem de voz. */
  | ({
      tipo: "visualizacao_unica";
      midiaIds: [number];
      texto?: string | null;
      parametros?: Record<string, string | number> | null;
      voz?: boolean;
    } & Citavel);

/** Os campos do conteúdo comum que o tipo não tem ficam declarados como ausentes: ler `conteudo.texto` continua compilando. */
type SoOsDele<T> = T extends unknown ? T & { [K in Exclude<keyof ConteudoComum, keyof T>]?: undefined } : never;

export type ConteudoParaEnviar = ConteudoComum | SoOsDele<ConteudoTipado>;
