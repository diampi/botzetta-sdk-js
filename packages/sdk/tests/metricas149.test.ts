import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CATALOGO_ESCOPOS, criarCliente, ESCOPOS, type ArmazenamentoTokens } from "../src";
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
const e = () => criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 2000, tokensInstalacao: instalacoes }).empresa(3);
const ultima = () => nucleo.chamadas.at(-1)!;
const periodo = { de: "2026-11-01", ate: "2026-11-30" };

describe("criarCliente: API 1.49", () => {
  it("o escopo metricas:ler está no catálogo", () => {
    expect(ESCOPOS).toContain("metricas:ler");
    expect(CATALOGO_ESCOPOS["metricas:ler"].risco).toBe("medio");
  });

  it("métricas: cada rota com os seus filtros, listas separadas por vírgula", async () => {
    nucleo.quando("GET", "/metricas/mensagens", () => ({ recebidas: 1, enviadas: 2 }));
    nucleo.quando("GET", "/metricas/atendimentos", () => ({ novosContatos: 4 }));
    nucleo.quando("GET", "/metricas/atendimentos/serie", () => ({ total: 3, pontos: [] }));
    nucleo.quando("GET", "/metricas/atendimentos/itens", () => ({ dados: [], pagina: 2, porPagina: 1000, total: 0 }));
    expect((await e().metricas.mensagens({ ...periodo, intervalo: "dia", acumulado: true })).enviadas).toBe(2);
    expect(ultima().consulta).toEqual({ ...periodo, intervalo: "dia", acumulado: "true" });
    expect((await e().metricas.atendimentos({ ...periodo, usuarioIds: [1, 2], departamentoIds: [0], incluir: "legado" })).novosContatos).toBe(4);
    expect(ultima().consulta).toEqual({ ...periodo, usuarioIds: "1,2", departamentoIds: "0", incluir: "legado" });
    await e().metricas.serie({ ...periodo, conexaoIds: [7], intervalo: "hora" });
    expect(ultima().consulta).toEqual({ ...periodo, conexaoIds: "7", intervalo: "hora" });
    await e().metricas.itens({ status: ["open", "pending"], contatoIds: [5], pagina: 2, porPagina: 1000 });
    expect(ultima().consulta).toEqual({ status: "open,pending", contatoIds: "5", pagina: "2", porPagina: "1000" });
  });

  it("lista vazia chega vazia à API, nunca some do pedido", async () => {
    nucleo.quando("GET", "/metricas/atendimentos", () => ({}));
    nucleo.quando("GET", "/usuarios", () => ({ dados: [] }));
    await e().metricas.atendimentos({ ...periodo, usuarioIds: [] });
    expect(ultima().consulta).toEqual({ ...periodo, usuarioIds: "" });
    await e().usuarios.listar({ ids: [] });
    expect(ultima().consulta).toEqual({ ids: "" });
  });

  it("consulta demorada não é repetida", async () => {
    nucleo.quando("GET", "/metricas/atendimentos", () => ({ status: 503, corpo: { error: "ERR_CONSULTA_DEMORADA", message: "x" } }));
    await expect(e().metricas.atendimentos(periodo)).rejects.toMatchObject({ codigo: "ERR_CONSULTA_DEMORADA", status: 503 });
    expect(nucleo.chamadas).toHaveLength(1);
  });

  it("histórico do ticket e filtros de usuários", async () => {
    nucleo.quando("GET", "/tickets/:id/historico", () => ({ dados: [{ id: 1, tipo: "create", usuarioId: null, departamentoId: null, criadoEm: "x" }] }));
    nucleo.quando("GET", "/usuarios", () => ({ dados: [] }));
    expect((await e().tickets.historico(8)).dados[0]!.tipo).toBe("create");
    expect(ultima().caminho).toBe("/tickets/8/historico");
    await e().usuarios.listar({ mesmaEquipeDe: 4 });
    expect(ultima().consulta).toEqual({ mesmaEquipeDe: "4" });
    await e().usuarios.listar({ ids: [1, 2], incluirExcluidos: true });
    expect(ultima().consulta).toEqual({ ids: "1,2", incluirExcluidos: "true" });
  });
});
