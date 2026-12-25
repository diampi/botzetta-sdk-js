import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CATALOGO_ESCOPOS, CATALOGO_EVENTOS, ESCOPOS, criarCliente, criarClienteBase, contextoComplementoPessoa, ehEventoApp, NucleoErro, type ArmazenamentoTokens, type ContextoChamada } from "../src";
import { criarNucleoFalso, type NucleoFalso } from "./nucleoFalso";
import { chaveTeste } from "./chaveTeste";

let nucleo: NucleoFalso;
beforeAll(async () => {
  nucleo = await criarNucleoFalso();
});
afterAll(() => nucleo.fechar());
beforeEach(() => nucleo.limpar());

/** Instalação válida por 1 h em qualquer empresa: o token leva a empresa no nome. */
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
const cliente = () => criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 2000, tokensInstalacao: instalacoes });
const ultima = () => nucleo.chamadas.at(-1)!;
const contatoDeTeste = (id: number, parcial: Record<string, unknown> = {}) => ({ id, nome: `Contato ${id}`, numero: "5511999990000", grupo: false, pessoaId: null, recusaMensagens: false, fotoUrl: null, ...parcial });

describe("criarCliente", () => {
  it("envia o token da empresa e o X-Request-Id", async () => {
    nucleo.quando("GET", "/pessoas/:id", req => ({ id: Number(req.params.id), nome: "Ana" }));
    const p = await cliente().empresa(5, { requestId: "r1" }).pessoas.obter(10);
    expect(p).toEqual({ id: 10, nome: "Ana" });
    const ch = nucleo.chamadas.find(c => c.caminho === "/pessoas/10")!;
    expect(ch.headers.authorization).toBe("Bearer acesso-empresa-5");
    expect(ch.headers["x-request-id"]).toBe("r1");
    expect(Object.keys(ch.headers).filter(h => h.startsWith("x-botzetta"))).toEqual([]);
  });

  it("exige tokensInstalacao", () => {
    expect(() => criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste } as never)).toThrow(/tokensInstalacao/);
  });

  it("recusa o par renovado de outra empresa sem salvá-lo", async () => {
    const salvos: unknown[] = [];
    nucleo.quando("POST", "/oauth/token", () => ({ access_token: "a2", refresh_token: "r2", expires_in: 3600, escopos: [], companyId: 99, instalacaoId: 1 }));
    const arm: ArmazenamentoTokens = {
      obter: async companyId => ({ accessToken: "a1", refreshToken: "r1", expiraEm: new Date(Date.now() + 1000), escopos: [], companyId, instalacaoId: 1 }),
      salvar: async (_c, t) => void salvos.push(t)
    };
    const c = criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 2000, tokensInstalacao: arm });
    await expect(c.empresa(7).filas.listar()).rejects.toMatchObject({ codigo: "ERR_OAUTH_EMPRESA_DIVERGENTE", status: 403, final: true });
    expect(salvos).toEqual([]);
  });

  it("monta consulta de listagem", async () => {
    nucleo.quando("GET", "/pessoas", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    await cliente().empresa(1).pessoas.listar({ ids: [1, 2], busca: "jo", pagina: 2 });
    expect(nucleo.chamadas[0]!.consulta).toEqual({ ids: "1,2", busca: "jo", pagina: "2" });
  });

  it("1.13: filtros statusCadastro e ativo na listagem", async () => {
    nucleo.quando("GET", "/pessoas", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    await cliente().empresa(1).pessoas.listar({ statusCadastro: "rascunho", ativo: false });
    expect(nucleo.chamadas[0]!.consulta).toEqual({ statusCadastro: "rascunho", ativo: "false" });
  });

  it("1.14: filtros da tela e buscarEm na listagem", async () => {
    nucleo.quando("GET", "/pessoas", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    await cliente().empresa(1).pessoas.listar({
      busca: "11",
      buscarEm: ["telefone", "cidade"],
      sexo: "F",
      nascimentoDe: "1990-01-01",
      nascimentoAte: "1999-12-31",
      criadoDe: "2026-01-01",
      criadoAte: "2026-01-31",
      uf: "sp",
      cidadeId: 3550308,
      origemCadastro: "importacao"
    });
    expect(nucleo.chamadas[0]!.consulta).toEqual({
      busca: "11",
      buscarEm: "telefone,cidade",
      sexo: "F",
      nascimentoDe: "1990-01-01",
      nascimentoAte: "1999-12-31",
      criadoDe: "2026-01-01",
      criadoAte: "2026-01-31",
      uf: "sp",
      cidadeId: "3550308",
      origemCadastro: "importacao"
    });
  });

  it("1.14: remover pessoa faz DELETE /pessoas/:id", async () => {
    nucleo.quando("DELETE", "/pessoas/9", () => ({ status: 204 }));
    await cliente().empresa(1).pessoas.remover(9);
    expect([nucleo.chamadas[0]!.metodo, nucleo.chamadas[0]!.caminho]).toEqual(["DELETE", "/pessoas/9"]);
  });

  it("envia Idempotency-Key em mensagens", async () => {
    nucleo.quando("POST", "/mensagens", () => ({ status: 201, corpo: { whatsappMensagemId: "x", status: "enviada" } }));
    await cliente().empresa(1).mensagens.enviar({ whatsappId: 1, destino: { pessoaId: 2 }, conteudo: { texto: "oi" } }, { idempotencyKey: "k1" });
    expect(nucleo.chamadas[0]!.headers["idempotency-key"]).toBe("k1");
  });

  it("1.1: contatos, lista de usuários e envio para contato com ticket e assinatura", async () => {
    nucleo.quando("GET", "/contatos", () => ({ dados: [contatoDeTeste(7, { grupo: true })], pagina: 1, porPagina: 50, total: 1 }));
    nucleo.quando("GET", "/contatos/:id", req => contatoDeTeste(Number(req.params.id)));
    nucleo.quando("GET", "/usuarios", () => ({ dados: [{ id: 3, nome: "Ana", perfil: "user" }] }));
    nucleo.quando("POST", "/mensagens", () => ({ status: 201, corpo: { whatsappMensagemId: "x", status: "enviada", ticketId: 44 } }));
    const e = cliente().empresa(1);
    expect((await e.contatos.listar({ busca: "dir", porPagina: 50 })).dados[0]!.grupo).toBe(true);
    expect(nucleo.chamadas[0]!.consulta).toEqual({ busca: "dir", porPagina: "50" });
    expect((await e.contatos.obter(9)).id).toBe(9);
    expect((await e.usuarios.listar({ busca: "an" })).dados[0]!.nome).toBe("Ana");
    const r = await e.mensagens.enviar(
      { whatsappId: 1, destino: { contatoId: 9 }, conteudo: { texto: "oi" }, ticket: { abrir: true, filaId: 2, status: "closed" }, assinarComoUsuarioId: 3 },
      { idempotencyKey: "agendav1-1-0" }
    );
    expect(r.ticketId).toBe(44);
    expect(nucleo.chamadas.at(-1)!.corpo).toMatchObject({ destino: { contatoId: 9 }, ticket: { abrir: true }, assinarComoUsuarioId: 3 });
  });

  it("1.16: envio para pessoa com ticket e assinatura", async () => {
    nucleo.quando("POST", "/mensagens", () => ({ status: 201, corpo: { whatsappMensagemId: "y", status: "enviada", ticketId: 45 } }));
    const r = await cliente().empresa(1).mensagens.enviar(
      { whatsappId: 1, destino: { pessoaId: 42 }, conteudo: { texto: "Olá, {{primeiroNome}}" }, ticket: { abrir: true, filaId: 2, status: "pending" }, assinarComoUsuarioId: 3 },
      { idempotencyKey: "agenda-1-42" }
    );
    expect(r.ticketId).toBe(45);
    expect(nucleo.chamadas.at(-1)!.corpo).toEqual({
      whatsappId: 1,
      destino: { pessoaId: 42 },
      conteudo: { texto: "Olá, {{primeiroNome}}" },
      ticket: { abrir: true, filaId: 2, status: "pending" },
      assinarComoUsuarioId: 3
    });
  });

  it("tenta de novo em 5xx quando repetível", async () => {
    let n = 0;
    nucleo.quando("GET", "/filas", () => (++n < 2 ? { status: 503, corpo: { error: "ERR_INTERNO", message: "x" } } : { dados: [] }));
    expect(await cliente().empresa(1).filas.listar()).toEqual({ dados: [] });
    expect(n).toBe(2);
  });

  it("não repete POST não idempotente e converte erro em NucleoErro", async () => {
    let n = 0;
    nucleo.quando("POST", "/realtime/eventos", () => {
      n++;
      return { status: 500, corpo: { error: "ERR_INTERNO", message: "falhou" } };
    });
    const e = await cliente().empresa(1).realtime.emitir("x", {}).catch(err => err);
    expect(e).toBeInstanceOf(NucleoErro);
    expect(e.codigo).toBe("ERR_INTERNO");
    expect(e.tentarDeNovo).toBe(true);
    expect(n).toBe(1);
  });

  it("repassa erro 4xx com código do núcleo", async () => {
    nucleo.quando("GET", "/pessoas/:id", () => ({ status: 404, corpo: { error: "ERR_NAO_ENCONTRADO", message: "Recurso não encontrado." } }));
    const e = await cliente().empresa(1).pessoas.obter(1).catch(err => err);
    expect(e).toMatchObject({ codigo: "ERR_NAO_ENCONTRADO", status: 404, tentarDeNovo: false });
  });

  it("assinatura vencida: erro final com assinaturaBloqueada", async () => {
    nucleo.quando("POST", "/mensagens", () => ({ status: 403, corpo: { error: "ERR_ASSINATURA_VENCIDA", message: "Assinatura vencida." } }));
    const e = await cliente()
      .empresa(1)
      .mensagens.enviar({ whatsappId: 1, destino: { pessoaId: 1 }, conteudo: { texto: "oi" } }, { idempotencyKey: "k" })
      .catch(err => err);
    expect(e).toBeInstanceOf(NucleoErro);
    expect(e).toMatchObject({ codigo: "ERR_ASSINATURA_VENCIDA", status: 403, final: true, assinaturaBloqueada: true });
  });
});

describe("escopos 1.6", () => {
  it("tem os 6 escopos novos com rótulo e risco (mensagens:ler é alto)", () => {
    for (const e of ["pessoas:escrever", "crm:ler", "crm:escrever", "tickets:ler", "tickets:escrever", "mensagens:ler"] as const) {
      expect(ESCOPOS).toContain(e);
      expect(CATALOGO_ESCOPOS[e].rotulo.length).toBeGreaterThan(3);
    }
    expect(CATALOGO_ESCOPOS["mensagens:ler"].risco).toBe("alto");
  });
});

describe("API 1.14", () => {
  it("pessoas:excluir é escopo de risco alto e pessoa.removida exige pessoas:ler", () => {
    expect(ESCOPOS).toContain("pessoas:excluir");
    expect(CATALOGO_ESCOPOS["pessoas:excluir"].risco).toBe("alto");
    expect(CATALOGO_EVENTOS["pessoa.removida"]).toEqual({ escopo: "pessoas:ler", recursoTipo: "pessoa", rotulo: "Pessoa excluída" });
  });
});

describe("criarCliente: API 1.17", () => {
  it("pessoas.listar envia os filtros novos; recusa de mensagens registra e desfaz", async () => {
    nucleo.quando("GET", "/pessoas", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    nucleo.quando("POST", "/pessoas/:id/recusa-mensagens", req => ({ id: Number(req.params.id), recusaMensagens: true }));
    nucleo.quando("DELETE", "/pessoas/:id/recusa-mensagens", req => ({ id: Number(req.params.id), recusaMensagens: false }));
    nucleo.quando("GET", "/cidades", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    const e = cliente().empresa(3);

    await e.pessoas.listar({
      recusaMensagens: false,
      tipos: [2, 3],
      buscarEm: ["codigo"],
      busca: "17",
      atualizadoDesde: new Date("2026-11-30T13:00:00Z")
    });
    expect(ultima().consulta).toEqual({
      recusaMensagens: "false",
      tipos: "2,3",
      buscarEm: "codigo",
      busca: "17",
      atualizadoDesde: "2026-11-30T13:00:00.000Z"
    });
    await e.pessoas.listar({ atualizadoDesde: "2026-11-30T10:00:00-03:00" });
    expect(ultima().consulta).toEqual({ atualizadoDesde: "2026-11-30T10:00:00-03:00" });

    expect((await e.pessoas.registrarRecusa(5)).recusaMensagens).toBe(true);
    expect([ultima().metodo, ultima().caminho]).toEqual(["POST", "/pessoas/5/recusa-mensagens"]);
    expect((await e.pessoas.desfazerRecusa(5)).recusaMensagens).toBe(false);
    expect([ultima().metodo, ultima().caminho]).toEqual(["DELETE", "/pessoas/5/recusa-mensagens"]);
    expect(ultima().headers["idempotency-key"]).toBeUndefined();

    await e.cidades.listar({ ibge: "3550308" });
    expect(ultima().consulta).toEqual({ ibge: "3550308" });
  });

  it("contextoComplementoPessoa aceita tag e campo", () => {
    const ev = (contexto: Record<string, unknown>) => ({ evento: "pessoa.atualizada", contexto }) as never;
    expect(contextoComplementoPessoa(ev({ pessoaId: 1, complemento: "tag", acao: "criado", id: 4 }))).toEqual({
      pessoaId: 1,
      complemento: "tag",
      acao: "criado",
      id: 4
    });
    expect(contextoComplementoPessoa(ev({ pessoaId: 1, complemento: "campo", acao: "removido", id: 9 }))?.complemento).toBe("campo");
  });
});

describe("criarCliente: API 1.18", () => {
  it("contatos: filtro pessoaId, vincular, desvincular e canal padrão", async () => {
    nucleo.quando("GET", "/contatos", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    nucleo.quando("PUT", "/contatos/:id/pessoa", req => contatoDeTeste(Number(req.params.id), { pessoaId: 7 }));
    nucleo.quando("DELETE", "/contatos/:id/pessoa", req => contatoDeTeste(Number(req.params.id)));
    nucleo.quando("PATCH", "/contatos/:id", req => contatoDeTeste(Number(req.params.id), { pessoaId: 7, canalPadrao: true }));
    const c = cliente().empresa(3).contatos;

    await c.listar({ pessoaId: 7, busca: "ana" });
    expect(ultima().consulta).toEqual({ pessoaId: "7", busca: "ana" });

    expect((await c.vincularPessoa(4, 7)).pessoaId).toBe(7);
    expect([ultima().metodo, ultima().caminho, ultima().corpo]).toEqual(["PUT", "/contatos/4/pessoa", { pessoaId: 7 }]);
    expect((await c.desvincularPessoa(4)).pessoaId).toBeNull();
    expect([ultima().metodo, ultima().caminho]).toEqual(["DELETE", "/contatos/4/pessoa"]);
    expect((await c.definirCanalPadrao(4, true)).canalPadrao).toBe(true);
    expect([ultima().metodo, ultima().caminho, ultima().corpo]).toEqual(["PATCH", "/contatos/4", { canalPadrao: true }]);
    expect(ultima().headers["idempotency-key"]).toBeUndefined();
  });

  it("contextoComplementoPessoa aceita canal", () => {
    const ev = { evento: "pessoa.atualizada", contexto: { pessoaId: 1, complemento: "canal", acao: "removido", id: 4 } } as never;
    expect(contextoComplementoPessoa(ev)?.complemento).toBe("canal");
  });
});

describe("criarCliente: API 1.19", () => {
  it("tiposPessoa: busca, criar com Idempotency-Key, atualizar e excluir", async () => {
    nucleo.quando("GET", "/tipos-pessoa", () => ({ dados: [{ id: 1, nome: "Cliente", cor: null }] }));
    nucleo.quando("POST", "/tipos-pessoa", () => ({ status: 201, corpo: { id: 2, nome: "Parceiro", cor: "#112233" } }));
    nucleo.quando("PATCH", "/tipos-pessoa/:id", req => ({ id: Number(req.params.id), nome: "Sócio", cor: null }));
    nucleo.quando("DELETE", "/tipos-pessoa/:id", () => ({ status: 204 }));
    const t = cliente().empresa(3).tiposPessoa;

    await t.listar({ busca: "cli" });
    expect(ultima().consulta).toEqual({ busca: "cli" });
    await t.listar();
    expect(ultima().consulta).toEqual({});

    expect((await t.criar({ nome: "Parceiro", cor: "#112233" }, { idempotencyKey: "k1" })).id).toBe(2);
    expect([ultima().metodo, ultima().caminho, ultima().corpo, ultima().headers["idempotency-key"]]).toEqual([
      "POST", "/tipos-pessoa", { nome: "Parceiro", cor: "#112233" }, "k1"
    ]);
    expect((await t.atualizar(2, { nome: "Sócio" })).nome).toBe("Sócio");
    expect([ultima().metodo, ultima().caminho, ultima().corpo]).toEqual(["PATCH", "/tipos-pessoa/2", { nome: "Sócio" }]);
    await t.excluir(2);
    expect([ultima().metodo, ultima().caminho]).toEqual(["DELETE", "/tipos-pessoa/2"]);
  });

  it("tags: busca e usos, criar com Idempotency-Key, atualizar e excluir", async () => {
    nucleo.quando("GET", "/tags", () => ({ dados: [{ id: 5, nome: "VIP", cor: "#A4CCCC", usos: 3 }] }));
    nucleo.quando("POST", "/tags", () => ({ status: 201, corpo: { id: 6, nome: "Novo", cor: "#A4CCCC" } }));
    nucleo.quando("PATCH", "/tags/:id", req => ({ id: Number(req.params.id), nome: "Novo", cor: "#000000" }));
    nucleo.quando("DELETE", "/tags/:id", () => ({ status: 204 }));
    const t = cliente().empresa(3).tags;

    expect((await t.listar({ busca: "vi" })).dados[0]?.usos).toBe(3);
    expect(ultima().consulta).toEqual({ busca: "vi" });
    await t.criar({ nome: "Novo" }, { idempotencyKey: "k2" });
    expect([ultima().metodo, ultima().caminho, ultima().corpo, ultima().headers["idempotency-key"]]).toEqual([
      "POST", "/tags", { nome: "Novo" }, "k2"
    ]);
    expect((await t.atualizar(6, { cor: "#000000" })).cor).toBe("#000000");
    expect([ultima().metodo, ultima().caminho, ultima().corpo]).toEqual(["PATCH", "/tags/6", { cor: "#000000" }]);
    await t.excluir(6);
    expect([ultima().metodo, ultima().caminho]).toEqual(["DELETE", "/tags/6"]);
  });

  it("1.34: tags.resolver acha ou cria pelo nome, sem Idempotency-Key e com nova tentativa em 5xx", async () => {
    let vezes = 0;
    nucleo.quando("POST", "/tags/resolver", () =>
      ++vezes === 1 ? { status: 503, corpo: { error: "ERR_X", message: "x" } } : { tag: { id: 7, nome: "VIP", cor: "#A4CCCC" }, criada: false }
    );
    expect(await cliente().empresa(3).tags.resolver("vip")).toEqual({ tag: { id: 7, nome: "VIP", cor: "#A4CCCC" }, criada: false });
    expect([ultima().metodo, ultima().caminho, ultima().corpo]).toEqual(["POST", "/tags/resolver", { nome: "vip" }]);
    expect(ultima().headers["idempotency-key"]).toBeUndefined();
    expect(vezes).toBe(2);
  });

  it("1.34: tag.removida no catálogo e eventos.publicar aceita oportunidade.*", async () => {
    expect(CATALOGO_EVENTOS["tag.removida"]).toMatchObject({ escopo: "pessoas:ler", recursoTipo: "tag" });
    nucleo.quando("POST", "/eventos", () => ({ status: 202, corpo: { eventoId: null } }));
    const contexto = { pessoaId: 1, pipelineId: 2, estagioId: 3 };
    await cliente().empresa(3).eventos.publicar("oportunidade.criada", { recursoId: 9, contexto }, { idempotencyKey: "op" });
    expect(ultima().corpo).toEqual({ recursoId: 9, contexto, evento: "oportunidade.criada" });
  });

  it("rótulos de pessoas:escrever e pessoas:excluir citam os catálogos", () => {
    expect(CATALOGO_ESCOPOS["pessoas:escrever"].rotulo).toMatch(/tipos de pessoa, tags/);
    expect(CATALOGO_ESCOPOS["pessoas:excluir"].rotulo).toMatch(/tipos de pessoa, tags/);
  });
});

describe("criarCliente: API 1.20", () => {
  it("camposPersonalizados: listar com ativo, criar com Idempotency-Key, atualizar e excluir", async () => {
    const campo = {
      id: 7, entidade: "pessoa", nome: "segmento", rotulo: "Segmento", tipo: "lista", obrigatorio: false,
      opcoes: ["A"], grupoId: 2, ordem: 0, exibirNaGrade: false, valorPadrao: null, ativo: true
    };
    nucleo.quando("GET", "/campos-personalizados", () => ({ dados: [campo] }));
    nucleo.quando("POST", "/campos-personalizados", () => ({ status: 201, corpo: campo }));
    nucleo.quando("PATCH", "/campos-personalizados/:id", req => ({ ...campo, id: Number(req.params.id), grupoId: null }));
    nucleo.quando("DELETE", "/campos-personalizados/:id", () => ({ status: 204 }));
    const cp = cliente().empresa(3).camposPersonalizados;

    expect((await cp.listar({ entidade: "pessoa", ativo: false })).dados[0]?.grupoId).toBe(2);
    expect(ultima().consulta).toEqual({ entidade: "pessoa", ativo: "false" });
    await cp.listar({ entidade: "oportunidade" });
    expect(ultima().consulta).toEqual({ entidade: "oportunidade" });

    await cp.criar({ nome: "segmento", rotulo: "Segmento", tipo: "lista", opcoes: ["A"] }, { idempotencyKey: "k3" });
    expect([ultima().metodo, ultima().caminho, ultima().headers["idempotency-key"]]).toEqual(["POST", "/campos-personalizados", "k3"]);
    expect((await cp.atualizar(7, { grupoId: null })).grupoId).toBeNull();
    expect([ultima().metodo, ultima().caminho, ultima().corpo]).toEqual(["PATCH", "/campos-personalizados/7", { grupoId: null }]);
    await cp.excluir(7);
    expect([ultima().metodo, ultima().caminho]).toEqual(["DELETE", "/campos-personalizados/7"]);
  });

  it("camposPersonalizados.grupos: listar, criar, atualizar e excluir", async () => {
    const grupo = {
      id: 2, entidade: "pessoa", nome: "Perfil", descricao: null, cor: "#112233", icone: null, ordem: 0,
      expandidoPadrao: true, ativo: true
    };
    nucleo.quando("GET", "/campos-personalizados/grupos", () => ({ dados: [grupo] }));
    nucleo.quando("POST", "/campos-personalizados/grupos", () => ({ status: 201, corpo: grupo }));
    nucleo.quando("PATCH", "/campos-personalizados/grupos/:id", req => ({ ...grupo, id: Number(req.params.id), ativo: false }));
    nucleo.quando("DELETE", "/campos-personalizados/grupos/:id", () => ({ status: 204 }));
    const g = cliente().empresa(3).camposPersonalizados.grupos;

    expect((await g.listar({ entidade: "pessoa" })).dados[0]?.nome).toBe("Perfil");
    expect(ultima().consulta).toEqual({ entidade: "pessoa" });
    await g.criar({ nome: "Perfil", cor: "#112233" }, { idempotencyKey: "k4" });
    expect([ultima().metodo, ultima().caminho, ultima().corpo, ultima().headers["idempotency-key"]]).toEqual([
      "POST", "/campos-personalizados/grupos", { nome: "Perfil", cor: "#112233" }, "k4"
    ]);
    expect((await g.atualizar(2, { ativo: false })).ativo).toBe(false);
    expect([ultima().metodo, ultima().caminho]).toEqual(["PATCH", "/campos-personalizados/grupos/2"]);
    await g.excluir(2);
    expect([ultima().metodo, ultima().caminho]).toEqual(["DELETE", "/campos-personalizados/grupos/2"]);
  });

  it("rótulos de pessoas:escrever e pessoas:excluir citam os campos personalizados", () => {
    expect(CATALOGO_ESCOPOS["pessoas:escrever"].rotulo).toMatch(/tipos de pessoa, tags e campos personalizados/);
    expect(CATALOGO_ESCOPOS["pessoas:excluir"].rotulo).toMatch(/tipos de pessoa, tags e campos personalizados/);
  });
});

describe("criarCliente: API 1.6", () => {
  it("pessoas: criar exige Idempotency-Key; atualizar/tags/campos/recusa usam o método certo", async () => {
    nucleo.quando("POST", "/pessoas", () => ({ status: 201, corpo: { id: 1 } }));
    nucleo.quando("PATCH", "/pessoas/:id", req => ({ id: Number(req.params.id) }));
    nucleo.quando("PUT", "/pessoas/:id/tags", () => ({ tags: [] }));
    nucleo.quando("PUT", "/pessoas/:id/campos", () => ({ campos: [] }));
    nucleo.quando("POST", "/pessoas/:id/recusa-mensagens", req => ({ id: Number(req.params.id), recusaMensagens: true }));
    const p = cliente().empresa(3).pessoas;

    await p.criar({ natureza: "PF", nome: "Ana", contatos: [{ tipo: "whatsapp", valor: "5511999990000" }] }, { idempotencyKey: "lead-1" });
    expect(ultima().headers["idempotency-key"]).toBe("lead-1");
    expect(ultima().corpo).toMatchObject({ nome: "Ana", contatos: [{ tipo: "whatsapp" }] });

    await p.atualizar(1, { nome: "Ana B" });
    expect([ultima().metodo, ultima().caminho]).toEqual(["PATCH", "/pessoas/1"]);
    await p.definirTags(1, [4, 5]);
    expect(ultima().corpo).toEqual({ tags: [4, 5] });
    await p.salvarCampos(1, [{ campoId: 9, valor: "x" }]);
    expect(ultima().corpo).toEqual({ campos: [{ campoId: 9, valor: "x" }] });
    expect((await p.registrarRecusa(1)).recusaMensagens).toBe(true);
    expect("optOut" in p).toBe(false);
    expect(ultima().headers["idempotency-key"]).toBeUndefined();
  });

  it("crm: pipelines, oportunidades e ações de resultado", async () => {
    nucleo.quando("GET", "/pipelines", () => ({ dados: [] }));
    nucleo.quando("GET", "/oportunidades", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    nucleo.quando("POST", "/oportunidades", () => ({ status: 201, corpo: { id: 7 } }));
    nucleo.quando("POST", "/oportunidades/:id/perder", req => ({ id: Number(req.params.id), resultado: "perdida" }));
    nucleo.quando("POST", "/oportunidades/:id/mover", req => ({ id: Number(req.params.id) }));
    const crm = cliente().empresa(3).crm;

    await crm.pipelines.listar();
    await crm.oportunidades.listar({ pipelineId: 2, resultado: "aberta" });
    expect(ultima().consulta).toEqual({ pipelineId: "2", resultado: "aberta" });
    await crm.oportunidades.criar({ pessoaId: 1, pipelineId: 2, estagioId: 3, tipoId: 4, titulo: "Venda" }, { idempotencyKey: "op-1" });
    expect(ultima().headers["idempotency-key"]).toBe("op-1");
    await crm.oportunidades.mover(7, { estagioId: 5 });
    expect(ultima().corpo).toEqual({ estagioId: 5 });
    expect((await crm.oportunidades.perder(7, { motivoPerdaId: 2 })).resultado).toBe("perdida");
  });

  it("tickets: nota, transferir e fechar com Idempotency-Key", async () => {
    nucleo.quando("POST", "/tickets/:id/notas", () => ({ status: 201, corpo: { id: 1 } }));
    nucleo.quando("POST", "/tickets/:id/transferir", req => ({ id: Number(req.params.id) }));
    nucleo.quando("POST", "/tickets/:id/fechar", req => ({ status: 200, corpo: { id: Number(req.params.id), status: "closed" } }));
    const t = cliente().empresa(3).tickets;
    await t.anotar(8, "ligar amanhã", { idempotencyKey: "n1" });
    expect(ultima().corpo).toEqual({ texto: "ligar amanhã" });
    await t.transferir(8, { filaId: 2 }, { idempotencyKey: "t1" });
    expect(ultima().headers["idempotency-key"]).toBe("t1");
    expect((await t.fechar(8, {}, { idempotencyKey: "f1" })).status).toBe("closed");
  });

  it("1.24: assumir/liberar o ticket e ligar/desligar a IA do contato", async () => {
    nucleo.quando("POST", "/tickets/:id/assumir", req => ({ id: Number(req.params.id), appResponsavel: "agenteia" }));
    nucleo.quando("POST", "/tickets/:id/liberar", req => ({ id: Number(req.params.id), appResponsavel: null }));
    nucleo.quando("POST", "/contatos/:id/ia-desativada", req => ({ id: Number(req.params.id), iaDesativada: true }));
    nucleo.quando("DELETE", "/contatos/:id/ia-desativada", req => ({ id: Number(req.params.id), iaDesativada: false }));
    const e = cliente().empresa(3);
    expect((await e.tickets.assumir(8)).appResponsavel).toBe("agenteia");
    expect(ultima().metodo).toBe("POST");
    expect(ultima().headers["idempotency-key"]).toBeUndefined();
    expect((await e.tickets.liberar(8)).appResponsavel).toBeNull();
    expect((await e.contatos.desativarIa(5)).iaDesativada).toBe(true);
    expect((await e.contatos.reativarIa(5)).iaDesativada).toBe(false);
    expect(ultima().metodo).toBe("DELETE");
  });

  it("1.25: digitando, tags do ticket, follow-up, empresa e integrações", async () => {
    nucleo.quando("POST", "/tickets/:id/digitando", () => ({ status: 204 }));
    nucleo.quando("POST", "/tickets/:id/tags", () => ({ tags: [{ id: 4, nome: "VIP", cor: null }] }));
    nucleo.quando("DELETE", "/tickets/:id/tags/:tagId", () => ({ tags: [] }));
    nucleo.quando("GET", "/oportunidades/:id/followups", () => ({ dados: [] }));
    nucleo.quando("POST", "/oportunidades/:id/followups", req => ({ id: 1, oportunidadeId: Number(req.params.id) }));
    nucleo.quando("GET", "/empresa", () => ({ id: 3, nome: "Loja" }));
    nucleo.quando("GET", "/integracoes", () => ({ dados: [{ id: 2, nome: "OpenAI", tipo: "openai", ativo: true }] }));
    nucleo.quando("POST", "/integracoes/:id/copiar", req => ({ id: Number(req.params.id), apiKey: "sk-x" }));
    const e = cliente().empresa(3);
    await e.tickets.digitando(8);
    expect(ultima().corpo).toEqual({ estado: "digitando" });
    expect(ultima().headers["idempotency-key"]).toBeUndefined();
    await e.tickets.digitando(8, "parado");
    expect(ultima().corpo).toEqual({ estado: "parado" });
    expect((await e.tickets.adicionarTag(8, 4)).tags).toHaveLength(1);
    expect(ultima().corpo).toEqual({ tagId: 4 });
    expect((await e.tickets.removerTag(8, 4)).tags).toEqual([]);
    expect(ultima().caminho).toBe("/tickets/8/tags/4");
    expect((await e.crm.oportunidades.followups(7)).dados).toEqual([]);
    const f = await e.crm.oportunidades.criarFollowup(
      7,
      { tipo: "tarefa", titulo: "Ligar", dataAgendada: "2026-12-10T14:00:00-03:00", origem: "ia" },
      { idempotencyKey: "fu1" }
    );
    expect(f.oportunidadeId).toBe(7);
    expect(ultima().headers["idempotency-key"]).toBe("fu1");
    expect((await e.empresa.obter()).nome).toBe("Loja");
    expect((await e.integracoes.listar({ tipo: "openai" })).dados[0]?.tipo).toBe("openai");
    expect(ultima().consulta.tipo).toBe("openai");
    expect((await e.integracoes.copiar(2)).apiKey).toBe("sk-x");
    expect(ultima().headers["idempotency-key"]).toBeUndefined();
  });

  it("1.33: tags da oportunidade e filtro ativo", async () => {
    nucleo.quando("GET", "/oportunidades/:id/tags", () => ({ tags: [{ id: 1, nome: "Quente", cor: null }] }));
    nucleo.quando("POST", "/oportunidades/:id/tags", () => ({ tags: [{ id: 1, nome: "Quente", cor: null }] }));
    nucleo.quando("DELETE", "/oportunidades/:id/tags/:tagId", () => ({ tags: [] }));
    nucleo.quando("GET", "/oportunidades", () => ({ dados: [], pagina: 1, porPagina: 50, total: 0 }));
    const crm = cliente().empresa(3).crm.oportunidades;
    expect((await crm.tags(10)).tags[0]?.nome).toBe("Quente");
    expect(ultima().caminho).toBe("/oportunidades/10/tags");
    await crm.adicionarTag(10, 1);
    expect(ultima().corpo).toEqual({ tagId: 1 });
    await crm.adicionarTag(10, { nome: "Quente" });
    expect(ultima().corpo).toEqual({ nome: "Quente" });
    expect(ultima().headers["idempotency-key"]).toBeUndefined();
    expect(await crm.removerTag(10, 1)).toEqual({ tags: [] });
    expect(ultima().caminho).toBe("/oportunidades/10/tags/1");
    await crm.listar({ ativo: true, resultado: "aberta" });
    expect(ultima().consulta).toMatchObject({ ativo: "true", resultado: "aberta" });
  });

  it("1.31: credencial Meta da conexão (só app interno)", async () => {
    nucleo.quando("GET", "/whatsapps/:id/credenciais-meta", req => ({
      whatsappId: Number(req.params.id), contaId: "waba", numeroId: "num", token: "EAAx", versao: "v21.0"
    }));
    const c = await cliente().empresa(3).whatsapps.credenciaisMeta(5);
    expect(c).toEqual({ whatsappId: 5, contaId: "waba", numeroId: "num", token: "EAAx", versao: "v21.0" });
    expect(ultima().caminho).toBe("/whatsapps/5/credenciais-meta");
  });

  it("1.37: transcrever manda confiança e duração e devolve confiança e nível", async () => {
    nucleo.quando("PUT", "/mensagens/:id/transcricao", req => ({
      id: Number(req.params.id),
      transcricao: (req.corpo as { transcricao: string }).transcricao,
      confianca: 0.42,
      nivel: "baixa"
    }));
    const e = cliente().empresa(3);
    const r = await e.mensagens.transcrever(12, "olá", { confianca: 0.9, duracaoSegundos: 2.5 });
    expect(r).toEqual({ id: 12, transcricao: "olá", confianca: 0.42, nivel: "baixa" });
    expect(ultima().corpo).toEqual({ transcricao: "olá", confianca: 0.9, duracaoSegundos: 2.5 });
    await e.mensagens.transcrever(12, "olá", { confianca: 0 });
    expect(ultima().corpo).toEqual({ transcricao: "olá", confianca: 0 });
  });

  it("2.0 (API 1.32): sem templates no núcleo — nem recurso, nem escopo", () => {
    const e = cliente().empresa(3) as unknown as Record<string, unknown>;
    expect(e.templates).toBeUndefined();
    expect(ESCOPOS as readonly string[]).not.toContain("templates:ler");
    expect(Object.keys(CATALOGO_ESCOPOS)).not.toContain("templates:ler");
  });

  it("1.26: transcrição da mensagem e gateway da API pública dos apps", async () => {
    nucleo.quando("PUT", "/mensagens/:id/transcricao", req => ({ id: Number(req.params.id), transcricao: (req.corpo as { transcricao: string }).transcricao }));
    nucleo.quando("POST", "/plataforma/apps/agendamentos/v1/agendamentos", () => ({ id: 9 }));
    nucleo.quando("GET", "/plataforma/apps/agendamentos/v1/agendamentos/:id", req => ({ id: Number(req.params.id) }));
    const e = cliente().empresa(3);
    expect(await e.mensagens.transcrever(12, "olá")).toEqual({ id: 12, transcricao: "olá" });
    expect(ultima().metodo).toBe("PUT");
    // 1.26/1.36: sem opções, o corpo continua só com a transcrição.
    expect(ultima().corpo).toEqual({ transcricao: "olá" });
    const ag = await e.apps.chamar<{ id: number }>("agendamentos", 1, "POST", "agendamentos", { corpo: { nome: "x" }, idempotencyKey: "ag1" });
    expect(ag.id).toBe(9);
    expect(ultima().caminho).toBe("/plataforma/apps/agendamentos/v1/agendamentos");
    expect(ultima().headers["idempotency-key"]).toBe("ag1");
    expect(ultima().corpo).toEqual({ nome: "x" });
    expect((await e.apps.chamar<{ id: number }>("agendamentos", 1, "GET", "/agendamentos/5", { consulta: { a: 1 } })).id).toBe(5);
    expect(ultima().consulta).toEqual({ a: "1" });
    expect(() => e.apps.chamar("Agenda!", 1, "GET", "x")).toThrow(/Slug/);
    expect(() => e.apps.chamar("agendamentos", 0, "GET", "x")).toThrow(/Versão/);
    expect(() => e.apps.chamar("agendamentos", 1, "GET", "../v1/segredo")).toThrow(/Caminho/);
    expect(() => e.apps.chamar("agendamentos", 1, "GET", "a?b=1")).toThrow(/Caminho/);
  });

  it("gateway dos apps: token da instalação, erros tipados e repetição segura do POST", async () => {
    const e = cliente().empresa(3);
    nucleo.quando("GET", "/plataforma/apps/agendamentos/v1/agendamentos", () => ({ dados: [{ id: 9 }] }));
    expect(await e.apps.chamar("agendamentos", 1, "GET", "agendamentos")).toEqual({ dados: [{ id: 9 }] });
    expect(ultima().headers.authorization).toBe("Bearer acesso-empresa-3");

    for (const [status, codigo, tentarDeNovo] of [
      [404, "ERR_API_APP_INEXISTENTE", false],
      [404, "ERR_ROTA_INEXISTENTE", false],
      [403, "ERR_ATOR_NAO_PERMITIDO", false],
      [403, "ERR_APP_NAO_HABILITADO", false],
      [502, "ERR_APP_FALHOU", true],
      [504, "ERR_APP_TEMPO_ESGOTADO", true]
    ] as const) {
      nucleo.quando("POST", "/plataforma/apps/agendamentos/v1/erro", () => ({ status, corpo: { error: codigo, message: "falhou" } }));
      const erro = await e.apps.chamar("agendamentos", 1, "POST", "erro").catch((x: unknown) => x);
      expect(erro).toBeInstanceOf(NucleoErro);
      expect(erro).toMatchObject({ codigo, status, tentarDeNovo });
    }

    // Com Idempotency-Key, o 5xx é repetido com a mesma chave; sem ela, o POST sai uma vez só.
    const chaves: unknown[] = [];
    nucleo.quando("POST", "/plataforma/apps/agendamentos/v1/agendamentos", req => {
      chaves.push(req.headers["idempotency-key"]);
      return chaves.length === 2 ? { id: 9 } : { status: 502, corpo: { error: "ERR_APP_FALHOU", message: "falhou" } };
    });
    expect(await e.apps.chamar("agendamentos", 1, "POST", "agendamentos", { corpo: {}, idempotencyKey: "ag1" })).toEqual({ id: 9 });
    expect(chaves).toEqual(["ag1", "ag1"]);
    await expect(e.apps.chamar("agendamentos", 1, "POST", "agendamentos", { corpo: {} })).rejects.toMatchObject({ codigo: "ERR_APP_FALHOU" });
    expect(chaves).toEqual(["ag1", "ag1", undefined]);
  });

  it("1.43: plano contratado do app", async () => {
    const plano = {
      origem: "contrato",
      situacao: "ativo",
      plano: { id: 12, nome: "Cinco agentes", cobranca: "mensal" },
      testeAte: null,
      limites: { agentes_ia: 5, exportar: false }
    };
    nucleo.quando("GET", "/plano", () => plano);
    const e = cliente().empresa(7);
    expect(await e.plano.obter()).toEqual(plano);
  });

  it("1.27: recurso do plano e resumo do caso", async () => {
    nucleo.quando("GET", "/plano/recurso", () => ({ slug: "agentes_ia", tipo: "limite", habilitado: true, limite: 3 }));
    nucleo.quando("PUT", "/oportunidades/:id/resumo-caso", req => ({ id: Number(req.params.id), gravado: true, origem: "agente" }));
    const e = cliente().empresa(3);
    expect((await e.plano.recurso()).limite).toBe(3);
    expect(ultima().metodo).toBe("GET");
    expect(await e.crm.oportunidades.definirResumoCaso(8, { resumo: "cliente quer plano anual", ticketId: 4 })).toEqual({ id: 8, gravado: true, origem: "agente" });
    expect(ultima().metodo).toBe("PUT");
    expect(ultima().corpo).toEqual({ resumo: "cliente quer plano anual", ticketId: 4 });
    expect(ultima().headers["idempotency-key"]).toBeUndefined();
  });

  it("1.28: chamar genérico na /plataforma/v1 e catálogo do agente", async () => {
    let falhas = 0;
    nucleo.quando("POST", "/tickets/:id/notas", req => ({ id: 30, ticketId: Number(req.params.id) }));
    nucleo.quando("GET", "/pessoas", () => ({ dados: [], total: 0 }));
    nucleo.quando("PATCH", "/pessoas/:id", req => ({ id: Number(req.params.id) }));
    nucleo.quando("POST", "/falha", () => {
      falhas++;
      return { status: 500, corpo: { error: "ERR_INTERNO", message: "falhou" } };
    });
    nucleo.quando("GET", "/catalogo-agente", () => ({ versaoApi: "1.28.0", operacoes: [], indisponiveis: ["agendamentos"] }));
    const e = cliente().empresa(3);
    expect(await e.chamar<{ id: number }>("POST", "/tickets/8/notas", { corpo: { texto: "x" }, idempotencyKey: "n1" })).toEqual({ id: 30, ticketId: 8 });
    expect(ultima().caminho).toBe("/tickets/8/notas");
    expect(ultima().corpo).toEqual({ texto: "x" });
    expect(ultima().headers["idempotency-key"]).toBe("n1");
    await e.chamar("GET", "pessoas", { consulta: { telefone: "5511999990000", vazio: undefined } });
    expect(ultima().consulta).toEqual({ telefone: "5511999990000" });
    expect(ultima().headers["content-type"]).toBeUndefined();
    await e.chamar("PATCH", "/pessoas/4");
    expect(ultima().corpo).toEqual({});
    await expect(e.chamar("POST", "/falha", { corpo: {} })).rejects.toMatchObject({ codigo: "ERR_INTERNO", status: 500 });
    expect(falhas).toBe(1);
    for (const caminho of ["../v2/pessoas", "pessoas?id=1", "a/%2e%2e/b", "a\\b", "a//b", ""]) {
      expect(() => e.chamar("GET", caminho), caminho).toThrow(/Caminho inválido para a API de Plataforma/);
    }
    expect(() => e.chamar("HEAD" as "GET", "pessoas")).toThrow(/Método/);
    expect((await e.agente.catalogo()).indisponiveis).toEqual(["agendamentos"]);
    expect(ultima().caminho).toBe("/catalogo-agente");
  });

  it("1.30: publica evento de app com Idempotency-Key e lê as contribuições", async () => {
    nucleo.quando("POST", "/eventos", () => ({ status: 202, corpo: { eventoId: "evt_1" } }));
    nucleo.quando("GET", "/apps/contribuicoes", () => ({ apps: [{ slug: "agendamentos", nome: "Agendamentos", versao: "1.0.0", eventos: [], automacao: { acoes: [], gatilhos: [] }, variaveis: [], dependencias: [] }] }));
    const e = cliente().empresa(3);
    const r = await e.eventos.publicar("agendamentos.agendamento.criado", { recursoId: 9, contexto: { pessoaId: 4 } }, { idempotencyKey: "ev1" });
    expect(r).toEqual({ eventoId: "evt_1" });
    expect(ultima().caminho).toBe("/eventos");
    expect(ultima().corpo).toEqual({ recursoId: 9, contexto: { pessoaId: 4 }, evento: "agendamentos.agendamento.criado" });
    expect(ultima().headers["idempotency-key"]).toBe("ev1");
    expect((await e.apps.contribuicoes()).apps[0]?.slug).toBe("agendamentos");
    expect(ultima().caminho).toBe("/apps/contribuicoes");
    expect(ehEventoApp("agendamentos.agendamento.criado")).toBe(true);
    expect(ehEventoApp("pessoa.criada")).toBe(false);
  });

  it("histórico: repassa o cursor e o iterador segue até proximoCursor = null", async () => {
    nucleo.quando("GET", "/tickets/:id/mensagens", req => {
      const cursor = req.consulta.cursor;
      if (!cursor) return { dados: [{ id: 3 }, { id: 2 }], proximoCursor: "c1" };
      if (cursor === "c1") return { dados: [{ id: 1 }], proximoCursor: null };
      return { status: 400, corpo: { error: "ERR_VALIDACAO", message: "cursor" } };
    });
    const h = cliente().empresa(3).historico;
    const pg = await h.doTicket(8, { limite: 2 });
    expect(pg.proximoCursor).toBe("c1");
    expect(ultima().consulta).toEqual({ limite: "2" });
    const ids: number[] = [];
    for await (const m of h.percorrerTicket(8, { limite: 2 })) ids.push(m.id);
    expect(ids).toEqual([3, 2, 1]);
  });
});

describe("criarClienteBase (ponto de extensão)", () => {
  interface Ctx extends ContextoChamada {
    marca?: string;
  }

  it("usa o obtentor de token, os cabeçalhos extras e força a renovação após 401", async () => {
    let n = 0;
    nucleo.quando("GET", "/filas", () => (++n === 1 ? { status: 401, corpo: { error: "ERR_TOKEN_INVALIDO", message: "x" } } : { dados: [] }));
    const pedidos: [number, string | undefined, boolean][] = [];
    const c = criarClienteBase<Ctx>({
      url: nucleo.url,
      timeoutMs: 2000,
      obterToken: async (ctx, forcar) => {
        pedidos.push([ctx.companyId, ctx.marca, forcar]);
        return forcar ? "novo" : "velho";
      },
      cabecalhos: ctx => ({ "X-Extra": `m-${ctx.marca}`, Authorization: "ignorado", "x-request-id": "ignorado" })
    });
    await c.empresa(4, { marca: "a", requestId: "rq" }).filas.listar();
    expect(pedidos).toEqual([
      [4, "a", false],
      [4, "a", true]
    ]);
    const ch = ultima();
    expect(ch.headers.authorization).toBe("Bearer novo");
    expect(ch.headers["x-extra"]).toBe("m-a");
    expect(ch.headers["x-request-id"]).toBe("rq");
  });
});

describe("criarCliente: API 1.45 (departamentos)", () => {
  const DEP = {
    id: 5, nome: "Suporte", cor: "#3B82F6", ordem: 1, horarios: [], usuarioIds: [4],
    criadoEm: "2026-12-25T12:00:00.000Z", atualizadoEm: "2026-12-25T12:00:00.000Z"
  };

  it("listar, obter, criar com Idempotency-Key, atualizar e excluir", async () => {
    nucleo.quando("GET", "/departamentos", () => ({ dados: [DEP] }));
    nucleo.quando("GET", "/departamentos/:id", () => DEP);
    nucleo.quando("POST", "/departamentos", () => ({ status: 201, corpo: DEP }));
    nucleo.quando("PATCH", "/departamentos/:id", () => ({ ...DEP, usuarioIds: [] }));
    nucleo.quando("DELETE", "/departamentos/:id", () => ({ status: 204 }));
    const d = cliente().empresa(3).departamentos;

    expect((await d.listar()).dados).toEqual([DEP]);
    expect((await d.obter(5)).nome).toBe("Suporte");
    const dados = { nome: "Suporte", cor: "#3B82F6", horarios: [{ dia: "segunda" as const, turnos: [{ inicio: "08:00", fim: "18:00" }] }] };
    expect((await d.criar(dados, { idempotencyKey: "k1" })).id).toBe(5);
    expect([ultima().metodo, ultima().caminho, ultima().corpo, ultima().headers["idempotency-key"]]).toEqual([
      "POST", "/departamentos", dados, "k1"
    ]);
    expect((await d.atualizar(5, { usuarioIds: [] })).usuarioIds).toEqual([]);
    expect([ultima().metodo, ultima().caminho, ultima().corpo]).toEqual(["PATCH", "/departamentos/5", { usuarioIds: [] }]);
    await d.excluir(5);
    expect([ultima().metodo, ultima().caminho]).toEqual(["DELETE", "/departamentos/5"]);
  });

  it("escopos novos no catálogo; filas:ler continua", () => {
    expect(ESCOPOS).toEqual(expect.arrayContaining(["departamentos:ler", "departamentos:escrever", "filas:ler"]));
    expect(CATALOGO_ESCOPOS["departamentos:ler"].risco).toBe("baixo");
    expect(CATALOGO_ESCOPOS["departamentos:escrever"].risco).toBe("alto");
  });
});

describe("criarCliente: API 1.46 (conversas)", () => {
  const CONV = {
    id: 9, conexaoId: 2, canal: "whatsapp", tipo: "individual", nome: "Ana", contatoId: 4, pessoaId: null, iaLigada: true,
    appResponsavel: null, ticketId: null, somenteLeitura: false, ultimaMensagemEm: null,
    criadoEm: "2026-12-25T12:00:00.000Z", atualizadoEm: "2026-12-25T12:00:00.000Z"
  };

  it("listar com filtros, obter, atualizar, assumir, liberar e mensagens", async () => {
    nucleo.quando("GET", "/conversas", () => ({ dados: [CONV], pagina: 1, porPagina: 50, total: 1 }));
    nucleo.quando("GET", "/conversas/:id", () => CONV);
    nucleo.quando("PATCH", "/conversas/:id", () => ({ ...CONV, iaLigada: false }));
    nucleo.quando("POST", "/conversas/:id/assumir", () => ({ ...CONV, appResponsavel: "agenteia" }));
    nucleo.quando("POST", "/conversas/:id/liberar", () => CONV);
    nucleo.quando("GET", "/conversas/:id/mensagens", () => ({ dados: [{ id: 1, conversaId: 9, ticketId: null }], proximoCursor: null }));
    const e = cliente().empresa(3);

    expect((await e.conversas.listar({ conexaoId: 2, tipo: "individual" })).dados).toEqual([CONV]);
    expect((await e.conversas.obter(9)).ticketId).toBeNull();
    expect((await e.conversas.atualizar(9, { iaLigada: false })).iaLigada).toBe(false);
    expect([ultima().metodo, ultima().caminho, ultima().corpo]).toEqual(["PATCH", "/conversas/9", { iaLigada: false }]);
    expect((await e.conversas.assumir(9)).appResponsavel).toBe("agenteia");
    expect((await e.conversas.liberar(9)).appResponsavel).toBeNull();
    const lidas = [];
    for await (const m of e.historico.percorrerConversa(9)) lidas.push(m);
    expect(lidas).toEqual([{ id: 1, conversaId: 9, ticketId: null }]);
    expect((await e.historico.daConversa(9)).dados[0]!.ticketId).toBeNull();
  });

  it("envio pela conversa em empresa sem atendimento", async () => {
    nucleo.quando("POST", "/mensagens", () => ({ status: 200, corpo: { whatsappMensagemId: "W1", status: "enviada", conversaId: 9, ticket: null } }));
    const r = await cliente().empresa(3).mensagens.enviar(
      { whatsappId: 2, destino: { conversaId: 9 }, conteudo: { texto: "Oi" } },
      { idempotencyKey: "k9" }
    );
    expect([r.conversaId, r.ticket, r.ticketId]).toEqual([9, null, undefined]);
  });

  it("escopos novos de risco alto", () => {
    expect(CATALOGO_ESCOPOS["conversas:ler"].risco).toBe("alto");
    expect(CATALOGO_ESCOPOS["conversas:escrever"].risco).toBe("alto");
  });
});
