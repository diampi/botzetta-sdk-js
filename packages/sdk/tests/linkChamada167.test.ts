// API 1.67: link de chamada, avulso e no evento.
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { criarCliente, type ArmazenamentoTokens, type ConteudoTipado } from "../src";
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

it("cria o link e repete com a mesma chave quando o WhatsApp falha", async () => {
  let vezes = 0;
  const link = { url: "https://call.whatsapp.com/video/abc", tipo: "video", inicioEm: null };
  nucleo.quando("POST", "/whatsapps/:id/links-chamada", () =>
    ++vezes === 1 ? { status: 503, corpo: { error: "ERR_CANAL_FALHOU" } } : { status: 201, corpo: link }
  );
  const { whatsapps } = criarCliente({
    url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 500, novasTentativas: 1, tokensInstalacao: instalacoes
  }).empresa(3);
  expect(await whatsapps.criarLinkChamada(7, { tipo: "video" }, { idempotencyKey: "k1" })).toEqual(link);
  const pedidos = nucleo.chamadas.filter(c => c.caminho.endsWith("/links-chamada"));
  expect(pedidos.map(c => [c.corpo, c.headers["idempotency-key"]])).toEqual(Array(2).fill([{ tipo: "video" }, "k1"]));
});

it("espera o WhatsApp, que pode demorar mais que o prazo comum", async () => {
  const prazos = vi.spyOn(AbortSignal, "timeout");
  nucleo.quando("POST", "/whatsapps/:id/links-chamada", () => ({ status: 201, corpo: {} }));
  nucleo.quando("POST", "/mensagens", () => ({ status: 201, corpo: {} }));
  const { whatsapps, mensagens } = criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 500, tokensInstalacao: instalacoes }).empresa(3);
  const evento = { tipo: "evento", nome: "Reunião", inicioEm: "2030-01-10T14:00:00-03:00" } as const;
  await whatsapps.criarLinkChamada(7, { tipo: "voz" }, { idempotencyKey: "k2" });
  await mensagens.enviar({ whatsappId: 7, destino: { conversaId: 1 }, conteudo: { ...evento, chamada: "voz" as const } }, { idempotencyKey: "k3" });
  await mensagens.enviar({ whatsappId: 7, destino: { conversaId: 1 }, conteudo: evento }, { idempotencyKey: "k4" });
  expect(prazos.mock.calls.map(([ms]) => ms)).toEqual([30_000, 45_000, 500]);
  prazos.mockRestore();
});

it("o evento aceita a chamada", () => {
  const evento: ConteudoTipado = { tipo: "evento", nome: "Reunião", inicioEm: "2030-01-10T14:00:00-03:00", chamada: "voz" };
  expect(evento).toMatchObject({ chamada: "voz" });
  // @ts-expect-error -- só voz ou vídeo
  const errado: ConteudoTipado = { tipo: "evento", nome: "Reunião", inicioEm: "2030-01-10T14:00:00-03:00", chamada: "audio" };
  expect(errado).toBeTruthy();
});
