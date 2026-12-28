import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  criarCliente,
  criarClienteBase,
  criarVerificadorUsuario,
  limparCacheSessao,
  NucleoErro,
  revogarToken,
  trocarCodigo,
  urlTokenEndpoint,
  verificarWebhook
} from "../src";
import { criarNucleoFalso, type NucleoFalso } from "./nucleoFalso";
import { chaveTeste } from "./chaveTeste";

// API 1.44: a versão vai no cabeçalho X-API-Version e a URL não tem mais /v1.
let nucleo: NucleoFalso;
beforeAll(async () => {
  nucleo = await criarNucleoFalso();
});
afterAll(() => nucleo.fechar());
beforeEach(() => {
  nucleo.limpar();
  nucleo.pedidos.length = 0;
  limparCacheSessao();
});

const cred = () => ({ url: nucleo.url, clientId: "bzt_app_x", chave: chaveTeste, timeoutMs: 2000 });
const token = { access_token: "a", refresh_token: "r", expires_in: 3600, escopos: [], companyId: 3, instalacaoId: 1 };
const tokens = () => ({
  obter: async () => ({ accessToken: "a", refreshToken: "r", expiraEm: new Date(Date.now() + 3_600_000), escopos: [], companyId: 3, instalacaoId: 1 }),
  salvar: async () => {}
});
const cliente = () => criarCliente({ ...cred(), tokensInstalacao: tokens() }).empresa(3);

describe("versão da API no cabeçalho", () => {
  it("rotas da Plataforma saem sem versão na URL e com X-API-Version", async () => {
    nucleo.quando("GET", "/pessoas/:id", () => ({ id: 1 }));
    nucleo.quando("GET", "/apps/contribuicoes", () => ({ apps: [] }));
    nucleo.quando("POST", "/tickets/8/notas", () => ({ id: 2 }));
    await cliente().pessoas.obter(1);
    await cliente().apps.contribuicoes();
    await cliente().chamar("POST", "/tickets/8/notas", { corpo: {}, idempotencyKey: "k" });
    expect(nucleo.pedidos).toEqual([
      { url: "/plataforma/pessoas/1", versao: "v1" },
      { url: "/plataforma/apps/contribuicoes", versao: "v1" },
      { url: "/plataforma/tickets/8/notas", versao: "v1" }
    ]);
  });

  it("apps.chamar mantém a assinatura e manda a versão do app no cabeçalho", async () => {
    nucleo.quando("GET", "/plataforma/apps/agendamentos/v1/agendamentos", () => ({ versao: 1 }));
    nucleo.quando("GET", "/plataforma/apps/agendamentos/v2/agendamentos", () => ({ versao: 2 }));
    expect(await cliente().apps.chamar("agendamentos", 1, "GET", "agendamentos")).toEqual({ versao: 1 });
    expect(await cliente().apps.chamar("agendamentos", 2, "GET", "agendamentos")).toEqual({ versao: 2 });
    expect(nucleo.pedidos).toEqual([
      { url: "/plataforma/apps/agendamentos/agendamentos", versao: "v1" },
      { url: "/plataforma/apps/agendamentos/agendamentos", versao: "v2" }
    ]);
  });

  it("apps.chamar recusa caminho que na URL nova não seria do app", () => {
    for (const caminho of ["token", "icone/1.0.0", "v1/agendamentos", "/V2"]) {
      expect(() => cliente().apps.chamar("agendamentos", 1, "GET", caminho), caminho).toThrow(NucleoErro);
    }
    nucleo.quando("GET", "/plataforma/apps/agendamentos/v1/tokens", () => ({ ok: true }));
    return expect(cliente().apps.chamar("agendamentos", 1, "GET", "tokens")).resolves.toEqual({ ok: true });
  });

  it("cabecalhos() não troca a versão", async () => {
    nucleo.quando("GET", "/tags", () => ({ dados: [] }));
    const base = criarClienteBase({ url: nucleo.url, obterToken: async () => "t", cabecalhos: () => ({ "x-api-version": "v9" }) });
    await base.empresa(1).tags.listar();
    expect(nucleo.pedidos[0]!.versao).toBe("v1");
  });

  it("OAuth: token, revogação e `aud` da assertion na URL nova", async () => {
    nucleo.quando("POST", "/oauth/token", () => token);
    nucleo.quando("POST", "/oauth/revogar", () => ({}));
    await trocarCodigo(cred(), { code: "c", redirectUri: "https://x.com/cb", codeVerifier: "v" });
    expect(await revogarToken(cred(), "r")).toBe(true);
    expect(nucleo.pedidos).toEqual([
      { url: "/plataforma/oauth/token", versao: "v1" },
      { url: "/plataforma/oauth/revogar", versao: "v1" }
    ]);
    expect(urlTokenEndpoint("https://api.exemplo.com/")).toBe("https://api.exemplo.com/plataforma/oauth/token");
  });

  it("usuário e webhook: JWKS e sessão na URL nova", async () => {
    const op = { slug: "meuapp", companyId: 3, userId: 9 };
    await criarVerificadorUsuario({ slug: "meuapp", nucleoUrl: nucleo.url })(await nucleo.emitirTokenUsuario(op));
    expect(nucleo.pedidos).toEqual([
      { url: "/plataforma/.well-known/jwks.json", versao: "v1" },
      { url: "/plataforma/sessao", versao: "v1" }
    ]);
    const corpo = JSON.stringify({ id: "ent_1", evento: "pessoa.criada", companyId: 3 });
    const assinatura = await nucleo.assinarWebhook({ corpo, slug: "meuapp", evento: "pessoa.criada", entrega: "ent_1" });
    await verificarWebhook({ corpo, assinatura, entrega: "ent_1", slug: "meuapp", jwksUrl: nucleo.jwksUrl });
    expect(nucleo.pedidos.every(p => !p.url.includes("/v1"))).toBe(true);
  });

  it("jwksUrl antigo já configurado continua valendo, e a sessão vai para a URL nova", async () => {
    const jwksUrl = `${nucleo.url}/plataforma/v1/.well-known/jwks.json`;
    const usuario = await criarVerificadorUsuario({ slug: "meuapp", jwksUrl })(await nucleo.emitirTokenUsuario({ slug: "meuapp", companyId: 3, userId: 9 }));
    expect(usuario.usuarioId).toBe(9);
    expect(nucleo.pedidos.at(-1)).toEqual({ url: "/plataforma/sessao", versao: "v1" });
  });
});
