// Mídias do núcleo (API 1.39 origem, 1.40 entidade, 1.41 listagem, 1.42 cópia e links). Parte de tipos.ts.

/**
 * Mídia do núcleo. `id` é a referência oficial (envio, exclusão, LGPD, checagem de empresa).
 * `url` é permanente: o app guarda `id` + cópia de url/nome/tipo/tamanho para exibir sem chamar o
 * núcleo, mas nunca usa a URL como referência.
 */
export interface Midia {
  id: number;
  nomeOriginal: string;
  tipoMime: string;
  tamanho: number;
  /** URL permanente. */
  url: string;
  /** @deprecated Sempre `null` (a URL não expira). Sai na próxima versão major. */
  urlExpiraEm: string | null;
  /** (API 1.39) Quem subiu a mídia, sem dado pessoal. Nunca muda. */
  origem: OrigemMidia;
  /** (API 1.40) Entidade a que a mídia está presa; `null` = mídia livre. */
  entidade: EntidadeMidia | null;
  /** (API 1.40) Quando a mídia foi gravada (ISO 8601). */
  criadoEm: string;
}

/**
 * (API 1.39) Quem subiu a mídia: `chave` (chave de integração, com `chaveId`), `app` (com o slug em `app`),
 * `conversa` (mídia de mensagem do WhatsApp) ou `nucleo` (outra tela do núcleo).
 */
export interface OrigemMidia {
  tipo: "chave" | "app" | "conversa" | "nucleo";
  chaveId: number | null;
  app: string | null;
}

/**
 * (API 1.40) Entidade dona da mídia. `dono` é `"nucleo"`, o slug do app ou `"chave:<id>"`, e sempre vem da
 * credencial de quem prendeu. Tipos do núcleo: `ticket`, `contato`, `usuario`, `respostaRapida`, `anuncio`, `conexao`.
 */
export interface EntidadeMidia {
  dono: string;
  tipo: string;
  id: number | null;
}

/** (API 1.40) Entidade do próprio app (ou da própria chave) para prender uma mídia. */
export interface EntidadeMidiaPropria {
  /** Começa com minúscula; até 50 letras, números, `_` ou `-` (ex.: `agendamento`). */
  tipo: string;
  id: number;
}

export interface EnviarMidia {
  conteudo: Blob | Uint8Array;
  nome: string;
  tipoMime: string;
  /** (API 1.40) Prende a mídia, já no envio, a uma entidade sua (o dono é você). */
  entidade?: EntidadeMidiaPropria;
  /** @deprecated Sem `entidade`, o id solto não prende a mídia a nada. Use `entidade`. */
  entidadeId?: number;
}

/**
 * (API 1.41) Origem na listagem: `conversa` (padrão, mídias das mensagens) ou `nucleo`, `app`, `chave` e
 * `todas` (qualquer mídia da empresa).
 */
export type OrigemListagemMidia = "conversa" | "nucleo" | "app" | "chave" | "todas";

/** (API 1.29) Tipo de arquivo nos filtros: `documento` é tudo que não é imagem, vídeo nem áudio. */
export type TipoMidiaFiltro = "imagem" | "video" | "audio" | "documento";

/**
 * Filtros de `midias.listar`. Sem `origem` (ou com `conversa`) valem `ticketId` e `pessoaId`; com as outras
 * origens valem `entidadeDono`, `entidade` (exige `entidadeDono`) e `entidadeId` (exige `entidade`). Filtro fora
 * do modo → 400. `tipo`, `criadoDe`/`criadoAte` e `busca` valem nos dois.
 */
export interface FiltrosMidias {
  /** (API 1.41) Padrão `conversa`. */
  origem?: OrigemListagemMidia;
  /** Só com origem `conversa`. Ticket de outra empresa → 404. */
  ticketId?: number;
  /** Só com origem `conversa`: conversas da pessoa. */
  pessoaId?: number;
  /** (API 1.41) `"nucleo"`, slug do app ou `"chave:<id>"`. Não vale com origem `conversa`. */
  entidadeDono?: string;
  /** (API 1.41) Tipo da entidade (do núcleo: `ticket`, `contato`, `usuario`, `respostaRapida`, `anuncio`, `conexao`). */
  entidade?: string;
  /** (API 1.41) Id da entidade. */
  entidadeId?: number;
  tipo?: TipoMidiaFiltro;
  /** (API 1.41) `AAAA-MM-DD`, inclusivo (fuso -03:00). Conversa: data da mensagem; outras origens: da mídia. */
  criadoDe?: string;
  /** (API 1.41) `AAAA-MM-DD`, inclusivo (fuso -03:00). */
  criadoAte?: string;
  /** (API 1.41) Parte do nome do arquivo, sem diferenciar maiúsculas. */
  busca?: string;
  pagina?: number;
  /** Máximo 200 (padrão 50). */
  porPagina?: number;
}

/**
 * Item de `midias.listar`: a mídia + de onde veio na conversa. Na conversa, `mensagemId` e `doCliente`
 * sempre vêm; fora dela (API 1.41) são `null`. `criadoEm` é a data da mensagem na origem `conversa` e a da mídia nas outras.
 */
export interface MidiaListada extends Midia {
  /** (API 1.52) O ticket pedido no filtro `ticketId`; `null` nas demais consultas. */
  ticketId: number | null;
  mensagemId: number | null;
  /** `true` quando o cliente mandou; `false` quando a empresa enviou. */
  doCliente: boolean | null;
}

/** (API 1.42) Opções de `midias.copiar`. */
export interface OpcoesCopiaMidia {
  /** Prende a cópia, já na criação, a uma entidade sua (o dono é você). Sem ela, a cópia fica livre. */
  entidade?: EntidadeMidiaPropria;
}

/** (API 1.42) Opções de `midias.criarLink`. */
export interface OpcoesLinkMidia {
  /** Horas até o link expirar: de 1 a 2160 (90 dias). Padrão 168 (7 dias). */
  validadeHoras?: number;
}

/**
 * (API 1.42) Link com validade de uma mídia. Abre o arquivo sem login até `expiraEm`, sem revelar a URL
 * permanente. `ativo` = não revogado e dentro da validade.
 */
export interface LinkMidia {
  id: number;
  midiaId: number;
  expiraEm: string;
  revogadoEm: string | null;
  ativo: boolean;
  /** Downloads com sucesso pela URL do link. */
  acessos: number;
  ultimoAcessoEm: string | null;
  /** Credencial que criou o link. */
  criadoPor: { tipo: "app" | "chave"; app: string | null; chaveId: number | null };
  criadoEm: string;
}

/** (API 1.42) Link recém-criado: a `url` (com o token) só vem aqui; o núcleo não guarda o token. */
export interface LinkMidiaCriado extends LinkMidia {
  url: string;
}
