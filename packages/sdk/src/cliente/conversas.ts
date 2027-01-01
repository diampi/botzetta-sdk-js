import type { BloqueioConversa, Conversa, CriarConversa, DadosConversa, Grupo, ListarConversasParams, Paginado, ParticipanteGrupo } from "./tipos";

/** As chamadas do cliente, já com o contexto da empresa. */
export interface Chamadas {
  /** Repetida em 5xx. `esperaMinimaMs`: vale mesmo com um `timeoutMs` menor. */
  obter: <T>(caminho: string, consulta?: Record<string, string | number | undefined>, esperaMinimaMs?: number) => Promise<T>;
  escrever: <T>(metodo: string, caminho: string, corpo?: unknown, esperaMinimaMs?: number) => Promise<T>;
  criar: <T>(caminho: string, corpo: unknown, o: { idempotencyKey: string; esperaMinimaMs?: number }) => Promise<T>;
}

export const criarConversas = ({ obter, escrever, criar }: Chamadas) => ({
  listar: (p: ListarConversasParams = {}) =>
    obter<Paginado<Conversa>>("/conversas", {
      conexaoId: p.conexaoId,
      contatoId: p.contatoId,
      pessoaId: p.pessoaId,
      tipo: p.tipo,
      bloqueada: p.bloqueada === undefined ? undefined : String(p.bloqueada),
      atualizadoDesde: p.atualizadoDesde,
      pagina: p.pagina,
      porPagina: p.porPagina
    }),
  /** Id de uma conversa que foi unificada a outra → devolve a que ficou (confira o `id`). */
  obter: (id: number) => obter<Conversa>(`/conversas/${id}`),
  /**
   * 1.57: quem está no grupo agora, inclusive a própria conta. `contatoId` null = não é contato da empresa; só quem tem pode
   * ir em `conteudo.marcas.mencoes`. Sem telefone. Individual → 400; conexão fora do ar → 409 ERR_WHATSAPP_DESCONECTADO.
   */
  participantes: (id: number) => obter<{ dados: ParticipanteGrupo[] }>(`/conversas/${id}/participantes`, undefined, 30_000),
  /**
   * 1.60: os dados do grupo, lidos do WhatsApp (guardados por até 1 h). Individual → 400; canal sem grupo → 422. Reler demais →
   * 429 ERR_LIMITE_GRUPOS: espere os eventos `grupo.*` em vez de consultar de tempos em tempos.
   */
  grupo: (id: number) => obter<Grupo>(`/conversas/${id}/grupo`, undefined, 30_000),
  /**
   * 1.48, conversas:escrever e contatos:ler: a conversa deste contato nesta conexão, criada se faltar. Não manda nada
   * ao cliente. Contato de outro canal → 422 ERR_DESTINO_SEM_CANAL.
   */
  criar: (dados: CriarConversa, o: { idempotencyKey: string }) => criar<Conversa>("/conversas", dados, o),
  /** 1.48, conversas:escrever: marca as recebidas como lidas no Botzetta. O cliente não é avisado. */
  marcarLida: (id: number) => escrever<void>("POST", `/conversas/${id}/lida`),
  atualizar: (id: number, dados: DadosConversa) => escrever<Conversa>("PATCH", `/conversas/${id}`, dados),
  /**
   * 1.65, conversas:bloquear: o cliente deixa de alcançar esta conexão pelo WhatsApp, e as outras não mudam. Repetir não faz nada. Bloquear
   * não é a recusa de mensagens (`pessoas.registrarRecusa`): uma não muda a outra. Grupo, conexão removida ou cliente que o
   * WhatsApp não identifica → 422 ERR_ACAO_INDISPONIVEL, com `motivo`. Na conexão oficial da Meta, só quem escreveu nas
   * últimas 24 h pode ser bloqueado (422 ERR_JANELA_FECHADA). Até 20 por minuto em cada conexão (429).
   */
  bloquear: (id: number) =>
    escrever<BloqueioConversa>("PUT", `/conversas/${id}/bloqueio`, { bloqueada: true }, 30_000),
  /** 1.65, conversas:bloquear. Quem pediu para não receber mensagens continua sem receber. */
  desbloquear: (id: number) =>
    escrever<BloqueioConversa>("PUT", `/conversas/${id}/bloqueio`, { bloqueada: false }, 30_000),
  /**
   * Só app interno (parceiro e chave → 403 ERR_ATOR_NAO_PERMITIDO). O app passa a atender a conversa; com ticket em
   * aberto valem as regras de `tickets.assumir`. Outro app → 409 ERR_CONVERSA_COM_OUTRO_APP; empresa com atendimento
   * e sem ticket em aberto → 409 ERR_CONVERSA_SEM_TICKET. Idempotente.
   */
  assumir: (id: number) => escrever<Conversa>("POST", `/conversas/${id}/assumir`),
  /** Só app interno. Idempotente; de outro app → 409. */
  liberar: (id: number) => escrever<Conversa>("POST", `/conversas/${id}/liberar`)
});
