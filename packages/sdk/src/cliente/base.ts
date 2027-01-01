import { randomUUID } from "node:crypto";
import { NucleoErro } from "../erros/NucleoErro";
import { CABECALHO_VERSAO_API, PREFIXO_API, VERSAO_API } from "../constantes";
import { baseSegura } from "../url";
import { criarAcoesNaMensagem } from "./acoesNaMensagem";
import { criarConversas, type Chamadas } from "./conversas";
import { esperaDoEnvio } from "./envio";
import { criarGrupos } from "./grupos";
import { criarMetricas, csv } from "./metricas";
import type { EventoApp, EventoNucleoDeApp } from "../eventos";
import type {
  Aniversariante, BuscaAniversariantes, CampoPersonalizado, CampoValor, Cidade, Contato, ContatoPessoa, CriarContatoPessoa,
  CriarDocumentoPessoa, CriarEnderecoPessoa, CriarOportunidade, CriarPessoa, DadosContatoPessoa, DadosDocumentoPessoa,
  DadosEnderecoPessoa, DadosOportunidade, DadosPessoa, DocumentoPessoa, EnderecoPessoa, EnviarMensagem, EntidadeMidiaPropria, EnviarMidia, Fila, FiltrosMidias, LinkMidia, LinkMidiaCriado, OpcoesCopiaMidia, OpcoesLinkMidia,
  FiltrosAniversariante, HistoricoParams, ItemSimples, ListarCidadesParams, ListarContatosParams, ListarOportunidadesParams,
  ListarPessoasParams, ListarTicketsParams, Mensagem, MensagemEnviada, Midia, MidiaListada, NotaTicket, Notificacao, Oportunidade,
  PaginaCursor, Paginado, PessoaDetalhe, PessoaResumo, Pipeline, PreviaAniversariantes, Tag, Ticket, TipoContato,
  TipoDocumento, TipoEndereco, TipoPessoa, TransferirTicket, TagCatalogo, TagResolvida, CriarTag, DadosTag, CriarTipoPessoa, DadosTipoPessoa,
  BuscaCatalogoParams, ListarCamposPersonalizadosParams, CriarCampoPersonalizado, DadosCampoPersonalizado,
  GrupoCampoPersonalizado, CriarGrupoCampoPersonalizado, DadosGrupoCampoPersonalizado, Usuario, Whatsapp, DadosWhatsapp, CriarLinkChamada, LinkChamada, CriarWebhookEmpresa, DadosWebhookEmpresa,
  EntregaWebhookEmpresa, EventoDisponivelWebhook, FiltroEntregasWebhook, ListaWebhooksEmpresa, TesteWebhookEmpresa,
  WebhookEmpresa, WebhookEmpresaComSegredo, FollowupOportunidade, CriarFollowup, Empresa, EstadoDigitando, IntegracaoResumo,
  IntegracaoCopiada, MensagemTranscrita, OpcoesTranscricao, PlanoDoApp, RecursoPlano, ResumoCasoGravado, CatalogoAgente,
  PublicarEventoApp, EventoAppPublicado, ContribuicoesApps, CredencialMetaWhatsapp,
  CriarDepartamento, DadosDepartamento, Departamento, MensagemConversa,
  ConexaoCanal, MensagemDoCanal, SituacaoDoCanal, BuscarMensagensParams, MensagemEncontrada,
  HistoricoConversaParams, InteracaoDeMensagem, MensagemEditada, TranscricaoPedida, EventoTicket, ListarUsuariosParams
} from "./tipos";

export interface LoggerCliente {
  debug?: (obj: object, msg?: string) => void;
  warn?: (obj: object, msg?: string) => void;
}

/** Contexto de uma chamada: a empresa e, opcionalmente, o id de correlação (X-Request-Id). */
export interface ContextoChamada {
  companyId: number;
  requestId?: string;
}

/**
 * Opções do cliente base (avançado). Para um app de parceiro use `criarCliente`, que já liga o
 * token da instalação. O cliente base serve para quem precisa trocar a origem do token (ex.: testes
 * ou um cofre de tokens próprio) sem reescrever as chamadas da API.
 */
export interface OpcoesClienteBase<C extends ContextoChamada = ContextoChamada> {
  /** Base do Botzetta, sem /plataforma (ex.: https://api.botzetta.com.br). */
  url: string;
  /**
   * Access token para a chamada. `forcarRenovacao` = o Botzetta acabou de recusar o token anterior
   * (401 ERR_TOKEN_INVALIDO): obtenha um novo em vez de devolver o mesmo.
   */
  obterToken(ctx: C, forcarRenovacao: boolean): Promise<string>;
  /** Cabeçalhos extras de cada chamada (não sobrescrevem Authorization, X-Request-Id nem Idempotency-Key). */
  cabecalhos?(ctx: C): Record<string, string>;
  /** Timeout por tentativa (padrão 10 s). */
  timeoutMs?: number;
  /** Novas tentativas em 5xx/timeout/rede (padrão 2). */
  novasTentativas?: number;
  logger?: LoggerCliente;
  /** Injetável nos testes. */
  fetch?: typeof fetch;
}

interface OpcoesChamada {
  corpo?: unknown;
  formulario?: FormData;
  consulta?: Record<string, string | number | undefined>;
  idempotencyKey?: string;
  /** Pode repetir em 5xx/timeout sem efeito duplicado? (GET e POST de leitura/idempotentes) */
  repetivel: boolean;
  /** Operação demorada: espera ao menos isto, mesmo com `timeoutMs` menor. */
  esperaMinimaMs?: number;
  /** sdk 1.13: prefixo da rota (padrão /plataforma); o gateway dos apps usa /plataforma/apps. */
  prefixo?: string;
  /** Versão no `X-API-Version` (padrão: a da API de Plataforma); no gateway, a da API do app. */
  versao?: string;
}

/** sdk 1.13 (API 1.26): slug de app (mesma regra do manifesto) e caminho relativo seguro para o gateway /plataforma/apps. */
const REGEX_SLUG_APP = /^[a-z][a-z0-9]{2,30}$/;
const caminhoAppSeguro = (caminho: string, alvo = "a API do app"): string => {
  const limpo = caminho.replace(/^\/+/, "");
  if (!limpo || limpo.split("/").some(p => p === "" || p === "." || p === "..") || /[?#\\%]/.test(limpo)) {
    throw new NucleoErro("ERR_VALIDACAO", `Caminho inválido para ${alvo}: ${caminho}`, 400);
  }
  return limpo;
};

/** sdk 1.15 (API 1.28): métodos aceitos pelo `chamar` genérico. */
type MetodoHttp = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
const METODOS_HTTP = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE"]);

const ESPERAS_MS = [500, 1500];
const dormir = (ms: number) => new Promise(r => setTimeout(r, ms));
/** Cabeçalhos que o cliente controla: `cabecalhos()` não os troca. */
const RESERVADOS = new Set(["authorization", "x-request-id", "idempotency-key", "content-type", "cookie", "host", CABECALHO_VERSAO_API.toLowerCase()]);

export type ClienteBase<C extends ContextoChamada = ContextoChamada> = ReturnType<typeof criarClienteBase<C>>;
/** Chamadas da API de Plataforma em nome de uma empresa. */
export type ClienteEmpresa = ReturnType<ClienteBase["empresa"]>;

/**
 * Cliente da API de Plataforma com a origem do token injetada (avançado; veja `criarCliente`).
 *
 *   const pessoa = await cliente.empresa(companyId).pessoas.obter(id);
 */
export function criarClienteBase<C extends ContextoChamada = ContextoChamada>(opcoes: OpcoesClienteBase<C>) {
  const url = baseSegura(opcoes.url, "url");
  const timeoutMs = opcoes.timeoutMs ?? 10_000;
  const novasTentativas = opcoes.novasTentativas ?? 2;
  const fetchImpl = opcoes.fetch ?? fetch;

  async function chamar<T>(metodo: string, caminho: string, ctx: C, op: OpcoesChamada): Promise<T> {
    const requestId = ctx.requestId ?? randomUUID();
    const consulta = op.consulta
      ? "?" + new URLSearchParams(Object.entries(op.consulta).filter(([, v]) => v !== undefined).map(([k, v]): [string, string] => [k, String(v)])).toString()
      : "";
    const destino = `${url}${op.prefixo ?? PREFIXO_API}${caminho}${consulta === "?" ? "" : consulta}`;
    let tokenRenovado = false;
    // Força a renovação só na tentativa logo depois do 401 (não a cada nova tentativa por 5xx).
    let forcarRenovacao = false;

    for (let tentativa = 0; ; tentativa++) {
      const token = await opcoes.obterToken(ctx, forcarRenovacao);
      forcarRenovacao = false;
      const headers: Record<string, string> = {};
      for (const [nome, valor] of Object.entries(opcoes.cabecalhos?.(ctx) ?? {})) if (!RESERVADOS.has(nome.toLowerCase())) headers[nome] = valor;
      headers.Authorization = `Bearer ${token}`;
      headers["X-Request-Id"] = requestId;
      headers[CABECALHO_VERSAO_API] = op.versao ?? VERSAO_API;
      if (op.idempotencyKey) headers["Idempotency-Key"] = op.idempotencyKey;
      if (op.corpo !== undefined) headers["Content-Type"] = "application/json";
      let resp: Response;
      try {
        resp = await fetchImpl(destino, {
          method: metodo,
          headers,
          redirect: "error",
          body: op.formulario ?? (op.corpo !== undefined ? JSON.stringify(op.corpo) : undefined),
          signal: AbortSignal.timeout(Math.max(timeoutMs, op.esperaMinimaMs ?? 0))
        });
      } catch (e) {
        if (op.repetivel && tentativa < novasTentativas) {
          opcoes.logger?.warn?.({ caminho, tentativa, requestId }, "falha de rede ao chamar o núcleo; nova tentativa");
          await dormir(ESPERAS_MS[tentativa] ?? 1500);
          continue;
        }
        throw new NucleoErro("ERR_NUCLEO_INDISPONIVEL", `Núcleo indisponível: ${(e as Error).message}`, 0, requestId);
      }

      if (resp.status === 204) return undefined as T;
      const corpo = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
      if (resp.ok) return corpo as T;

      const codigo = String(corpo.error ?? "ERR_NUCLEO");
      if (resp.status === 401 && codigo === "ERR_TOKEN_INVALIDO" && !tokenRenovado) {
        tokenRenovado = true;
        forcarRenovacao = true;
        continue;
      }
      if (resp.status >= 500 && op.repetivel && tentativa < novasTentativas) {
        await dormir(ESPERAS_MS[tentativa] ?? 1500);
        continue;
      }
      throw new NucleoErro(codigo, String(corpo.message ?? codigo), resp.status, resp.headers.get("X-Request-Id") ?? requestId, typeof corpo.motivo === "string" ? corpo.motivo : null);
    }
  }

  const lista = (ids?: number[]) => (ids && ids.length ? ids.join(",") : undefined);
  return {
    /** Todas as chamadas de dados são feitas em nome de uma empresa. */
    empresa(companyId: number, extra: Omit<C, "companyId"> = {} as Omit<C, "companyId">) {
      const c = { ...extra, companyId } as C;
      const get = <T>(caminho: string, consulta?: OpcoesChamada["consulta"]) => chamar<T>("GET", caminho, c, { consulta, repetivel: true });
      // Escrita idempotente por natureza (PATCH/PUT e ações de estado): pode repetir em 5xx/timeout.
      const escrever = <T>(metodo: string, caminho: string, corpo?: unknown, esperaMinimaMs?: number) =>
        chamar<T>(metodo, caminho, c, { corpo: corpo ?? {}, repetivel: true, esperaMinimaMs });
      // POST que cria registro ou envia mensagem: Idempotency-Key obrigatória (repetir a chave nunca duplica).
      const criar = <T>(caminho: string, corpo: unknown, o: { idempotencyKey: string; esperaMinimaMs?: number }) =>
        chamar<T>("POST", caminho, c, { corpo, idempotencyKey: o.idempotencyKey, esperaMinimaMs: o.esperaMinimaMs, repetivel: true });
      const chamadas: Chamadas = {
        obter: (caminho, consulta, esperaMinimaMs) => chamar("GET", caminho, c, { consulta, repetivel: true, esperaMinimaMs }),
        escrever,
        criar
      };
      const historico = <T = Mensagem>(base: string) => (p: HistoricoParams = {}) => get<PaginaCursor<T>>(base, { cursor: p.cursor, limite: p.limite });
      /** Segue o cursor até o fim (mais novas primeiro). */
      async function* percorrer<T = Mensagem>(base: string, p: Omit<HistoricoParams, "cursor"> = {}): AsyncGenerator<T> {
        let cursor: string | undefined;
        do {
          const pg = await historico<T>(base)({ ...p, cursor });
          yield* pg.dados;
          cursor = pg.proximoCursor ?? undefined;
        } while (cursor);
      }
      /**
       * 1.12: CRUD de um complemento aninhado na pessoa (/pessoas/:id/<recurso>[/:filhoId]).
       * O filho é sempre conferido junto com a pessoa: id de outra pessoa ou empresa → 404.
       */
      const complemento = <T, Criar, Dados>(recurso: string) => ({
        listar: (pessoaId: number) => get<{ dados: T[] }>(`/pessoas/${pessoaId}/${recurso}`),
        criar: (pessoaId: number, dados: Criar, o: { idempotencyKey: string }) => criar<T>(`/pessoas/${pessoaId}/${recurso}`, dados, o),
        atualizar: (pessoaId: number, id: number, dados: Dados) => escrever<T>("PATCH", `/pessoas/${pessoaId}/${recurso}/${id}`, dados),
        /**
         * Remove (soft-delete). Repetir a remoção de um id já removido → 404. Como o DELETE é repetido em
         * 5xx/timeout, um 404 pode significar que a primeira tentativa já removeu: trate 404 como "já removido".
         */
        remover: (pessoaId: number, id: number) => chamar<void>("DELETE", `/pessoas/${pessoaId}/${recurso}/${id}`, c, { repetivel: true })
      });
      return {
        pessoas: {
          listar: (p: ListarPessoasParams = {}) =>
            get<Paginado<PessoaResumo>>("/pessoas", {
              ids: lista(p.ids),
              busca: p.busca,
              tags: lista(p.tags),
              statusCadastro: p.statusCadastro,
              ativo: p.ativo === undefined ? undefined : String(p.ativo),
              buscarEm: p.buscarEm?.length ? p.buscarEm.join(",") : undefined,
              sexo: p.sexo,
              nascimentoDe: p.nascimentoDe,
              nascimentoAte: p.nascimentoAte,
              criadoDe: p.criadoDe,
              criadoAte: p.criadoAte,
              uf: p.uf,
              cidadeId: p.cidadeId === undefined ? undefined : String(p.cidadeId),
              origemCadastro: p.origemCadastro,
              recusaMensagens: p.recusaMensagens === undefined ? undefined : String(p.recusaMensagens),
              tipos: lista(p.tipos),
              atualizadoDesde:
                p.atualizadoDesde instanceof Date ? p.atualizadoDesde.toISOString() : p.atualizadoDesde,
              pagina: p.pagina,
              porPagina: p.porPagina
            }),
          /** Inclui tags, campos, statusCadastro, (1.12) contatos, documentos, endereços e tipos, (1.13) nacionalidade, estado civil, profissão e origem e (1.17) observação. */
          obter: (id: number) => get<PessoaDetalhe>(`/pessoas/${id}`),
          /** pessoas:escrever. Sempre cria (nunca deduplica). */
          criar: (dados: CriarPessoa, o: { idempotencyKey: string }) => criar<PessoaDetalhe>("/pessoas", dados, o),
          atualizar: (id: number, dados: DadosPessoa) => escrever<PessoaDetalhe>("PATCH", `/pessoas/${id}`, dados),
          /**
           * 1.14, pessoas:excluir. Exclui (soft-delete) uma pessoa INATIVA: ativa → 409 ERR_PESSOA_ATIVA
           * (inative antes com `atualizar(id, { ativo: false })`). Contatos do atendimento, oportunidades e
           * tickets ficam como estão. Já excluída → 404 (trate como "já removida" se repetiu após 5xx/timeout).
           */
          remover: (id: number) => chamar<void>("DELETE", `/pessoas/${id}`, c, { repetivel: true }),
          /** Substitui as tags da pessoa. */
          definirTags: (id: number, tags: number[]) => escrever<{ tags: Tag[] }>("PUT", `/pessoas/${id}/tags`, { tags }),
          /** Grava só os campos enviados. 1.17: `valor: null` remove o valor. */
          salvarCampos: (id: number, campos: { campoId: number; valor: unknown }[]) =>
            escrever<{ campos: CampoValor[] }>("PUT", `/pessoas/${id}/campos`, { campos }),
          /** 1.12: substitui os tipos da pessoa (ids de `tiposPessoa.listar()`; lista vazia remove todos). */
          definirTipos: (id: number, tipos: number[]) => escrever<{ tipos: TipoPessoa[] }>("PUT", `/pessoas/${id}/tipos`, { tipos }),
          /** 1.12: contatos da ficha. Um WhatsApp também vira contato do atendimento vinculado à pessoa. */
          contatos: complemento<ContatoPessoa, CriarContatoPessoa, DadosContatoPessoa>("contatos"),
          /** 1.12 */
          documentos: complemento<DocumentoPessoa, CriarDocumentoPessoa, DadosDocumentoPessoa>("documentos"),
          /** 1.12: `listar` traz o padrão primeiro. */
          enderecos: complemento<EnderecoPessoa, CriarEnderecoPessoa, DadosEnderecoPessoa>("enderecos"),
          /**
           * 1.17, pessoas:escrever: registra que a pessoa recusa mensagens (antigo opt-out). Envios de app para
           * ela passam a ser recusados (422 ERR_DESTINO_OPT_OUT) e os follow-ups do CRM são cancelados. Idempotente.
           */
          registrarRecusa: (id: number) => escrever<PessoaDetalhe>("POST", `/pessoas/${id}/recusa-mensagens`),
          /**
           * 1.17, pessoas:escrever: desfaz a recusa (a pessoa volta a aceitar mensagens). LGPD: só com consentimento
           * comprovado (formulário, contrato); a ação é auditada e gera `pessoa.atualizada`. Idempotente.
           */
          desfazerRecusa: (id: number) => chamar<PessoaDetalhe>("DELETE", `/pessoas/${id}/recusa-mensagens`, c, { repetivel: true }),
          aniversariantes: (b: BuscaAniversariantes) =>
            chamar<{ dados: Aniversariante[]; total: number }>("POST", "/pessoas/aniversariantes", c, { corpo: b, repetivel: true }),
          previaAniversariantes: (b: { filtros?: FiltrosAniversariante } = {}) =>
            chamar<PreviaAniversariantes>("POST", "/pessoas/aniversariantes/previa", c, { corpo: b, repetivel: true })
        },
        contatos: {
          listar: (p: ListarContatosParams = {}) =>
            get<Paginado<Contato>>("/contatos", {
              ids: lista(p.ids),
              tags: lista(p.tags),
              busca: p.busca,
              pessoaId: p.pessoaId,
              pagina: p.pagina,
              porPagina: p.porPagina
            }),
          obter: (id: number) => get<Contato>(`/contatos/${id}`),
          /**
           * 1.18, pessoas:escrever: vincula o canal (contato do atendimento) à pessoa, como a ficha. Canal já
           * vinculado a outra pessoa passa para esta. Os tickets do canal acompanham. Gera `pessoa.atualizada`
           * (`complemento: "canal"`). Contato ou pessoa de outra empresa → 404.
           */
          vincularPessoa: (id: number, pessoaId: number) => escrever<Contato>("PUT", `/contatos/${id}/pessoa`, { pessoaId }),
          /** 1.18, pessoas:escrever: desvincula o canal da pessoa. Sem vínculo → 400 ERR_CONTATO_SEM_PESSOA. */
          desvincularPessoa: (id: number) => chamar<Contato>("DELETE", `/contatos/${id}/pessoa`, c, { repetivel: true }),
          /**
           * 1.18, pessoas:escrever: marca (`true`) ou desmarca o canal padrão da pessoa. Marcar desmarca os outros
           * canais do mesmo tipo da mesma pessoa. Contato sem pessoa → 400 ERR_CONTATO_SEM_PESSOA.
           */
          definirCanalPadrao: (id: number, canalPadrao: boolean) => escrever<Contato>("PATCH", `/contatos/${id}`, { canalPadrao }),
          /**
           * 1.24, tickets:escrever: desliga a IA para o contato (`iaDesativada: true`): o atendimento automático não
           * responde mais a ele até `reativarIa`. Idempotente. Grupo → 400 ERR_VALIDACAO.
           */
          desativarIa: (id: number) => escrever<Contato>("POST", `/contatos/${id}/ia-desativada`),
          /** 1.24, tickets:escrever: religa a IA para o contato (`iaDesativada: false`). Idempotente. */
          reativarIa: (id: number) => chamar<Contato>("DELETE", `/contatos/${id}/ia-desativada`, c, { repetivel: true })
        },
        whatsapps: {
          listar: () => get<{ dados: Whatsapp[] }>("/whatsapps"),
          obter: (id: number) => get<Whatsapp>(`/whatsapps/${id}`),
          /**
           * 1.66, whatsapps:escrever: com `recusarLigacoes`, o WhatsApp da empresa para de tocar e cada ligação fica registrada na
           * conversa como recusada. Muda o telefone da empresa: só ligue a pedido dela, e nunca num número também atendido no celular.
           * Vale na próxima ligação, mesmo com a conexão fora do ar. Canal sem `recusar_ligacao` em `recursos` → 422
           * ERR_CANAL_NAO_SUPORTADO; conexão de outra empresa → 404.
           */
          alterar: (id: number, dados: DadosWhatsapp) => escrever<Whatsapp>("PATCH", `/whatsapps/${id}`, dados),
          /**
           * 1.67, mensagens:enviar: cria um endereço que abre uma chamada de voz ou de vídeo no WhatsApp. Só cria: envie `url` no texto
           * de `mensagens.enviar`. Repetir a `idempotencyKey` devolve o mesmo endereço. Conexão sem `link_chamada` em `recursos` → 422
           * ERR_CANAL_NAO_SUPORTADO; fora do ar → 409 ERR_WHATSAPP_DESCONECTADO; mais de 30 pedidos por hora na conexão → 429; o WhatsApp não
           * devolveu o endereço → 503 ERR_CANAL_FALHOU, e pode pedir de novo.
           */
          criarLinkChamada: (id: number, dados: CriarLinkChamada, o: { idempotencyKey: string }) =>
            criar<LinkChamada>(`/whatsapps/${id}/links-chamada`, dados, { ...o, esperaMinimaMs: 30_000 }),
          /**
           * 1.31, whatsapps:credenciais — só app interno (token `servico`; parceiro e chave → 403 ERR_ATOR_NAO_PERMITIDO).
           * Credencial da API oficial da Meta da conexão, em claro: guarde cifrada, nunca em log, nem a devolva ao
           * navegador. A resposta é `no-store` e auditada sem o token. Conexão que não é Meta ou sem configuração → 422
           * ERR_WHATSAPP_NAO_META; de outra empresa → 404.
           */
          credenciaisMeta: (id: number) => get<CredencialMetaWhatsapp>(`/whatsapps/${id}/credenciais-meta`)
        },
        /**
         * Departamentos da empresa (1.45). Ler: departamentos:ler (ou o antigo filas:ler). Criar, atualizar e excluir:
         * departamentos:escrever. O id é o mesmo `filaId` dos tickets e das mensagens.
         */
        departamentos: {
          listar: () => get<{ dados: Departamento[] }>("/departamentos"),
          obter: (id: number) => get<Departamento>(`/departamentos/${id}`),
          /** Nome ou cor repetidos → 409 ERR_DEPARTAMENTO_EXISTENTE; limite do plano → 422 ERR_LIMITE_DEPARTAMENTOS. */
          criar: (dados: CriarDepartamento, o: { idempotencyKey: string }) => criar<Departamento>("/departamentos", dados, o),
          /** Só o que vier muda; `horarios` e `usuarioIds` substituem a lista inteira. */
          atualizar: (id: number, dados: DadosDepartamento) => escrever<Departamento>("PATCH", `/departamentos/${id}`, dados),
          /** Os tickets e as mensagens do departamento ficam sem departamento. Repetido em 5xx: 404 = já excluído. */
          excluir: (id: number) => chamar<void>("DELETE", `/departamentos/${id}`, c, { repetivel: true })
        },
        /**
         * Conversas da empresa (1.46): a troca com um cliente ou grupo em uma conexão, com ou sem ticket. Ler:
         * conversas:ler. Alterar, assumir e liberar: conversas:escrever. As mensagens ficam em `historico.daConversa`.
         */
        conversas: criarConversas(chamadas),
        /** 1.61: criar grupos de WhatsApp, link de convite e pedidos de entrada. Ler o grupo: `conversas.grupo`. */
        grupos: criarGrupos(chamadas),
        /**
         * 1.47, canais:receber — só app interno que declara `canal` no manifesto. Só as conexões do canal do próprio app:
         * qualquer outra responde 404.
         */
        canais: {
          conexoes: () => get<{ dados: ConexaoCanal[] }>("/canais/conexoes"),
          /** Informa que a conexão caiu ou voltou (ex.: credencial revogada). `motivo` aparece para quem administra. */
          atualizarConexao: (conexaoId: number, dados: { status: "conectada" | "desconectada"; motivo?: string }) =>
            escrever<ConexaoCanal>("PATCH", `/canais/conexoes/${conexaoId}`, dados),
          /**
           * Entrega uma mensagem do cliente. Repetir é seguro: a mesma mensagem da mesma conversa entra uma vez. Só avance a
           * leitura no provedor depois desta resposta.
           */
          receber: (conexaoId: number, mensagem: MensagemDoCanal) =>
            escrever<{ aceita: true }>("POST", `/canais/conexoes/${conexaoId}/mensagens`, mensagem),
          /** Situação de uma mensagem enviada pela Ação `canal-enviar`. Idempotente. */
          situacao: (conexaoId: number, dados: SituacaoDoCanal) =>
            escrever<{ aceita: true }>("POST", `/canais/conexoes/${conexaoId}/situacoes`, dados)
        },
        /** @deprecated 1.45: use `departamentos`. */
        filas: { listar: () => get<{ dados: Fila[] }>("/filas") },
        /**
         * Tags de pessoa (só as do cadastro; as raias do kanban ficam fora). Ler: pessoas:ler. 1.19: criar e
         * atualizar com pessoas:escrever, excluir com pessoas:excluir — as mesmas regras da tela.
         */
        tags: {
          /** 1.19: `busca` no nome e `usos` em cada item. */
          listar: (p: BuscaCatalogoParams = {}) => get<{ dados: TagCatalogo[] }>("/tags", { busca: p.busca }),
          /** 1.19. Sem unicidade, como a tela: mesmo nome e mesma cor de uma tag existente devolve essa tag. */
          criar: (dados: CriarTag, o: { idempotencyKey: string }) => criar<Tag>("/tags", dados, o),
          /**
           * 1.34, pessoas:escrever: a tag com esse nome (sem diferenciar maiúsculas) ou uma nova, sem vincular a nada.
           * `criada` diz se nasceu agora. Idempotente, também em chamadas simultâneas: não precisa de Idempotency-Key.
           */
          resolver: (nome: string) => escrever<TagResolvida>("POST", "/tags/resolver", { nome }),
          /** 1.19. Tag de outra empresa ou raia do kanban → 404. */
          atualizar: (id: number, dados: DadosTag) => escrever<Tag>("PATCH", `/tags/${id}`, dados),
          /**
           * 1.19, pessoas:excluir. Exclui a tag e os vínculos dela (como a tela); cada pessoa que tinha a tag
           * recebe `pessoa.atualizada` (`complemento: "tag"`, `removido`) e, 1.34, a empresa recebe `tag.removida`. Repetido em 5xx: 404 = já excluída.
           */
          excluir: (id: number) => chamar<void>("DELETE", `/tags/${id}`, c, { repetivel: true })
        },
        /** 1.12, pessoas:ler: catálogos dos complementos da pessoa. */
        tiposContato: { listar: () => get<{ dados: TipoContato[] }>("/tipos-contato") },
        tiposDocumento: { listar: () => get<{ dados: TipoDocumento[] }>("/tipos-documento") },
        tiposEndereco: { listar: () => get<{ dados: TipoEndereco[] }>("/tipos-endereco") },
        /** Tipos de pessoa da empresa (cliente, fornecedor…). Ler: pessoas:ler. 1.19: escrita como `tags`. */
        tiposPessoa: {
          /** 1.19: `busca` no nome. */
          listar: (p: BuscaCatalogoParams = {}) => get<{ dados: TipoPessoa[] }>("/tipos-pessoa", { busca: p.busca }),
          /** 1.19. Nome repetido na empresa (sem caixa) → 409 ERR_PESSOA_TIPO_EXISTENTE. */
          criar: (dados: CriarTipoPessoa, o: { idempotencyKey: string }) => criar<TipoPessoa>("/tipos-pessoa", dados, o),
          /** 1.19. Nome repetido → 409 ERR_PESSOA_TIPO_EXISTENTE; tipo de outra empresa → 404. */
          atualizar: (id: number, dados: DadosTipoPessoa) => escrever<TipoPessoa>("PATCH", `/tipos-pessoa/${id}`, dados),
          /** 1.19, pessoas:excluir. Tipo vinculado a alguma pessoa → 409 ERR_PESSOA_TIPO_EM_USO. */
          excluir: (id: number) => chamar<void>("DELETE", `/tipos-pessoa/${id}`, c, { repetivel: true })
        },
        /** 1.12, pessoas:ler: catálogo global de cidades (IBGE), paginado. */
        cidades: {
          listar: (p: ListarCidadesParams = {}) =>
            get<Paginado<Cidade>>("/cidades", { busca: p.busca, uf: p.uf, ibge: p.ibge, pagina: p.pagina, porPagina: p.porPagina })
        },
        usuarios: {
          obter: (id: number) => get<Usuario>(`/usuarios/${id}`),
          listar: (p: ListarUsuariosParams = {}) =>
            get<{ dados: Usuario[] }>("/usuarios", {
              busca: p.busca,
              mesmaEquipeDe: p.mesmaEquipeDe,
              ids: csv(p.ids),
              incluirExcluidos: p.incluirExcluidos ? "true" : undefined
            })
        },
        /** 1.49, metricas:ler: totais e tempos. Não repete sozinho: pesada demais → 503 ERR_CONSULTA_DEMORADA; muitas juntas → 429. */
        metricas: criarMetricas((caminho, consulta) => chamar("GET", caminho, c, { consulta, repetivel: false })),
        mensagens: {
          /**
           * idempotencyKey é obrigatório: repetir a chave nunca reenvia. 1.54: conta limitada pelo WhatsApp e destino que nunca
           * escreveu → 409 ERR_CONTA_LIMITADA, com Retry-After quando há prazo. Nada saiu: repita a mesma chave depois dele.
           */
          enviar: (p: EnviarMensagem, o: { idempotencyKey: string }) =>
            chamar<MensagemEnviada>("POST", "/mensagens", c, {
              corpo: p,
              idempotencyKey: o.idempotencyKey,
              repetivel: true,
              ...esperaDoEnvio(p.conteudo)
            }),
          /** 1.48, mensagens:ler: ids das mensagens que contêm o texto, mais novas primeiro. */
          buscar: (p: BuscarMensagensParams) => get<PaginaCursor<MensagemEncontrada>>("/mensagens", { ...p }),
          /** 1.56, mensagens:ler: quem reagiu, votou ou respondeu, do mais recente ao mais antigo. Voto de enquete anônima não vem. */
          interacoes: (id: number, p: { pagina?: number; porPagina?: number } = {}) =>
            get<Paginado<InteracaoDeMensagem>>(`/mensagens/${id}/interacoes`, { ...p }),
          /**
           * 1.48, mensagens:enviar e conversas:ler: troca o texto de uma mensagem enviada há no máximo 15 min (depois → 409
           * ERR_MENSAGEM_PRAZO_EDICAO). Canal que não edita → 422 ERR_CANAL_NAO_SUPORTADO.
           */
          editar: (id: number, texto: string) => escrever<MensagemEditada>("PATCH", `/mensagens/${id}`, { texto }),
          /** 1.48, mesmos escopos: apaga para todos uma mensagem enviada pela empresa. Já apagada → 204. */
          apagar: (id: number) => chamar<void>("DELETE", `/mensagens/${id}`, c, { repetivel: true }),
          ...criarAcoesNaMensagem(chamadas),
          /**
           * 1.48, tickets:escrever, só app interno: o núcleo transcreve o áudio com a integração da empresa e grava (espera até
           * 1 min). Já transcrita → devolve a atual; `retranscrever` refaz só a de confiança baixa (senão 400). Provedor fora ou
           * sem integração → 502 ERR_TRANSCRICAO_FALHOU.
           */
          pedirTranscricao: (id: number, o: { retranscrever?: boolean } = {}) =>
            chamar<TranscricaoPedida>("POST", `/mensagens/${id}/transcrever`, c, { corpo: o, repetivel: false, esperaMinimaMs: 60_000 }),
          /**
           * 1.26, tickets:escrever: grava a transcrição (ou o texto extraído) de uma mensagem RECEBIDA de áudio, imagem ou
           * documento. Nunca sobrescreve: já transcrita → devolve a atual sem mudar. Enviada ou outro tipo → 400.
           * 1.37: em áudio, `opcoes.confianca` (do provedor de STT, 0–1) e `opcoes.duracaoSegundos` (> 0) ajudam o núcleo a
           * calcular a confiança, devolvida com o nível; sem eles, o núcleo calcula só pelo texto.
           */
          transcrever: (id: number, transcricao: string, opcoes: OpcoesTranscricao = {}) =>
            escrever<MensagemTranscrita>("PUT", `/mensagens/${id}/transcricao`, {
              transcricao,
              ...(opcoes.confianca !== undefined ? { confianca: opcoes.confianca } : {}),
              ...(opcoes.duracaoSegundos !== undefined ? { duracaoSegundos: opcoes.duracaoSegundos } : {})
            })
        },
        /**
         * 1.26: API pública de um app interno pelo gateway /plataforma/apps/<slug>/<caminho>, com a
         * versão da API do app no `X-API-Version` e o mesmo token (escopo do app, ex.: `agendamentos:escrever`). Um app nunca chama a própria API por aqui.
         */
        apps: {
          chamar: <T>(
            slug: string,
            versao: number,
            metodo: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
            caminho: string,
            o: { corpo?: unknown; consulta?: OpcoesChamada["consulta"]; idempotencyKey?: string } = {}
          ) => {
            if (!REGEX_SLUG_APP.test(slug)) throw new NucleoErro("ERR_VALIDACAO", `Slug de app inválido: ${slug}`, 400);
            if (!Number.isInteger(versao) || versao < 1) throw new NucleoErro("ERR_VALIDACAO", `Versão inválida: ${versao}`, 400);
            const relativo = caminhoAppSeguro(caminho);
            // Na URL sem versão, estes começos são rota do núcleo ou versão na URL, nunca rota do app.
            if (/^(?:token|icone|v\d+)(?:\/|$)/i.test(relativo)) throw new NucleoErro("ERR_VALIDACAO", `Caminho inválido para a API do app: ${caminho}`, 400);
            return chamar<T>(metodo, `/${slug}/${relativo}`, c, {
              prefixo: `${PREFIXO_API}/apps`,
              versao: `v${versao}`,
              corpo: o.corpo ?? (metodo === "GET" || metodo === "DELETE" ? undefined : {}),
              consulta: o.consulta,
              idempotencyKey: o.idempotencyKey,
              // POST só repete com Idempotency-Key (senão poderia criar duas vezes).
              repetivel: metodo !== "POST" || !!o.idempotencyKey
            });
          },
          /**
           * 1.30, só app interno (token `servico`; parceiro e chave → 403 ERR_ATOR_NAO_PERMITIDO), sem escopo: eventos,
           * automação, variáveis e dependências declarados pelos apps internos habilitados na empresa.
           */
          contribuicoes: () => get<ContribuicoesApps>("/apps/contribuicoes")
        },
        /**
         * 1.30, só app interno: publica um evento do `eventos[]` do próprio manifesto no barramento de webhooks.
         * Sinal só com ids (`contexto` sem texto livre). `eventoId` null = ninguém assina na empresa.
         * Fora do manifesto → 403 ERR_EVENTO_NAO_DECLARADO. 1.34: `oportunidade.*` e, 1.48, `ticket.*` só pelo app `crm`; enquanto o núcleo
         * ainda publica esses eventos → 409 ERR_EVENTO_PUBLICADO_PELO_NUCLEO. Repetir a `idempotencyKey` nunca publica de novo.
         */
        eventos: {
          publicar: (evento: EventoApp | EventoNucleoDeApp, dados: Omit<PublicarEventoApp, "evento">, o: { idempotencyKey: string }) =>
            criar<EventoAppPublicado>("/eventos", { ...dados, evento }, o)
        },
        midias: {
          /**
           * midias:ler. Sem `origem`: mídias das mensagens de conversa, mais recentes primeiro. (API 1.41) Com
           * `origem` `nucleo`, `app`, `chave` ou `todas`: qualquer mídia da empresa, por data de gravação.
           */
          listar: (f: FiltrosMidias = {}) =>
            get<Paginado<MidiaListada>>("/midias", {
              origem: f.origem,
              ticketId: f.ticketId,
              pessoaId: f.pessoaId,
              entidadeDono: f.entidadeDono,
              entidade: f.entidade,
              entidadeId: f.entidadeId,
              tipo: f.tipo,
              criadoDe: f.criadoDe,
              criadoAte: f.criadoAte,
              busca: f.busca,
              pagina: f.pagina,
              porPagina: f.porPagina
            }),
          obter: (id: number) => get<Midia>(`/midias/${id}`),
          enviar: (a: EnviarMidia) => {
            const form = new FormData();
            const blob = a.conteudo instanceof Blob ? a.conteudo : new Blob([a.conteudo as Uint8Array<ArrayBuffer>], { type: a.tipoMime });
            form.append("arquivo", blob, a.nome);
            if (a.entidade) {
              form.append("entidade", a.entidade.tipo);
              form.append("entidadeId", String(a.entidade.id));
            } else if (a.entidadeId) form.append("entidadeId", String(a.entidadeId));
            return chamar<Midia>("POST", "/midias", c, { formulario: form, repetivel: false });
          },
          /**
           * (API 1.40) Prende a mídia a uma entidade sua ou a solta (`null`). Só mídia livre ou já sua;
           * presa a outro dono → 409 `ERR_MIDIA_DE_OUTRO_DONO` (reaproveitar = cópia).
           */
          definirEntidade: (id: number, entidade: EntidadeMidiaPropria | null) =>
            escrever<Midia>("PUT", `/midias/${id}/entidade`, { entidade }),
          excluir: (id: number) => chamar<void>("DELETE", `/midias/${id}`, c, { repetivel: true }),
          /**
           * (API 1.42) midias:escrever. Copia a mídia (arquivo e registro novos): reaproveitar é sempre cópia, e apagar
           * uma não afeta a outra. Vale para qualquer mídia da empresa que você lê; a cópia é sua.
           */
          copiar: (id: number, o: OpcoesCopiaMidia = {}) =>
            chamar<Midia>("POST", `/midias/${id}/copias`, c, { corpo: o.entidade ? { entidade: o.entidade } : {}, repetivel: false }),
          /**
           * (API 1.42) midias:escrever. Link que abre o arquivo sem login até expirar. Só para mídia que você subiu ou
           * que está presa a uma entidade sua (senão 404): para uma mídia de conversa, copie antes. A `url` só vem aqui.
           */
          criarLink: (id: number, o: OpcoesLinkMidia = {}) =>
            chamar<LinkMidiaCriado>("POST", `/midias/${id}/links`, c, {
              corpo: o.validadeHoras === undefined ? {} : { validadeHoras: o.validadeHoras },
              repetivel: false
            }),
          /** (API 1.42) midias:ler. Links da mídia (ativos e inativos, sem a `url`), mais novos primeiro. */
          listarLinks: (id: number) => get<{ dados: LinkMidia[] }>(`/midias/${id}/links`).then(r => r.dados),
          /** (API 1.42) midias:escrever. Revoga o link na hora; repetir não dá erro. */
          revogarLink: (linkId: number) => chamar<void>("DELETE", `/midias/links/${linkId}`, c, { repetivel: true })
        },
        realtime: {
          emitir: (evento: string, dados: unknown, o: { usuarioId?: number } = {}) =>
            chamar<{ evento: string }>("POST", "/realtime/eventos", c, { corpo: { evento, dados, ...o }, repetivel: false })
        },
        notificacoes: {
          enviar: (n: Notificacao) => chamar<{ enfileirada: boolean }>("POST", "/notificacoes", c, { corpo: n, repetivel: false })
        },
        /**
         * Ler: pessoas:ler (entidade pessoa) ou crm:ler (oportunidade). 1.20: criar e atualizar campos e grupos de
         * pessoa com pessoas:escrever, excluir com pessoas:excluir — as mesmas regras da tela. Os de oportunidade
         * são só leitura.
         */
        camposPersonalizados: {
          /** 1.20: cada campo traz entidade, grupoId, ordem, exibirNaGrade, valorPadrao e ativo; `ativo: false` lista os inativos. */
          listar: (p: ListarCamposPersonalizadosParams) =>
            get<{ dados: CampoPersonalizado[] }>("/campos-personalizados", {
              entidade: p.entidade,
              ativo: p.ativo === undefined ? undefined : String(p.ativo)
            }),
          /** 1.20. Nome repetido → 409 ERR_CAMPO_PERSONALIZADO_DUPLICADO; lista sem opções → 400 ERR_CAMPO_LISTA_SEM_OPCOES. */
          criar: (dados: CriarCampoPersonalizado, o: { idempotencyKey: string }) =>
            criar<CampoPersonalizado>("/campos-personalizados", dados, o),
          /** 1.20. `grupoId: null` tira do grupo; `valorPadrao: null` limpa. Campo de outra empresa ou de oportunidade → 404. */
          atualizar: (id: number, dados: DadosCampoPersonalizado) =>
            escrever<CampoPersonalizado>("PATCH", `/campos-personalizados/${id}`, dados),
          /**
           * 1.20, pessoas:excluir. Exclui o campo e os valores gravados (como a tela); cada pessoa com valor recebe
           * `pessoa.atualizada` (`complemento: "campo"`, `removido`). Repetido em 5xx: 404 = já excluído.
           */
          excluir: (id: number) => chamar<void>("DELETE", `/campos-personalizados/${id}`, c, { repetivel: true }),
          /** 1.20: grupos de campos (seções da ficha). */
          grupos: {
            listar: (p: ListarCamposPersonalizadosParams) =>
              get<{ dados: GrupoCampoPersonalizado[] }>("/campos-personalizados/grupos", {
                entidade: p.entidade,
                ativo: p.ativo === undefined ? undefined : String(p.ativo)
              }),
            /** 1.20. Nome repetido → 409 ERR_GRUPO_PERSONALIZADO_DUPLICADO. */
            criar: (dados: CriarGrupoCampoPersonalizado, o: { idempotencyKey: string }) =>
              criar<GrupoCampoPersonalizado>("/campos-personalizados/grupos", dados, o),
            atualizar: (id: number, dados: DadosGrupoCampoPersonalizado) =>
              escrever<GrupoCampoPersonalizado>("PATCH", `/campos-personalizados/grupos/${id}`, dados),
            /** 1.20, pessoas:excluir. Os campos do grupo não são excluídos: ficam sem grupo (`grupoId: null`). */
            excluir: (id: number) => chamar<void>("DELETE", `/campos-personalizados/grupos/${id}`, c, { repetivel: true })
          }
        },
        /** crm:ler / crm:escrever. */
        crm: {
          pipelines: {
            listar: () => get<{ dados: Pipeline[] }>("/pipelines"),
            obter: (id: number) => get<Pipeline>(`/pipelines/${id}`)
          },
          oportunidades: {
            listar: (p: ListarOportunidadesParams = {}) =>
              get<Paginado<Oportunidade>>("/oportunidades", { ...p, ativo: p.ativo === undefined ? undefined : String(p.ativo) }),
            obter: (id: number) => get<Oportunidade>(`/oportunidades/${id}`),
            tipos: () => get<{ dados: ItemSimples[] }>("/oportunidades/tipos"),
            motivosPerda: () => get<{ dados: ItemSimples[] }>("/oportunidades/motivos-perda"),
            criar: (dados: CriarOportunidade, o: { idempotencyKey: string }) => criar<Oportunidade>("/oportunidades", dados, o),
            atualizar: (id: number, dados: DadosOportunidade) => escrever<Oportunidade>("PATCH", `/oportunidades/${id}`, dados),
            /** Estágio de ganho/perda aplica o resultado. */
            mover: (id: number, p: { estagioId: number; pipelineId?: number }) => escrever<Oportunidade>("POST", `/oportunidades/${id}/mover`, p),
            ganhar: (id: number) => escrever<Oportunidade>("POST", `/oportunidades/${id}/ganhar`),
            perder: (id: number, p: { motivoPerdaId: number; observacao?: string }) => escrever<Oportunidade>("POST", `/oportunidades/${id}/perder`, p),
            reabrir: (id: number) => escrever<Oportunidade>("POST", `/oportunidades/${id}/reabrir`),
            /** 1.25, crm:ler: follow-ups da oportunidade (próximas ações), mais próximos primeiro. */
            followups: (id: number) => get<{ dados: FollowupOportunidade[] }>(`/oportunidades/${id}/followups`),
            /** 1.25, crm:escrever: agenda um follow-up. `envioAutomatico` só com `tipo: "whatsapp"` e `mensagem`, e exige também `mensagens:enviar`. */
            criarFollowup: (id: number, dados: CriarFollowup, o: { idempotencyKey: string }) =>
              criar<FollowupOportunidade>(`/oportunidades/${id}/followups`, dados, o),
            /**
             * 1.27, crm:escrever: semeia o resumo do caso (o da ficha da oportunidade), com `origem: "agente"`. Nunca
             * sobrescreve o resumo gerado pelo vendedor (→ `gravado: false`). Idempotente (sem Idempotency-Key).
             */
            definirResumoCaso: (id: number, p: { resumo: string; ticketId?: number }) =>
              escrever<ResumoCasoGravado>("PUT", `/oportunidades/${id}/resumo-caso`, p),
            /** 1.33, crm:ler: tags (de pessoa) vinculadas à oportunidade, por nome. */
            tags: (id: number) => get<{ tags: Tag[] }>(`/oportunidades/${id}/tags`),
            /**
             * 1.33, crm:escrever: vincula uma tag à oportunidade, por id (de `tags.listar()`) ou `{ nome }` (usa a tag de
             * mesmo nome ou cria). Idempotente. Devolve as tags da oportunidade. Tag de outra empresa ou do kanban → 404.
             */
            adicionarTag: (id: number, tag: number | { nome: string }) =>
              escrever<{ tags: Tag[] }>("POST", `/oportunidades/${id}/tags`, typeof tag === "number" ? { tagId: tag } : tag),
            /** 1.33, crm:escrever: desvincula a tag. Não vinculada → 200 sem mudança. */
            removerTag: (id: number, tagId: number) =>
              chamar<{ tags: Tag[] }>("DELETE", `/oportunidades/${id}/tags/${tagId}`, c, { repetivel: true })
          }
        },
        /** tickets:ler / tickets:escrever. */
        tickets: {
          listar: (p: ListarTicketsParams = {}) => get<Paginado<Ticket>>("/tickets", { ...p }),
          obter: (id: number) => get<Ticket>(`/tickets/${id}`),
          /** 1.49, tickets:ler: por quem o ticket passou, do mais novo ao mais antigo (até 1000). */
          historico: (id: number) => get<{ dados: EventoTicket[] }>(`/tickets/${id}/historico`),
          anotar: (id: number, texto: string, o: { idempotencyKey: string }) => criar<NotaTicket>(`/tickets/${id}/notas`, { texto }, o),
          transferir: (id: number, p: TransferirTicket, o: { idempotencyKey: string }) => criar<Ticket>(`/tickets/${id}/transferir`, p, o),
          /** Sem `enviarDespedida: true`, não manda mensagem ao cliente. */
          fechar: (id: number, p: { enviarDespedida?: boolean }, o: { idempotencyKey: string }) => criar<Ticket>(`/tickets/${id}/fechar`, p, o),
          /**
           * 1.24, tickets:escrever: o app passa a ser o responsável pela conversa (`appResponsavel` = slug do app).
           * Idempotente (já é do app → 200). Ticket com atendente → 409 ERR_TICKET_COM_HUMANO; com outro app → 409
           * ERR_TICKET_COM_OUTRO_APP; fechado → 400 ERR_VALIDACAO. 1.25: só app interno (parceiro e chave → 403
           * ERR_ATOR_NAO_PERMITIDO).
           */
          assumir: (id: number) => escrever<Ticket>("POST", `/tickets/${id}/assumir`),
          /**
           * 1.24, tickets:escrever: o app deixa de ser o responsável (`appResponsavel: null`). Sem responsável → 200;
           * de outro app → 409 ERR_TICKET_COM_OUTRO_APP. Para passar a um atendente, libere e depois `transferir`.
           * 1.25: só app interno.
           */
          liberar: (id: number) => escrever<Ticket>("POST", `/tickets/${id}/liberar`),
          /**
           * 1.25, mensagens:enviar: mostra "digitando…" (ou "gravando áudio…") ao cliente; `parado` encerra. Não grava
           * nada. Conexão desconectada → 409 ERR_WHATSAPP_DESCONECTADO.
           */
          digitando: (id: number, estado: EstadoDigitando = "digitando") =>
            chamar<void>("POST", `/tickets/${id}/digitando`, c, { corpo: { estado }, repetivel: true }),
          /**
           * 1.25, tickets:escrever: vincula uma tag (de `tags.listar()`) ao ticket. Idempotente. Devolve as tags do
           * ticket (as raias do kanban ficam de fora e não são tocadas). Tag de outra empresa ou do kanban → 404.
           */
          adicionarTag: (id: number, tagId: number) => escrever<{ tags: Tag[] }>("POST", `/tickets/${id}/tags`, { tagId }),
          /** 1.25, tickets:escrever: desvincula a tag. Não vinculada → 200 sem mudança. */
          removerTag: (id: number, tagId: number) =>
            chamar<{ tags: Tag[] }>("DELETE", `/tickets/${id}/tags/${tagId}`, c, { repetivel: true })
        },
        /**
         * 1.28 (RFC agente-api-publica, D12): qualquer rota da `/plataforma` pelo método e caminho relativo
         * (ex.: `chamar("POST", "/tickets/8/notas", { corpo, idempotencyKey })`), com o mesmo token, a mesma renovação
         * e as mesmas novas tentativas dos métodos tipados (POST só repete com `idempotencyKey`). Caminho com `..`,
         * `?`, `#`, `\` ou `%` é recusado antes da chamada (a consulta vai em `consulta`). Para a API de um app, use
         * `apps.chamar`.
         */
        chamar: <T>(
          metodo: MetodoHttp,
          caminho: string,
          o: { corpo?: unknown; consulta?: OpcoesChamada["consulta"]; idempotencyKey?: string } = {}
        ) => {
          if (!METODOS_HTTP.has(metodo)) throw new NucleoErro("ERR_VALIDACAO", `Método inválido: ${String(metodo)}`, 400);
          return chamar<T>(metodo, `/${caminhoAppSeguro(caminho, "a API de Plataforma")}`, c, {
            corpo: o.corpo ?? (metodo === "GET" || metodo === "DELETE" ? undefined : {}),
            consulta: o.consulta,
            idempotencyKey: o.idempotencyKey,
            // POST só repete com Idempotency-Key (senão poderia criar duas vezes).
            repetivel: metodo !== "POST" || !!o.idempotencyKey
          });
        },
        /**
         * 1.28, só app interno (token `servico`; parceiro e chave → 403 ERR_ATOR_NAO_PERMITIDO), sem escopo: operações
         * marcadas com `x-agente` do núcleo e dos apps internos habilitados na empresa.
         */
        agente: { catalogo: () => get<CatalogoAgente>("/catalogo-agente") },
        /** 1.25: dados da empresa do token (sem escopo). */
        empresa: { obter: () => get<Empresa>("/empresa") },
        /** Plano da empresa para o próprio app, sem escopo. Chave de integração → 403. */
        plano: {
          /** 1.43: plano contratado do próprio app e o valor de cada limite declarado no manifesto. */
          obter: () => get<PlanoDoApp>("/plano"),
          /** 1.27: recurso do plano que libera o próprio app (limite com add-ons). */
          recurso: () => get<RecursoPlano>("/plano/recurso")
        },
        /**
         * 1.25, integracoes:copiar — só app interno (token `servico`; parceiro e chave → 403 ERR_ATOR_NAO_PERMITIDO).
         */
        integracoes: {
          /** Integrações da empresa, sem segredo (`tipo` filtra, ex.: "openai"). */
          listar: (p: { tipo?: string } = {}) => get<{ dados: IntegracaoResumo[] }>("/integracoes", { tipo: p.tipo }),
          /**
           * Copia a chave (OpenAI ou ElevenLabs) em claro. A resposta é `no-store` e auditada; guarde a chave cifrada
           * e nunca em log. Inativa, sem chave ou de outro tipo → 400 ERR_VALIDACAO.
           */
          copiar: (id: number) => chamar<IntegracaoCopiada>("POST", `/integracoes/${id}/copiar`, c, { corpo: {}, repetivel: true })
        },
        /**
         * 1.15, só chave de integração: webhooks:ler / webhooks:escrever. A chave vê e altera só os webhooks
         * que ela criou (os demais → 404). Revogar ou deixar a chave expirar pausa os webhooks dela.
         */
        webhooksEmpresa: {
          /** Catálogo; `permitido` diz se a chave pode assinar o evento (tem o escopo de leitura). */
          eventos: () => get<{ eventos: EventoDisponivelWebhook[] }>("/webhooks-empresa/eventos"),
          listar: () => get<ListaWebhooksEmpresa>("/webhooks-empresa"),
          obter: (id: number) => get<WebhookEmpresa>(`/webhooks-empresa/${id}`),
          /**
           * Cria e devolve o segredo em claro (só desta vez). Sem Idempotency-Key, porque a resposta tem o
           * segredo. Por isso não repete sozinho em 5xx/timeout: use um `nome` estável e, se der 409 ao
           * tentar de novo, procure o webhook pelo nome em `listar()`.
           */
          criar: (dados: CriarWebhookEmpresa) =>
            chamar<WebhookEmpresaComSegredo>("POST", "/webhooks-empresa", c, { corpo: dados, repetivel: false }),
          atualizar: (id: number, dados: DadosWebhookEmpresa) => escrever<WebhookEmpresa>("PUT", `/webhooks-empresa/${id}`, dados),
          /** Soft-delete; entregas pendentes são descartadas. Já excluído → 404. */
          excluir: (id: number) => chamar<void>("DELETE", `/webhooks-empresa/${id}`, c, { repetivel: true }),
          /** O segredo anterior para de valer na hora. Não repete sozinho (cada chamada gera outro segredo). */
          regenerarSegredo: (id: number) =>
            chamar<WebhookEmpresaComSegredo>("POST", `/webhooks-empresa/${id}/regenerar-segredo`, c, { corpo: {}, repetivel: false }),
          /** Webhook desativado por falhas: volta a ativo e reenfileira as entregas recentes. */
          reativar: (id: number) => escrever<{ reenfileiradas: number }>("POST", `/webhooks-empresa/${id}/reativar`),
          /** POST síncrono do evento `webhook.teste` (5/min por webhook). */
          testar: (id: number) => chamar<TesteWebhookEmpresa>("POST", `/webhooks-empresa/${id}/testar`, c, { corpo: {}, repetivel: false }),
          entregas: (id: number, f: FiltroEntregasWebhook = {}) =>
            get<{ entregas: EntregaWebhookEmpresa[]; proximo: string | null }>(`/webhooks-empresa/${id}/entregas`, { ...f }),
          reenviar: (id: number, entregaId: string) =>
            escrever<{ id: string; status: "pendente" }>("POST", `/webhooks-empresa/${id}/entregas/${encodeURIComponent(entregaId)}/reenviar`)
        },
        /** mensagens:ler — histórico por cursor (mais novas primeiro). */
        historico: {
          doTicket: (ticketId: number, p: HistoricoParams = {}) => historico(`/tickets/${ticketId}/mensagens`)(p),
          doContato: (contatoId: number, p: HistoricoParams = {}) => historico(`/contatos/${contatoId}/mensagens`)(p),
          percorrerTicket: (ticketId: number, p: Omit<HistoricoParams, "cursor"> = {}) => percorrer(`/tickets/${ticketId}/mensagens`, p),
          percorrerContato: (contatoId: number, p: Omit<HistoricoParams, "cursor"> = {}) => percorrer(`/contatos/${contatoId}/mensagens`, p),
          /** 1.46, mensagens:ler: mensagens da conversa, com ou sem ticket. Notas internas nunca vêm. */
          daConversa: (conversaId: number, p: HistoricoConversaParams = {}) =>
            get<PaginaCursor<MensagemConversa>>(`/conversas/${conversaId}/mensagens`, {
              cursor: p.cursor,
              limite: p.limite,
              incluirApagadas: p.incluirApagadas ? "true" : undefined
            }),
          percorrerConversa: (conversaId: number, p: Omit<HistoricoParams, "cursor"> = {}) =>
            percorrer<MensagemConversa>(`/conversas/${conversaId}/mensagens`, p)
        }
      };
    }
  };
}
