import type { Chamadas } from "./conversas";
import type { Grupo, ParticipanteGrupo } from "./tiposConversas";
import type { ConviteGrupo, CriarGrupo, EditarGrupo, GrupoCriado, PedidoEntrada, ResponderPedidos, RespostaPedido } from "./tiposGrupos";

/** O WhatsApp leva até 20 s por passo, e criar tem mais de um. */
const ESPERA_CRIAR_MS = 90_000;
const ESPERA_MS = 60_000;

const participante = (conversaId: number, id: string): string => `/conversas/${conversaId}/participantes/${encodeURIComponent(id)}`;

/**
 * 1.61: criar grupo e cuidar da entrada nele; 1.62: mudar o grupo e quem está nele. Só onde a empresa liberou (`whatsapps.obter().grupos.administra`); senão → 422
 * ERR_GRUPOS_DESLIGADOS, com o porquê em `NucleoErro.motivo`. Os limites são da conexão, somando todos os apps: 429
 * ERR_LIMITE_GRUPOS ou 409 ERR_GRUPOS_PAUSADOS. 422 ERR_RESULTADO_INCERTO: o WhatsApp não respondeu e pode ter feito. Leia o
 * grupo antes de tentar de novo com outra chave.
 */
export const criarGrupos = ({ obter, criar, escrever }: Chamadas) => ({
  /**
   * grupos:criar. O grupo nasce só com a conexão: as pessoas entram pelo `link`, que você manda por `mensagens.enviar`. Confira
   * `pendentes`: é o que não deu para fazer depois que o grupo já existia.
   */
  criar: (dados: CriarGrupo, o: { idempotencyKey: string }) =>
    criar<GrupoCriado>("/grupos", dados, { ...o, esperaMinimaMs: ESPERA_CRIAR_MS }),
  /** grupos:escrever. Quem tem o link entra no grupo ou pede para entrar: não o publique. */
  convite: (conversaId: number) => obter<ConviteGrupo>(`/conversas/${conversaId}/grupo/convite`, undefined, ESPERA_MS),
  /** grupos:escrever. O link antigo deixa de valer. */
  trocarConvite: (conversaId: number, o: { idempotencyKey: string }) =>
    criar<ConviteGrupo>(`/conversas/${conversaId}/grupo/convite`, {}, { ...o, esperaMinimaMs: ESPERA_MS }),
  /** grupos:escrever. Quem espera aprovação. Assine `grupo.pedido-alterado` em vez de consultar de tempos em tempos. */
  pedidos: (conversaId: number) => obter<{ dados: PedidoEntrada[] }>(`/conversas/${conversaId}/grupo/pedidos`, undefined, ESPERA_MS),
  /** grupos:escrever. Até 20 por chamada; confira o `resultado` de cada um. */
  responderPedidos: (conversaId: number, dados: ResponderPedidos, o: { idempotencyKey: string }) =>
    criar<{ dados: RespostaPedido[] }>(`/conversas/${conversaId}/grupo/pedidos`, dados, { ...o, esperaMinimaMs: ESPERA_MS }),
  /**
   * 1.62, grupos:escrever. Uma mudança por chamada: cada uma é uma operação no WhatsApp. O valor que já vale não gasta limite.
   * Devolve o grupo como ficou.
   */
  editar: (conversaId: number, mudanca: EditarGrupo) =>
    escrever<Grupo>("PATCH", `/conversas/${conversaId}/grupo`, mudanca, ESPERA_MS),
  /** 1.62, grupos:escrever. `participanteId` de `conversas.participantes`. Quem já saiu não dá erro. A própria conexão → 400: use `sair`. */
  removerParticipante: (conversaId: number, participanteId: string) =>
    escrever<void>("DELETE", participante(conversaId, participanteId), undefined, ESPERA_MS),
  /** 1.62, grupos:escrever. Torna administrador. */
  promover: (conversaId: number, participanteId: string) =>
    escrever<ParticipanteGrupo>("PUT", `${participante(conversaId, participanteId)}/administrador`, undefined, ESPERA_MS),
  /** 1.62, grupos:escrever. Deixa de ser administrador e continua no grupo. */
  rebaixar: (conversaId: number, participanteId: string) =>
    escrever<void>("DELETE", `${participante(conversaId, participanteId)}/administrador`, undefined, ESPERA_MS),
  /** 1.62, grupos:escrever. A conexão sai do grupo, e a conversa fica só para leitura. Voltar depende de um administrador de lá. */
  sair: (conversaId: number, o: { idempotencyKey: string }) =>
    criar<void>(`/conversas/${conversaId}/grupo/sair`, {}, { ...o, esperaMinimaMs: ESPERA_MS })
});
