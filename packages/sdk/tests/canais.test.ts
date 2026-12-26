import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { criarCliente, type ArmazenamentoTokens } from "../src";
import { criarNucleoFalso, type NucleoFalso } from "./nucleoFalso";
import { chaveTeste } from "./chaveTeste";

let nucleo: NucleoFalso;
beforeAll(async () => {
  nucleo = await criarNucleoFalso();
});
afterAll(() => nucleo.fechar());
beforeEach(() => nucleo.limpar());

/** Instalação válida por 1 h em qualquer empresa: o token leva a empresa no nome. */
const instalacoes: ArmazenamentoTokens = {
  obter: async companyId => ({
    accessToken: `acesso-empresa-${companyId}`,
    refreshToken: `refresh-${companyId}`,
    expiraEm: new Date(Date.now() + 3_600_000),
    escopos: [],
    companyId,
    instalacaoId: companyId
  }),
  salvar: async () => undefined
};
const cliente = () => criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 2000, tokensInstalacao: instalacoes });
const ultima = () => nucleo.chamadas.at(-1)!;

describe("criarCliente: API 1.47 (canais trazidos por app)", () => {
  it("conexões, mensagem recebida, situação e estado da conexão", async () => {
    nucleo.quando("GET", "/canais/conexoes", () => ({ dados: [{ id: 3, nome: "Suporte", status: "conectada" }] }));
    nucleo.quando("PATCH", "/canais/conexoes/:id", () => ({ status: 200, corpo: { id: 3, nome: "Suporte", status: "desconectada" } }));
    nucleo.quando("POST", "/canais/conexoes/:id/mensagens", () => ({ status: 202, corpo: { aceita: true } }));
    nucleo.quando("POST", "/canais/conexoes/:id/situacoes", () => ({ status: 202, corpo: { aceita: true } }));
    const e = cliente().empresa(3);
    expect((await e.canais.conexoes()).dados[0]!.id).toBe(3);
    expect((await e.canais.atualizarConexao(3, { status: "desconectada", motivo: "Token revogado" })).status).toBe("desconectada");
    const mensagem = {
      mensagemId: "41", conversa: { id: "777" }, contato: { nome: "Ana" }, texto: "Oi", enviadaEm: "2026-12-25T12:00:00.000Z"
    };
    expect(await e.canais.receber(3, mensagem)).toEqual({ aceita: true });
    expect([ultima().metodo, ultima().caminho, ultima().corpo]).toEqual(["POST", "/canais/conexoes/3/mensagens", mensagem]);
    await e.canais.situacao(3, { mensagemId: "W1", situacao: "entregue" });
    expect(ultima().corpo).toEqual({ mensagemId: "W1", situacao: "entregue" });
  });
});
