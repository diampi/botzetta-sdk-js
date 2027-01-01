// API 1.57: os tipos de `conteudo` que `mensagens.enviar` aceita. O que cada conexão faz está em `Whatsapp.recursos`.
import type { FormasConteudo } from "./tiposConteudo";
import type { ConteudoExtra } from "./tiposMensagens";

/**
 * Nomes de `Whatsapp.recursos`. Podem surgir novos. 1.59: `botoes`, `botao_link`, `botao_ligar`, `botao_copiar` e `lista` querem
 * dizer "com botão de verdade"; sem eles, a mensagem `interativa` sai em texto, com as opções numeradas, e nunca é recusada.
 */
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
  | "botoes"
  | "botao_link"
  | "botao_ligar"
  | "botao_copiar"
  | "lista"
  /** 1.60: `conversas.grupo` e os dados de administração em `conversas.participantes`. */
  | "grupo"
  /** 1.61: `grupos.criar`. */
  | "grupo_criar"
  /** 1.61: `grupos.convite` e `grupos.pedidos`. */
  | "grupo_convite"
  /** 1.62: `grupos.editar`, `sair`, `removerParticipante`, `promover` e `rebaixar`. */
  | "grupo_administrar"
  /** 1.64: os itens do pedido, e `mensagens.buscarItensDoPedido`. Só em conta Business. */
  | "pedido_itens"
  /** 1.65: `conversas.bloquear` e `desbloquear`. Também em conta comum. */
  | "bloquear"
  /** 1.66: `whatsapps.alterar` com `recusarLigacoes`. */
  | "recusar_ligacao"
  /** 1.67: `whatsapps.criarLinkChamada` e `chamada` no evento. */
  | "link_chamada"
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

/** 1.59: a pessoa responde tocando, ou digitando o número ou o título. `titulo` até 20 caracteres; na lista, 24. */
export interface OpcaoDeResposta {
  /** De 1 a 200 caracteres, diferente em cada opção. Volta em `resposta_interativa.opcaoId`, e a pessoa pode vê-lo. */
  id: string;
  titulo: string;
  acao: "responder";
}

/** 1.59: `titulo` até 20 caracteres. */
export interface OpcaoDeAcao {
  id?: string;
  titulo: string;
  acao: "link" | "ligar" | "copiar";
  /** `link`: endereço `https`. `ligar`: telefone com `+` e DDI. `copiar`: até 512 caracteres; nunca senha nem código de acesso. */
  valor: string;
}

interface PerguntaInterativa {
  tipo: "interativa";
  /** Até 60 caracteres. */
  titulo?: string;
  /** De 1 a 1024 caracteres, já com as variáveis e a assinatura. */
  texto: string;
  /** Até 60 caracteres. */
  rodape?: string;
  parametros?: Record<string, string | number> | null;
}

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
      /** 1.67: o convite ganha o botão de entrar na chamada, e o endereço volta em `conteudo.link`. Exige `link_chamada`. */
      chamada?: "voz" | "video";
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
    } & Citavel)
  /**
   * 1.59, só em conversa individual. De 1 a 10 `responder`, ou de 1 a 3 ações (no máximo 1 `copiar`), sem misturar.
   * `midiaIds`: 1 imagem (JPG, PNG ou WebP, até 5 MB) ou vídeo MP4 (até 16 MB) no alto. Onde não há botão, sai em texto:
   * veja `conteudo.apresentacao` na resposta.
   */
  | (PerguntaInterativa & { formato?: "botoes"; midiaIds?: [number]; opcoes: (OpcaoDeResposta | OpcaoDeAcao)[] } & Citavel)
  /** 1.59, só em conversa individual. De 1 a 10 linhas. `descricao` até 72 caracteres; `secao` até 24, em todas ou em nenhuma. */
  | (PerguntaInterativa & {
      formato: "lista";
      opcoes: (OpcaoDeResposta & { descricao?: string; secao?: string })[];
      /** O que se lê no botão que abre a lista, até 20 caracteres. Sem ele, "Ver opções". */
      botaoLista?: string;
    } & Citavel);

/** Os campos do conteúdo comum que o tipo não tem ficam declarados como ausentes: ler `conteudo.texto` continua compilando. */
type SoOsDele<T> = T extends unknown ? T & { [K in Exclude<keyof ConteudoComum, keyof T>]?: undefined } : never;

export type ConteudoParaEnviar = ConteudoComum | SoOsDele<ConteudoTipado>;
