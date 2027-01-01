import type { Chamadas } from "./conversas";
import type { ConviteGrupo, CriarGrupo, GrupoCriado, PedidoEntrada, ResponderPedidos, RespostaPedido } from "./tiposGrupos";

/** O WhatsApp leva até 20 s por passo, e criar tem mais de um. */
const ESPERA_CRIAR_MS = 90_000;
const ESPERA_MS = 60_000;

/**
 * 1.61: criar grupo e cuidar da entrada nele. Só onde a empresa liberou (`whatsapps.obter().grupos.administra`); senão → 422
 * ERR_GRUPOS_DESLIGADOS, com o porquê em `NucleoErro.motivo`. Os limites são da conexão, somando todos os apps: 429
 * ERR_LIMITE_GRUPOS ou 409 ERR_GRUPOS_PAUSADOS. 422 ERR_RESULTADO_INCERTO: o WhatsApp não respondeu e pode ter feito. Leia o
 * grupo antes de tentar de novo com outra chave.
 */
export const criarGrupos = ({ obter, criar }: Chamadas) => ({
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
    criar<{ dados: RespostaPedido[] }>(`/conversas/${conversaId}/grupo/pedidos`, dados, { ...o, esperaMinimaMs: ESPERA_MS })
});
