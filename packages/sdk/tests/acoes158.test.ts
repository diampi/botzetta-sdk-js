// API 1.58: reagir, votar, responder a evento e fixar.
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { criarCliente, NucleoErro, type ArmazenamentoTokens } from "../src";
import { criarNucleoFalso, type NucleoFalso } from "./nucleoFalso";
import { chaveTeste } from "./chaveTeste";

let nucleo: NucleoFalso;
beforeAll(async () => {
  nucleo = await criarNucleoFalso();
});
afterAll(() => nucleo.fechar());
beforeEach(() => nucleo.limpar());

const instalacoes: ArmazenamentoTokens = {
  obter: async companyId => ({
    accessToken: "acesso", refreshToken: "refresh", expiraEm: new Date(Date.now() + 3_600_000), escopos: [], companyId, instalacaoId: companyId
  }),
  salvar: async () => undefined
};
const { mensagens } = {
  get mensagens() {
    return () => criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, tokensInstalacao: instalacoes }).empresa(3).mensagens;
  }
};
type Mensagens = ReturnType<typeof mensagens>;

it.each<[string, string, object, (m: Mensagens) => Promise<unknown>]>([
  ["reagir", "reacao", { emoji: "👍" }, m => m.reagir(7, "👍")],
  ["votar", "voto", { opcoes: ["a1"] }, m => m.votar(7, ["a1"])],
  ["responderEvento", "resposta-evento", { resposta: "vou" }, m => m.responderEvento(7, "vou")],
  ["responderEvento", "resposta-evento", { resposta: "talvez", acompanhantes: 2 }, m => m.responderEvento(7, "talvez", { acompanhantes: 2 })],
  ["fixar", "fixacao", { duracaoSegundos: 86400 }, m => m.fixar(7, 86400)]
])("%s: PUT com o corpo certo, e devolve como a mensagem ficou", async (_nome, caminho, corpo, fazer) => {
  const interacoes = { reacoes: [], votos: null, respostas: { vou: 1, naoVou: 0, talvez: 0, minha: "vou" }, fixada: null };
  nucleo.quando("PUT", `/mensagens/7/${caminho}`, () => ({ status: 200, corpo: { mensagemId: 7, interacoes } }));
  expect(await fazer(mensagens())).toEqual({ mensagemId: 7, interacoes });
  expect(nucleo.chamadas.at(-1)!.corpo).toEqual(corpo);
});

it.each<[string, (m: Mensagens) => Promise<unknown>]>([
  ["reacao", m => m.retirarReacao(7)],
  ["voto", m => m.retirarVoto(7)],
  ["fixacao", m => m.desafixar(7)]
])("retirar %s: DELETE, sem resposta", async (caminho, retirar) => {
  nucleo.quando("DELETE", `/mensagens/7/${caminho}`, () => ({ status: 204 }));
  expect(await retirar(mensagens())).toBeUndefined();
  expect(nucleo.chamadas.at(-1)!.metodo).toBe("DELETE");
});

it("1.64 — buscarItensDoPedido: POST sem dados, e devolve a situação", async () => {
  nucleo.quando("POST", "/mensagens/7/itens-do-pedido", () => ({ status: 202, corpo: { itensSituacao: "buscando" } }));
  expect(await mensagens().buscarItensDoPedido(7)).toEqual({ itensSituacao: "buscando" });
});

it("ERR_ACAO_INDISPONIVEL é definitivo e traz o motivo; nos outros erros ele é nulo", async () => {
  nucleo.quando("PUT", "/mensagens/7/voto", () => ({
    status: 422, corpo: { error: "ERR_ACAO_INDISPONIVEL", message: "A enquete já foi encerrada.", motivo: "enquete_encerrada" }
  }));
  const erro = await mensagens().votar(7, ["a1"]).catch(e => e);
  expect(erro).toBeInstanceOf(NucleoErro);
  expect(erro).toMatchObject({ codigo: "ERR_ACAO_INDISPONIVEL", motivo: "enquete_encerrada", final: true });
  nucleo.quando("PUT", "/mensagens/7/reacao", () => ({ status: 404, corpo: { error: "ERR_NAO_ENCONTRADO", message: "x" } }));
  expect(await mensagens().reagir(7, "👍").catch(e => e)).toMatchObject({ motivo: null });
});
