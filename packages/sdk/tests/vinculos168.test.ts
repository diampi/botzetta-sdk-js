// API 1.68: pessoas vinculadas.
import { afterAll, beforeAll, expect, it } from "vitest";
import { contextoComplementoPessoa, criarCliente, type ArmazenamentoTokens, type PessoaDetalhe, type TipoVinculo, type VinculoPessoa } from "../src";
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
const empresa = () =>
  criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 2000, novasTentativas: 0, tokensInstalacao: instalacoes }).empresa(3);
const ultima = () => nucleo.chamadas.at(-1)!;
const rota = () => [ultima().metodo, ultima().caminho];
const vinculo: VinculoPessoa = { id: 51, pessoa: { id: 9, nome: "ANA" }, relacao: "filho", observacao: null };

it("pessoas.vinculos: listar, criar, atualizar e remover", async () => {
  nucleo.quando("GET", "/pessoas/:id/vinculos", () => ({ dados: [vinculo] }));
  nucleo.quando("POST", "/pessoas/:id/vinculos", () => ({ status: 201, corpo: vinculo }));
  nucleo.quando("PATCH", "/pessoas/:id/vinculos/:filhoId", () => ({ ...vinculo, relacao: "irmao" }));
  nucleo.quando("DELETE", "/pessoas/:id/vinculos/:filhoId", () => ({ status: 204 }));
  const { vinculos } = empresa().pessoas;

  expect((await vinculos.listar(7)).dados).toEqual([vinculo]);
  expect(await vinculos.criar(7, { pessoaId: 9, relacao: "filho" }, { idempotencyKey: "v-1" })).toEqual(vinculo);
  expect([rota(), ultima().corpo, ultima().headers["idempotency-key"]]).toEqual([
    ["POST", "/pessoas/7/vinculos"], { pessoaId: 9, relacao: "filho" }, "v-1"
  ]);
  expect((await vinculos.atualizar(7, 51, { relacao: "irmao", observacao: null })).relacao).toBe("irmao");
  expect([rota(), ultima().corpo]).toEqual([["PATCH", "/pessoas/7/vinculos/51"], { relacao: "irmao", observacao: null }]);
  await expect(vinculos.remover(7, 51)).resolves.toBeUndefined();
  expect(rota()).toEqual(["DELETE", "/pessoas/7/vinculos/51"]);
});

it("tiposVinculo, filtros da listagem e a ficha com vínculos", async () => {
  const filho: TipoVinculo = { relacao: "filho", nome: "Filho(a)", inversa: "pai_mae" };
  nucleo.quando("GET", "/tipos-vinculo", () => ({ dados: [filho] }));
  nucleo.quando("GET", "/pessoas", () => ({ dados: [], pagina: 1, porPagina: 20, total: 0 }));
  nucleo.quando("GET", "/pessoas/:id", () => ({ id: 7, nome: "MARIA", vinculos: [vinculo] }));
  const e = empresa();
  expect((await e.tiposVinculo.listar()).dados).toEqual([filho]);
  await e.pessoas.listar({ vinculadaA: 7, relacao: "filho" });
  expect(ultima().consulta).toEqual({ vinculadaA: "7", relacao: "filho" });
  const ficha: PessoaDetalhe = await e.pessoas.obter(7);
  expect(ficha.vinculos?.[0]?.pessoa.nome).toBe("ANA");
});

it("contextoComplementoPessoa lê o complemento `vinculo`", () => {
  const contexto = { pessoaId: 7, complemento: "vinculo", acao: "removido", id: 51 };
  expect(contextoComplementoPessoa({ evento: "pessoa.atualizada", contexto })).toEqual(contexto);
});
