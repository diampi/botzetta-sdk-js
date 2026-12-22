// API 1.40: origem e entidade na mídia (prender no envio, definirEntidade para prender/soltar); 1.41: listar.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { criarCliente, type ArmazenamentoTokens, type Midia } from "../src";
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
    accessToken: `acesso-empresa-${companyId}`,
    refreshToken: `refresh-${companyId}`,
    expiraEm: new Date(Date.now() + 3_600_000),
    escopos: [],
    companyId,
    instalacaoId: companyId
  }),
  salvar: async () => undefined
};
const empresa = () =>
  criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 2000, novasTentativas: 0, tokensInstalacao: instalacoes }).empresa(3);
const ultima = () => nucleo.chamadas.at(-1)!;

const midia: Midia = {
  id: 5,
  nomeOriginal: "foto.png",
  tipoMime: "image/png",
  tamanho: 8,
  url: "https://cdn.exemplo/foto.png",
  urlExpiraEm: null,
  origem: { tipo: "app", chaveId: null, app: "meuapp" },
  entidade: { dono: "meuapp", tipo: "agendamento", id: 7 },
  criadoEm: "2026-12-22T10:00:00.000Z"
};

describe("API 1.40: mídias", () => {
  it("enviar com entidade manda os campos entidade e entidadeId no formulário", async () => {
    nucleo.quando("POST", "/midias", () => ({ status: 201, corpo: midia }));
    const m = await empresa().midias.enviar({
      conteudo: new Uint8Array([1, 2, 3]),
      nome: "foto.png",
      tipoMime: "image/png",
      entidade: { tipo: "agendamento", id: 7 }
    });
    const corpo = String(ultima().corpo);
    expect(corpo).toContain('name="entidade"\r\n\r\nagendamento');
    expect(corpo).toContain('name="entidadeId"\r\n\r\n7');
    expect(m.entidade).toEqual({ dono: "meuapp", tipo: "agendamento", id: 7 });
    expect(m.criadoEm).toBe("2026-12-22T10:00:00.000Z");
  });

  it("definirEntidade prende (PUT com o objeto) e solta (null)", async () => {
    nucleo.quando("PUT", "/midias/:id/entidade", req => ({ ...midia, id: Number(req.params.id), entidade: (req.corpo as { entidade: unknown }).entidade ? midia.entidade : null }));
    const presa = await empresa().midias.definirEntidade(5, { tipo: "agendamento", id: 7 });
    expect([ultima().metodo, ultima().caminho]).toEqual(["PUT", "/midias/5/entidade"]);
    expect(ultima().corpo).toEqual({ entidade: { tipo: "agendamento", id: 7 } });
    expect(presa.entidade?.dono).toBe("meuapp");
    const solta = await empresa().midias.definirEntidade(5, null);
    expect(ultima().corpo).toEqual({ entidade: null });
    expect(solta.entidade).toBeNull();
  });

  it("presa a outro dono → NucleoErro 409 ERR_MIDIA_DE_OUTRO_DONO", async () => {
    nucleo.quando("PUT", "/midias/:id/entidade", () => ({
      status: 409,
      corpo: { error: "ERR_MIDIA_DE_OUTRO_DONO", message: "A mídia está presa a uma entidade de outro dono." }
    }));
    await expect(empresa().midias.definirEntidade(9, { tipo: "agendamento", id: 1 })).rejects.toMatchObject({
      status: 409,
      codigo: "ERR_MIDIA_DE_OUTRO_DONO"
    });
  });
});

describe("API 1.41: midias.listar", () => {
  const listada = { ...midia, ticketId: null, mensagemId: null, doCliente: null };

  it("sem filtros chama GET /midias sem consulta (origem conversa, como antes)", async () => {
    nucleo.quando("GET", "/midias", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    const r = await empresa().midias.listar();
    expect([ultima().metodo, ultima().caminho]).toEqual(["GET", "/midias"]);
    expect(ultima().consulta).toEqual({});
    expect(r.total).toBe(0);
  });

  it("manda os filtros do modo mídia e devolve os itens com os campos de conversa nulos", async () => {
    nucleo.quando("GET", "/midias", () => ({ dados: [listada], pagina: 2, porPagina: 10, total: 11 }));
    const r = await empresa().midias.listar({
      origem: "todas",
      entidadeDono: "meuapp",
      entidade: "agendamento",
      entidadeId: 7,
      tipo: "imagem",
      criadoDe: "2026-12-01",
      criadoAte: "2026-12-22",
      busca: "foto",
      pagina: 2,
      porPagina: 10
    });
    expect(ultima().consulta).toEqual({
      origem: "todas",
      entidadeDono: "meuapp",
      entidade: "agendamento",
      entidadeId: "7",
      tipo: "imagem",
      criadoDe: "2026-12-01",
      criadoAte: "2026-12-22",
      busca: "foto",
      pagina: "2",
      porPagina: "10"
    });
    expect(r.dados[0]).toMatchObject({ id: 5, ticketId: null, mensagemId: null, doCliente: null });
    expect(r.total).toBe(11);
  });

  it("conversa: ticketId e pessoaId vão na consulta", async () => {
    nucleo.quando("GET", "/midias", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    await empresa().midias.listar({ ticketId: 4, pessoaId: 8 });
    expect(ultima().consulta).toEqual({ ticketId: "4", pessoaId: "8" });
  });
});

describe("API 1.42: cópia e links", () => {
  const link = {
    id: 9,
    midiaId: 5,
    expiraEm: "2026-12-29T10:00:00.000Z",
    revogadoEm: null,
    ativo: true,
    acessos: 0,
    ultimoAcessoEm: null,
    criadoPor: { tipo: "app" as const, app: "meuapp", chaveId: null },
    criadoEm: "2026-12-22T10:00:00.000Z"
  };

  it("copiar manda POST /midias/:id/copias com a entidade (ou corpo vazio)", async () => {
    nucleo.quando("POST", "/midias/:id/copias", () => ({ status: 201, corpo: { ...midia, id: 6 } }));
    const copia = await empresa().midias.copiar(5, { entidade: { tipo: "pedido", id: 3 } });
    expect([ultima().metodo, ultima().caminho]).toEqual(["POST", "/midias/5/copias"]);
    expect(ultima().corpo).toEqual({ entidade: { tipo: "pedido", id: 3 } });
    expect(copia.id).toBe(6);
    await empresa().midias.copiar(5);
    expect(ultima().corpo).toEqual({});
  });

  it("criarLink manda a validade e devolve a url; listarLinks devolve a lista", async () => {
    nucleo.quando("POST", "/midias/:id/links", () => ({ status: 201, corpo: { ...link, url: "https://api.exemplo/plataforma/v1/publico/midias/t" } }));
    const criado = await empresa().midias.criarLink(5, { validadeHoras: 24 });
    expect([ultima().metodo, ultima().caminho]).toEqual(["POST", "/midias/5/links"]);
    expect(ultima().corpo).toEqual({ validadeHoras: 24 });
    expect(criado.url).toContain("/publico/midias/");
    await empresa().midias.criarLink(5);
    expect(ultima().corpo).toEqual({});

    nucleo.quando("GET", "/midias/:id/links", () => ({ dados: [link] }));
    const lista = await empresa().midias.listarLinks(5);
    expect([ultima().metodo, ultima().caminho]).toEqual(["GET", "/midias/5/links"]);
    expect(lista).toEqual([link]);
  });

  it("revogarLink manda DELETE /midias/links/:linkId", async () => {
    nucleo.quando("DELETE", "/midias/links/:linkId", () => ({ status: 204 }));
    await empresa().midias.revogarLink(9);
    expect([ultima().metodo, ultima().caminho]).toEqual(["DELETE", "/midias/links/9"]);
  });
});
