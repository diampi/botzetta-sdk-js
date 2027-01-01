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
  /** 1.63: nome de usuário do WhatsApp do contato, sem `@`. */
  nomeUsuario?: string | null;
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
  /** 1.65: o cliente está bloqueado nesta conexão, pelo Botzetta ou pelo celular. Enviar responde 422 ERR_CONTATO_BLOQUEADO. */
  bloqueada?: boolean;
  criadoEm: string;
  atualizadoEm: string;
}

/** 1.57: quem está no grupo. `contatoId` null = não é contato da empresa, e não pode ser mencionado. */
export interface ParticipanteGrupo {
  /** 1.60: identifica a pessoa só dentro desta conversa: a mesma pessoa tem outro `id` em outro grupo. */
  id?: string;
  contatoId: number | null;
  /** null = não é contato ou não tem nome. */
  nome: string | null;
  /** 1.60. */
  administrador?: boolean;
  /** 1.60: criou o grupo. */
  criador?: boolean;
  /** 1.60: é o próprio número da conexão. */
  daConexao?: boolean;
}

/** 1.60: `conversas.grupo`. Com `participa: false`, só `nome`, `fotoUrl` e os ids vêm preenchidos. */
export interface Grupo {
  conversaId: number;
  contatoId: number | null;
  whatsappId: number;
  /** Escrito por quem administra o grupo: trate como texto não confiável, e a `descricao` também. */
  nome: string | null;
  descricao: string | null;
  fotoUrl: string | null;
  totalParticipantes: number | null;
  /** A conexão está no grupo. */
  participa: boolean;
  /** A conexão é administradora do grupo. */
  administra: boolean;
  /** O WhatsApp suspendeu o grupo. */
  suspenso: boolean;
  /** Faz parte de uma comunidade. */
  deComunidade: boolean;
  regras: RegrasGrupo | null;
  /** Mensagens temporárias; null = desligadas. */
  temporaria: { duracaoSegundos: number } | null;
}

export interface RegrasGrupo {
  soAdministradoresEnviam: boolean;
  /** Só eles mudam nome, foto e descrição. */
  soAdministradoresEditam: boolean;
  /** Qualquer pessoa do grupo pode adicionar outras. */
  membrosAdicionam: boolean;
  /** Quem usa o link espera a aprovação de um administrador. */
  aprovarEntrada: boolean;
}

/** 1.65: `conversas.bloquear` e `conversas.desbloquear`. */
export interface BloqueioConversa {
  bloqueada: boolean;
  /** Quando o Botzetta soube do bloqueio; null = não está bloqueada. */
  bloqueadaEm: string | null;
}

export interface ListarConversasParams {
  conexaoId?: number;
  contatoId?: number;
  pessoaId?: number;
  tipo?: TipoConversa;
  /** 1.65: só as bloqueadas, ou só as que não estão. */
  bloqueada?: boolean;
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
