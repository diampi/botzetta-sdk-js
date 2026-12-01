/**
 * Webhooks de apps de parceiros: o Botzetta avisa o app de fatos da empresa
 * com um POST assinado (JWS com a chave da Plataforma, ver verificarWebhook) que leva SÓ o sinal (tipo + id); os detalhes vêm por GET na API de Plataforma.
 * Sem dependências.
 */

/**
 * Catálogo v1. `escopo` = escopo de leitura que o app precisa ter (efetivo) para receber o evento;
 * null = evento do próprio app (`app.*`), sempre entregue.
 */
export const CATALOGO_EVENTOS = {
  "app.instalado": { escopo: null, recursoTipo: "instalacao", rotulo: "App instalado em uma empresa" },
  "app.desinstalado": { escopo: null, recursoTipo: "instalacao", rotulo: "App desinstalado de uma empresa" },
  "app.escopos-alterados": { escopo: null, recursoTipo: "instalacao", rotulo: "Empresa consentiu novos escopos" },
  "pessoa.criada": { escopo: "pessoas:ler", recursoTipo: "pessoa", rotulo: "Pessoa criada" },
  "pessoa.atualizada": { escopo: "pessoas:ler", recursoTipo: "pessoa", rotulo: "Pessoa atualizada" },
  /** 1.14: pessoa excluída (soft-delete), pela API ou pela tela. Sem contexto: o id está em `recurso.id`. */
  "pessoa.removida": { escopo: "pessoas:ler", recursoTipo: "pessoa", rotulo: "Pessoa excluída" },
  "oportunidade.criada": { escopo: "crm:ler", recursoTipo: "oportunidade", rotulo: "Oportunidade criada" },
  "oportunidade.movida": { escopo: "crm:ler", recursoTipo: "oportunidade", rotulo: "Oportunidade mudou de estágio" },
  "oportunidade.ganha": { escopo: "crm:ler", recursoTipo: "oportunidade", rotulo: "Oportunidade ganha" },
  "oportunidade.perdida": { escopo: "crm:ler", recursoTipo: "oportunidade", rotulo: "Oportunidade perdida" },
  "ticket.aberto": { escopo: "tickets:ler", recursoTipo: "ticket", rotulo: "Ticket aberto ou reaberto" },
  "ticket.transferido": { escopo: "tickets:ler", recursoTipo: "ticket", rotulo: "Ticket transferido de fila ou atendente" },
  "ticket.fechado": { escopo: "tickets:ler", recursoTipo: "ticket", rotulo: "Ticket fechado" },
  "mensagem.recebida": { escopo: "mensagens:ler", recursoTipo: "mensagem", rotulo: "Mensagem recebida do contato" },
  "mensagem.enviada": { escopo: "mensagens:ler", recursoTipo: "mensagem", rotulo: "Mensagem enviada ao contato" }
} as const satisfies Record<string, { escopo: string | null; recursoTipo: string; rotulo: string }>;

export type Evento = keyof typeof CATALOGO_EVENTOS;
export const EVENTOS = Object.keys(CATALOGO_EVENTOS) as [Evento, ...Evento[]];
/** Eventos do próprio app: entregues a todo app de parceiro com URL de webhook, inscrito ou não. */
export const EVENTOS_APP = EVENTOS.filter(e => e.startsWith("app.")) as Evento[];

/**
 * Evento de teste enviado pelo portal do desenvolvedor ("Enviar evento de teste"): mesmo
 * formato e mesma assinatura, `companyId` da sua sandbox e `recurso: { tipo: "teste", id: 0 }`.
 * Não faz parte do catálogo (não se assina) e não é reenviado: responda 2xx e ignore.
 */
export const EVENTO_TESTE_WEBHOOK = "webhook.teste";

/** Corpo do POST (versão 1). Deduplique pelo `id`: a entrega é "pelo menos uma vez" e sem ordem garantida. */
export interface EventoWebhook {
  /** evt_<uuid>: igual em todas as tentativas e no reenvio. */
  id: string;
  /** Evento do catálogo ou, só no teste do portal, `webhook.teste`. */
  evento: Evento | typeof EVENTO_TESTE_WEBHOOK;
  versao: "1";
  companyId: number;
  recurso: { tipo: string; id: number };
  /**
   * Só ids relacionados (ex.: ticketId e contatoId em mensagem.*) e, em `pessoa.atualizada` de um
   * complemento (1.12), os rótulos `complemento` e `acao` (veja `contextoComplementoPessoa`) e, quando
   * mudou a própria pessoa (1.13), os nomes dos campos em `campos` (veja `contextoCamposPessoa`). Nunca dado pessoal.
   */
  contexto?: Record<string, number | number[] | string | string[] | null>;
  /** ISO 8601. Use para ordenar. */
  ocorridoEm: string;
}

/**
 * 1.12: complemento da pessoa que mudou em `pessoa.atualizada`. 1.17: + `tag` e `campo` (campo personalizado).
 * 1.18: + `canal` (contato do atendimento vinculado, desvinculado ou marcado/desmarcado como padrão).
 */
export type ComplementoPessoa = "contato" | "documento" | "endereco" | "tipo" | "tag" | "campo" | "canal";
export type AcaoComplementoPessoa = "criado" | "alterado" | "removido";

/** Contexto de `pessoa.atualizada` quando o que mudou foi um complemento da pessoa (1.12). */
export interface ContextoComplementoPessoa {
  pessoaId: number;
  complemento: ComplementoPessoa;
  acao: AcaoComplementoPessoa;
  /**
   * Id do contato, documento ou endereço; em `tipo`, o id do tipo da pessoa (GET /tipos-pessoa); 1.17: em
   * `tag`, o id da tag (só `criado`/`removido`); em `campo`, o `campoId` do campo personalizado; 1.18: em
   * `canal`, o id do contato do atendimento (GET /contatos/:id). Revincular a outra pessoa gera `removido` para a
   * pessoa anterior e `criado` para a nova; `alterado` = mudou o canal padrão.
   */
  id: number;
}

const COMPLEMENTOS: readonly string[] = ["contato", "documento", "endereco", "tipo", "tag", "campo", "canal"];
const ACOES: readonly string[] = ["criado", "alterado", "removido"];

/**
 * Devolve o contexto tipado quando o evento é `pessoa.atualizada` de um complemento (contato,
 * documento, endereço, tipo e, desde a 1.17, tag e campo personalizado); `null` nos demais casos,
 * inclusive quando mudou a própria pessoa.
 */
export function contextoComplementoPessoa(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoComplementoPessoa | null {
  const c = evento.contexto;
  if (evento.evento !== "pessoa.atualizada" || !c) return null;
  const { pessoaId, complemento, acao, id } = c;
  if (typeof complemento !== "string" || !COMPLEMENTOS.includes(complemento)) return null;
  if (typeof acao !== "string" || !ACOES.includes(acao)) return null;
  if (typeof pessoaId !== "number" || typeof id !== "number") return null;
  return { pessoaId, complemento: complemento as ComplementoPessoa, acao: acao as AcaoComplementoPessoa, id };
}

/**
 * 1.13: campo da pessoa (nome na API) listado em `contexto.campos` de `pessoa.atualizada`. Versões novas
 * da API podem acrescentar nomes: trate um nome desconhecido como "outro campo mudou".
 */
export type CampoPessoa =
  | "natureza"
  | "nome"
  | "nomeFantasia"
  | "dataNascimento"
  | "sexo"
  | "observacao"
  | "nacionalidade"
  | "estadoCivil"
  | "profissao"
  | "ativo"
  | "statusCadastro"
  | "origemCadastro"
  /** 1.17 (antigo opt-out) */
  | "recusaMensagens"
  | "recusaMensagensEm"
  /** @deprecated 1.17: vem junto com `recusaMensagens` até a API 1.21. */
  | "optOut";

/** Contexto de `pessoa.atualizada` quando mudaram os dados da própria pessoa (1.13). */
export interface ContextoCamposPessoa {
  pessoaId: number;
  /** Nomes dos campos alterados, em ordem alfabética. Pode vir vazio (mudou um dado interno). */
  campos: CampoPessoa[];
}

/**
 * Devolve `{ pessoaId, campos }` quando o evento é `pessoa.atualizada` dos dados da própria pessoa
 * (API 1.13 ou mais nova); `null` nos demais casos, inclusive na mudança de um complemento.
 */
export function contextoCamposPessoa(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoCamposPessoa | null {
  const c = evento.contexto;
  if (evento.evento !== "pessoa.atualizada" || !c) return null;
  const { pessoaId, campos } = c;
  if (typeof pessoaId !== "number" || !Array.isArray(campos)) return null;
  if (!campos.every(x => typeof x === "string")) return null;
  return { pessoaId, campos: campos as CampoPessoa[] };
}

/** Cabeçalhos do POST do webhook (sem o prefixo X-). */
export const CABECALHO_ASSINATURA = "botzetta-assinatura";
export const CABECALHO_EVENTO = "botzetta-evento";
export const CABECALHO_ENTREGA = "botzetta-entrega";
/**
 * Webhook da EMPRESA (tela ou chave de integração, 1.15): HMAC-SHA256 com o segredo do webhook,
 * `t=<unix>,v1=<hex>` sobre `"<t>.<corpo>"`. Confira com `verificarWebhookEmpresa`.
 */
export const CABECALHO_ASSINATURA_EMPRESA = "botzetta-webhook-assinatura";
/** `typ` do JWT de Botzetta-Assinatura e `tipo` nas claims. */
export const TYP_ASSINATURA_WEBHOOK = "botzetta-webhook+jwt";
/** Vida da assinatura (exp − iat) e tolerância padrão do receptor: 5 min. */
export const TOLERANCIA_WEBHOOK_SEGUNDOS = 300;
