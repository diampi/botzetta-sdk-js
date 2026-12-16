/**
 * 1.30 (RFC agente-api-publica, F5): contrato entre apps. Eventos publicados por apps internos e os blocos de
 * contribuição do manifesto (`eventos`, `automacao`, `variaveis`, `dependencias`). Só app interno da Botzetta publica
 * e lê as contribuições.
 */
import type { Evento, EventoApp, EventoNucleoDeApp } from "../eventos";

/** Valor permitido no `contexto` de um evento de app: só ids, números e booleanos (nunca dado pessoal). */
export type ValorContextoEventoApp = number | number[] | boolean | null | string;

export interface PublicarEventoApp {
  /**
   * `<slug>.<entidade>.<acao>`, declarado no `eventos[]` do manifesto ativo do próprio app. 1.34: o app `crm` também
   * publica `oportunidade.*`, com o `contexto` que o catálogo documenta.
   */
  evento: EventoApp | EventoNucleoDeApp;
  /** Id do recurso (`recurso.id` na entrega; `recurso.tipo` = `<slug>.<entidade>`, ou `oportunidade`). */
  recursoId: number;
  /**
   * Até 20 chaves camelCase. Strings só "de id" (`^[a-z0-9][a-z0-9_:-]{0,63}$`): sem espaço, `@`, ponto nem
   * maiúscula, e só dígitos com 8+ caracteres é recusado (400 ERR_VALIDACAO). Listas só de números (até 50).
   */
  contexto?: Record<string, ValorContextoEventoApp>;
  /** ISO 8601, até 24 h no passado e no máximo 5 min no futuro. Padrão: agora. */
  ocorridoEm?: string;
}

export interface EventoAppPublicado {
  /** `evt_<uuid>`, ou null quando ninguém assina o evento na empresa (nada é gravado). */
  eventoId: string | null;
}

export interface EventoDeclaradoApp {
  nome: EventoApp;
  rotulo: string;
  descricao?: string;
  escopo: string;
}

export interface AcaoAutomacaoApp {
  nome: string;
  titulo: string;
  descricao: string;
  /** Ação (`acoes[]`) que executa. */
  acao: string;
  /** JSON Schema (`type: "object"`). */
  entrada: Record<string, unknown>;
  saida?: Record<string, unknown>;
}

export interface GatilhoAutomacaoApp {
  nome: string;
  titulo: string;
  descricao: string;
  evento: EventoApp;
}

export interface VariavelApp {
  /** `<slug>.<caminho>`. */
  chave: string;
  descricao: string;
  contexto: "pessoa" | "ticket" | "empresa";
  /** Ação (`acoes[]`) que resolve o valor. */
  acao: string;
}

export interface DependenciaApp {
  slug: string;
  /** true: instalar exige o app habilitado (409 ERR_DEPENDENCIA_AUSENTE) e ele não desinstala com este instalado. */
  obrigatoria: boolean;
}

export interface ContribuicaoApp {
  slug: string;
  nome: string;
  versao: string;
  eventos: EventoDeclaradoApp[];
  automacao: { acoes: AcaoAutomacaoApp[]; gatilhos: GatilhoAutomacaoApp[] };
  variaveis: VariavelApp[];
  dependencias: DependenciaApp[];
}

/** `GET /apps/contribuicoes`: apps internos habilitados na empresa, ordenados por slug. */
export interface ContribuicoesApps {
  apps: ContribuicaoApp[];
}

/** Item de `webhooksEmpresa.eventos()`. */
export interface EventoDisponivelWebhook {
  /** Evento do núcleo ou (1.30) de um app interno habilitado na empresa. */
  evento: Evento | EventoApp;
  rotulo: string;
  recursoTipo: string;
  /** 1.30: `escopo` de leitura para receber (null = sem escopo); `origem` = `"nucleo"` ou o slug; `app` só em evento de app. */
  descricao?: string; escopo: string | null; origem: string; app?: { slug: string; nome: string };
  /** Pela chave: a chave tem o escopo de leitura do recurso e pode assinar o evento. */
  permitido?: boolean;
}
