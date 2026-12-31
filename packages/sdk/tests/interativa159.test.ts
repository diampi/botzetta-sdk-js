// API 1.59: botões, listas e o texto que sai no lugar deles.
import { afterAll, beforeAll, expect, it } from "vitest";
import { criarCliente, type ArmazenamentoTokens, type ConteudoDoCanal, type ConteudoMensagem, type ConteudoParaEnviar } from "../src";
import { textoDeReserva } from "../src/catalogos";
import { criarNucleoFalso, type NucleoFalso } from "./nucleoFalso";
import { chaveTeste } from "./chaveTeste";

/** Os mesmos exemplos da documentação, com o texto que sai onde não há botão. */
const exemplos = {
  respostas: [
    {
      tipo: "interativa",
      titulo: "Consulta",
      texto: "Confirma amanhã às 10h?",
      rodape: "Clínica Exemplo",
      opcoes: [
        { id: "confirmar", titulo: "Confirmar", acao: "responder" },
        { id: "remarcar", titulo: "Remarcar", acao: "responder" }
      ]
    },
    "Consulta\nConfirma amanhã às 10h?\n1. Confirmar\n2. Remarcar\nClínica Exemplo"
  ],
  acoes: [
    {
      tipo: "interativa",
      formato: "botoes",
      texto: "Seu pedido",
      midiaIds: [310],
      opcoes: [
        { titulo: "Abrir o site", acao: "link", valor: "https://exemplo.com/p/1" },
        { titulo: "Ligar", acao: "ligar", valor: "+5531999990000" },
        { titulo: "Copiar código", acao: "copiar", valor: "ABC123" }
      ]
    },
    "Seu pedido\nAbrir o site: https://exemplo.com/p/1\nLigar: +5531999990000\nCopiar código: ABC123"
  ],
  lista: [
    {
      tipo: "interativa",
      formato: "lista",
      texto: "Qual horário?",
      botaoLista: "Ver horários",
      opcoes: [
        { id: "9", titulo: "9h", acao: "responder", secao: "Manhã" },
        { id: "10", titulo: "10h", acao: "responder", secao: "Manhã", descricao: "Com a Ana" },
        { id: "14", titulo: "14h", acao: "responder", secao: "Tarde" }
      ]
    },
    "Qual horário?\nManhã:\n1. 9h\n2. 10h - Com a Ana\nTarde:\n3. 14h"
  ]
} satisfies Record<string, [ConteudoParaEnviar, string]>;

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

it.each(Object.entries(exemplos))("%s: vai como foi escrito, e o texto de reserva é o esperado", async (_nome, [conteudo, texto]) => {
  expect(textoDeReserva(conteudo)).toBe(texto);
  nucleo.quando("POST", "/mensagens", (async () => {
    // Com arquivo, espera mais que o timeout do cliente.
    if ("midiaIds" in conteudo) await new Promise(r => setTimeout(r, 250));
    return { status: 201, corpo: { whatsappMensagemId: "WA", mensagemId: 77, status: "enviada", conteudo: { ...conteudo, apresentacao: "texto" } } } as never;
  }) as never);
  const e = criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: "midiaIds" in conteudo ? 60 : 2000, tokensInstalacao: instalacoes }).empresa(3);
  const r = await e.mensagens.enviar({ whatsappId: 1, destino: { conversaId: 9 }, conteudo }, { idempotencyKey: "k" });
  expect(nucleo.chamadas.at(-1)!.corpo).toEqual({ whatsappId: 1, destino: { conversaId: 9 }, conteudo });
  expect(r.conteudo?.tipo === "interativa" && r.conteudo.apresentacao).toBe("texto");
});

it("no carrossel a numeração continua de um cartão para o outro; campo vazio não deixa linha em branco", () => {
  const cartao = (texto: string, ...titulos: string[]) => ({ texto, opcoes: titulos.map(titulo => ({ titulo, acao: "responder" as const })) });
  expect(textoDeReserva({ texto: "Escolha", rodape: "", opcoes: [], cartoes: [cartao("A", "Um", "Dois"), cartao("B", "Três")] })).toBe(
    "Escolha\nA\n1. Um\n2. Dois\nB\n3. Três"
  );
  expect(textoDeReserva({ texto: "Oi", opcoes: [{ titulo: "Sem valor", acao: "link" }] })).toBe("Oi\nSem valor");
});

it("os tipos: o que só o Botzetta preenche não entra pelo canal de app, e cada formato tem os campos dele", () => {
  const lida: ConteudoMensagem = { tipo: "resposta_interativa", opcaoId: "a", titulo: "A", origem: "botao", mensagemId: 7, digitada: true };
  // @ts-expect-error só o Botzetta preenche `mensagemId`
  const doCanal: ConteudoDoCanal = { tipo: "resposta_interativa", origem: "botao", mensagemId: 7 };
  // @ts-expect-error a lista não leva mídia
  const comMidia: ConteudoParaEnviar = { tipo: "interativa", formato: "lista", texto: "x", opcoes: [], midiaIds: [1] };
  // @ts-expect-error o link precisa de `valor`
  const semValor: ConteudoParaEnviar = { tipo: "interativa", texto: "x", opcoes: [{ titulo: "x", acao: "link" }] };
  expect([lida, doCanal, comMidia, semValor]).toHaveLength(4);
});
