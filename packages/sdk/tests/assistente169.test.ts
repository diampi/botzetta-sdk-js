import { afterEach, describe, expect, it, vi } from "vitest";
import { criarClienteBase } from "../src/cliente/base";
import { CATALOGO_ESCOPOS, ESCOPOS, ESCOPOS_SO_INTERNO } from "../src/escopos";

const resposta = (status: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

describe("1.69: em nome do usuário", () => {
  afterEach(() => vi.restoreAllMocks());

  it("usuarios:representar é de risco alto e só de app interno", () => {
    expect(ESCOPOS).toContain("usuarios:representar");
    expect(CATALOGO_ESCOPOS["usuarios:representar"].risco).toBe("alto");
    expect(ESCOPOS_SO_INTERNO).toContain("usuarios:representar");
  });

  it("assistente.catalogo() lê GET /catalogo-assistente", async () => {
    const corpo = { versaoApi: "1.69.0", operacoes: [], indisponiveis: [] };
    const fetchFalso = vi.fn(async () => resposta(200, corpo));
    const c = criarClienteBase({ url: "http://localhost:8080", obterToken: async () => "t", fetch: fetchFalso as unknown as typeof fetch });
    await expect(c.empresa(7).assistente.catalogo()).resolves.toEqual(corpo);
    expect(String((fetchFalso.mock.calls[0] as unknown[])[0])).toBe("http://localhost:8080/plataforma/catalogo-assistente");
  });

  it("ERR_TOKEN_USUARIO_INVALIDO não renova o token do app nem repete", async () => {
    const obterToken = vi.fn(async () => "t");
    const fetchFalso = vi.fn(async () => resposta(401, { error: "ERR_TOKEN_USUARIO_INVALIDO", message: "x" }));
    const c = criarClienteBase({ url: "http://localhost:8080", obterToken, fetch: fetchFalso as unknown as typeof fetch });
    await expect(c.empresa(7).assistente.catalogo()).rejects.toMatchObject({ codigo: "ERR_TOKEN_USUARIO_INVALIDO", status: 401 });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(obterToken).toHaveBeenCalledTimes(1);
  });
});
