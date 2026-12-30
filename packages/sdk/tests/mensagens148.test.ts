import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { contextoLigacao, contextoMensagemConversa, criarCliente, type ArmazenamentoTokens } from "../src";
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

describe("criarCliente: API 1.48", () => {
  it("conversas: criar leva a chave de idempotência; marcarLida não tem corpo de resposta", async () => {
    nucleo.quando("POST", "/conversas", () => ({ status: 201, corpo: { id: 9 } }));
    nucleo.quando("POST", "/conversas/:id/lida", () => ({ status: 204 }));
    expect((await e().conversas.criar({ conexaoId: 1, contatoId: 2 }, { idempotencyKey: "k1" })).id).toBe(9);
    expect(ultima().corpo).toEqual({ conexaoId: 1, contatoId: 2 });
    expect(ultima().headers["idempotency-key"]).toBe("k1");
    await e().conversas.marcarLida(9);
    expect(ultima().caminho).toBe("/conversas/9/lida");
  });

  it("mensagens: buscar, editar e apagar", async () => {
    nucleo.quando("GET", "/mensagens", () => ({ dados: [{ id: 5, conversaId: 9, criadoEm: "2026-12-26T00:00:00.000Z" }], proximoCursor: null }));
    nucleo.quando("PATCH", "/mensagens/:id", () => ({ status: 200, corpo: { id: 5, texto: "novo", editada: true } }));
    nucleo.quando("DELETE", "/mensagens/:id", () => ({ status: 204 }));
    expect((await e().mensagens.buscar({ busca: "boleto", limite: 500 })).dados[0]!.conversaId).toBe(9);
    expect(ultima().consulta).toEqual({ busca: "boleto", limite: "500" });
    expect((await e().mensagens.editar(5, "novo")).editada).toBe(true);
    expect(ultima().corpo).toEqual({ texto: "novo" });
    await e().mensagens.apagar(5);
    expect(ultima().metodo).toBe("DELETE");
  });

  it("álbum e transcrição esperam mais que o timeout do cliente", async () => {
    const lento = criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 50, tokensInstalacao: instalacoes }).empresa(3);
    const demora = <T>(corpo: T) => async () => {
      await new Promise(r => setTimeout(r, 200));
      return { status: 200, corpo } as never;
    };
    nucleo.quando("POST", "/mensagens", demora({ whatsappMensagemId: "A", status: "enviada", itens: [{ midiaId: 1, whatsappMensagemId: "B" }, { midiaId: 2, whatsappMensagemId: null }] }));
    nucleo.quando("POST", "/mensagens/:id/transcrever", demora({ id: 5, transcricao: "oi", confianca: 0.9, nivel: "alta", sinais: [] }));
    const r = await lento.mensagens.enviar({ whatsappId: 1, destino: { conversaId: 9 }, conteudo: { album: true, midiaIds: [1, 2] } }, { idempotencyKey: "k" });
    expect(r.itens?.map(i => i.whatsappMensagemId)).toEqual(["B", null]);
    expect((await lento.mensagens.pedirTranscricao(5, { retranscrever: true })).nivel).toBe("alta");
    expect(ultima().corpo).toEqual({ retranscrever: true });
    expect(nucleo.chamadas.filter(x => x.caminho === "/mensagens")).toHaveLength(1);
  });

  it("filtros: contatos por tag e histórico com apagadas", async () => {
    nucleo.quando("GET", "/contatos", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    nucleo.quando("GET", "/conversas/:id/mensagens", () => ({ dados: [], proximoCursor: null }));
    await e().contatos.listar({ tags: [4, 5] });
    expect(ultima().consulta).toEqual({ tags: "4,5" });
    await e().historico.daConversa(9, { incluirApagadas: true });
    expect(ultima().consulta).toEqual({ incluirApagadas: "true" });
    await e().historico.daConversa(9);
    expect(ultima().consulta).toEqual({});
  });

  it("quem reagiu, votou ou respondeu (1.56)", async () => {
    const dados = [{ tipo: "reacao", emoji: "👍", contatoId: 3, deMim: false, em: "2026-12-30T10:00:00.000Z" }];
    nucleo.quando("GET", "/mensagens/:id/interacoes", () => ({ dados, pagina: 2, porPagina: 10, total: 11 }));
    expect((await e().mensagens.interacoes(5, { pagina: 2, porPagina: 10 })).dados).toEqual(dados);
    expect(ultima()).toMatchObject({ caminho: "/mensagens/5/interacoes", consulta: { pagina: "2", porPagina: "10" } });
  });

  it("contexto da ligação e origem da mensagem", () => {
    const ligacao = { evento: "conversa.ligacao-recebida" as const, contexto: { conexaoId: 1, contatoId: 2, mensagemId: 3 } };
    expect(contextoLigacao(ligacao)).toEqual({ conexaoId: 1, contatoId: 2, mensagemId: 3 });
    expect(contextoLigacao({ evento: "conversa.criada", contexto: {} })).toBeNull();
    const m = contextoMensagemConversa({ evento: "mensagem.enviada", contexto: { conversaId: 9, ticketId: null, contatoId: 2, origem: "celular" } });
    expect(m).toMatchObject({ conversaId: 9, ticketId: null, origem: "celular" });
  });
});
