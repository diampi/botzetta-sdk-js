// API 1.62: mudar o grupo e quem está nele.
import { afterAll, beforeAll, expect, it } from "vitest";
import { criarCliente, type ArmazenamentoTokens, type EditarGrupo } from "../src";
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
const { grupos } = criarCliente({
  url: "http://127.0.0.1:1", clientId: "c", chave: chaveTeste, tokensInstalacao: instalacoes
}).empresa(3);
const cliente = () =>
  criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 60, novasTentativas: 2, tokensInstalacao: instalacoes }).empresa(3).grupos;

it("caminhos, corpos e espera maior que o timeout", async () => {
  nucleo.quando("PATCH", "/conversas/:id/grupo", (async () => {
    await new Promise(r => setTimeout(r, 200));
    return { status: 200, corpo: { conversaId: 9, nome: "B" } } as never;
  }) as never);
  nucleo.quando("PUT", "/conversas/:id/participantes/:pid/administrador", () => ({ status: 200, corpo: { id: "p_1", administrador: true } }));
  nucleo.quando("DELETE", "/conversas/:id/participantes/:pid/administrador", () => ({ status: 204 }));
  nucleo.quando("DELETE", "/conversas/:id/participantes/:pid", () => ({ status: 204 }));
  nucleo.quando("POST", "/conversas/:id/grupo/sair", () => ({ status: 204 }));
  const g = cliente();
  expect(await g.editar(9, { nome: "B" })).toMatchObject({ nome: "B" });
  expect(nucleo.chamadas.at(-1)).toMatchObject({ metodo: "PATCH", caminho: "/conversas/9/grupo", corpo: { nome: "B" } });
  expect(await g.promover(9, "p_1")).toMatchObject({ administrador: true });
  await g.rebaixar(9, "p_1");
  expect(nucleo.chamadas.at(-1)).toMatchObject({ metodo: "DELETE", caminho: "/conversas/9/participantes/p_1/administrador" });
  await g.removerParticipante(9, "p_1");
  expect(nucleo.chamadas.at(-1)).toMatchObject({ metodo: "DELETE", caminho: "/conversas/9/participantes/p_1" });
  await g.sair(9, { idempotencyKey: "s-1" });
  expect(nucleo.chamadas.at(-1)).toMatchObject({ metodo: "POST", caminho: "/conversas/9/grupo/sair" });
});

it("só os tipos: um campo por chamada", () => {
  const certos: EditarGrupo[] = [
    { nome: "a" }, { descricao: null }, { midiaId: null }, { temporaria: null }, { temporaria: { duracaoSegundos: 86400 } },
    { regras: { aprovarEntrada: true } }
  ];
  // @ts-expect-error -- dois campos
  certos.push({ nome: "a", descricao: "b" });
  // @ts-expect-error -- duas regras
  certos.push({ regras: { aprovarEntrada: true, membrosAdicionam: true } });
  // @ts-expect-error -- prazo que o WhatsApp não tem
  certos.push({ temporaria: { duracaoSegundos: 60 } });
  expect(typeof grupos.editar).toBe("function");
});
