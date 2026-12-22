// API 1.40: origem e entidade na mídia (prender no envio, definirEntidade para prender/soltar).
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
