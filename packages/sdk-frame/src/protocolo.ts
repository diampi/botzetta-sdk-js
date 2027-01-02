/**
 * Protocolo postMessage host ↔ iframe do parceiro (contrato "frame/1").
 * A interface do Botzetta (o host) implementa o outro lado: os dois mudam juntos.
 */

export const PROTOCOLO = "frame/1";

export type Tema = "claro" | "escuro";
export type TipoToast = "sucesso" | "erro" | "aviso" | "info";

export type MetodoFrame =
  | "token"
  | "navegar"
  | "abrirPessoa"
  | "toast"
  | "confirmar"
  | "redimensionar"
  | "informarRota"
  | "fechar"
  | "abrirDialogo"
  | "abrirFichaPessoa"
  | "iniciarConversa"
  | "sobreposicao"
  | "listarExtensoesTicket"
  | "abrirExtensaoTicket"
  | "abrirFichaContato"
  | "criarContato"
  | "informarTela"
  | "alternarPainel";

/**
 * Recursos opcionais do host (ver `ClienteFrame.suporta`).
 * - "dialogo": aceita `abrirDialogo`.
 * - "ficha-pessoa": aceita `abrirFichaPessoa`. Só vem quando o usuário pode ver pessoas.
 * - "nova-conversa": aceita `iniciarConversa`.
 * - "sobreposicao": aceita `sobreposicao` (escurecer a página do host com um modal aberto). Só na tela inteira.
 *
 * Só na tela inteira de app interno da Botzetta:
 * - "tempo-real": o host repassa os sinais do app (`aoReceberTempoReal`).
 * - "extensoes-ticket": aceita `listarExtensoesTicket` e `abrirExtensaoTicket`.
 * - "ficha-contato": aceita `abrirFichaContato`. Só vem quando o usuário pode ver contatos.
 * - "novo-contato": aceita `criarContato`. Só vem quando o usuário pode criar contatos.
 * - "informar-tela": aceita `informarTela`.
 * - "painel": há um painel lateral ("host.painel") para este usuário; aceita `alternarPainel`.
 */
export type RecursoFrame =
  | "dialogo"
  | "ficha-pessoa"
  | "nova-conversa"
  | "sobreposicao"
  | "tempo-real"
  | "extensoes-ticket"
  | "ficha-contato"
  | "novo-contato"
  | "informar-tela"
  | "painel";

/**
 * Atributo que marca o overlay de um modal (ponha no overlay do seu modal; os componentes do Botzetta já põem).
 * `observarSobreposicoes` conta os elementos com ele e `data-state="open"`.
 */
export const ATRIBUTO_SOBREPOSICAO = "data-botzetta-sobreposicao";

export type CodigoErroFrame =
  | "ERR_FRAME_PARAMETRO"
  | "ERR_FRAME_METODO"
  | "ERR_FRAME_OCUPADO"
  | "ERR_FRAME_LIMITE"
  | "ERR_FRAME_INDISPONIVEL"
  | "ERR_FRAME_TIMEOUT"
  | "ERR_FRAME_PROTOCOLO"
  | "ERR_FRAME_FORA_DO_HOST"
  | "ERR_FRAME_CONFIG"
  | "ERR_FRAME_ENCERRADO";

/** Ids do ticket aberto (extensão "ticket.acoes"). Contexto, não autorização: reconfira pela API. */
export interface TicketDaExtensao {
  id: number;
  contatoId: number;
  whatsappId?: number | null;
  filaId?: number | null;
  usuarioId?: number | null;
}

/** Botão que um app instalado oferece no ticket (`listarExtensoesTicket`). */
export interface ExtensaoDisponivel {
  /** Slug do app dono da extensão. */
  app: string;
  id: string;
  titulo: string;
  /** Nome do ícone (lucide), como no manifesto do app. */
  icone: string;
}

/**
 * Sinal repassado pelo host. `evento`: o nome declarado pelo app (sem prefixo) ou `nucleo:conversa`
 * (`dados: { acao, conversaId }`). É só um sinal: leia os dados na sua API.
 */
export interface SinalTempoReal {
  evento: string;
  dados: unknown;
}

/** Pessoa da ficha aberta (extensão "pessoa.ficha"): só o id. O resto vem da API, com os escopos do app. */
export interface PessoaDaExtensao {
  id: number;
}

/**
 * O que o usuário tem aberto na tela principal (ponto "host.painel"). Só tipo e id. É contexto, não autorização;
 * leia o resto pela API, com a permissão do usuário.
 */
export interface TelaAberta {
  tipo: "ticket" | "pessoa" | "oportunidade";
  id: number;
}

/**
 * Ponto de extensão que abriu a página; compare `ponto` para saber qual é.
 * - "ticket.acoes": diálogo aberto por um botão do ticket.
 * - "pessoa.ficha": card embutido na ficha da pessoa (só app interno da Botzetta). Não há diálogo: `fechar` e
 *   `informarRota` são recusados. Com `dialogo: true`, é uma página aberta por `abrirDialogo`: `fechar` vale.
 * - "host.painel": painel lateral, ao lado de qualquer tela (só app interno da Botzetta). A página continua montada
 *   quando o painel fecha e quando a tela muda (`aoMudarTela`, `aoMudarPainel`); `fechar` só esconde o painel.
 */
export type ExtensaoDoFrame = ExtensaoTicket | ExtensaoPessoa | ExtensaoPainel;
export type ExtensaoTicket = { ponto: "ticket.acoes"; id: string; ticket: TicketDaExtensao; pessoa?: undefined };
export type ExtensaoPessoa = { ponto: "pessoa.ficha"; id: string; pessoa: PessoaDaExtensao; dialogo?: boolean; ticket?: undefined };
export type ExtensaoPainel = { ponto: "host.painel"; id: string; tela: TelaAberta | null; ticket?: undefined; pessoa?: undefined };

/** `E`: os pontos que o app declara. O padrão é só "ticket.acoes", o único ponto aberto a parceiros. */
export interface ContextoFrame<E extends ExtensaoDoFrame = ExtensaoTicket> {
  protocolo: typeof PROTOCOLO;
  /** Token "usuario" (aud app:<slug>, 10 min). Valide no backend do app (assinatura pelo JWKS do Botzetta) antes de confiar nele. */
  token: string;
  /** ISO 8601. */
  expiraEm: string;
  app: { slug: string; versao: string };
  empresa: { id: number; nome: string };
  usuario: { id: number; nome: string };
  tema: Tema;
  /**
   * Idioma da interface do host (BCP 47, ex.: "pt-BR"). Hoje o host envia sempre "pt-BR".
   * Opcional: host anterior ao campo não envia (trate ausência como "pt-BR").
   */
  idioma?: string;
  /** Caminho relativo à rotaBase que o host abriu (ex.: "notas/1?x=2"). */
  rota: string;
  extensao?: E;
  /** Recursos opcionais que este host oferece a esta página. Host anterior ao campo não envia. */
  recursos?: string[];
}

export interface Envelope {
  botzetta: typeof PROTOCOLO;
  tipo: "pronto" | "contexto" | "pedido" | "resposta" | "evento";
  id?: string;
  dados?: unknown;
}

export function ehEnvelope(v: unknown): v is Envelope {
  if (!v || typeof v !== "object") return false;
  const e = v as Record<string, unknown>;
  return (
    e.botzetta === PROTOCOLO &&
    typeof e.tipo === "string" &&
    ["pronto", "contexto", "pedido", "resposta", "evento"].includes(e.tipo) &&
    (e.id === undefined || typeof e.id === "string")
  );
}

export class ErroFrame extends Error {
  constructor(
    public readonly codigo: CodigoErroFrame,
    mensagem: string
  ) {
    super(mensagem);
    this.name = "ErroFrame";
  }
}
