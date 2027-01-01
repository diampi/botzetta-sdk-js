// Criar grupo e cuidar da entrada nele, API 1.61.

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

/** `NucleoErro.motivo` em `ERR_GRUPOS_DESLIGADOS`. */
export type MotivoGruposDesligados =
  /** A empresa não liberou a administração de grupos nesta conexão. */
  | "conexao"
  /** A conexão não aceita grupos. */
  | "recebimento"
  /** Desligada pela Botzetta. */
  | "operacao";
