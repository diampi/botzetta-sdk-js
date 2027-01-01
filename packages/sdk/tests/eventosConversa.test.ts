import { describe, expect, it } from "vitest";
import { contextoConversa, contextoLimiteConexao, contextoMensagem, contextoMensagemAtualizada, contextoMensagemConversa } from "../src/index";

describe("eventos da API 1.46", () => {
  it("mensagem sem ticket: contextoMensagem ignora, contextoMensagemConversa entrega", () => {
    const evento = {
      evento: "mensagem.recebida" as const,
      contexto: { conversaId: 9, ticketId: null, ticketStatus: null, contatoId: 4, whatsappId: 2, primeiraMensagem: true, iaDesativada: false }
    };
    expect(contextoMensagem(evento)).toBeNull();
    expect(contextoMensagemConversa(evento)).toEqual({
      conversaId: 9, ticketId: null, ticketStatus: null, contatoId: 4, whatsappId: 2, primeiraMensagem: true, iaDesativada: false
    });
  });

  it("mensagem com ticket: os dois entregam", () => {
    const evento = { evento: "mensagem.enviada" as const, contexto: { conversaId: 9, ticketId: 7, contatoId: 4 } };
    expect(contextoMensagem(evento)).toEqual({ ticketId: 7, contatoId: 4, conversaId: 9 });
    expect(contextoMensagemConversa(evento)).toEqual({ ticketId: 7, contatoId: 4, conversaId: 9 });
  });

  it("evento de núcleo anterior à 1.46 e outros eventos → null", () => {
    expect(contextoMensagemConversa({ evento: "mensagem.recebida", contexto: { ticketId: 7 } })).toBeNull();
    expect(contextoMensagemConversa({ evento: "ticket.aberto", contexto: { conversaId: 1 } })).toBeNull();
    expect(contextoConversa({ evento: "ticket.aberto", contexto: { tipo: "individual" } })).toBeNull();
  });

  it("conversa.criada e conversa.atualizada", () => {
    const base = { conexaoId: 2, contatoId: 4, pessoaId: null, tipo: "individual" };
    expect(contextoConversa({ evento: "conversa.criada", contexto: base })).toEqual({ ...base, campos: [] });
    const mudou = { ...base, campos: ["appResponsavel"], iaLigada: true, appResponsavel: "agenteia", appResponsavelAnterior: null, unificadaEmId: null };
    expect(contextoConversa({ evento: "conversa.atualizada", contexto: mudou })).toEqual(mudou);
  });

  it("contato excluído (1.51): contatoId vazio e o id anterior", () => {
    const contexto = { conexaoId: 2, contatoId: null, pessoaId: null, tipo: "individual", campos: ["contatoId"], contatoAnteriorId: 4 };
    expect(contextoConversa({ evento: "conversa.atualizada", contexto })).toEqual(contexto);
  });
});

describe("tipoConteudo (1.55)", () => {
  const ler = (extra: Record<string, string | null>) =>
    contextoMensagemConversa({ evento: "mensagem.recebida", contexto: { conversaId: 9, contatoId: 3, ...extra } });
  it("o tipo, null na mensagem comum e ausente em núcleo anterior", () => {
    expect(ler({ tipoConteudo: "enquete" })?.tipoConteudo).toBe("enquete");
    expect(ler({ tipoConteudo: null })?.tipoConteudo).toBeNull();
    expect(ler({})).not.toHaveProperty("tipoConteudo");
  });
});

describe("conexao.limite-alterado (1.54)", () => {
  const ler = (contexto: Record<string, string | null>) => contextoLimiteConexao({ evento: "conexao.limite-alterado", contexto });
  it("lê os três estados; valor desconhecido e outro evento → null", () => {
    expect(ler({ novasConversas: "bloqueado", motivo: "restricao" })).toEqual({ novasConversas: "bloqueado", motivo: "restricao" });
    expect(ler({ novasConversas: "perto_do_limite", motivo: "cota" })).toEqual({ novasConversas: "perto_do_limite", motivo: "cota" });
    expect(ler({ novasConversas: "livre", motivo: null })).toEqual({ novasConversas: "livre", motivo: null });
    expect(ler({ novasConversas: "outro", motivo: null })).toBeNull();
    expect(contextoLimiteConexao({ evento: "conversa.criada", contexto: { novasConversas: "livre" } })).toBeNull();
  });
});

describe("mensagem.atualizada (1.56)", () => {
  const contexto = { conversaId: 9, contatoId: 3, whatsappId: 1, appResponsavel: null, campos: ["reacoes"] };
  it("lê o que mudou; outro evento ou sem conversa → null", () => {
    expect(contextoMensagemAtualizada({ evento: "mensagem.atualizada", contexto })).toEqual(contexto);
    expect(contextoMensagemAtualizada({ evento: "mensagem.recebida", contexto })).toBeNull();
    expect(contextoMensagemAtualizada({ evento: "mensagem.atualizada", contexto: {} })).toBeNull();
    expect(contextoMensagemConversa({ evento: "mensagem.atualizada", contexto })).toBeNull();
  });
});

it("1.63: o telefone que o contato escondia apareceu", () => {
  const contexto = { conexaoId: 1, contatoId: 4, pessoaId: null, tipo: "individual", campos: ["contato"] };
  expect(contextoConversa({ evento: "conversa.atualizada", contexto } as never)?.campos).toEqual(["contato"]);
});
