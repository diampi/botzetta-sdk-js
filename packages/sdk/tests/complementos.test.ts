// API 1.12: complementos da pessoa (contatos, documentos, endereços e tipos), catálogos e o contexto
// de `pessoa.atualizada`.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { contextoAppResponsavel, contextoCamposPessoa, contextoComplementoPessoa, contextoMensagem, criarCliente, NucleoErro, type ArmazenamentoTokens, type EventoWebhook, type PessoaDetalhe } from "../src";
import { contextoComplementoPessoa as doCatalogo } from "../src/catalogos";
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
const rota = () => [ultima().metodo, ultima().caminho];

const contato = { id: 11, tipo: "whatsapp", valor: "5511999990000", observacao: null };
const documento = {
  id: 21,
  tipo: { id: 2, nome: "CPF" },
  numero: "12345678909",
  dataEmissao: "2020-01-31",
  orgaoEmissor: null,
  ufEmissao: "SP",
  dataValidade: null,
  observacao: null
};
const endereco = {
  id: 31,
  tipo: { id: 4, nome: "Residencial" },
  nome: null,
  cep: "01001000",
  logradouro: "Praça da Sé",
  numero: "1",
  complemento: null,
  bairro: "Sé",
  cidade: { id: 3550308, nome: "São Paulo", uf: "SP" },
  contato: null,
  telefone: null,
  padrao: true,
  observacao: null
};

/** Registra as 4 rotas de um complemento no núcleo falso. */
function rotasComplemento(recurso: string, filho: Record<string, unknown>) {
  nucleo.quando("GET", `/pessoas/:id/${recurso}`, () => ({ dados: [filho] }));
  nucleo.quando("POST", `/pessoas/:id/${recurso}`, req => ({ status: 201, corpo: { ...filho, ...(req.corpo as object) } }));
  nucleo.quando("PATCH", `/pessoas/:id/${recurso}/:filhoId`, req => ({ ...filho, id: Number(req.params.filhoId), ...(req.corpo as object) }));
  nucleo.quando("DELETE", `/pessoas/:id/${recurso}/:filhoId`, () => ({ status: 204 }));
}

describe("API 1.12: complementos da pessoa", () => {
  it("contatos: listar, criar com Idempotency-Key, atualizar (PATCH) e remover (DELETE 204)", async () => {
    rotasComplemento("contatos", contato);
    const c = empresa().pessoas.contatos;

    const lista = await c.listar(7);
    expect(rota()).toEqual(["GET", "/pessoas/7/contatos"]);
    expect(lista.dados[0]!.valor).toBe("5511999990000");

    const novo = await c.criar(7, { tipo: "email", valor: "ana@exemplo.com" }, { idempotencyKey: "ct-1" });
    expect(rota()).toEqual(["POST", "/pessoas/7/contatos"]);
    expect(ultima().headers["idempotency-key"]).toBe("ct-1");
    expect(ultima().corpo).toEqual({ tipo: "email", valor: "ana@exemplo.com" });
    expect(novo.tipo).toBe("email");

    const alterado = await c.atualizar(7, 11, { observacao: "comercial" });
    expect(rota()).toEqual(["PATCH", "/pessoas/7/contatos/11"]);
    expect(ultima().headers["idempotency-key"]).toBeUndefined();
    expect(alterado.observacao).toBe("comercial");

    await expect(c.remover(7, 11)).resolves.toBeUndefined();
    expect(rota()).toEqual(["DELETE", "/pessoas/7/contatos/11"]);
    expect(ultima().headers["idempotency-key"]).toBeUndefined();
  });

  it("documentos: rotas, corpo com tipoId e null para limpar", async () => {
    rotasComplemento("documentos", documento);
    const d = empresa().pessoas.documentos;

    expect((await d.listar(7)).dados[0]!.tipo).toEqual({ id: 2, nome: "CPF" });
    await d.criar(7, { tipoId: 2, numero: "12345678909", dataEmissao: "2020-01-31" }, { idempotencyKey: "doc-1" });
    expect(ultima().corpo).toEqual({ tipoId: 2, numero: "12345678909", dataEmissao: "2020-01-31" });
    expect(ultima().headers["idempotency-key"]).toBe("doc-1");
    await d.atualizar(7, 21, { dataValidade: null });
    expect(rota()).toEqual(["PATCH", "/pessoas/7/documentos/21"]);
    expect(ultima().corpo).toEqual({ dataValidade: null });
    await d.remover(7, 21);
    expect(rota()).toEqual(["DELETE", "/pessoas/7/documentos/21"]);
  });

  it("endereços: rotas e corpo com tipoId e cidadeId", async () => {
    rotasComplemento("enderecos", endereco);
    const e = empresa().pessoas.enderecos;

    expect((await e.listar(7)).dados[0]!.cidade?.uf).toBe("SP");
    await e.criar(7, { tipoId: 4, cidadeId: 3550308, logradouro: "Praça da Sé", padrao: true }, { idempotencyKey: "end-1" });
    expect(rota()).toEqual(["POST", "/pessoas/7/enderecos"]);
    expect(ultima().corpo).toEqual({ tipoId: 4, cidadeId: 3550308, logradouro: "Praça da Sé", padrao: true });
    await e.atualizar(7, 31, { complemento: null, padrao: true });
    expect(rota()).toEqual(["PATCH", "/pessoas/7/enderecos/31"]);
    await e.remover(7, 31);
    expect(rota()).toEqual(["DELETE", "/pessoas/7/enderecos/31"]);
  });

  it("definirTipos: PUT /pessoas/:id/tipos com o conjunto", async () => {
    nucleo.quando("PUT", "/pessoas/:id/tipos", req => ({ tipos: (req.corpo as { tipos: number[] }).tipos.map(id => ({ id, nome: `Tipo ${id}` })) }));
    const r = await empresa().pessoas.definirTipos(7, [1, 2]);
    expect(rota()).toEqual(["PUT", "/pessoas/7/tipos"]);
    expect(ultima().corpo).toEqual({ tipos: [1, 2] });
    expect(r.tipos).toEqual([
      { id: 1, nome: "Tipo 1" },
      { id: 2, nome: "Tipo 2" }
    ]);
    await empresa().pessoas.definirTipos(7, []);
    expect(ultima().corpo).toEqual({ tipos: [] });
  });

  it("erro vira NucleoErro (filho de outra pessoa → 404, WhatsApp de outra pessoa → 409)", async () => {
    nucleo.quando("PATCH", "/pessoas/:id/contatos/:filhoId", () => ({ status: 404, corpo: { error: "ERR_NAO_ENCONTRADO", message: "Não encontrado" } }));
    nucleo.quando("POST", "/pessoas/:id/contatos", () => ({ status: 409, corpo: { error: "ERR_CONTATO_EXISTENTE", message: "Já existe" } }));
    const c = empresa().pessoas.contatos;
    await expect(c.atualizar(7, 99, { valor: "x@y.com" })).rejects.toMatchObject({ codigo: "ERR_NAO_ENCONTRADO", status: 404 });
    const erro = await c.criar(7, { tipo: "whatsapp", valor: "5511999990000" }, { idempotencyKey: "k" }).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(NucleoErro);
    expect(erro).toMatchObject({ codigo: "ERR_CONTATO_EXISTENTE", status: 409 });
  });

  it("obter devolve a ficha com os complementos", async () => {
    const ficha = {
      id: 7,
      nome: "Ana",
      contatos: [contato],
      documentos: [documento],
      enderecos: [endereco],
      tipos: [{ id: 1, nome: "Cliente" }]
    };
    nucleo.quando("GET", "/pessoas/:id", () => ficha);
    const p: PessoaDetalhe = await empresa().pessoas.obter(7);
    expect(p.contatos![0]!.tipo).toBe("whatsapp");
    expect(p.documentos![0]!.numero).toBe("12345678909");
    expect(p.enderecos![0]!.padrao).toBe(true);
    expect(p.tipos![0]!.nome).toBe("Cliente");
  });
});

describe("API 1.12: catálogos", () => {
  it("tipos de contato, documento, endereço e pessoa", async () => {
    nucleo.quando("GET", "/tipos-contato", () => ({ dados: [{ tipo: "whatsapp", nome: "WhatsApp" }] }));
    nucleo.quando("GET", "/tipos-documento", () => ({ dados: [{ id: 2, nome: "CPF" }] }));
    nucleo.quando("GET", "/tipos-endereco", () => ({ dados: [{ id: 4, nome: "Residencial" }] }));
    nucleo.quando("GET", "/tipos-pessoa", () => ({ dados: [{ id: 1, nome: "Cliente" }] }));
    const e = empresa();
    expect((await e.tiposContato.listar()).dados[0]!.tipo).toBe("whatsapp");
    expect(rota()).toEqual(["GET", "/tipos-contato"]);
    expect((await e.tiposDocumento.listar()).dados[0]!.nome).toBe("CPF");
    expect(rota()).toEqual(["GET", "/tipos-documento"]);
    expect((await e.tiposEndereco.listar()).dados[0]!.id).toBe(4);
    expect(rota()).toEqual(["GET", "/tipos-endereco"]);
    expect((await e.tiposPessoa.listar()).dados[0]!.nome).toBe("Cliente");
    expect(rota()).toEqual(["GET", "/tipos-pessoa"]);
  });

  it("cidades: busca paginada repassa só os filtros informados", async () => {
    nucleo.quando("GET", "/cidades", () => ({ dados: [{ id: 3550308, nome: "São Paulo", uf: "SP", ibge: "3550308" }], pagina: 1, porPagina: 20, total: 1 }));
    const r = await empresa().cidades.listar({ busca: "sao paulo", uf: "SP", porPagina: 20 });
    expect(ultima().consulta).toEqual({ busca: "sao paulo", uf: "SP", porPagina: "20" });
    expect(r.dados[0]!.ibge).toBe("3550308");
    await empresa().cidades.listar();
    expect(ultima().consulta).toEqual({});
  });
});

describe("API 1.12: contexto de pessoa.atualizada", () => {
  const base: EventoWebhook = {
    id: "evt_1",
    evento: "pessoa.atualizada",
    versao: "1",
    companyId: 3,
    recurso: { tipo: "pessoa", id: 7 },
    contexto: { pessoaId: 7, complemento: "endereco", acao: "alterado", id: 31 },
    ocorridoEm: "2026-11-25T12:00:00.000Z"
  };

  it("tipa o contexto de um complemento", () => {
    expect(contextoComplementoPessoa(base)).toEqual({ pessoaId: 7, complemento: "endereco", acao: "alterado", id: 31 });
    expect(doCatalogo).toBe(contextoComplementoPessoa);
  });

  it("null quando não é complemento ou o contexto não confere", () => {
    expect(contextoComplementoPessoa({ ...base, contexto: undefined })).toBeNull();
    expect(contextoComplementoPessoa({ ...base, contexto: { pessoaId: 7 } })).toBeNull();
    expect(contextoComplementoPessoa({ ...base, evento: "pessoa.criada" })).toBeNull();
    expect(contextoComplementoPessoa({ ...base, contexto: { ...base.contexto, complemento: "oportunidade" } })).toBeNull();
    expect(contextoComplementoPessoa({ ...base, contexto: { ...base.contexto, acao: "movido" } })).toBeNull();
    expect(contextoComplementoPessoa({ ...base, contexto: { ...base.contexto, id: null } })).toBeNull();
  });
});

describe("API 1.13: paridade com a tela", () => {
  const base: EventoWebhook = {
    id: "evt_2",
    evento: "pessoa.atualizada",
    versao: "1",
    companyId: 3,
    recurso: { tipo: "pessoa", id: 7 },
    contexto: { pessoaId: 7, campos: ["nome", "statusCadastro"] },
    ocorridoEm: "2026-11-26T12:00:00.000Z"
  };

  it("contextoCamposPessoa tipa os campos alterados da própria pessoa", () => {
    expect(contextoCamposPessoa(base)).toEqual({ pessoaId: 7, campos: ["nome", "statusCadastro"] });
    expect(contextoCamposPessoa({ ...base, contexto: { pessoaId: 7, campos: [] } })).toEqual({ pessoaId: 7, campos: [] });
    expect(contextoComplementoPessoa(base)).toBeNull();
  });

  it("contextoCamposPessoa devolve null fora do caso", () => {
    expect(contextoCamposPessoa({ ...base, contexto: undefined })).toBeNull();
    expect(contextoCamposPessoa({ ...base, evento: "pessoa.criada" })).toBeNull();
    expect(contextoCamposPessoa({ ...base, contexto: { pessoaId: 7, complemento: "endereco", acao: "alterado", id: 31 } })).toBeNull();
    expect(contextoCamposPessoa({ ...base, contexto: { pessoaId: 7, campos: [1, 2] } })).toBeNull();
  });
});

describe("1.24: contexto de mensagem e do app responsável", () => {
  const msg: EventoWebhook = {
    id: "evt_1",
    evento: "mensagem.recebida",
    versao: "1",
    companyId: 3,
    recurso: { tipo: "mensagem", id: 90 },
    contexto: { ticketId: 8, contatoId: 5, whatsappId: 2, ticketStatus: "pending", appResponsavel: null, primeiraMensagem: true, iaDesativada: false },
    ocorridoEm: "2026-12-04T12:00:00.000Z"
  };

  it("contextoMensagem lê pessoaId da 1.33", () => {
    const ev = { evento: "mensagem.recebida", contexto: { ticketId: 8, contatoId: 5, pessoaId: 3 } } as Pick<EventoWebhook, "evento" | "contexto">;
    expect(contextoMensagem(ev)).toEqual({ ticketId: 8, contatoId: 5, pessoaId: 3 });
    const semPessoa = { evento: "mensagem.recebida", contexto: { ticketId: 8, contatoId: 5, pessoaId: null } } as Pick<EventoWebhook, "evento" | "contexto">;
    expect(contextoMensagem(semPessoa)?.pessoaId).toBeNull();
  });

  it("contextoMensagem tipa os campos da 1.24 e aceita eventos antigos", () => {
    expect(contextoMensagem(msg)).toEqual({ ticketId: 8, contatoId: 5, whatsappId: 2, ticketStatus: "pending", appResponsavel: null, primeiraMensagem: true, iaDesativada: false });
    expect(contextoMensagem({ ...msg, contexto: { ticketId: 8, contatoId: 5 } })).toEqual({ ticketId: 8, contatoId: 5 });
    expect(contextoMensagem({ ...msg, evento: "pessoa.criada" })).toBeNull();
    expect(contextoMensagem({ ...msg, contexto: { contatoId: 5 } })).toBeNull();
  });

  it("contextoAppResponsavel", () => {
    const ev: EventoWebhook = {
      ...msg,
      evento: "ticket.app-responsavel-alterado",
      recurso: { tipo: "ticket", id: 8 },
      contexto: { contatoId: 5, appResponsavel: null, appResponsavelAnterior: "agenteia", motivo: "humano" }
    };
    expect(contextoAppResponsavel(ev)).toEqual({ contatoId: 5, appResponsavel: null, appResponsavelAnterior: "agenteia", motivo: "humano" });
    expect(contextoAppResponsavel(msg)).toBeNull();
    expect(contextoAppResponsavel({ ...ev, contexto: { contatoId: 5, appResponsavel: 1, motivo: "x" } })).toBeNull();
  });
});
