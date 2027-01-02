import {
  ATRIBUTO_SOBREPOSICAO,
  ErroFrame,
  PROTOCOLO,
  ehEnvelope,
  type CodigoErroFrame,
  type ContextoFrame,
  type Envelope,
  type ExtensaoDisponivel,
  type ExtensaoDoFrame,
  type ExtensaoTicket,
  type MetodoFrame,
  type RecursoFrame,
  type SinalTempoReal,
  type TelaAberta,
  type Tema,
  type TicketDaExtensao,
  type TipoToast
} from "./protocolo";

export interface OpcoesFrame {
  /**
   * Origens exatas do host do Botzetta que podem falar com esta página (ex.: ["https://app.botzetta.com.br"]).
   * Obrigatório: mensagem de qualquer outra origem é ignorada.
   */
  origensHost: string[];
  /** Espera pelo contexto do host (padrão 10 s, o mesmo prazo do host). */
  timeoutMs?: number;
}

/** Só para testes: janela da página e janela do host. */
export interface JanelasFrame {
  janela: Window;
  pai: Window;
}

export interface OpcoesConfirmar {
  titulo: string;
  mensagem: string;
  /** Texto do botão de confirmação (padrão "Confirmar"). */
  confirmar?: string;
  /** Texto do botão de cancelar (padrão "Cancelar"). */
  cancelar?: string;
  destrutivo?: boolean;
}

export interface OpcoesDialogo {
  /** Página do próprio app, relativa à URL base (ex.: "extensoes/oportunidade/12"). Sem "/" no início e sem URL. */
  caminho: string;
  /** Título do diálogo, desenhado pelo host (até 100 caracteres). */
  titulo: string;
  /** Largura: "pequeno", "medio" (padrão) ou "grande". A altura segue `redimensionar`, até o limite do host. */
  tamanho?: "pequeno" | "medio" | "grande";
}

export interface ResultadoDialogo {
  /**
   * Se o card deve recarregar. É o que a página informou em `fechar({ mudou })`, ou `true` quando o usuário fechou
   * pelo X ou Esc: aí o host não sabe se algo foi salvo. Só um sinal: leia os dados na sua API.
   */
  mudou: boolean;
}

export interface OpcoesSobreposicoes {
  /**
   * Fecha o modal do topo quando o usuário clica no escuro do host ou aperta Esc nele. Padrão: um `keydown` Escape
   * no elemento com foco, que fecha os modais Radix (e shadcn/ui).
   */
  aoFechar?(): void;
}

export interface ResultadoConversa {
  /** `true`: o atendimento foi aberto e o host está indo para ele. `false`: o usuário desistiu. */
  iniciada: boolean;
}

export interface ClienteFrame<E extends ExtensaoDoFrame = ExtensaoTicket> {
  obterContexto(): ContextoFrame<E>;
  /**
   * Token "usuario" válido: renova pelo host quando faltam menos de 30 s. Operação longa: peça `minimoSegundos` de vida
   * (até 300). Um host anterior ao parâmetro pode devolver um token com menos: confira `obterContexto().expiraEm`.
   */
  obterToken(opcoes?: { minimoSegundos?: number }): Promise<string>;
  /** Caminho interno do host (ex.: "/pessoas/42"). */
  navegar(caminho: string): Promise<void>;
  abrirPessoa(id: number): Promise<void>;
  toast(mensagem: string, tipo?: TipoToast): Promise<void>;
  confirmar(opcoes: OpcoesConfirmar): Promise<boolean>;
  /**
   * Altura em px. Só tem efeito em extensão. Sem argumento: altura do documento, que cresce com o conteúdo mas nunca
   * encolhe abaixo da altura atual do iframe; para encolher também, passe a altura do elemento raiz da página.
   */
  redimensionar(altura?: number): Promise<void>;
  /** Caminho relativo à rotaBase (ex.: "notas/2"): o host atualiza a URL sem recarregar o iframe. Recusado em "pessoa.ficha". */
  informarRota(caminho: string): Promise<void>;
  /**
   * Só em página aberta em diálogo ("ticket.acoes" ou `abrirDialogo`). `mudou` vai para quem abriu o diálogo e só
   * tem efeito em `abrirDialogo` (padrão `false`).
   */
  fechar(resultado?: { mudou?: boolean }): Promise<void>;
  /** Se este host oferece o recurso a esta página. Em host antigo é `false`: use outro caminho, como `navegar`. */
  suporta(recurso: RecursoFrame): boolean;
  /**
   * Abre uma página do próprio app num diálogo acima da tela do host, e resolve quando ele fecha. Só no card de
   * "pessoa.ficha" e um por vez. Sem suporte do host, rejeita com `ERR_FRAME_METODO` sem enviar nada.
   */
  abrirDialogo(opcoes: OpcoesDialogo): Promise<ResultadoDialogo>;
  /**
   * Abre a ficha da pessoa num diálogo do host, acima da sua página, e resolve quando ele fecha. `mudou` é sempre
   * `true`: o host não diz o que foi salvo, então recarregue. Só em tela inteira de app interno da Botzetta; sem
   * suporte do host (ou sem acesso a pessoas), rejeita com `ERR_FRAME_METODO` sem enviar nada.
   */
  abrirFichaPessoa(id: number): Promise<ResultadoDialogo>;
  /**
   * Abre o diálogo "Nova conversa" do host com a busca preenchida pelo telefone (só dígitos, de 8 a 20). Se o usuário
   * iniciar o atendimento, o host vai para ele. Só em app interno da Botzetta; sem suporte, rejeita como acima.
   */
  iniciarConversa(opcoes: { telefone: string }): Promise<ResultadoConversa>;
  /**
   * Avisa o host que um modal da página abriu (`true`) ou fechou (`false`): na tela inteira, o host escurece a parte
   * dele (menu, cabeçalho) junto, como um overlay só. Sem suporte do host (`suporta("sobreposicao")`), não faz nada.
   * Prefira `observarSobreposicoes`, que chama este método sozinho.
   */
  avisarSobreposicao(ativa: boolean): Promise<void>;
  /**
   * Observa os overlays de modal da página (atributo `data-botzetta-sobreposicao` com `data-state="open"`, que o
   * os componentes de modal do Botzetta já põem) e avisa o host quando o primeiro abre e o último fecha. Também fecha o modal do
   * topo quando o usuário clica no escuro do host. Devolve a função que desliga. Sem suporte do host, não faz nada.
   */
  observarSobreposicoes(opcoes?: OpcoesSobreposicoes): () => void;
  /**
   * Sinais em tempo real que o host repassa: os eventos do próprio app e `nucleo:conversa`. Só em tela inteira de app
   * interno da Botzetta; sem suporte (`suporta("tempo-real")`), nunca chama `fn`.
   */
  aoReceberTempoReal(fn: (sinal: SinalTempoReal) => void): () => void;
  /**
   * A conexão em tempo real do host caiu (`false`) ou voltou (`true`). Sinais podem ter se perdido no intervalo:
   * ao voltar, recarregue. Chama `fn` na hora com o último estado informado pelo host, se houver.
   */
  aoMudarConexao(fn: (conectado: boolean) => void): () => void;
  /** Extensões "ticket.acoes" dos apps instalados que este usuário pode usar. Só em app interno; sem suporte, rejeita com `ERR_FRAME_METODO`. */
  listarExtensoesTicket(): Promise<ExtensaoDisponivel[]>;
  /** Abre uma extensão da lista num diálogo do host e resolve quando ela fecha. `ticket` leva só ids. */
  abrirExtensaoTicket(opcoes: { app: string; id: string; ticket: TicketDaExtensao }): Promise<{ fechada: true }>;
  /**
   * Abre os dados do contato num diálogo do host (editar, bloquear, vincular a uma pessoa) e resolve quando ele fecha.
   * Com `ocultarNumero`, o diálogo não mostra o telefone. Só em app interno; sem suporte, rejeita como acima.
   */
  abrirFichaContato(opcoes: { contatoId: number; ocultarNumero?: boolean }): Promise<ResultadoDialogo>;
  /** Abre o cadastro de contato do host. Resolve `null` se o usuário desistir. Só em app interno; sem suporte, rejeita como acima. */
  criarContato(opcoes?: { telefone?: string }): Promise<{ contatoId: number } | null>;
  /**
   * Conta ao host o que está aberto na página, para o painel lateral ("host.painel") saber; `null` quando nada está.
   * Só em tela inteira de app interno da Botzetta. Sem suporte do host (`suporta("informar-tela")`), não faz nada.
   */
  informarTela(tela: TelaAberta | null): Promise<void>;
  /**
   * Abre ou fecha o painel lateral do host. Sem suporte (`suporta("painel")`), não faz nada. O Ctrl+J (⌘J) já chama
   * este método sozinho; para ficar com o atalho, a página usa `preventDefault` no `keydown`.
   */
  alternarPainel(): Promise<void>;
  /** Só em "host.painel": a tela principal mudou. `obterContexto().extensao.tela` já traz o valor novo. */
  aoMudarTela(fn: (tela: TelaAberta | null) => void): () => void;
  /** Só em "host.painel": o painel abriu (`true`) ou foi escondido (`false`). */
  aoMudarPainel(fn: (aberto: boolean) => void): () => void;
  /** O usuário clicou no escuro do host ou apertou Esc nele: feche o modal do topo. */
  aoFecharSobreposicao(fn: () => void): () => void;
  aoMudarTema(fn: (tema: Tema) => void): () => void;
  aoRenovarToken(fn: (token: string) => void): () => void;
  /** Remove o listener de mensagens (pedidos pendentes são rejeitados). */
  encerrar(): void;
}

const TIMEOUT_HANDSHAKE_MS = 10_000;
const TIMEOUT_PEDIDO_MS = 30_000;
const MARGEM_TOKEN_MS = 30_000;
const MAXIMO_MINIMO_S = 300;
const TIPOS_DE_TELA = ["ticket", "pessoa", "oportunidade"];

/** `undefined`: valor que não é uma tela (ignorado). */
function lerTela(v: unknown): TelaAberta | null | undefined {
  if (v === null) return null;
  const t = v as { tipo?: unknown; id?: unknown } | undefined;
  if (!t || !TIPOS_DE_TELA.includes(t.tipo as string) || !Number.isInteger(t.id) || (t.id as number) <= 0) return undefined;
  return { tipo: t.tipo as TelaAberta["tipo"], id: t.id as number };
}

/** Depois do fechar pedido pelo host, se ainda houver modal aberto (outro por baixo), confirma ao host. */
const CONFERIR_FECHAR_MS = 300;

function normalizarOrigens(origens: unknown): Set<string> {
  if (!Array.isArray(origens) || !origens.length)
    throw new ErroFrame("ERR_FRAME_CONFIG", "iniciarFrame: informe origensHost (ex.: [\"https://app.botzetta.com.br\"])");
  return new Set(
    origens.map(o => {
      let u: URL;
      try {
        u = new URL(String(o));
      } catch {
        throw new ErroFrame("ERR_FRAME_CONFIG", `origem inválida em origensHost: ${String(o)}`);
      }
      if (u.protocol !== "https:" && u.protocol !== "http:") throw new ErroFrame("ERR_FRAME_CONFIG", `origem inválida: ${String(o)}`);
      return u.origin;
    })
  );
}

function aplicarTema(janela: Window, tema: Tema): void {
  janela.document.documentElement.classList.toggle("dark", tema === "escuro");
}

/**
 * Conecta a página (dentro do iframe do host) ao Botzetta: envia "pronto" e espera o contexto
 * (token "usuario", empresa, usuário, tema). Só aceita mensagens do window.parent vindas de origensHost.
 *
 * App interno que declara "pessoa.ficha" usa `iniciarFrame<ExtensaoDoFrame>(…)`: `contexto.extensao` passa a cobrir todos os pontos.
 */
export function iniciarFrame<E extends ExtensaoDoFrame = ExtensaoTicket>(
  opcoes: OpcoesFrame,
  janelas?: JanelasFrame
): Promise<ClienteFrame<E>> {
  const origens = normalizarOrigens(opcoes?.origensHost);
  const janela = janelas?.janela ?? window;
  const pai = janelas?.pai ?? window.parent;
  if (!pai || pai === janela)
    return Promise.reject(new ErroFrame("ERR_FRAME_FORA_DO_HOST", "a página não está dentro do Botzetta (sem window.parent)"));

  let origemHost: string | null = null;
  let contexto: ContextoFrame<E> | null = null;
  let seq = 0;
  let encerrado = false;
  const pendentes = new Map<string, { resolver(v: unknown): void; rejeitar(e: Error): void; timer?: ReturnType<typeof setTimeout> }>();
  const ouvintesTema = new Set<(t: Tema) => void>();
  const ouvintesToken = new Set<(t: string) => void>();
  const ouvintesSobreposicao = new Set<() => void>();
  const observadores = new Set<() => void>();
  const ouvintesTempoReal = new Set<(s: SinalTempoReal) => void>();
  const ouvintesConexao = new Set<(c: boolean) => void>();
  const ouvintesTela = new Set<(t: TelaAberta | null) => void>();
  const ouvintesPainel = new Set<(aberto: boolean) => void>();
  let conectado: boolean | null = null;

  return new Promise<ClienteFrame<E>>((resolver, rejeitar) => {
    const timerHandshake = setTimeout(() => {
      encerrar();
      rejeitar(new ErroFrame("ERR_FRAME_TIMEOUT", "o host não respondeu ao handshake"));
    }, opcoes.timeoutMs ?? TIMEOUT_HANDSHAKE_MS);

    function enviar(msg: Omit<Envelope, "botzetta">): void {
      if (!origemHost) return;
      pai.postMessage({ botzetta: PROTOCOLO, ...msg }, origemHost);
    }

    function encerrar(): void {
      encerrado = true;
      janela.removeEventListener("message", aoReceber);
      janela.removeEventListener("keydown", aoTeclar);
      janela.removeEventListener("keydown", aoAtalho);
      for (const desligar of [...observadores]) desligar();
      for (const [, p] of pendentes) {
        if (p.timer) clearTimeout(p.timer);
        p.rejeitar(new ErroFrame("ERR_FRAME_ENCERRADO", "cliente encerrado"));
      }
      pendentes.clear();
    }

    function pedir<T>(metodo: MetodoFrame, args?: unknown, semTimeout = false): Promise<T> {
      if (encerrado) return Promise.reject(new ErroFrame("ERR_FRAME_ENCERRADO", "cliente encerrado"));
      const id = `p${++seq}`;
      return new Promise<T>((res, rej) => {
        const p: { resolver(v: unknown): void; rejeitar(e: Error): void; timer?: ReturnType<typeof setTimeout> } = {
          resolver: v => res(v as T),
          rejeitar: rej
        };
        if (!semTimeout)
          p.timer = setTimeout(() => {
            pendentes.delete(id);
            rej(new ErroFrame("ERR_FRAME_TIMEOUT", `o host não respondeu a ${metodo}`));
          }, TIMEOUT_PEDIDO_MS);
        pendentes.set(id, p);
        enviar({ tipo: "pedido", id, dados: { metodo, args } });
      });
    }

    function atualizarToken(v: unknown): void {
      const t = v as { token?: unknown; expiraEm?: unknown } | null;
      if (!contexto || typeof t?.token !== "string" || typeof t.expiraEm !== "string") return;
      contexto = { ...contexto, token: t.token, expiraEm: t.expiraEm };
      ouvintesToken.forEach(fn => fn(t.token as string));
    }

    /** Pedido que abre um diálogo no host: sem prazo, e o foco volta ao elemento que o abriu. */
    async function pedirDialogo<T>(recurso: RecursoFrame, metodo: MetodoFrame, args: unknown): Promise<T> {
      if (!cliente.suporta(recurso)) throw new ErroFrame("ERR_FRAME_METODO", `este host não oferece ${metodo} a esta página`);
      const antes = janela.document.activeElement as HTMLElement | null;
      try {
        return await pedir<T>(metodo, args, true);
      } finally {
        // O host devolve o foco ao iframe, mas o navegador esquece o elemento que o tinha aqui dentro.
        const devolver = () => antes?.focus?.();
        if (janela.document.hasFocus()) devolver();
        else janela.addEventListener("focus", devolver, { once: true });
      }
    }

    const cliente: ClienteFrame<E> = {
      obterContexto: () => contexto as ContextoFrame<E>,
      async obterToken(o) {
        const ctx = contexto as ContextoFrame<E>;
        const minimoSegundos = Math.min(Math.max(Math.ceil(o?.minimoSegundos ?? 0) || 0, 0), MAXIMO_MINIMO_S);
        if (Date.parse(ctx.expiraEm) - Date.now() > Math.max(MARGEM_TOKEN_MS, minimoSegundos * 1000)) return ctx.token;
        atualizarToken(await pedir("token", minimoSegundos ? { minimoSegundos } : undefined));
        return (contexto as ContextoFrame<E>).token;
      },
      navegar: caminho => pedir("navegar", { caminho }),
      abrirPessoa: id => pedir("abrirPessoa", { id }),
      toast: (mensagem, tipo = "info") => pedir("toast", { mensagem, tipo }),
      confirmar: o => pedir<boolean>("confirmar", o, true),
      redimensionar: altura => pedir("redimensionar", { altura: altura ?? janela.document.documentElement.scrollHeight }),
      informarRota: caminho => pedir("informarRota", { caminho }),
      fechar: resultado => pedir("fechar", resultado),
      suporta: recurso => (contexto as ContextoFrame<E>).recursos?.includes(recurso) ?? false,
      abrirDialogo: o => pedirDialogo("dialogo", "abrirDialogo", o),
      abrirFichaPessoa: id => pedirDialogo("ficha-pessoa", "abrirFichaPessoa", { id }),
      iniciarConversa: o => pedirDialogo("nova-conversa", "iniciarConversa", { telefone: o.telefone }),
      async avisarSobreposicao(ativa) {
        if (!cliente.suporta("sobreposicao")) return;
        await pedir("sobreposicao", { ativa: !!ativa });
      },
      observarSobreposicoes(o = {}) {
        if (!cliente.suporta("sobreposicao") || encerrado) return () => undefined;
        const doc = janela.document;
        let ativa = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const abertas = () => doc.querySelectorAll(`[${ATRIBUTO_SOBREPOSICAO}][data-state="open"]`).length;
        const avisar = (v: boolean) => void cliente.avisarSobreposicao(v).catch(() => undefined); // cosmético
        const atualizar = () => {
          const agora = abertas() > 0;
          if (agora === ativa) return;
          ativa = agora;
          avisar(agora);
        };
        const fecharPadrao = () => {
          const alvo = (doc.activeElement as HTMLElement | null) ?? doc.body;
          const Teclado = (janela as unknown as { KeyboardEvent: typeof KeyboardEvent }).KeyboardEvent;
          alvo.dispatchEvent(new Teclado("keydown", { key: "Escape", code: "Escape", bubbles: true, cancelable: true }));
        };
        const sair = cliente.aoFecharSobreposicao(() => {
          (o.aoFechar ?? fecharPadrao)();
          clearTimeout(timer);
          // Outro modal por baixo (ou o app não fechou): "ainda aberto", para o host não limpar sozinho.
          timer = setTimeout(() => {
            atualizar();
            if (ativa) avisar(true);
          }, CONFERIR_FECHAR_MS);
        });
        const observador = new (janela as unknown as { MutationObserver: typeof MutationObserver }).MutationObserver(atualizar);
        observador.observe(doc.documentElement, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ["data-state", ATRIBUTO_SOBREPOSICAO]
        });
        atualizar();
        const desligar = () => {
          if (!observadores.delete(desligar)) return;
          observador.disconnect();
          clearTimeout(timer);
          sair();
          if (ativa && !encerrado) avisar(false);
          ativa = false;
        };
        observadores.add(desligar);
        return desligar;
      },
      aoReceberTempoReal(fn) {
        ouvintesTempoReal.add(fn);
        return () => ouvintesTempoReal.delete(fn);
      },
      aoMudarConexao(fn) {
        ouvintesConexao.add(fn);
        if (conectado !== null) fn(conectado);
        return () => ouvintesConexao.delete(fn);
      },
      async listarExtensoesTicket() {
        if (!cliente.suporta("extensoes-ticket"))
          throw new ErroFrame("ERR_FRAME_METODO", "este host não oferece listarExtensoesTicket a esta página");
        return pedir<ExtensaoDisponivel[]>("listarExtensoesTicket");
      },
      abrirExtensaoTicket: o => pedirDialogo("extensoes-ticket", "abrirExtensaoTicket", { app: o.app, id: o.id, ticket: o.ticket }),
      abrirFichaContato: o =>
        pedirDialogo("ficha-contato", "abrirFichaContato", { contatoId: o.contatoId, ocultarNumero: o.ocultarNumero === true }),
      criarContato: o => pedirDialogo("novo-contato", "criarContato", o?.telefone ? { telefone: o.telefone } : {}),
      async informarTela(tela) {
        if (!cliente.suporta("informar-tela")) return;
        await pedir("informarTela", { tela: tela ? { tipo: tela.tipo, id: tela.id } : null });
      },
      async alternarPainel() {
        if (!cliente.suporta("painel")) return;
        await pedir("alternarPainel");
      },
      aoMudarTela(fn) {
        ouvintesTela.add(fn);
        return () => ouvintesTela.delete(fn);
      },
      aoMudarPainel(fn) {
        ouvintesPainel.add(fn);
        return () => ouvintesPainel.delete(fn);
      },
      aoFecharSobreposicao(fn) {
        ouvintesSobreposicao.add(fn);
        return () => ouvintesSobreposicao.delete(fn);
      },
      aoMudarTema(fn) {
        ouvintesTema.add(fn);
        return () => ouvintesTema.delete(fn);
      },
      aoRenovarToken(fn) {
        ouvintesToken.add(fn);
        return () => ouvintesToken.delete(fn);
      },
      encerrar
    };

    // O Esc dentro do iframe não chega ao host. Página que trata o Esc (menu aberto, formulário) usa preventDefault.
    function aoTeclar(e: KeyboardEvent): void {
      if (e.key === "Escape" && !e.defaultPrevented) cliente.fechar({ mudou: true }).catch(() => undefined);
    }

    /** Nem o Ctrl+J atravessa o iframe: quem está no painel o esconde, as outras páginas pedem ao host. */
    function aoAtalho(e: KeyboardEvent): void {
      if (e.defaultPrevented || e.repeat || e.altKey || e.shiftKey || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "j") return;
      e.preventDefault(); // no navegador, Ctrl+J abre os downloads
      (noPainel() ? cliente.fechar() : cliente.alternarPainel()).catch(() => undefined);
    }

    const noPainel = () => contexto?.extensao?.ponto === "host.painel";

    function aoReceber(e: MessageEvent): void {
      // Só o host que enquadra esta página, numa origem permitida, e (depois do handshake) sempre a mesma.
      if (e.source !== pai || !origens.has(e.origin) || (origemHost && e.origin !== origemHost)) return;
      if (!ehEnvelope(e.data)) return;
      const msg = e.data;

      if (msg.tipo === "contexto") {
        if (contexto) return; // um handshake por carga da página
        const ctx = msg.dados as ContextoFrame<E> | undefined;
        clearTimeout(timerHandshake);
        if (ctx?.protocolo !== PROTOCOLO || typeof ctx.token !== "string") {
          encerrar();
          rejeitar(new ErroFrame("ERR_FRAME_PROTOCOLO", `protocolo do host não suportado: ${String(ctx?.protocolo)}`));
          return;
        }
        origemHost = e.origin;
        contexto = ctx;
        aplicarTema(janela, ctx.tema); // antes de resolver: sem piscar
        if (noPainel() || (ctx.extensao?.ponto === "pessoa.ficha" && ctx.extensao.dialogo)) janela.addEventListener("keydown", aoTeclar);
        if (noPainel() || cliente.suporta("painel")) janela.addEventListener("keydown", aoAtalho);
        resolver(cliente);
        return;
      }
      if (!contexto) return;

      if (msg.tipo === "resposta" && msg.id) {
        const p = pendentes.get(msg.id);
        if (!p) return;
        pendentes.delete(msg.id);
        if (p.timer) clearTimeout(p.timer);
        const r = msg.dados as { ok?: boolean; valor?: unknown; erro?: { codigo?: string; mensagem?: string } } | undefined;
        if (r?.ok) p.resolver(r.valor);
        else p.rejeitar(new ErroFrame((r?.erro?.codigo ?? "ERR_FRAME_PARAMETRO") as CodigoErroFrame, r?.erro?.mensagem ?? "pedido recusado pelo host"));
        return;
      }

      if (msg.tipo === "evento") {
        const ev = msg.dados as { nome?: string; valor?: unknown } | undefined;
        if (ev?.nome === "tema" && (ev.valor === "claro" || ev.valor === "escuro")) {
          contexto = { ...contexto, tema: ev.valor };
          aplicarTema(janela, ev.valor);
          ouvintesTema.forEach(fn => fn(ev.valor as Tema));
        } else if (ev?.nome === "token") {
          atualizarToken(ev.valor);
        } else if (ev?.nome === "tela" && contexto.extensao?.ponto === "host.painel") {
          const tela = lerTela(ev.valor);
          if (tela === undefined) return;
          contexto = { ...contexto, extensao: { ...contexto.extensao, tela } };
          ouvintesTela.forEach(fn => fn(tela));
        } else if (ev?.nome === "painel") {
          const aberto = (ev.valor as { aberto?: unknown } | null | undefined)?.aberto;
          if (typeof aberto === "boolean") ouvintesPainel.forEach(fn => fn(aberto));
        } else if (ev?.nome === "sobreposicao-fechar") {
          ouvintesSobreposicao.forEach(fn => fn());
        } else if (ev?.nome === "tempo-real") {
          const v = ev.valor as { evento?: unknown; dados?: unknown } | null | undefined;
          if (typeof v?.evento !== "string") return;
          const sinal: SinalTempoReal = { evento: v.evento, dados: v.dados };
          ouvintesTempoReal.forEach(fn => fn(sinal));
        } else if (ev?.nome === "tempo-real-estado") {
          const v = (ev.valor as { conectado?: unknown } | null | undefined)?.conectado;
          if (typeof v !== "boolean" || v === conectado) return;
          conectado = v;
          ouvintesConexao.forEach(fn => fn(v));
        }
      }
    }

    janela.addEventListener("message", aoReceber);
    // Não sabemos qual das origens enquadra a página: cada postMessage só é entregue se a origem bater.
    for (const origem of origens) {
      pai.postMessage({ botzetta: PROTOCOLO, tipo: "pronto", dados: { versaoSdk: VERSAO_SDK } }, origem);
    }
  });
}

declare const __VERSAO_SDK__: string | undefined;
const VERSAO_SDK = typeof __VERSAO_SDK__ === "string" ? __VERSAO_SDK__ : "0.1.0";
