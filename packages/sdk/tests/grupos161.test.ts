// API 1.61: criar grupo e cuidar da entrada nele.
import { afterAll, beforeAll, expect, it } from "vitest";
import { criarCliente, type ArmazenamentoTokens, type EventoWebhook, type GrupoCriado, type NucleoErro, type PedidoEntrada } from "../src";
import { CATALOGO_ESCOPOS, CATALOGO_EVENTOS, contextoPedidoGrupo } from "../src/catalogos";
import { criarNucleoFalso, type NucleoFalso } from "./nucleoFalso";
import { chaveTeste } from "./chaveTeste";

let nucleo: NucleoFalso;
beforeAll(async () => {
  nucleo = await criarNucleoFalso();
});
afterAll(() => nucleo.fechar());

const instalacoes: ArmazenamentoTokens = {
  obter: async companyId => ({
    accessToken: "acesso", refreshToken: "refresh", expiraEm: new Date(Date.now() + 3_600_000), escopos: [], companyId, instalacaoId: companyId
  }),
  salvar: async () => undefined
};
const empresa = () =>
  criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 60, novasTentativas: 0, tokensInstalacao: instalacoes }).empresa(3);
const o = { idempotencyKey: "chave-1" };

it("cria esperando mais que o timeout do cliente, com a chave", async () => {
  const criado: GrupoCriado = { conversaId: 9, contatoId: 4, nome: "Turma", link: "https://chat.whatsapp.com/x", pendentes: [] };
  nucleo.quando("POST", "/grupos", (async () => {
    await new Promise(r => setTimeout(r, 250));
    return { status: 201, corpo: criado } as never;
  }) as never);
  expect(await empresa().grupos.criar({ whatsappId: 1, nome: "Turma" }, o)).toEqual(criado);
  expect(nucleo.chamadas.at(-1)).toMatchObject({ caminho: "/grupos", corpo: { whatsappId: 1, nome: "Turma" } });
});

it("convite e pedidos: caminhos e corpos", async () => {
  const pedido: PedidoEntrada = { id: "p_1", contatoId: null, nome: null, pedidoEm: null, origem: "link" };
  const convite = { link: "https://chat.whatsapp.com/x" };
  nucleo.quando("GET", "/conversas/:id/grupo/convite", () => ({ status: 200, corpo: convite }));
  nucleo.quando("POST", "/conversas/:id/grupo/convite", () => ({ status: 200, corpo: convite }));
  nucleo.quando("GET", "/conversas/:id/grupo/pedidos", () => ({ status: 200, corpo: { dados: [pedido] } }));
  nucleo.quando("POST", "/conversas/:id/grupo/pedidos", () => ({ status: 200, corpo: { dados: [{ id: "p_1", resultado: "feito" }] } }));
  const { grupos } = empresa();
  expect(await grupos.convite(9)).toEqual(convite);
  expect(await grupos.trocarConvite(9, o)).toEqual(convite);
  expect((await grupos.pedidos(9)).dados).toEqual([pedido]);
  expect((await grupos.responderPedidos(9, { acao: "aprovar", ids: ["p_1"] }, o)).dados[0]?.resultado).toBe("feito");
  expect(nucleo.chamadas.at(-1)).toMatchObject({ caminho: "/conversas/9/grupo/pedidos", corpo: { acao: "aprovar", ids: ["p_1"] } });
});

it("desligado pela empresa: o motivo chega no erro", async () => {
  nucleo.quando("POST", "/grupos", () => ({ status: 422, corpo: { error: "ERR_GRUPOS_DESLIGADOS", message: "x", motivo: "conexao" } }));
  const erro = (await empresa().grupos.criar({ whatsappId: 1, nome: "T" }, o).catch(e => e)) as NucleoErro;
  expect([erro.codigo, erro.motivo]).toEqual(["ERR_GRUPOS_DESLIGADOS", "conexao"]);
});

it("escopos de risco alto, e o evento pede grupos:escrever", () => {
  expect([CATALOGO_ESCOPOS["grupos:criar"].risco, CATALOGO_ESCOPOS["grupos:escrever"].risco]).toEqual(["alto", "alto"]);
  expect(CATALOGO_EVENTOS["grupo.pedido-alterado"]).toMatchObject({ escopo: "grupos:escrever", recursoTipo: "conversa" });
});

it("contextoPedidoGrupo: ação desconhecida, sem a pessoa e outro evento → null", () => {
  const ler = (evento: EventoWebhook["evento"], contexto?: EventoWebhook["contexto"]) => contextoPedidoGrupo({ evento, contexto });
  const contexto = { contatoId: 4, whatsappId: 1, acao: "pediu", participante: { id: "p_1", contatoId: 7 } };
  expect(ler("grupo.pedido-alterado", contexto)).toEqual(contexto);
  expect(ler("grupo.pedido-alterado", { ...contexto, acao: "aprovado" })).toBeNull();
  expect(ler("grupo.pedido-alterado", { ...contexto, participante: null })).toBeNull();
  expect(ler("grupo.atualizado", contexto)).toBeNull();
});
