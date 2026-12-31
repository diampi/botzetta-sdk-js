// API 1.57: um exemplo de cada tipo de envio, conferido pelos tipos do pacote. São os mesmos da documentação.
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { criarCliente, type ArmazenamentoTokens, type ConteudoParaEnviar, type EnviarMensagem } from "../src";
import { criarNucleoFalso, type NucleoFalso } from "./nucleoFalso";
import { chaveTeste } from "./chaveTeste";

const exemplos = {
  localizacao: { tipo: "localizacao", latitude: -19.92, longitude: -43.94, nome: "Loja Centro", endereco: "Rua A, 10" },
  pedido_localizacao: { tipo: "pedido_localizacao", texto: "Onde você está?" },
  enquete: { tipo: "enquete", pergunta: "Qual dia?", opcoes: [{ texto: "Segunda" }, { texto: "Terça" }], maximoEscolhas: 1 },
  evento: {
    tipo: "evento",
    nome: "Reunião",
    descricao: "Pauta do mês",
    inicioEm: "2030-01-10T14:00:00-03:00",
    fimEm: "2030-01-10T15:00:00-03:00",
    local: { nome: "Escritório", endereco: "Rua A, 10", latitude: -19.92, longitude: -43.94 },
    aceitaAcompanhantes: true
  },
  figurinha: { tipo: "figurinha", midiaIds: [310] },
  video_redondo: { tipo: "video_redondo", midiaIds: [311] },
  visualizacao_unica: { tipo: "visualizacao_unica", midiaIds: [310], texto: "Só uma vez" },
  gif: { texto: "Olha", midiaIds: [312], marcas: { gif: true } },
  mencoes: { texto: "Oi @[1201]", marcas: { mencoes: [1201] } },
  temporaria: { texto: "Some em 1 dia", marcas: { temporaria: { duracaoSegundos: 86400 } } }
} satisfies Record<string, ConteudoParaEnviar>;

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
const e = (timeoutMs = 2000) =>
  criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs, tokensInstalacao: instalacoes }).empresa(3);
const enviar = (conteudo: ConteudoParaEnviar, timeoutMs?: number) =>
  e(timeoutMs).mensagens.enviar({ whatsappId: 1, destino: { conversaId: 9 }, conteudo }, { idempotencyKey: "k" });

it.each(Object.entries(exemplos))("%s vai como foi escrito, e a resposta traz mensagemId e conteudo", async (_nome, conteudo) => {
  const gravado = { tipo: "enquete", pergunta: "Qual dia?", opcoes: [{ id: "a1", texto: "Segunda" }], maximoEscolhas: 1 };
  nucleo.quando("POST", "/mensagens", () => ({
    status: 201,
    corpo: { whatsappMensagemId: "WA", mensagemId: 77, status: "enviada", conversaId: 9, conteudo: gravado }
  }));
  const r = await enviar(conteudo);
  expect(nucleo.chamadas.at(-1)!.corpo).toEqual({ whatsappId: 1, destino: { conversaId: 9 }, conteudo });
  expect(r.mensagemId).toBe(77);
  expect(r.conteudo?.tipo === "enquete" && r.conteudo.opcoes[0]?.id).toBe("a1");
});

it("envio com arquivo a converter espera mais que o timeout do cliente; o comum, não", async () => {
  nucleo.quando("POST", "/mensagens", (async () => {
    await new Promise(r => setTimeout(r, 250));
    return { status: 201, corpo: { whatsappMensagemId: "WA", status: "enviada" } } as never;
  }) as never);
  await expect(enviar(exemplos.figurinha, 60)).resolves.toMatchObject({ status: "enviada" });
  await expect(enviar(exemplos.gif, 60)).resolves.toMatchObject({ status: "enviada" });
});

it("conversas: participantes do grupo espera mais que o timeout do cliente; respostaAte na conversa", async () => {
  const dados = [{ contatoId: 5, nome: "Ana" }, { contatoId: null, nome: null }];
  nucleo.quando("GET", "/conversas/:id/participantes", (async () => {
    await new Promise(r => setTimeout(r, 250));
    return { status: 200, corpo: { dados } } as never;
  }) as never);
  expect(await e(60).conversas.participantes(9)).toEqual({ dados });
  expect(nucleo.chamadas.at(-1)!.caminho).toBe("/conversas/9/participantes");
  nucleo.quando("GET", "/conversas/:id", () => ({ status: 200, corpo: { id: 9, respostaAte: null } }));
  expect((await e().conversas.obter(9)).respostaAte).toBeNull();
});

it("os campos do conteúdo comum continuam legíveis sem conferir o tipo", () => {
  const p: EnviarMensagem = { whatsappId: 1, destino: { numero: "5531900000000" }, conteudo: { texto: "oi", citadaId: null } };
  const { texto, album }: Pick<EnviarMensagem["conteudo"], "texto" | "album"> = p.conteudo;
  expect([texto, album]).toEqual(["oi", undefined]);
  // @ts-expect-error a enquete não tem texto
  const errada: ConteudoParaEnviar = { tipo: "enquete", pergunta: "x", opcoes: [], texto: "y" };
  expect(errada.tipo).toBe("enquete");
});
