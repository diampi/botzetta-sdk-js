// Mídias do núcleo (API 1.39 origem, 1.40 entidade). Parte de tipos.ts.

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
