/**
 * Webhooks de apps de parceiros: o Botzetta avisa o app de fatos da empresa
 * com um POST assinado (JWS com a chave da Plataforma, ver verificarWebhook) que leva SÓ o sinal (tipo + id); os detalhes vêm por GET na API de Plataforma.
 * Sem dependências.
 */
import type { TipoConteudo } from "./cliente/tiposConteudo";

/**
 * Catálogo v1. `escopo` = escopo de leitura que o app precisa ter (efetivo) para receber o evento;
 * null = evento do próprio app (`app.*`), sempre entregue.
 */
export const CATALOGO_EVENTOS = {
  "app.instalado": { escopo: null, recursoTipo: "instalacao", rotulo: "App instalado em uma empresa" },
  "app.desinstalado": { escopo: null, recursoTipo: "instalacao", rotulo: "App desinstalado de uma empresa" },
  "app.escopos-alterados": { escopo: null, recursoTipo: "instalacao", rotulo: "Empresa consentiu novos escopos" },
  /** 1.43: o plano contratado do app passou a valer, foi trocado ou terminou. Veja `contextoPlanoAlterado` e `plano.obter()`. */
  "app.plano-alterado": { escopo: null, recursoTipo: "instalacao", rotulo: "Plano do app mudou em uma empresa" },
  "pessoa.criada": { escopo: "pessoas:ler", recursoTipo: "pessoa", rotulo: "Pessoa criada" },
  "pessoa.atualizada": { escopo: "pessoas:ler", recursoTipo: "pessoa", rotulo: "Pessoa atualizada" },
  /** 1.14: pessoa excluída (soft-delete), pela API ou pela tela. Sem contexto: o id está em `recurso.id`. */
  "pessoa.removida": { escopo: "pessoas:ler", recursoTipo: "pessoa", rotulo: "Pessoa excluída" },
  /** 1.34: tag de pessoa excluída do catálogo, pela API ou pela tela. `contexto: { tagId }`. Raia do kanban não gera. */
  "tag.removida": { escopo: "pessoas:ler", recursoTipo: "tag", rotulo: "Tag excluída" },
  "oportunidade.criada": { escopo: "crm:ler", recursoTipo: "oportunidade", rotulo: "Oportunidade criada" },
  "oportunidade.movida": { escopo: "crm:ler", recursoTipo: "oportunidade", rotulo: "Oportunidade mudou de estágio" },
  "oportunidade.ganha": { escopo: "crm:ler", recursoTipo: "oportunidade", rotulo: "Oportunidade ganha" },
  "oportunidade.perdida": { escopo: "crm:ler", recursoTipo: "oportunidade", rotulo: "Oportunidade perdida" },
  "ticket.aberto": { escopo: "tickets:ler", recursoTipo: "ticket", rotulo: "Ticket aberto ou reaberto" },
  "ticket.transferido": { escopo: "tickets:ler", recursoTipo: "ticket", rotulo: "Ticket transferido de fila ou atendente" },
  "ticket.fechado": { escopo: "tickets:ler", recursoTipo: "ticket", rotulo: "Ticket fechado" },
  /** 1.24: o app responsável pela conversa mudou (um app assumiu ou liberou, o atendente assumiu ou o ticket fechou). Veja `contextoAppResponsavel`. */
  "ticket.app-responsavel-alterado": { escopo: "tickets:ler", recursoTipo: "ticket", rotulo: "App responsável pela conversa mudou" },
  /** 1.46 */
  "conversa.criada": { escopo: "conversas:ler", recursoTipo: "conversa", rotulo: "Conversa criada" },
  /** 1.46: mudou a IA, o app responsável ou a pessoa, a conversa foi unificada, (1.51) o contato foi excluído ou (1.63) o telefone que o contato escondia apareceu. Mensagem nova não gera. Veja `contextoConversa`. */
  "conversa.atualizada": { escopo: "conversas:ler", recursoTipo: "conversa", rotulo: "Conversa atualizada" },
  /** 1.48: ligação que ninguém atendeu, perdida ou (1.66) recusada, gravada na conversa. Uma vez por ligação. Veja `contextoLigacao`. */
  "conversa.ligacao-recebida": { escopo: "conversas:ler", recursoTipo: "conversa", rotulo: "Ligação recebida e não atendida" },
  "mensagem.recebida": { escopo: "mensagens:ler", recursoTipo: "mensagem", rotulo: "Mensagem recebida do contato" },
  "mensagem.enviada": { escopo: "mensagens:ler", recursoTipo: "mensagem", rotulo: "Mensagem enviada ao contato" },
  /** 1.56: mudou uma mensagem que já existia: editada, apagada, reação, voto, resposta ou fixação. Veja `contextoMensagemAtualizada`. */
  "mensagem.atualizada": { escopo: "mensagens:ler", recursoTipo: "mensagem", rotulo: "Mensagem alterada" },
  /** 1.54: o WhatsApp limitou a conta da conexão, ou liberou. Veja `contextoLimiteConexao` e `whatsapps.obter()`. */
  "conexao.limite-alterado": { escopo: "whatsapps:ler", recursoTipo: "conexao", rotulo: "Limite para iniciar conversas mudou" },
  /** 1.60: mudou o grupo da conversa: nome, foto, regras... Veja `contextoGrupo`. */
  "grupo.atualizado": { escopo: "conversas:ler", recursoTipo: "conversa", rotulo: "Grupo alterado" },
  /** 1.60: alguém entrou, saiu, foi removido, promovido ou rebaixado. Veja `contextoParticipantesGrupo`. */
  "grupo.participantes-alterados": { escopo: "conversas:ler", recursoTipo: "conversa", rotulo: "Participantes do grupo mudaram" },
  /** 1.61: alguém pediu para entrar, desistiu ou foi recusado. Veja `contextoPedidoGrupo`. */
  "grupo.pedido-alterado": { escopo: "grupos:escrever", recursoTipo: "conversa", rotulo: "Pedido de entrada no grupo" }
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

/**
 * 1.30: evento publicado por um app interno da Botzetta, `<slug>.<entidade>.<acao>` (ex.:
 * `agendamentos.agendamento.criado`). O catálogo é dinâmico: veja `webhooksEmpresa.eventos()`.
 * `recurso.tipo` = `<slug>.<entidade>`; para receber, é preciso o `escopo` declarado no evento.
 */
export type EventoApp = `${string}.${string}.${string}`;

/** 1.30: o nome tem a forma de evento de app (três partes). Não confere se o evento existe. */
export function ehEventoApp(evento: string): evento is EventoApp {
  return /^[a-z][a-z0-9]{2,30}\.[a-z][a-z0-9]*(-[a-z0-9]+)*\.[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(evento);
}

/**
 * 1.34: evento do catálogo publicado por um app interno da Botzetta em vez do núcleo. Quem recebe não percebe a
 * diferença: nome, `recurso.tipo` e `contexto` são os mesmos.
 */
export type EventoNucleoDeApp = Extract<Evento, `oportunidade.${string}` | `ticket.${string}`>;

/** Corpo do POST (versão 1). Deduplique pelo `id`: a entrega é "pelo menos uma vez" e sem ordem garantida. */
export interface EventoWebhook {
  /** evt_<uuid>: igual em todas as tentativas e no reenvio. */
  id: string;
  /** Evento do catálogo, (1.30) evento de app (`EventoApp`) ou, só no teste do portal, `webhook.teste`. */
  evento: Evento | EventoApp | typeof EVENTO_TESTE_WEBHOOK;
  versao: "1";
  companyId: number;
  recurso: { tipo: string; id: number };
  /**
   * Só ids relacionados (ex.: ticketId e contatoId em mensagem.*) e, em `pessoa.atualizada` de um
   * complemento (1.12), os rótulos `complemento` e `acao` (veja `contextoComplementoPessoa`) e, quando
   * mudou a própria pessoa (1.13), os nomes dos campos em `campos` (veja `contextoCamposPessoa`). Nunca dado pessoal.
   * 1.24: valores `boolean` (ex.: `primeiraMensagem` e `iaDesativada` em `mensagem.recebida`; veja `contextoMensagem`).
   */
  contexto?: Record<string, number | number[] | string | string[] | boolean | null | ParticipanteDoEvento | ParticipanteDoEvento[]>;
  /** ISO 8601. Use para ordenar. */
  ocorridoEm: string;
}

/**
 * 1.12: complemento da pessoa que mudou em `pessoa.atualizada`. 1.17: + `tag` e `campo` (campo personalizado).
 * 1.18: + `canal` (contato do atendimento vinculado, desvinculado ou marcado/desmarcado como padrão).
 * 1.68: + `vinculo` (pessoa vinculada); sai um evento para cada uma das duas pessoas.
 */
export type ComplementoPessoa = "contato" | "documento" | "endereco" | "tipo" | "tag" | "campo" | "canal" | "vinculo";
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
   * pessoa anterior e `criado` para a nova; `alterado` = mudou o canal padrão. 1.68: em `vinculo`, o id do vínculo,
   * o mesmo nos dois eventos.
   */
  id: number;
}

const COMPLEMENTOS: readonly string[] = ["contato", "documento", "endereco", "tipo", "tag", "campo", "canal", "vinculo"];
const ACOES: readonly string[] = ["criado", "alterado", "removido"];

/**
 * Devolve o contexto tipado quando o evento é `pessoa.atualizada` de um complemento (contato,
 * documento, endereço, tipo e, desde a 1.17, tag e campo personalizado; 1.68, vínculo); `null` nos demais casos,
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
  | "recusaMensagensEm";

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

/** 1.24: por que o app responsável mudou em `ticket.app-responsavel-alterado`. */
export type MotivoAppResponsavel = "assumido" | "liberado" | "humano" | "fechado";

/** Contexto de `ticket.app-responsavel-alterado` (1.24). O ticket está em `recurso.id`. */
export interface ContextoAppResponsavel {
  contatoId: number | null;
  /** Slug do app que atende agora; null = nenhum app (atendente humano ou fila). */
  appResponsavel: string | null;
  appResponsavelAnterior: string | null;
  /**
   * `assumido`/`liberado`: um app chamou `tickets.assumir`/`tickets.liberar`; `humano`: um atendente assumiu
   * o ticket (o app é liberado na hora); `fechado`: o ticket fechou. Versões novas podem acrescentar motivos.
   */
  motivo: MotivoAppResponsavel;
}

/** Devolve o contexto tipado de `ticket.app-responsavel-alterado` (API 1.24 ou mais nova); `null` nos demais casos. */
export function contextoAppResponsavel(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoAppResponsavel | null {
  const c = evento.contexto;
  if (evento.evento !== "ticket.app-responsavel-alterado" || !c) return null;
  const texto = (v: unknown): v is string | null => v === null || typeof v === "string";
  const { contatoId, appResponsavel, appResponsavelAnterior, motivo } = c;
  if (!texto(appResponsavel) || !texto(appResponsavelAnterior) || typeof motivo !== "string") return null;
  return {
    contatoId: typeof contatoId === "number" ? contatoId : null,
    appResponsavel,
    appResponsavelAnterior,
    motivo: motivo as MotivoAppResponsavel
  };
}

/** Contexto de `app.plano-alterado` (1.43). A instalação está em `recurso.id`. */
export interface ContextoPlanoAlterado {
  /** Plano que passou a valer ou, em `cancelado`, o que terminou; null = o app não tinha um plano próprio. */
  planoId: number | null;
  /** `cancelado`: a empresa não tem mais o app contratado. */
  situacao: "ativo" | "cancelado";
}

/** Devolve o contexto tipado de `app.plano-alterado` (API 1.43 ou mais nova); `null` nos demais casos. */
export function contextoPlanoAlterado(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoPlanoAlterado | null {
  const c = evento.contexto;
  if (evento.evento !== "app.plano-alterado" || !c) return null;
  if (c.situacao !== "ativo" && c.situacao !== "cancelado") return null;
  return { planoId: typeof c.planoId === "number" ? c.planoId : null, situacao: c.situacao };
}

/** Contexto de `mensagem.recebida`/`mensagem.enviada`. Os campos da 1.24 faltam em eventos de núcleos mais antigos. */
export interface ContextoMensagem {
  ticketId: number;
  contatoId: number | null;
  /** 1.24 */
  whatsappId?: number | null;
  /** 1.24: status do ticket quando a mensagem foi gravada (`open`, `pending`, `closed`...). */
  ticketStatus?: string | null;
  /** 1.24: slug do app que atende a conversa (null = nenhum). */
  appResponsavel?: string | null;
  /** 1.24, só `mensagem.recebida`: é a primeira mensagem do ticket (mesma regra dos gatilhos do núcleo). */
  primeiraMensagem?: boolean;
  /** 1.24, só `mensagem.recebida`: a IA está desligada para o contato (`contatos.desativarIa`). */
  iaDesativada?: boolean;
  /** 1.33, só `mensagem.recebida`: pessoa do ticket (senão do contato); null = sem pessoa. */
  pessoaId?: number | null;
  /** 1.46 */
  conversaId?: number;
  /** 1.48, só `mensagem.enviada` gravada sem ticket no núcleo. */
  origem?: OrigemMensagem;
  /** 1.55: o `tipo` de `conteudo` da mensagem; null = texto ou mídia comum. Podem surgir novos. */
  tipoConteudo?: TipoConteudo | (string & {}) | null;
}

/** 1.48: por onde a mensagem saiu: o celular da empresa, a API ou uma tela do Botzetta. Versões novas podem acrescentar. */
export type OrigemMensagem = "celular" | "api" | "tela";

/** Contexto de `conversa.ligacao-recebida` (1.48). A conversa está em `recurso.id`. */
export interface ContextoLigacao {
  conexaoId: number | null;
  contatoId: number | null;
  /** O registro da ligação no histórico (`tipo: "call_log"`). */
  mensagemId: number | null;
  /** 1.66. */
  situacao?: "perdida" | "recusada";
  /** 1.66: ligação de vídeo; null = não deu para saber. */
  video?: boolean | null;
  /** 1.66: quando a pessoa ligou (ISO 8601). Com a conexão fora do ar, o evento sai bem depois: confira antes de responder. */
  ligouEm?: string;
}

/** Devolve o contexto tipado de `conversa.ligacao-recebida` (API 1.48 ou mais nova); `null` nos demais casos. */
export function contextoLigacao(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoLigacao | null {
  const c = evento.contexto;
  if (evento.evento !== "conversa.ligacao-recebida" || !c) return null;
  const r: ContextoLigacao = { conexaoId: numeroOuNulo(c.conexaoId), contatoId: numeroOuNulo(c.contatoId), mensagemId: numeroOuNulo(c.mensagemId) };
  if (c.situacao === "perdida" || c.situacao === "recusada") r.situacao = c.situacao;
  if ("video" in c) r.video = typeof c.video === "boolean" ? c.video : null;
  if (typeof c.ligouEm === "string") r.ligouEm = c.ligouEm;
  return r;
}

/** Contexto de `conexao.limite-alterado` (1.54). A conexão (`whatsappId`) está em `recurso.id`. */
export interface ContextoLimiteConexao {
  novasConversas: "livre" | "perto_do_limite" | "bloqueado";
  /** null quando `livre`. */
  motivo: "restricao" | "cota" | null;
}

/**
 * Devolve o contexto tipado de `conexao.limite-alterado` (API 1.54 ou mais nova); `null` nos demais casos. O evento não traz o
 * prazo e pode chegar repetido ou fora de ordem: antes de agir, leia `limite` em `whatsapps.obter(evento.recurso.id)`.
 */
export function contextoLimiteConexao(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoLimiteConexao | null {
  const c = evento.contexto;
  if (evento.evento !== "conexao.limite-alterado" || !c) return null;
  const { novasConversas, motivo } = c;
  if (novasConversas !== "livre" && novasConversas !== "perto_do_limite" && novasConversas !== "bloqueado") return null;
  return { novasConversas, motivo: motivo === "restricao" || motivo === "cota" ? motivo : null };
}

/** 1.46: como `ContextoMensagem`, mas pela conversa. `ticketId` e `ticketStatus` vêm null: a mensagem é da conversa. */
export type ContextoMensagemConversa = Omit<ContextoMensagem, "ticketId" | "conversaId"> & {
  conversaId: number;
  ticketId: number | null;
};

/** 1.60: o que mudou em `grupo.atualizado`. Versões novas podem acrescentar nomes. */
export type CampoGrupo =
  | "nome"
  | "descricao"
  | "foto"
  | "regras"
  | "temporaria"
  | "convite"
  | "suspenso"
  /** A conexão entrou no grupo ou deixou de estar nele. */
  | "participa"
  /** A conexão virou administradora ou deixou de ser. */
  | "administra";

/** Contexto de `grupo.atualizado` (1.60). A conversa do grupo está em `recurso.id`. */
export interface ContextoGrupo {
  contatoId: number | null;
  whatsappId: number | null;
  campos: CampoGrupo[];
}

/**
 * Devolve o contexto tipado de `grupo.atualizado` (API 1.60 ou mais nova); `null` nos demais casos. O evento pode repetir ou chegar
 * fora de ordem e não traz o valor novo: leia `conversas.grupo(evento.recurso.id)`.
 */
export function contextoGrupo(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoGrupo | null {
  const c = evento.contexto;
  if (evento.evento !== "grupo.atualizado" || !c) return null;
  return {
    contatoId: numeroOuNulo(c.contatoId),
    whatsappId: numeroOuNulo(c.whatsappId),
    campos: Array.isArray(c.campos) ? (c.campos as unknown[]).filter((x): x is CampoGrupo => typeof x === "string") : []
  };
}

/** 1.60: `id` é o mesmo de `conversas.participantes`; `contatoId` null = não é contato da empresa. */
export interface ParticipanteDoEvento {
  id: string;
  contatoId: number | null;
}

/** `saiu` = por conta própria; `removido` = por um administrador. */
export type AcaoParticipantesGrupo = "entrou" | "saiu" | "removido" | "promovido" | "rebaixado";

/** Contexto de `grupo.participantes-alterados` (1.60). A conversa do grupo está em `recurso.id`. */
export interface ContextoParticipantesGrupo {
  contatoId: number | null;
  whatsappId: number | null;
  acao: AcaoParticipantesGrupo;
  /** Quantas pessoas mudaram. */
  total: number;
  /** As 50 primeiras. */
  participantes: ParticipanteDoEvento[];
}

const ACOES_GRUPO: readonly string[] = ["entrou", "saiu", "removido", "promovido", "rebaixado"];

/** Devolve o contexto tipado de `grupo.participantes-alterados` (API 1.60 ou mais nova); `null` nos demais casos. */
export function contextoParticipantesGrupo(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoParticipantesGrupo | null {
  const c = evento.contexto;
  if (evento.evento !== "grupo.participantes-alterados" || !c) return null;
  if (typeof c.acao !== "string" || !ACOES_GRUPO.includes(c.acao)) return null;
  const lista = Array.isArray(c.participantes) ? (c.participantes as unknown[]) : [];
  const participantes = lista.flatMap(p => {
    const { id, contatoId } = (p ?? {}) as Record<string, unknown>;
    return typeof id === "string" ? [{ id, contatoId: numeroOuNulo(contatoId) }] : [];
  });
  return {
    contatoId: numeroOuNulo(c.contatoId),
    whatsappId: numeroOuNulo(c.whatsappId),
    acao: c.acao as AcaoParticipantesGrupo,
    total: typeof c.total === "number" ? c.total : participantes.length,
    participantes
  };
}

/** `desistiu` = a própria pessoa; `recusado` = um administrador. Aprovado sai em `grupo.participantes-alterados`. */
export type AcaoPedidoGrupo = "pediu" | "desistiu" | "recusado";

/** Contexto de `grupo.pedido-alterado` (1.61). A conversa do grupo está em `recurso.id`. */
export interface ContextoPedidoGrupo {
  contatoId: number | null;
  whatsappId: number | null;
  acao: AcaoPedidoGrupo;
  participante: ParticipanteDoEvento;
}

/** Devolve o contexto tipado de `grupo.pedido-alterado` (API 1.61 ou mais nova); `null` nos demais casos. */
export function contextoPedidoGrupo(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoPedidoGrupo | null {
  const c = evento.contexto;
  if (evento.evento !== "grupo.pedido-alterado" || !c) return null;
  const { id, contatoId } = (c.participante ?? {}) as Record<string, unknown>;
  if ((c.acao !== "pediu" && c.acao !== "desistiu" && c.acao !== "recusado") || typeof id !== "string") return null;
  return {
    contatoId: numeroOuNulo(c.contatoId),
    whatsappId: numeroOuNulo(c.whatsappId),
    acao: c.acao,
    participante: { id, contatoId: numeroOuNulo(contatoId) }
  };
}

const numeroOuNulo = (v: unknown) => (typeof v === "number" ? v : null);

/**
 * Devolve o contexto tipado de `mensagem.recebida`/`mensagem.enviada` quando o evento traz `ticketId`; `null` nos demais
 * casos. O Botzetta não manda mais `ticketId` nesses eventos: use `contextoMensagemConversa`, senão o app ignora as mensagens.
 */
export function contextoMensagem(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoMensagem | null {
  const c = evento.contexto;
  if ((evento.evento !== "mensagem.recebida" && evento.evento !== "mensagem.enviada") || !c) return null;
  if (typeof c.ticketId !== "number") return null;
  return lerContextoMensagem(c, c.ticketId);
}

/**
 * 1.46: contexto de `mensagem.recebida`/`mensagem.enviada` pela conversa, com ou sem ticket; `null` nos demais casos,
 * inclusive em evento de núcleo anterior à 1.46 (sem `conversaId`).
 */
export function contextoMensagemConversa(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoMensagemConversa | null {
  const c = evento.contexto;
  if ((evento.evento !== "mensagem.recebida" && evento.evento !== "mensagem.enviada") || !c) return null;
  if (typeof c.conversaId !== "number") return null;
  return { ...lerContextoMensagem(c, 0), conversaId: c.conversaId, ticketId: numeroOuNulo(c.ticketId) };
}

/** 1.56: o que mudou em `mensagem.atualizada`. Versões novas podem acrescentar nomes. */
export type CampoMensagem = "texto" | "conteudo" | "apagada" | "reacoes" | "votos" | "respostas" | "fixada";

/** Contexto de `mensagem.atualizada` (1.56). A mensagem alterada está em `recurso.id`. */
export interface ContextoMensagemAtualizada {
  conversaId: number;
  /** O contato da conversa, não quem mudou a mensagem. */
  contatoId: number | null;
  whatsappId: number | null;
  /** Slug do app que atende a conversa; null = nenhum. */
  appResponsavel: string | null;
  campos: CampoMensagem[];
}

/** Devolve o contexto tipado de `mensagem.atualizada` (API 1.56 ou mais nova); `null` nos demais casos. */
export function contextoMensagemAtualizada(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoMensagemAtualizada | null {
  const c = evento.contexto;
  if (evento.evento !== "mensagem.atualizada" || !c || typeof c.conversaId !== "number") return null;
  return {
    conversaId: c.conversaId,
    contatoId: numeroOuNulo(c.contatoId),
    whatsappId: numeroOuNulo(c.whatsappId),
    appResponsavel: typeof c.appResponsavel === "string" ? c.appResponsavel : null,
    campos: Array.isArray(c.campos) ? (c.campos as unknown[]).filter((x): x is CampoMensagem => typeof x === "string") : []
  };
}

/** 1.46: o que mudou em `conversa.atualizada`. Versões novas podem acrescentar nomes. */
/** `contatoId` (1.51): o contato foi excluído, e `contatoId` vem `null`. Se você guarda dados dele, apague. `contato` (1.63): apareceu o telefone que ele escondia. `bloqueada` (1.65): o cliente foi bloqueado ou desbloqueado, aqui ou no celular. */
export type CampoConversa = "iaLigada" | "appResponsavel" | "pessoaId" | "unificada" | "contatoId" | "contato" | "bloqueada";

/** Contexto de `conversa.criada`/`conversa.atualizada` (1.46). A conversa está em `recurso.id`. */
export interface ContextoConversa {
  conexaoId: number | null;
  contatoId: number | null;
  pessoaId: number | null;
  tipo: "individual" | "grupo";
  /** Só em `conversa.atualizada` (em `conversa.criada` vem vazio). */
  campos: CampoConversa[];
  iaLigada?: boolean;
  appResponsavel?: string | null;
  appResponsavelAnterior?: string | null;
  /** Com `unificada` em `campos`: id da conversa que ficou no lugar desta. */
  unificadaEmId?: number | null;
  /** 1.51: com `contatoId` em `campos`, o id do contato excluído. */
  contatoAnteriorId?: number | null;
  /** 1.65: com `bloqueada` em `campos`. */
  bloqueada?: boolean;
}

/** Devolve o contexto tipado de `conversa.criada`/`conversa.atualizada` (API 1.46 ou mais nova); `null` nos demais casos. */
export function contextoConversa(evento: Pick<EventoWebhook, "evento" | "contexto">): ContextoConversa | null {
  const c = evento.contexto;
  if ((evento.evento !== "conversa.criada" && evento.evento !== "conversa.atualizada") || !c) return null;
  if (c.tipo !== "individual" && c.tipo !== "grupo") return null;
  const texto = (v: unknown) => (typeof v === "string" ? v : null);
  const campos = Array.isArray(c.campos) ? (c.campos as unknown[]).filter((x): x is CampoConversa => typeof x === "string") : [];
  const r: ContextoConversa = {
    conexaoId: numeroOuNulo(c.conexaoId),
    contatoId: numeroOuNulo(c.contatoId),
    pessoaId: numeroOuNulo(c.pessoaId),
    tipo: c.tipo,
    campos
  };
  if (typeof c.iaLigada === "boolean") r.iaLigada = c.iaLigada;
  if ("appResponsavel" in c) r.appResponsavel = texto(c.appResponsavel);
  if ("appResponsavelAnterior" in c) r.appResponsavelAnterior = texto(c.appResponsavelAnterior);
  if ("unificadaEmId" in c) r.unificadaEmId = numeroOuNulo(c.unificadaEmId);
  if ("contatoAnteriorId" in c) r.contatoAnteriorId = numeroOuNulo(c.contatoAnteriorId);
  if (typeof c.bloqueada === "boolean") r.bloqueada = c.bloqueada;
  return r;
}

function lerContextoMensagem(c: NonNullable<EventoWebhook["contexto"]>, ticketId: number): ContextoMensagem {
  const num = numeroOuNulo;
  const txt = (v: unknown) => (typeof v === "string" ? v : null);
  const r: ContextoMensagem = { ticketId, contatoId: num(c.contatoId) };
  if ("whatsappId" in c) r.whatsappId = num(c.whatsappId);
  if ("ticketStatus" in c) r.ticketStatus = txt(c.ticketStatus);
  if ("appResponsavel" in c) r.appResponsavel = txt(c.appResponsavel);
  if (typeof c.primeiraMensagem === "boolean") r.primeiraMensagem = c.primeiraMensagem;
  if (typeof c.iaDesativada === "boolean") r.iaDesativada = c.iaDesativada;
  if ("pessoaId" in c) r.pessoaId = num(c.pessoaId);
  if (typeof c.conversaId === "number") r.conversaId = c.conversaId;
  if (typeof c.origem === "string") r.origem = c.origem as OrigemMensagem;
  if ("tipoConteudo" in c) r.tipoConteudo = txt(c.tipoConteudo);
  return r;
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
