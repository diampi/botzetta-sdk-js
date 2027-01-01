// API 1.66: recusar ligações e o que o evento da ligação traz.
import { afterAll, beforeAll, expect, it } from "vitest";
import { criarCliente, type ArmazenamentoTokens, type ConteudoDoCanal, type ConteudoMensagem } from "../src";
import { CATALOGO_ESCOPOS, contextoLigacao } from "../src/catalogos";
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

it("liga e desliga a recusa na conexão", async () => {
  nucleo.quando("PATCH", "/whatsapps/:id", ({ corpo }) => ({ status: 200, corpo: { id: 7, ...(corpo as object) } }));
  const { whatsapps } = criarCliente({
    url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 60, novasTentativas: 0, tokensInstalacao: instalacoes
  }).empresa(3);
  expect((await whatsapps.alterar(7, { recusarLigacoes: true })).recusarLigacoes).toBe(true);
  expect(nucleo.chamadas.at(-1)!.corpo).toEqual({ recusarLigacoes: true });
  expect(CATALOGO_ESCOPOS["whatsapps:escrever"].risco).toBe("alto");
});

it("o evento diz a situação, se era vídeo e a hora; o do núcleo anterior continua lido", () => {
  const ids = { conexaoId: 1, contatoId: 2, mensagemId: 3 };
  const ler = (contexto: object) => contextoLigacao({ evento: "conversa.ligacao-recebida", contexto } as never);
  const nova = { ...ids, situacao: "recusada", video: null, ligouEm: "2027-01-01T12:00:00.000Z" };
  expect(ler(nova)).toEqual(nova);
  expect(ler(ids)).toEqual(ids);
  expect(ler({ ...ids, situacao: "outra", video: "sim", ligouEm: 5 })).toEqual({ ...ids, video: null });
});

it("só o Botzetta grava uma ligação: canal de app não a manda", () => {
  const ligacao: ConteudoMensagem = { tipo: "ligacao", situacao: "perdida", video: true };
  // @ts-expect-error -- `ligacao` não está entre os tipos do canal
  const doCanal: ConteudoDoCanal = ligacao;
  expect(doCanal.tipo).toBe("ligacao");
});
