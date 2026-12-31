// API 1.46: conversas da empresa (a troca com um cliente ou grupo em uma conexão), com ou sem ticket.
import type { Mensagem } from "./tipos";

export type TipoConversa = "individual" | "grupo";

export interface Conversa {
  id: number;
  /** O mesmo id de `Whatsapp`; null = a conexão foi removida (a conversa só é lida). */
  conexaoId: number | null;
  /** Canal da conversa, como o `canal` de `Whatsapp` (ex.: `whatsapp`). */
  canal: string;
  tipo: TipoConversa;
  nome: string | null;
  contatoId: number | null;
  pessoaId: number | null;
  /** A IA responde nesta conversa. Grupo: sempre `false`. */
  iaLigada: boolean;
  /** Slug do app que atende; null = nenhum. */
  appResponsavel: string | null;
  /** Ticket em aberto da conversa; null = não há (sempre null em empresa sem atendimento). */
  ticketId: number | null;
  /** A conexão foi removida: enviar, assumir e alterar → 409 ERR_CONVERSA_SOMENTE_LEITURA. */
  somenteLeitura: boolean;
  ultimaMensagemEm: string | null;
  /** 1.56, com `mensagens:ler`: a mensagem fixada que vale agora; null = nenhuma. `texto` é resumido. */
  mensagemFixada?: { id: number; texto: string | null; ate: string | null } | null;
  /** 1.56: `false` = conversa nova para o WhatsApp, que uma conta limitada não inicia (409 ERR_CONTA_LIMITADA). */
  clienteJaEscreveu?: boolean;
  /**
   * 1.57: até quando dá para responder; null = o canal não tem prazo. Data que já passou = prazo fechado, e o envio responde
   * 422 ERR_JANELA_FECHADA. Abre de novo quando o cliente escreve.
   */
  respostaAte?: string | null;
  criadoEm: string;
  atualizadoEm: string;
}

/** 1.57: quem está no grupo. `contatoId` null = não é contato da empresa, e não pode ser mencionado. */
export interface ParticipanteGrupo {
  contatoId: number | null;
  /** null = não é contato ou não tem nome. */
  nome: string | null;
}

export interface ListarConversasParams {
  conexaoId?: number;
  contatoId?: number;
  pessoaId?: number;
  tipo?: TipoConversa;
  /** Data e hora ISO 8601 com fuso: só as conversas alteradas desde então. */
  atualizadoDesde?: string;
  pagina?: number;
  porPagina?: number;
}

/** 1.48: `conversas.criar`. */
export interface CriarConversa {
  conexaoId: number;
  contatoId: number;
}

/** Só o que vier muda; ao menos um campo. */
export interface DadosConversa {
  /** Liga ou pausa a IA só nesta conversa. Grupo → 400. */
  iaLigada?: boolean;
  /** Vincula o contato da conversa a uma pessoa (null desvincula). Exige também `pessoas:escrever`. */
  pessoaId?: number | null;
}

/** Mensagem lida pela conversa: `ticketId` é null nas novas; as antigas mantêm o número. Para as mensagens de um ticket, use `historico.doTicket`. */
export type MensagemConversa = Omit<Mensagem, "ticketId"> & { conversaId: number; ticketId: number | null };
