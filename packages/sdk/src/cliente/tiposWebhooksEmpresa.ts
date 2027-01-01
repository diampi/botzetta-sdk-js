/** Webhooks da empresa (1.15). */
import type { Evento, EventoApp } from "../eventos";

/** Quem criou o webhook: um usuário (tela) ou uma chave de integração. */
export interface OrigemWebhook {
  tipo: "usuario" | "chave";
  chaveId: number | null;
  chaveNome: string | null;
  /** `false` = a chave foi revogada ou expirou (o webhook fica pausado). Nulo quando `tipo` = "usuario". */
  chaveValida: boolean | null;
}

export type StatusWebhookEmpresa = "ativo" | "pausado" | "desativado";
export type StatusEntregaWebhook = "pendente" | "entregue" | "falhou" | "retida" | "descartada";

export interface WebhookEmpresa {
  id: number;
  nome: string;
  url: string;
  /** Pela chave, sempre `false` (a URL vem completa). */
  urlMascarada: boolean;
  eventos: (Evento | EventoApp)[];
  ativo: boolean;
  /** pausado = `ativo: false`; desativado = muitas falhas seguidas (reative com `reativar`). */
  status: StatusWebhookEmpresa;
  /** `whsec_…` + os 4 últimos caracteres. */
  segredoMascarado: string;
  falhandoDesde: string | null;
  desativadoEm: string | null;
  motivo: string | null;
  criadoEm: string | null;
  ultimaEntrega: { status: StatusEntregaWebhook; em: string | null } | null;
  origem: OrigemWebhook;
}

/** Resposta de `criar` e `regenerarSegredo`: o segredo em claro só aparece aqui. Guarde-o. */
export interface WebhookEmpresaComSegredo {
  webhook: WebhookEmpresa;
  segredo: string;
}

export interface ListaWebhooksEmpresa {
  dados: WebhookEmpresa[];
  /** O plano da empresa tem o recurso de chaves de integração. */
  planoPermite: boolean;
  /** Teto de webhooks da empresa (tela e chaves somados). */
  limite: number;
}

export interface CriarWebhookEmpresa {
  /** 2 a 80 caracteres, único na empresa. Use um nome estável: repetir dá 409 (sem Idempotency-Key). */
  nome: string;
  /** https, até 500 caracteres; destinos internos são recusados. */
  url: string;
  /** Pela chave, só eventos que ela pode ler (senão 422 ERR_EVENTO_SEM_ESCOPO); 1.30: também eventos de app. */
  eventos: (Evento | EventoApp)[];
  ativo?: boolean;
}

export type DadosWebhookEmpresa = Partial<CriarWebhookEmpresa>;

export interface FiltroEntregasWebhook {
  status?: StatusEntregaWebhook;
  evento?: Evento;
  /** Cursor: o `proximo` da página anterior. */
  antesDe?: string;
  /** 1 a 100 (padrão 50). */
  limite?: number;
}

export interface EntregaWebhookEmpresa {
  id: string;
  eventoId: string;
  evento: Evento;
  recurso: { tipo: string; id: number };
  status: StatusEntregaWebhook;
  tentativas: number;
  proximaEm: string | null;
  ultimoStatus: number | null;
  ultimoErro: string | null;
  duracaoMs: number | null;
  criadoEm: string | null;
  entregueEm: string | null;
}

export interface TesteWebhookEmpresa {
  ok: boolean;
  status: number | null;
  duracaoMs: number | null;
  erro: string | null;
}
