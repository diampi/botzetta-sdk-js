// Criar grupo e cuidar da entrada nele, API 1.61. Mudar o grupo, API 1.62.
import type { RegrasGrupo } from "./tiposConversas";

/** `grupos.criar`. */
export interface CriarGrupo {
  whatsappId: number;
  /** Até 100 caracteres. */
  nome: string;
  /** Até 2048 caracteres. */
  descricao?: string;
  /** Quem usa o link espera a aprovação de um administrador. Padrão: `true`. */
  aprovarEntrada?: boolean;
}

export interface GrupoCriado {
  conversaId: number;
  contatoId: number;
  nome: string;
  /** null só com `convite` em `pendentes`: leia de novo em `grupos.convite`. */
  link: string | null;
  /** O grupo existe, mas este passo falhou. Com `aprovarEntrada`, quem tiver o link entra direto. */
  pendentes: ("descricao" | "aprovarEntrada" | "convite")[];
}

export interface ConviteGrupo {
  link: string;
}

/** Quem pediu para entrar. Sem telefone. */
export interface PedidoEntrada {
  /** Vale só nesta conversa; é o mesmo de `conversas.participantes`. */
  id: string;
  /** null = não é contato da empresa. */
  contatoId: number | null;
  nome: string | null;
  /** ISO 8601. */
  pedidoEm: string | null;
  /** `link`: pelo convite; `participante`: indicado por alguém do grupo; `comunidade`: pela comunidade. null = não informada. */
  origem: "link" | "participante" | "comunidade" | null;
}

export interface ResponderPedidos {
  acao: "aprovar" | "recusar";
  /** De 1 a 20 `id` de `grupos.pedidos`. */
  ids: string[];
}

export interface RespostaPedido {
  id: string;
  /** `recusado`: o WhatsApp não aceitou; `nao_encontrado`: não há mais pedido desta pessoa. */
  resultado: "feito" | "recusado" | "nao_encontrado";
}

/** Exatamente uma das chaves de `T`. */
type SoUma<T> = { [K in keyof T]: Pick<T, K> & { [O in Exclude<keyof T, K>]?: never } }[keyof T];

/** 1.62: `grupos.editar`. Um campo por chamada. */
export type EditarGrupo = SoUma<{
  /** Até 100 caracteres. */
  nome: string;
  /** Até 2048 caracteres; null tira. */
  descricao: string | null;
  /** A foto: JPEG ou PNG da empresa, até 5 MB; null tira. */
  midiaId: number | null;
  /** Mensagens temporárias por 24 horas, 7 dias ou 90 dias; null desliga. */
  temporaria: { duracaoSegundos: 86400 | 604800 | 7776000 } | null;
  /** Uma regra por chamada. */
  regras: SoUma<RegrasGrupo>;
}>;

/** `NucleoErro.motivo` em `ERR_GRUPOS_DESLIGADOS`. */
export type MotivoGruposDesligados =
  /** A empresa não liberou a administração de grupos nesta conexão. */
  | "conexao"
  /** A conexão não aceita grupos. */
  | "recebimento"
  /** Desligada pela Botzetta. */
  | "operacao";
