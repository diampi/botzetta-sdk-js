import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { iniciarFrame, PROTOCOLO, type ContextoFrame, type ExtensaoDoFrame } from "../src";

const HOST = "https://app.botzetta.com.br";
const painel = { ponto: "host.painel" as const, id: "mia", tela: { tipo: "ticket" as const, id: 5 } };
let pai: Window;
let pedidos: { id: string; metodo: string; args: unknown }[];

beforeEach(() => {
  const iframe = document.body.appendChild(document.createElement("iframe"));
  pai = iframe.contentWindow as Window;
  pedidos = [];
  vi.spyOn(pai, "postMessage").mockImplementation(((m: any) => {
    if (m.tipo === "pedido") pedidos.push({ id: m.id, ...m.dados });
  }) as typeof pai.postMessage);
});
const abertos: { encerrar(): void }[] = [];
afterEach(() => {
  abertos.splice(0).forEach(c => c.encerrar());
  document.body.innerHTML = "";
});
const chegar = (tipo: string, dados: unknown, id?: string) =>
  window.dispatchEvent(new MessageEvent("message", { data: { botzetta: PROTOCOLO, tipo, dados, id }, origin: HOST, source: pai }));
async function conectar(extra: Partial<ContextoFrame<ExtensaoDoFrame>>, vidaS = 600) {
  const p = iniciarFrame<ExtensaoDoFrame>({ origensHost: [HOST] }, { janela: window, pai });
  chegar("contexto", {
    protocolo: PROTOCOLO,
    token: "t1",
    expiraEm: new Date(Date.now() + vidaS * 1000).toISOString(),
    app: { slug: "x", versao: "1.0.0" },
    empresa: { id: 1, nome: "E" },
    usuario: { id: 1, nome: "U" },
    tema: "claro",
    rota: "",
    ...extra
  });
  const c = await p;
  abertos.push(c);
  return c;
}
const teclar = (o: KeyboardEventInit) => {
  const e = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...o });
  document.body.dispatchEvent(e);
  return e;
};

describe("host.painel", () => {
  it("avisa a troca de tela e o abrir/fechar, e ignora valor que não é tela", async () => {
    const c = await conectar({ extensao: painel });
    const telas: unknown[] = [];
    const aberto: boolean[] = [];
    c.aoMudarTela(t => telas.push(t));
    c.aoMudarPainel(a => aberto.push(a));
    chegar("evento", { nome: "tela", valor: { tipo: "pessoa", id: 9, nome: "não passa" } });
    chegar("evento", { nome: "tela", valor: { tipo: "outra", id: 9 } });
    chegar("evento", { nome: "tela", valor: null });
    chegar("evento", { nome: "painel", valor: { aberto: false } });
    expect(telas).toEqual([{ tipo: "pessoa", id: 9 }, null]);
    expect(aberto).toEqual([false]);
    expect((c.obterContexto().extensao as typeof painel).tela).toBeNull();
  });
  it("Esc e Ctrl+J escondem o painel; Esc já tratado pela página, não", async () => {
    await conectar({ extensao: painel });
    teclar({ key: "Escape" });
    expect(teclar({ key: "j", ctrlKey: true }).defaultPrevented).toBe(true);
    expect(pedidos.map(p => p.metodo)).toEqual(["fechar", "fechar"]);
    document.body.addEventListener("keydown", e => e.preventDefault(), { once: true });
    teclar({ key: "Escape" });
    expect(pedidos).toHaveLength(2);
  });
});

describe("outras páginas", () => {
  it("com suporte, Ctrl+J alterna o painel e informarTela manda só tipo e id", async () => {
    const c = await conectar({ recursos: ["painel", "informar-tela"] });
    teclar({ key: "J", metaKey: true });
    teclar({ key: "j" });
    void c.informarTela({ tipo: "ticket", id: 3, nome: "x" } as never).catch(() => undefined);
    void c.informarTela(null).catch(() => undefined);
    expect(pedidos.map(p => [p.metodo, p.args])).toEqual([
      ["alternarPainel", undefined],
      ["informarTela", { tela: { tipo: "ticket", id: 3 } }],
      ["informarTela", { tela: null }]
    ]);
  });
  it("sem suporte do host, não envia nada e não toca no Ctrl+J", async () => {
    const c = await conectar({});
    await c.informarTela({ tipo: "ticket", id: 3 });
    await c.alternarPainel();
    expect(teclar({ key: "j", ctrlKey: true }).defaultPrevented).toBe(false);
    expect(pedidos).toHaveLength(0);
  });
});

describe("obterToken({ minimoSegundos })", () => {
  it("renova só quando falta vida, e pede o mínimo ao host (até 300)", async () => {
    const c = await conectar({}, 100);
    await expect(c.obterToken()).resolves.toBe("t1");
    const p = c.obterToken({ minimoSegundos: 9999 });
    expect(pedidos[0]).toMatchObject({ metodo: "token", args: { minimoSegundos: 300 } });
    chegar("resposta", { ok: true, valor: { token: "t2", expiraEm: new Date(Date.now() + 600_000).toISOString() } }, pedidos[0]!.id);
    await expect(p).resolves.toBe("t2");
    await expect(c.obterToken({ minimoSegundos: 180 })).resolves.toBe("t2");
    expect(pedidos).toHaveLength(1);
  });
});
