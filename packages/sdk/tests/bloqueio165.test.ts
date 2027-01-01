// API 1.65: bloquear e desbloquear o cliente de uma conversa.
import { afterAll, beforeAll, expect, it } from "vitest";
import { criarCliente, type ArmazenamentoTokens } from "../src";
import { CATALOGO_ESCOPOS, contextoConversa } from "../src/catalogos";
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

it("bloqueia e desbloqueia, e o filtro da lista vai como texto", async () => {
  nucleo.quando("PUT", "/conversas/:id/bloqueio", ({ corpo }) => ({
    status: 200, corpo: { ...(corpo as object), bloqueadaEm: null }
  }));
  nucleo.quando("GET", "/conversas", () => ({ status: 200, corpo: { dados: [], pagina: 1, porPagina: 50, total: 0 } }));
  const { conversas } = empresa();
  expect((await conversas.bloquear(9)).bloqueada).toBe(true);
  expect((await conversas.desbloquear(9)).bloqueada).toBe(false);
  await conversas.listar({ bloqueada: false });
  expect(nucleo.chamadas.at(-1)!.consulta).toEqual({ bloqueada: "false" });
});

it("escopo de risco alto, e o evento traz o estado", () => {
  expect(CATALOGO_ESCOPOS["conversas:bloquear"].risco).toBe("alto");
  const contexto = { conexaoId: 1, contatoId: 2, pessoaId: null, tipo: "individual", campos: ["bloqueada"], bloqueada: true };
  expect(contextoConversa({ evento: "conversa.atualizada", contexto } as never)).toMatchObject({ campos: ["bloqueada"], bloqueada: true });
});
