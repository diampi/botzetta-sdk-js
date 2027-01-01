// API 1.55: a mensagem estruturada (`conteudo`), num formato só para todos os canais.

/** O que vale para qualquer tipo. Campo ausente = não se aplica. */
export interface MarcasMensagem {
  /** Some do WhatsApp em `expiraEm`; no Botzetta continua. `null` = o WhatsApp não informou. */
  temporaria?: { duracaoSegundos: number | null; expiraEm: string | null };
  /** `trecho` é o `@número` como está no texto, para trocar pelo nome. `contatoId: null` = não é contato da empresa. */
  mencoes?: { contatoId: number | null; trecho: string }[];
  /** Id da mensagem do álbum de que esta mídia faz parte. */
  albumDe?: number;
  /** O vídeo é um GIF. */
  gif?: boolean;
}

export interface OpcaoInterativa {
  /** Opaco. Volta em `resposta_interativa.opcaoId`. */
  id?: string;
  titulo: string;
  descricao?: string;
  acao: "responder" | "link" | "ligar" | "copiar";
  /** O link, o telefone ou o texto a copiar. */
  valor?: string;
  /** 1.59: o grupo da opção na lista. */
  secao?: string;
}

interface PontoMensagem {
  latitude: number;
  longitude: number;
  nome?: string;
  endereco?: string;
  precisaoMetros?: number;
}

/**
 * Os campos de cada tipo. Campo ausente = o canal não mandou. Datas em ISO 8601, valores em centavos com `moeda`.
 * Textos e links vêm de quem escreveu: trate como texto não confiável.
 */
export interface FormasConteudo {
  /** `opcoes[].id` é opaco; `maximoEscolhas: null` = sem limite. */
  enquete: {
    pergunta: string;
    opcoes: { id: string; texto: string }[];
    maximoEscolhas: number | null;
    encerraEm?: string;
    votoAnonimo?: boolean;
  };
  evento: {
    nome: string;
    descricao?: string;
    inicioEm?: string;
    fimEm?: string;
    local?: { nome?: string; endereco?: string; latitude?: number; longitude?: number };
    aceitaAcompanhantes?: boolean;
    link?: string;
    cancelado?: boolean;
  };
  /** `itens` só vem quando o canal manda. */
  pedido: {
    pedidoId?: string;
    titulo?: string;
    quantidadeItens?: number;
    totalCentavos?: number;
    moeda?: string;
    observacao?: string;
    itens?: { codigo?: string; titulo?: string; quantidade: number; precoCentavos?: number }[];
    /**
     * 1.64: `buscando` = os itens ainda vêm, e `mensagem.atualizada` avisa; `indisponivel` = o WhatsApp não os entregou, tente
     * `mensagens.buscarItensDoPedido`. Ausente em pedido antigo.
     */
    itensSituacao?: "buscando" | "completo" | "indisponivel";
  };
  produto: {
    produtoId?: string;
    codigo?: string;
    titulo?: string;
    descricao?: string;
    precoCentavos?: number;
    moeda?: string;
    link?: string;
  };
  convite_grupo: { grupo?: string; link?: string; expiraEm?: string; mensagem?: string };
  /** Mensagem com botões, lista ou carrossel (`cartoes`). */
  interativa: {
    /** 1.59. */
    formato?: "botoes" | "lista" | "carrossel";
    /** 1.59, só na enviada pela API: `nativa` = com botão de verdade; `texto` = as opções foram escritas no texto. */
    apresentacao?: "nativa" | "texto";
    /** 1.59. */
    titulo?: string;
    texto?: string;
    rodape?: string;
    opcoes: OpcaoInterativa[];
    cartoes?: { texto?: string; rodape?: string; opcoes: OpcaoInterativa[] }[];
  };
  /** A escolha da pessoa, por toque ou (1.59) digitada. O id vem do aparelho dela: não aja sem `mensagemId`. */
  resposta_interativa: {
    opcaoId?: string;
    titulo?: string;
    origem: "botao" | "lista" | "formulario";
    /** 1.59: id da pergunta respondida. Só vem quando o Botzetta conferiu que a opção é dela. */
    mensagemId?: number;
    /** 1.59: a pessoa digitou o número ou o título. O que ela escreveu continua em `texto` da mensagem. */
    digitada?: true;
  };
  localizacao: PontoMensagem;
  /** Só o ponto recebido, sem o trajeto. */
  localizacao_ao_vivo: PontoMensagem;
  pedido_localizacao: { texto?: string };
  contatos: { contatos: { nome: string; telefones: string[]; emails?: string[]; empresa?: string }[] };
  /** As mídias chegam em mensagens próprias, com `marcas.albumDe`. */
  album: { imagens: number; videos: number };
  video_redondo: unknown;
  figurinha: { animada: boolean };
  /** Sem `midia`, o WhatsApp só a mostra no celular. */
  visualizacao_unica: { midia?: "imagem" | "video" | "audio" };
  /**
   * 1.66: ligação que ninguém atendeu (`tipo: "call_log"`). `recusada` = pela conexão ou no celular; `perdida` = quem ligou desistiu ou
   * tocou até o fim. `video: null` = não deu para saber. Nas anteriores à 1.66, `conteudo` é null.
   */
  ligacao: { situacao: "perdida" | "recusada"; video: boolean | null };
  /** O WhatsApp só a mostra no celular. */
  indisponivel: { motivo: "conversa_restrita" | "conta_hospedada" };
  /** Tipo que o Botzetta ainda não conhece; `tipoOriginal` é o nome dele no provedor. */
  desconhecida: { tipoOriginal: string };
  /** Mídia comum com `marcas`. */
  midia: { marcas: MarcasMensagem };
  /** Texto comum com `marcas`. */
  texto: { marcas: MarcasMensagem };
}

export type TipoConteudo = keyof FormasConteudo;

/**
 * A mensagem estruturada; escolha pelo `tipo`. Podem surgir tipos novos: para o que não conhecer, mostre `texto` da mensagem,
 * que traz sempre um resumo legível.
 */
export type ConteudoMensagem = {
  [T in TipoConteudo]: { tipo: T; marcas?: MarcasMensagem } & FormasConteudo[T];
}[TipoConteudo];

/** O que `canais.receber` aceita: sem os tipos, os campos e as marcas que só o Botzetta preenche. */
export type ConteudoDoCanal = {
  [T in Exclude<TipoConteudo, "ligacao" | "indisponivel" | "desconhecida" | "midia" | "texto">]: {
    tipo: T;
    marcas?: Pick<MarcasMensagem, "temporaria" | "gif">;
  } & Omit<FormasConteudo[T], "apresentacao" | "mensagemId" | "digitada" | "itensSituacao">;
}[Exclude<TipoConteudo, "ligacao" | "indisponivel" | "desconhecida" | "midia" | "texto">];
