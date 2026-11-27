import { createHmac } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  AppError,
  CABECALHO_ASSINATURA_EMPRESA,
  CATALOGO_ESCOPOS,
  ESCOPOS,
  ESCOPOS_SO_CHAVE,
  criarClienteBase,
  verificarWebhookEmpresa
} from "../src";
import { criarNucleoFalso, type NucleoFalso } from "./nucleoFalso";

let nucleo: NucleoFalso;
beforeAll(async () => {
  nucleo = await criarNucleoFalso();
});
afterAll(() => nucleo.fechar());
beforeEach(() => nucleo.limpar());

// Chave de integração da empresa: o token é a própria chave bzk_live_….
const cliente = () =>
  criarClienteBase({ url: nucleo.url, obterToken: async () => "bzk_live_teste", timeoutMs: 2000, novasTentativas: 1 }).empresa(3);
const webhook = (id: number) => ({
  id,
  nome: `n8n ${id}`,
  url: "https://n8n.exemplo.com/webhook/abc",
  urlMascarada: false,
  eventos: ["pessoa.criada"],
  ativo: true,
  status: "ativo",
  segredoMascarado: "whsec_…abcd",
  falhandoDesde: null,
  desativadoEm: null,
  motivo: null,
  criadoEm: "2026-11-27T12:00:00.000Z",
  ultimaEntrega: null,
  origem: { tipo: "chave", chaveId: 5, chaveNome: "n8n", chaveValida: true }
});

describe("API 1.15: escopos de webhooks", () => {
  it("webhooks:ler (médio) e webhooks:escrever (alto) existem e são só de chave", () => {
    expect(ESCOPOS).toContain("webhooks:ler");
    expect(ESCOPOS).toContain("webhooks:escrever");
    expect(CATALOGO_ESCOPOS["webhooks:ler"].risco).toBe("medio");
    expect(CATALOGO_ESCOPOS["webhooks:escrever"].risco).toBe("alto");
    expect([...ESCOPOS_SO_CHAVE].sort()).toEqual(["webhooks:escrever", "webhooks:ler"]);
  });
});

describe("API 1.15: cliente webhooksEmpresa", () => {
  it("criar faz POST sem Idempotency-Key e não repete em 5xx", async () => {
    let n = 0;
    nucleo.quando("POST", "/webhooks-empresa", () => {
      n++;
      return { status: 503, corpo: { error: "ERR_INDISPONIVEL", message: "x" } };
    });
    await expect(
      cliente().webhooksEmpresa.criar({ nome: "n8n", url: "https://n8n.exemplo.com/w", eventos: ["pessoa.criada"] })
    ).rejects.toMatchObject({ status: 503 });
    expect(n).toBe(1);
    expect(nucleo.chamadas[0]!.headers["idempotency-key"]).toBeUndefined();
    expect(nucleo.chamadas[0]!.headers.authorization).toBe("Bearer bzk_live_teste");
  });

  it("criar devolve o webhook e o segredo", async () => {
    nucleo.quando("POST", "/webhooks-empresa", () => ({ status: 201, corpo: { webhook: webhook(1), segredo: "whsec_x" } }));
    const r = await cliente().webhooksEmpresa.criar({ nome: "n8n", url: "https://n8n.exemplo.com/w", eventos: ["pessoa.criada"] });
    expect(r.segredo).toBe("whsec_x");
    expect(r.webhook.origem.tipo).toBe("chave");
  });

  it("listar, obter, atualizar, excluir, regenerar, reativar, testar, entregas e reenviar usam as rotas certas", async () => {
    nucleo.quando("GET", "/webhooks-empresa/eventos", () => ({ eventos: [] }));
    nucleo.quando("GET", "/webhooks-empresa", () => ({ dados: [webhook(1)], planoPermite: true, limite: 100 }));
    nucleo.quando("GET", "/webhooks-empresa/:id", req => ({ corpo: webhook(Number(req.params.id)) }));
    nucleo.quando("PUT", "/webhooks-empresa/:id", req => ({ corpo: webhook(Number(req.params.id)) }));
    nucleo.quando("DELETE", "/webhooks-empresa/:id", () => ({ status: 204 }));
    nucleo.quando("POST", "/webhooks-empresa/:id/regenerar-segredo", req => ({ webhook: webhook(Number(req.params.id)), segredo: "whsec_y" }));
    nucleo.quando("POST", "/webhooks-empresa/:id/reativar", () => ({ reenfileiradas: 2 }));
    nucleo.quando("POST", "/webhooks-empresa/:id/testar", () => ({ corpo: { ok: true, status: 200, duracaoMs: 10, erro: null } }));
    nucleo.quando("GET", "/webhooks-empresa/:id/entregas", () => ({ entregas: [], proximo: null }));
    nucleo.quando("POST", "/webhooks-empresa/:id/entregas/:entregaId/reenviar", req => ({ corpo: { id: req.params.entregaId, status: "pendente" } }));

    const w = cliente().webhooksEmpresa;
    await w.eventos();
    expect((await w.listar()).limite).toBe(100);
    await w.obter(4);
    await w.atualizar(4, { eventos: ["pessoa.atualizada"] });
    await w.excluir(4);
    expect((await w.regenerarSegredo(4)).segredo).toBe("whsec_y");
    await w.reativar(4);
    await w.testar(4);
    await w.entregas(4, { status: "falhou", limite: 10 });
    await w.reenviar(4, "ent_1");

    expect(nucleo.chamadas.map(c => `${c.metodo} ${c.caminho}`)).toEqual([
      "GET /webhooks-empresa/eventos",
      "GET /webhooks-empresa",
      "GET /webhooks-empresa/4",
      "PUT /webhooks-empresa/4",
      "DELETE /webhooks-empresa/4",
      "POST /webhooks-empresa/4/regenerar-segredo",
      "POST /webhooks-empresa/4/reativar",
      "POST /webhooks-empresa/4/testar",
      "GET /webhooks-empresa/4/entregas",
      "POST /webhooks-empresa/4/entregas/ent_1/reenviar"
    ]);
    expect(nucleo.chamadas[8]!.consulta).toMatchObject({ status: "falhou", limite: "10" });
  });
});

describe("API 1.15: verificarWebhookEmpresa", () => {
  const corpo = JSON.stringify({
    id: "evt_1",
    evento: "pessoa.criada",
    versao: "1",
    companyId: 3,
    recurso: { tipo: "pessoa", id: 42 },
    ocorridoEm: "2026-11-27T12:00:00.000Z"
  });
  const agora = 1_800_000_000_000;
  const t = Math.floor(agora / 1000);
  const assinar = (segredo: string, tt = t, c = corpo) =>
    `t=${tt},v1=${createHmac("sha256", segredo).update(`${tt}.${c}`, "utf8").digest("hex")}`;
  const falha = (f: () => unknown): AppError => {
    try {
      f();
    } catch (e) {
      return e as AppError;
    }
    throw new Error("não falhou");
  };

  it("o cabeçalho é botzetta-webhook-assinatura", () => {
    expect(CABECALHO_ASSINATURA_EMPRESA).toBe("botzetta-webhook-assinatura");
  });

  it("aceita a assinatura certa (string ou Buffer) e devolve o evento", () => {
    const ev = verificarWebhookEmpresa({ corpo, assinatura: assinar("whsec_a"), segredo: "whsec_a", agora });
    expect(ev.recurso.id).toBe(42);
    expect(verificarWebhookEmpresa({ corpo: Buffer.from(corpo), assinatura: assinar("whsec_a"), segredo: "whsec_a", agora }).id).toBe("evt_1");
  });

  it("aceita qualquer um dos segredos durante a troca", () => {
    expect(verificarWebhookEmpresa({ corpo, assinatura: assinar("whsec_velho"), segredo: ["whsec_novo", "whsec_velho"], agora }).id).toBe("evt_1");
  });

  it("recusa segredo errado, corpo alterado, cabeçalho ausente ou malformado e assinatura velha", () => {
    expect(falha(() => verificarWebhookEmpresa({ corpo, assinatura: assinar("outro"), segredo: "whsec_a", agora })).codigo).toBe("ERR_WEBHOOK_ASSINATURA_INVALIDA");
    expect(falha(() => verificarWebhookEmpresa({ corpo: corpo + " ", assinatura: assinar("whsec_a"), segredo: "whsec_a", agora })).status).toBe(401);
    expect(falha(() => verificarWebhookEmpresa({ corpo, assinatura: undefined, segredo: "whsec_a", agora })).status).toBe(401);
    expect(falha(() => verificarWebhookEmpresa({ corpo, assinatura: "t=abc,v1=zz", segredo: "whsec_a", agora })).status).toBe(401);
    expect(falha(() => verificarWebhookEmpresa({ corpo, assinatura: assinar("whsec_a", t - 301), segredo: "whsec_a", agora })).status).toBe(401);
  });
});
