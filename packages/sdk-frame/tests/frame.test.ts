import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ATRIBUTO_SOBREPOSICAO, ErroFrame, iniciarFrame, PROTOCOLO, type ContextoFrame, type ExtensaoDoFrame } from "../src";

const HOST = "https://app.botzetta.com.br";

const contexto = (extra: Partial<ContextoFrame<ExtensaoDoFrame>> = {}): ContextoFrame<ExtensaoDoFrame> => ({
  protocolo: PROTOCOLO,
  token: "tok-1",
  expiraEm: new Date(Date.now() + 10 * 60_000).toISOString(),
  app: { slug: "notafacil", versao: "1.0.0" },
  empresa: { id: 3, nome: "Empresa 3" },
  usuario: { id: 7, nome: "Ana" },
  tema: "escuro",
  rota: "notas",
  ...extra
});

let pai: Window;
let enviados: { msg: any; origem: string }[];

beforeEach(() => {
  const iframe = document.createElement("iframe");
  document.body.appendChild(iframe);
  pai = iframe.contentWindow as Window;
  enviados = [];
  vi.spyOn(pai, "postMessage").mockImplementation(((msg: unknown, origem: string) => {
    enviados.push({ msg, origem });
  }) as typeof pai.postMessage);
  document.documentElement.classList.remove("dark");
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

/** Simula uma mensagem chegando na página. */
const chegar = (data: unknown, origin = HOST, source: Window | null = pai) =>
  window.dispatchEvent(new MessageEvent("message", { data, origin, source }));

const envelope = (tipo: string, dados?: unknown, id?: string) => ({ botzetta: PROTOCOLO, tipo, dados, id });

async function conectar(ctx = contexto()) {
  const p = iniciarFrame<ExtensaoDoFrame>({ origensHost: [HOST, "https://outro.botzetta.com.br/"] }, { janela: window, pai });
  chegar(envelope("contexto", ctx));
  return p;
}

/** Responde ao último pedido enviado. */
const responder = (dados: unknown) => {
  const pedido = enviados.filter(e => e.msg.tipo === "pedido").at(-1)!;
  chegar(envelope("resposta", dados, pedido.msg.id));
  return pedido.msg;
};

describe("iniciarFrame", () => {
  it("exige origensHost e estar dentro de um iframe", async () => {
    expect(() => iniciarFrame({ origensHost: [] }, { janela: window, pai })).toThrow(ErroFrame);
    expect(() => iniciarFrame({ origensHost: ["não é url"] }, { janela: window, pai })).toThrow(/origem inválida/);
    await expect(iniciarFrame({ origensHost: [HOST] }, { janela: window, pai: window })).rejects.toMatchObject({ codigo: "ERR_FRAME_FORA_DO_HOST" });
  });

  it("envia pronto a cada origem permitida, com targetOrigin exato (nunca *)", async () => {
    await conectar();
    const prontos = enviados.filter(e => e.msg.tipo === "pronto");
    expect(prontos.map(e => e.origem)).toEqual([HOST, "https://outro.botzetta.com.br"]);
    expect(prontos[0]!.msg).toMatchObject({ botzetta: PROTOCOLO, dados: { versaoSdk: expect.any(String) } });
  });

  it("CA1: obterContexto devolve o token usuario e o contexto do host; o tema é aplicado antes de resolver", async () => {
    const cliente = await conectar();
    expect(cliente.obterContexto()).toMatchObject({ token: "tok-1", empresa: { id: 3 }, usuario: { id: 7 }, rota: "notas" });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("abrirDialogo: sem suporte do host rejeita sem enviar; com suporte resolve o sinal ao fechar", async () => {
    const pessoa = { ponto: "pessoa.ficha" as const, id: "card", pessoa: { id: 42 } };
    const antigo = await conectar(contexto({ extensao: pessoa }));
    expect(antigo.suporta("dialogo")).toBe(false);
    await expect(antigo.abrirDialogo({ caminho: "x", titulo: "X" })).rejects.toMatchObject({ codigo: "ERR_FRAME_METODO" });
    expect(enviados.filter(e => e.msg.tipo === "pedido")).toHaveLength(0);
    antigo.encerrar();

    vi.useFakeTimers();
    const p = conectar(contexto({ extensao: pessoa, recursos: ["dialogo"] }));
    const novo = await p;
    expect(novo.suporta("dialogo")).toBe(true);
    const botao = document.body.appendChild(document.createElement("button"));
    botao.focus();
    const aberto = novo.abrirDialogo({ caminho: "extensoes/item", titulo: "Novo item" });
    botao.blur(); // o navegador faz isso quando o foco vai para o diálogo
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    vi.advanceTimersByTime(10 * 60_000); // o usuário demora: sem prazo
    expect(responder({ ok: true, valor: { mudou: true } }).dados).toEqual({
      metodo: "abrirDialogo",
      args: { caminho: "extensoes/item", titulo: "Novo item" }
    });
    await expect(aberto).resolves.toEqual({ mudou: true });
    expect(document.activeElement).not.toBe(botao); // ainda não é a vez do card
    window.dispatchEvent(new Event("focus"));
    expect(document.activeElement).toBe(botao);
    vi.restoreAllMocks();
    novo.encerrar();
  });

  it("abrirFichaPessoa e iniciarConversa: só com o recurso do host, sem prazo, um não libera o outro", async () => {
    const antigo = await conectar();
    await expect(antigo.abrirFichaPessoa(42)).rejects.toMatchObject({ codigo: "ERR_FRAME_METODO" });
    await expect(antigo.iniciarConversa({ telefone: "5565999990000" })).rejects.toMatchObject({ codigo: "ERR_FRAME_METODO" });
    expect(enviados.filter(e => e.msg.tipo === "pedido")).toHaveLength(0);
    antigo.encerrar();

    vi.useFakeTimers();
    const soConversa = await conectar(contexto({ recursos: ["nova-conversa"] }));
    await expect(soConversa.abrirFichaPessoa(42)).rejects.toMatchObject({ codigo: "ERR_FRAME_METODO" });
    const conversa = soConversa.iniciarConversa({ telefone: "5565999990000" });
    vi.advanceTimersByTime(10 * 60_000);
    expect(responder({ ok: true, valor: { iniciada: false } }).dados).toEqual({ metodo: "iniciarConversa", args: { telefone: "5565999990000" } });
    await expect(conversa).resolves.toEqual({ iniciada: false });
    soConversa.encerrar();

    const completo = await conectar(contexto({ recursos: ["ficha-pessoa", "nova-conversa"] }));
    const ficha = completo.abrirFichaPessoa(42);
    expect(responder({ ok: true, valor: { mudou: true } }).dados).toEqual({ metodo: "abrirFichaPessoa", args: { id: 42 } });
    await expect(ficha).resolves.toEqual({ mudou: true });
    completo.encerrar();
  });

  it("Esc fecha só a página aberta por abrirDialogo, e respeita preventDefault", async () => {
    const pedidos = () => enviados.filter(e => e.msg.tipo === "pedido").map(e => e.msg.dados);
    const esc = () => new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    const card = await conectar(contexto({ extensao: { ponto: "pessoa.ficha", id: "card", pessoa: { id: 42 } } }));
    window.dispatchEvent(esc());
    expect(pedidos()).toEqual([]);
    card.encerrar();

    const dialogo = await conectar(contexto({ extensao: { ponto: "pessoa.ficha", id: "card", pessoa: { id: 42 }, dialogo: true } }));
    const tratado = esc();
    tratado.preventDefault();
    window.dispatchEvent(tratado);
    expect(pedidos()).toEqual([]);
    window.dispatchEvent(esc());
    expect(pedidos()).toEqual([{ metodo: "fechar", args: { mudou: true } }]);
    dialogo.encerrar();
  });

  it("sem parâmetro de tipo, extensao.ticket não é opcional (código de parceiro escrito para a 1.1 compila)", async () => {
    const p = iniciarFrame({ origensHost: [HOST] }, { janela: window, pai });
    chegar(envelope("contexto", contexto({ extensao: { ponto: "ticket.acoes", id: "x", ticket: { id: 9, contatoId: 3 } } })));
    const { extensao } = (await p).obterContexto();
    if (extensao) expect(extensao.ticket.id).toBe(9); // o typecheck é a prova
    expect(extensao?.ticket.contatoId).toBe(3);
  });

  it("extensão: ponto diz o que veio; ticket e pessoa são lidos sem estreitar o tipo", async () => {
    const ficha = await conectar(contexto({ extensao: { ponto: "pessoa.ficha", id: "card", pessoa: { id: 42 } } }));
    expect(ficha.obterContexto().extensao?.pessoa?.id).toBe(42);
    expect(ficha.obterContexto().extensao?.ticket).toBeUndefined();
    ficha.encerrar();
    const ticket = await conectar(contexto({ extensao: { ponto: "ticket.acoes", id: "x", ticket: { id: 9, contatoId: 3 } } }));
    expect(ticket.obterContexto().extensao?.ticket?.id).toBe(9);
  });

  it("idioma: repassa o idioma do host (BCP 47) e fica ausente quando um host antigo não envia", async () => {
    const cliente = await conectar(contexto({ idioma: "pt-BR" }));
    expect(cliente.obterContexto().idioma).toBe("pt-BR");
    cliente.encerrar();
    const antigo = await conectar();
    expect(antigo.obterContexto().idioma).toBeUndefined();
  });

  it("CA2: ignora contexto de origem fora de origensHost, de outra janela ou fora do envelope", async () => {
    vi.useFakeTimers();
    const p = iniciarFrame({ origensHost: [HOST], timeoutMs: 1000 }, { janela: window, pai });
    chegar(envelope("contexto", contexto()), "https://evil.example");
    chegar(envelope("contexto", contexto()), "https://app.botzetta.com.br.evil.example");
    chegar(envelope("contexto", contexto()), HOST, window); // outra janela
    chegar({ tipo: "contexto", dados: contexto() }); // sem envelope
    chegar({ ...envelope("contexto", contexto()), botzetta: "frame/0" });
    const resultado = p.catch(e => e);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await resultado).toMatchObject({ codigo: "ERR_FRAME_TIMEOUT" });
  });

  it("CA2: depois do handshake, só a origem que respondeu é aceita", async () => {
    const cliente = await conectar();
    const pedido = cliente.toast("oi");
    const id = enviados.at(-1)!.msg.id;
    chegar(envelope("resposta", { ok: false, erro: { codigo: "ERR_FRAME_LIMITE" } }, id), "https://outro.botzetta.com.br");
    chegar(envelope("resposta", { ok: true }, id));
    await expect(pedido).resolves.toBeUndefined();
  });

  it("recusa host com protocolo diferente de frame/1", async () => {
    const p = iniciarFrame({ origensHost: [HOST] }, { janela: window, pai });
    chegar(envelope("contexto", { ...contexto(), protocolo: "frame/2" }));
    await expect(p).rejects.toMatchObject({ codigo: "ERR_FRAME_PROTOCOLO" });
  });
});

describe("pedidos", () => {
  it("navegar, abrirPessoa, toast, informarRota, redimensionar e fechar viram pedidos para a origem do host", async () => {
    const cliente = await conectar();
    const casos: [() => Promise<unknown>, string, unknown][] = [
      [() => cliente.navegar("/pessoas/1"), "navegar", { caminho: "/pessoas/1" }],
      [() => cliente.abrirPessoa(42), "abrirPessoa", { id: 42 }],
      [() => cliente.toast("Nota emitida", "sucesso"), "toast", { mensagem: "Nota emitida", tipo: "sucesso" }],
      [() => cliente.informarRota("notas/2"), "informarRota", { caminho: "notas/2" }],
      [() => cliente.redimensionar(300), "redimensionar", { altura: 300 }],
      [() => cliente.fechar(), "fechar", undefined]
    ];
    for (const [chamar, metodo, args] of casos) {
      const promessa = chamar();
      const msg = responder({ ok: true });
      expect(msg.dados).toEqual({ metodo, args });
      await promessa;
    }
    expect(enviados.filter(e => e.msg.tipo === "pedido").every(e => e.origem === HOST)).toBe(true);
  });

  it("CA7: confirmar devolve o boolean do host; erro do host vira ErroFrame com o código", async () => {
    const cliente = await conectar();
    const sim = cliente.confirmar({ titulo: "Cancelar nota?", mensagem: "A nota 123 será cancelada." });
    responder({ ok: true, valor: true });
    await expect(sim).resolves.toBe(true);
    const nao = cliente.confirmar({ titulo: "x", mensagem: "y" });
    responder({ ok: true, valor: false });
    await expect(nao).resolves.toBe(false);
    const ruim = cliente.navegar("//evil.com");
    responder({ ok: false, erro: { codigo: "ERR_FRAME_PARAMETRO", mensagem: "caminho inválido" } });
    await expect(ruim).rejects.toMatchObject({ codigo: "ERR_FRAME_PARAMETRO", message: "caminho inválido" });
  });

  it("pedido sem resposta em 30 s é rejeitado (confirmar espera o usuário)", async () => {
    const cliente = await conectar();
    vi.useFakeTimers();
    const t = cliente.toast("x").catch(e => e);
    let confirmou = false;
    void cliente.confirmar({ titulo: "a", mensagem: "b" }).then(() => (confirmou = true));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await t).toMatchObject({ codigo: "ERR_FRAME_TIMEOUT" });
    expect(confirmou).toBe(false);
  });

  it("encerrar rejeita os pendentes e ignora novas mensagens", async () => {
    const cliente = await conectar();
    const t = cliente.toast("x");
    cliente.encerrar();
    await expect(t).rejects.toMatchObject({ codigo: "ERR_FRAME_ENCERRADO" });
    await expect(cliente.toast("y")).rejects.toMatchObject({ codigo: "ERR_FRAME_ENCERRADO" });
  });
});

describe("eventos", () => {
  it("CA8: evento token atualiza o contexto; obterToken pede ao host quando está para vencer", async () => {
    const cliente = await conectar(contexto({ expiraEm: new Date(Date.now() + 10_000).toISOString() }));
    const renovados: string[] = [];
    cliente.aoRenovarToken(t => renovados.push(t));
    const token = cliente.obterToken();
    const msg = responder({ ok: true, valor: { token: "tok-2", expiraEm: new Date(Date.now() + 600_000).toISOString() } });
    expect(msg.dados.metodo).toBe("token");
    await expect(token).resolves.toBe("tok-2");
    chegar(envelope("evento", { nome: "token", valor: { token: "tok-3", expiraEm: new Date(Date.now() + 600_000).toISOString() } }));
    await expect(cliente.obterToken()).resolves.toBe("tok-3");
    expect(renovados).toEqual(["tok-2", "tok-3"]);
  });

  it("CA11: evento tema aplica/remove .dark e avisa os ouvintes; evento de outra origem é ignorado", async () => {
    const cliente = await conectar(contexto({ tema: "claro" }));
    const temas: string[] = [];
    const cancelar = cliente.aoMudarTema(t => temas.push(t));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    chegar(envelope("evento", { nome: "tema", valor: "escuro" }), "https://evil.example");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    chegar(envelope("evento", { nome: "tema", valor: "escuro" }));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    cancelar();
    chegar(envelope("evento", { nome: "tema", valor: "claro" }));
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(temas).toEqual(["escuro"]);
    expect(cliente.obterContexto().tema).toBe("claro");
  });
});

describe("sobreposicao", () => {
  const pedidosSobreposicao = () => enviados.filter(e => e.msg.tipo === "pedido" && e.msg.dados.metodo === "sobreposicao").map(e => e.msg.dados.args);
  const tick = () => new Promise(r => setTimeout(r, 0));
  const overlay = (estado: "open" | "closed") => {
    const el = document.createElement("div");
    el.setAttribute(ATRIBUTO_SOBREPOSICAO, "");
    el.setAttribute("data-state", estado);
    document.body.appendChild(el);
    return el;
  };

  it("sem o recurso, avisarSobreposicao e observarSobreposicoes não enviam nada", async () => {
    const cliente = await conectar();
    await cliente.avisarSobreposicao(true);
    const desligar = cliente.observarSobreposicoes();
    overlay("open");
    await tick();
    desligar();
    expect(pedidosSobreposicao()).toEqual([]);
  });

  it("avisarSobreposicao vira pedido { ativa }", async () => {
    const cliente = await conectar(contexto({ recursos: ["sobreposicao"] }));
    const p = cliente.avisarSobreposicao(true);
    const msg = responder({ ok: true });
    expect(msg.dados).toEqual({ metodo: "sobreposicao", args: { ativa: true } });
    await p;
  });

  it("observa os overlays: avisa só no primeiro que abre e no último que fecha", async () => {
    const cliente = await conectar(contexto({ recursos: ["sobreposicao"] }));
    const desligar = cliente.observarSobreposicoes();
    const a = overlay("open");
    await tick();
    const b = overlay("open");
    await tick();
    a.setAttribute("data-state", "closed");
    await tick();
    expect(pedidosSobreposicao()).toEqual([{ ativa: true }]);
    b.remove();
    a.remove();
    await tick();
    expect(pedidosSobreposicao()).toEqual([{ ativa: true }, { ativa: false }]);
    // overlay sem o atributo não conta
    const outro = document.createElement("div");
    outro.setAttribute("data-state", "open");
    document.body.appendChild(outro);
    await tick();
    expect(pedidosSobreposicao()).toHaveLength(2);
    desligar();
  });

  it("desligar com modal aberto avisa ativa: false", async () => {
    const cliente = await conectar(contexto({ recursos: ["sobreposicao"] }));
    const desligar = cliente.observarSobreposicoes();
    overlay("open");
    await tick();
    desligar();
    expect(pedidosSobreposicao()).toEqual([{ ativa: true }, { ativa: false }]);
  });

  it("evento sobreposicao-fechar: Esc no elemento com foco; com outro modal por baixo, confirma ativa: true", async () => {
    const cliente = await conectar(contexto({ recursos: ["sobreposicao"] }));
    const desligar = cliente.observarSobreposicoes();
    const baixo = overlay("open");
    const topo = overlay("open");
    await tick();
    const teclas: string[] = [];
    document.addEventListener("keydown", e => {
      teclas.push(e.key);
      topo.setAttribute("data-state", "closed"); // simula o Radix fechando o modal do topo
    }, { once: true });
    chegar(envelope("evento", { nome: "sobreposicao-fechar" }));
    expect(teclas).toEqual(["Escape"]);
    await new Promise(r => setTimeout(r, 350));
    expect(pedidosSobreposicao()).toEqual([{ ativa: true }, { ativa: true }]);
    baixo.remove();
    await tick();
    expect(pedidosSobreposicao().at(-1)).toEqual({ ativa: false });
    desligar();
  });

  it("aoFechar próprio substitui o Esc; aoFecharSobreposicao recebe o evento cru", async () => {
    const cliente = await conectar(contexto({ recursos: ["sobreposicao"] }));
    const aoFechar = vi.fn();
    const cru = vi.fn();
    const desligar = cliente.observarSobreposicoes({ aoFechar });
    cliente.aoFecharSobreposicao(cru);
    const teclas = vi.fn();
    document.addEventListener("keydown", teclas);
    chegar(envelope("evento", { nome: "sobreposicao-fechar" }));
    expect(aoFechar).toHaveBeenCalledTimes(1);
    expect(cru).toHaveBeenCalledTimes(1);
    expect(teclas).not.toHaveBeenCalled();
    document.removeEventListener("keydown", teclas);
    desligar();
  });

  it("encerrar desliga os observadores", async () => {
    const cliente = await conectar(contexto({ recursos: ["sobreposicao"] }));
    cliente.observarSobreposicoes();
    cliente.encerrar();
    overlay("open");
    await tick();
    expect(pedidosSobreposicao()).toEqual([]);
  });
});

describe("recursos do atendimento (só app interno em tela inteira)", () => {
  const TODOS = ["tempo-real", "extensoes-ticket", "ficha-contato", "novo-contato"];
  const pedidos = () => enviados.filter(e => e.msg.tipo === "pedido").map(e => e.msg.dados);
  const ticket = { id: 5, contatoId: 9 };

  it("sem suporte, cada método rejeita sem enviar nada", async () => {
    const c = await conectar();
    for (const p of [
      c.listarExtensoesTicket(),
      c.abrirExtensaoTicket({ app: "agendamentos", id: "agendar", ticket }),
      c.abrirFichaContato({ contatoId: 9 }),
      c.criarContato()
    ])
      await expect(p).rejects.toMatchObject({ codigo: "ERR_FRAME_METODO" });
    expect(pedidos()).toEqual([]);
  });

  it("extensões do ticket: lista e abre com ids", async () => {
    const c = await conectar(contexto({ recursos: TODOS }));
    const lista = c.listarExtensoesTicket();
    const itens = [{ app: "agendamentos", id: "agendar", titulo: "Agendar mensagem", icone: "CalendarClock" }];
    expect(responder({ ok: true, valor: itens }).dados.metodo).toBe("listarExtensoesTicket");
    await expect(lista).resolves.toEqual(itens);
    const abrir = c.abrirExtensaoTicket({ app: "agendamentos", id: "agendar", ticket });
    expect(responder({ ok: true, valor: { fechada: true } }).dados).toEqual({
      metodo: "abrirExtensaoTicket",
      args: { app: "agendamentos", id: "agendar", ticket }
    });
    await expect(abrir).resolves.toEqual({ fechada: true });
  });

  it("ficha e cadastro de contato", async () => {
    const c = await conectar(contexto({ recursos: TODOS }));
    const ficha = c.abrirFichaContato({ contatoId: 9 });
    expect(responder({ ok: true, valor: { mudou: true } }).dados.args).toEqual({ contatoId: 9, ocultarNumero: false });
    await expect(ficha).resolves.toEqual({ mudou: true });
    const novo = c.criarContato({ telefone: "11987650001" });
    expect(responder({ ok: true, valor: { contatoId: 12 } }).dados.args).toEqual({ telefone: "11987650001" });
    await expect(novo).resolves.toEqual({ contatoId: 12 });
    const desistiu = c.criarContato();
    responder({ ok: true, valor: null });
    await expect(desistiu).resolves.toBeNull();
  });

  it("tempo real: repassa o sinal, ignora o malformado e para ao desligar", async () => {
    const c = await conectar(contexto({ recursos: TODOS }));
    const fn = vi.fn();
    const desligar = c.aoReceberTempoReal(fn);
    chegar(envelope("evento", { nome: "tempo-real", valor: { evento: "ticket", dados: { acao: "atualizado", id: 5 } } }));
    chegar(envelope("evento", { nome: "tempo-real", valor: { dados: 1 } }));
    chegar(envelope("evento", { nome: "tempo-real" }));
    chegar(envelope("evento", { nome: "tempo-real", valor: { evento: "ticket", dados: 2 } }), "https://evil.example");
    expect(fn.mock.calls).toEqual([[{ evento: "ticket", dados: { acao: "atualizado", id: 5 } }]]);
    desligar();
    chegar(envelope("evento", { nome: "tempo-real", valor: { evento: "ticket", dados: 3 } }));
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("conexão: só avisa quando muda, e quem chega depois recebe o último estado", async () => {
    const c = await conectar(contexto({ recursos: TODOS }));
    const fn = vi.fn();
    c.aoMudarConexao(fn);
    expect(fn).not.toHaveBeenCalled();
    for (const conectado of [true, true, false, "sim", true])
      chegar(envelope("evento", { nome: "tempo-real-estado", valor: { conectado } }));
    expect(fn.mock.calls).toEqual([[true], [false], [true]]);
    const depois = vi.fn();
    c.aoMudarConexao(depois);
    expect(depois).toHaveBeenCalledWith(true);
  });
});
