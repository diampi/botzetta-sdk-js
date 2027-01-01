/**
 * DTOs da API de Plataforma 1.x.
 * Mudança incompatível aqui só em versão major do pacote.
 */
import type { Evento, EventoApp } from "../eventos";
import type { JanelaComercial } from "./tiposCrm";

export interface Paginado<T> {
  dados: T[];
  pagina: number;
  porPagina: number;
  total: number;
}

/** 1.13: status do cadastro da pessoa, igual à tela. */
export type StatusCadastroPessoa = "rascunho" | "incompleto" | "completo";
/** 1.13 */
export type EstadoCivilPessoa = "solteiro" | "casado" | "divorciado" | "viuvo" | "outro";
/** 1.13: manual = tela; automatico = integração ou lead; importacao = carga em lote. */
export type OrigemCadastroPessoa = "manual" | "automatico" | "importacao";

/** 1.14: onde a `busca` procura (OR entre os campos). Sem `buscarEm`: nome e documento. */
export type CampoBuscaPessoa = "nome" | "nomeFantasia" | "documento" | "telefone" | "cidade" | "uf" | "codigo";

export interface ListarPessoasParams {
  ids?: number[];
  busca?: string;
  /** 1.14: campos onde a `busca` procura. */
  buscarEm?: CampoBuscaPessoa[];
  tags?: number[];
  /** 1.13 */
  statusCadastro?: StatusCadastroPessoa;
  /** 1.13: `false` traz só os inativos. */
  ativo?: boolean;
  /** 1.14: filtros da tela. Datas em AAAA-MM-DD, inclusivas. */
  sexo?: "M" | "F" | "O";
  nascimentoDe?: string;
  nascimentoAte?: string;
  /** 1.14: data de inclusão do cadastro (o dia `criadoAte` entra inteiro). */
  criadoDe?: string;
  criadoAte?: string;
  /** 1.14: UF de algum endereço da pessoa. */
  uf?: string;
  /** 1.14: cidade de algum endereço da pessoa (id de GET /cidades). */
  cidadeId?: number;
  /** 1.14 */
  origemCadastro?: OrigemCadastroPessoa;
  /** 1.17: `true` = só quem recusa mensagens; `false` = só quem aceita. */
  recusaMensagens?: boolean;
  /** 1.17: tem algum destes tipos (ids de `tiposPessoa.listar()`). */
  tipos?: number[];
  /**
   * 1.17: alterados a partir deste instante (data e hora ISO 8601 **com fuso**, ou um `Date`). Para
   * sincronizar: guarde o instante de início da leitura e percorra todas as páginas.
   */
  atualizadoDesde?: string | Date;
  pagina?: number;
  porPagina?: number;
}

export interface PessoaResumo {
  id: number;
  nome: string;
  nomeFantasia: string | null;
  dataNascimento: string | null;
  sexo: string | null;
  ativo: boolean;
  /** 1.13: também na listagem. Opcional no tipo só para não quebrar quem monta o objeto; a API 1.13 sempre envia. */
  statusCadastro?: StatusCadastroPessoa;
  /**
   * 1.17: o que a lista da tela mostra (este e os próximos são opcionais no tipo só para não quebrar quem
   * monta o objeto; a API 1.17 ou mais nova sempre envia). `null`: cadastro antigo sem natureza.
   */
  natureza?: "PF" | "PJ" | null;
  origemCadastro?: OrigemCadastroPessoa;
  /** ISO 8601 (UTC). */
  criadoEm?: string;
  /** ISO 8601 (UTC). */
  atualizadoEm?: string;
  /** CPF (PF) ou CNPJ (PJ), como gravado (com máscara). */
  documento?: string | null;
  /** Cidade do endereço padrão. */
  cidade?: CidadeResumo | null;
  /** 1º telefone da lista da tela: WhatsApp do atendimento, depois celular e fixos. */
  telefone?: string | null;
  /** 1.17 (antigo opt-out): a pessoa pediu para não receber mensagens; o envio é recusado com ERR_DESTINO_OPT_OUT. */
  recusaMensagens?: boolean;
  /** 1.17: quando a recusa foi registrada (ISO 8601); `null` sem recusa. */
  recusaMensagensEm?: string | null;
}

export interface Pessoa extends PessoaResumo {
  contatosWhatsapp: { numero: string; origem: "crm" | "atendimento" }[];
}

export interface FiltrosAniversariante {
  tagIds?: number[];
  sexo?: string[];
  idadeMin?: number | null;
  idadeMax?: number | null;
  estado?: string | null;
  cidade?: string | null;
  pessoasIncluir?: number[];
  pessoasExcluir?: number[];
}

export interface BuscaAniversariantes {
  dia: number;
  mes: number;
  filtros?: FiltrosAniversariante;
}

export interface Aniversariante {
  id: number;
  nome: string;
  dataNascimento: string;
  contatoWhatsapp: string;
  /** 1.17: pediu para não receber mensagens; o envio será recusado com ERR_DESTINO_OPT_OUT. */
  recusaMensagens?: boolean;
}

export interface PreviaAniversariantes {
  total: number;
  /** 1.17: quantas das pessoas do total recusam mensagens e não vão receber. */
  totalRecusaMensagens?: number;
  amostra: { id: number; nome: string }[];
}

export type { LimiteConexao, Whatsapp } from "./tiposConexao";

/** Tag de pessoa (GET /tags, escopo pessoas:ler). */
export interface Tag {
  id: number;
  nome: string;
  cor: string | null;
}

/** 1.19: item de `tags.listar()`: a tag e quantos vínculos vivos ela tem (pessoas e contatos), como a tela de tags. */
export interface TagCatalogo extends Tag {
  usos: number;
}

/** 1.34: resposta de `tags.resolver`. `criada` = não havia tag com esse nome. */
export interface TagResolvida {
  tag: Tag;
  criada: boolean;
}

/** 1.19, pessoas:escrever: `tags.criar`. Nome com 3 a 255 caracteres; cor `#RRGGBB` (sem cor, a padrão da tela). */
export interface CriarTag {
  nome: string;
  cor?: string;
}
/** 1.19, pessoas:escrever: `tags.atualizar` (ao menos um campo). */
export type DadosTag = Partial<CriarTag>;

/** 1.19, pessoas:escrever: `tiposPessoa.criar`. Nome com 2 a 100 caracteres, único na empresa; cor `#RRGGBB` ou `null`. */
export interface CriarTipoPessoa {
  nome: string;
  cor?: string | null;
}
/** 1.19, pessoas:escrever: `tiposPessoa.atualizar` (ao menos um campo). */
export type DadosTipoPessoa = Partial<CriarTipoPessoa>;

/** 1.19: filtro dos catálogos de tags e tipos de pessoa. */
export interface BuscaCatalogoParams {
  /** Parte do nome, sem acento e sem caixa. */
  busca?: string;
}

/** @deprecated 1.45: use `Departamento`; `id` é o mesmo. */
export interface Fila {
  id: number;
  nome: string;
  cor: string | null;
}

/** Contato do atendimento (GET /contatos, escopo contatos:ler). Inclui grupos. */
export interface Contato {
  id: number;
  nome: string;
  /** Só dígitos; em grupo é o id do grupo (JID sem @g.us). */
  numero: string;
  grupo: boolean;
  pessoaId: number | null;
  /** 1.17: a pessoa vinculada pediu para não receber mensagens (o envio será recusado). Grupo: sempre false. */
  recusaMensagens?: boolean;
  fotoUrl: string | null;
  /**
   * 1.18: canal padrão da pessoa para este tipo de canal (a ★ da ficha). Há no máximo um por pessoa e canal.
   * Sem pessoa: false.
   */
  canalPadrao?: boolean;
  /**
   * 1.24: a IA está desligada para este contato (o atendimento automático não responde). Ligue e desligue com
   * `contatos.desativarIa`/`contatos.reativarIa` (escopo tickets:escrever).
   */
  iaDesativada?: boolean;
  /** 1.47: `whatsapp` ou o canal trazido por um app. Só no WhatsApp há `numero`. */
  canal?: string;
  /** 1.47: a conexão por onde o contato chegou. */
  whatsappId?: number | null;
  aceitaAudio?: boolean; // 1.48: falso = recusar áudio deste contato
}

export interface ListarContatosParams {
  ids?: number[];
  tags?: number[]; // 1.48: com qualquer uma destas tags
  busca?: string;
  /** 1.18: só os canais vinculados a esta pessoa (pessoa de outra empresa: lista vazia). */
  pessoaId?: number;
  pagina?: number;
  porPagina?: number;
}

export interface Usuario {
  id: number;
  nome: string;
  perfil: string;
  online?: boolean; // 1.48: com o Botzetta aberto agora
  conexaoPadraoId?: number | null; // 1.48
  despedida?: string | null; // 1.48: mensagem de despedida própria
}

export interface EnviarMensagem {
  whatsappId: number;
  /**
   * { pessoaId }: sai para o 1º WhatsApp da pessoa. { contatoId }: contato do atendimento, inclusive grupo.
   * { numero }: número avulso. `ticket` e `assinarComoUsuarioId` só com { contatoId } ou (1.16) { pessoaId };
   * com { numero } → 400. 1.46: { conversaId }: responde na conversa (exige `conversas:ler`; `whatsappId` tem de ser a
   * conexão dela, senão 400), sem `ticket` nem `assinarComoUsuarioId`.
   */
  destino: { pessoaId: number } | { numero: string } | { contatoId: number } | { conversaId: number };
  /** Sem `tipo`, texto e mídia; 1.57: com `tipo`, localização, enquete, evento, figurinha e outros. */
  conteudo: import("./tiposEnvio").ConteudoParaEnviar;
  usuarioId?: number | null;
  /**
   * 1.1 com destino { contatoId }; 1.16 também com { pessoaId }; nunca com { numero } (400). Abre (ou
   * reaproveita o aberto/pendente) o ticket do contato na conexão, aplica as variáveis do ticket
   * ({{firstName}}, {{ms}}, {{queue}}...) e registra a mensagem na conversa. Fila ou atendente de outra
   * empresa → 404. 1.46: em empresa sem atendimento a mensagem sai e fica na conversa, e a resposta traz `ticket: null`.
   *
   * Com { pessoaId } (1.16): exige também o escopo `pessoas:ler` (403 sem ele). O ticket usa o contato do
   * atendimento do mesmo número do envio (o da pessoa, senão o sem pessoa, senão o de outra pessoa, sem
   * vincular); se não houver, o núcleo cria o contato com o nome e o número da pessoa, vinculado a ela.
   * Variáveis da pessoa ({{nome}}, {{primeiroNome}}...) e depois as do ticket. Opt-out da pessoa ou do
   * número → 422 antes de criar contato ou ticket.
   */
  ticket?: { abrir: boolean; filaId?: number | null; usuarioId?: number | null; status?: "open" | "closed" | "pending" } | null;
  /**
   * 1.1: prefixa "*Nome do usuário:*" (assinatura do v1). Só com `ticket.abrir` (destino { contatoId } ou,
   * desde 1.16, { pessoaId }). Usuário de outra empresa → 404; chave de integração → 400.
   */
  assinarComoUsuarioId?: number | null;
}

export interface MensagemEnviada {
  whatsappMensagemId: string;
  /** 1.57: id da mensagem no Botzetta, o mesmo do histórico. `null` = saiu, mas não foi gravada. */
  mensagemId?: number | null;
  status: "enviada";
  /** 1.57, só com `conteudo.tipo` ou `conteudo.marcas`: como ficou gravado. Na enquete, traz o `id` de cada opção. */
  conteudo?: import("./tiposConteudo").ConteudoMensagem;
  /** 1.1: ticket usado quando `ticket.abrir` (com { contatoId } ou, desde 1.16, { pessoaId }). */
  ticketId?: number | null;
  /** 1.46: conversa em que a mensagem foi gravada. */
  conversaId?: number;
  /** 1.46: null = `ticket.abrir` foi pedido, mas a empresa não tem atendimento. */
  ticket?: null;
  /** 1.48: no álbum, uma linha por mídia. 1.57: no pedido de localização em duas mensagens, o texto e o pedido. */
  itens?: import("./tiposMensagens").ItemAlbum[];
}

export interface Notificacao {
  titulo: string;
  mensagem: string;
  referencia?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// API ampliada: pessoas (escrita), CRM, tickets e histórico.
// ---------------------------------------------------------------------------

/** Valor de campo personalizado (GET /pessoas/:id, PUT /pessoas/:id/campos). */
export interface CampoValor {
  campoId: number;
  nome: string;
  valor: unknown;
}

/**
 * GET /pessoas/:id (e as respostas de criar, atualizar e da recusa de mensagens) traz também tags, campos, status do
 * cadastro e, desde a API 1.12, os complementos da pessoa. A API 1.12 ou mais nova sempre envia os
 * complementos; eles são opcionais no tipo só para não quebrar quem monta um `PessoaDetalhe` (ex.: testes).
 */
export interface PessoaDetalhe extends Pessoa {
  statusCadastro: StatusCadastroPessoa;
  /** 1.13 (opcionais no tipo pelo mesmo motivo dos complementos; a API 1.13 sempre envia) */
  nacionalidade?: string | null;
  estadoCivil?: EstadoCivilPessoa | null;
  profissao?: string | null;
  /** 1.17 */
  observacao?: string | null;
  tags: Tag[];
  campos: CampoValor[];
  /** 1.12: contatos da ficha (WhatsApp, e-mail, telefones). */
  contatos?: ContatoPessoa[];
  /** 1.12 */
  documentos?: DocumentoPessoa[];
  /** 1.12: o endereço padrão vem primeiro. */
  enderecos?: EnderecoPessoa[];
  /** 1.12: tipos da pessoa (cliente, fornecedor...), ordenados por nome. */
  tipos?: TipoPessoa[];
}

export interface DadosPessoa {
  natureza?: "PF" | "PJ";
  nome?: string;
  nomeFantasia?: string | null;
  /** AAAA-MM-DD */
  dataNascimento?: string | null;
  sexo?: "M" | "F" | "O" | null;
  observacao?: string | null;
  /** 1.13 */
  nacionalidade?: string | null;
  /** 1.13 */
  estadoCivil?: EstadoCivilPessoa | null;
  /** 1.13 */
  profissao?: string | null;
  /** 1.13 */
  ativo?: boolean;
  /** 1.13: sem conferência de campos mínimos (igual à tela). Na criação, o padrão é `incompleto`. */
  statusCadastro?: StatusCadastroPessoa;
}

export interface CriarPessoa extends DadosPessoa {
  natureza: "PF" | "PJ";
  nome: string;
  /** 1.13: só na criação; sem ela, `automatico`. */
  origemCadastro?: "automatico" | "importacao";
  /** WhatsApp já usado por outra pessoa → 409 ERR_CONTATO_EXISTENTE (nunca deduplica). */
  contatos?: { tipo: TipoContatoPessoa; valor: string }[];
  tags?: number[];
  campos?: { campoId: number; valor: unknown }[];
}

// 1.20: campos personalizados e grupos ficam em arquivo próprio (limite de tamanho do arquivo).
export type * from "./tiposCamposPersonalizados";
export type * from "./tiposAtendimento"; // 1.25: follow-up, empresa, presença e integrações
export type * from "./tiposAgente"; // 1.28: x-agente e catálogo do agente
export type * from "./tiposContrato"; // 1.30: eventos de apps e contribuições
export type * from "./tiposConversas"; // 1.46: conversas, com ou sem ticket
export type * from "./tiposGrupos"; // 1.61: criar grupo e cuidar da entrada
export type * from "./tiposCanais"; // 1.47: canal trazido por um app
export type * from "./tiposMensagens"; // 1.48
export type * from "./tiposConteudo"; // 1.55
export type * from "./tiposEnvio"; // 1.57
export type * from "./tiposInteracoes"; // 1.56
export type * from "./tiposMetricas"; // 1.49
export type * from "./tiposCrm"; // 1.33: janela comercial do pipeline
export type * from "./tiposDepartamentos"; // 1.45: departamentos
export type * from "./tiposMidias"; // 1.40: mídia com origem e entidade

export interface EstagioPipeline {
  id: number;
  nome: string;
  ordem: number;
  cor: string | null;
  /** "entrada" = entrada de leads. */
  tipo: "padrao" | "entrada" | "ganho" | "perda";
  ativo: boolean;
  /** 1.25: referência estável do estágio (slug), igual entre ambientes e imune a renomeação. */
  referencia: string | null;
}

export interface Pipeline {
  id: number;
  nome: string;
  descricao: string | null;
  estagios: EstagioPipeline[];
  /** 1.33: null = sem janela (sempre permitido). */
  janelaComercial?: JanelaComercial | null;
}

export type ResultadoOportunidade = "aberta" | "ganha" | "perdida";

export interface Oportunidade {
  id: number;
  titulo: string;
  descricao: string | null;
  pessoaId: number;
  pipelineId: number;
  estagioId: number;
  tipoId: number | null;
  responsavelId: number | null;
  valor: number | null;
  probabilidade: number | null;
  prioridade: string | null;
  resultado: ResultadoOportunidade;
  ganhaEm: string | null;
  perdidaEm: string | null;
  motivoPerdaId: number | null;
  perdaObservacao: string | null;
  ativo: boolean;
  /** 1.33: ISO 8601 da última mudança de estágio (sem mudança, a criação). Relógio de inatividade/SLA. */
  estagioDesde?: string;
  criadoEm: string;
  atualizadoEm: string;
}

export interface ListarOportunidadesParams {
  pipelineId?: number;
  estagioId?: number;
  pessoaId?: number;
  resultado?: ResultadoOportunidade;
  /** ISO 8601 */
  atualizadoDesde?: string;
  /** 1.33: true = só ativas; false = só inativas. */
  ativo?: boolean;
  pagina?: number;
  porPagina?: number;
}

export interface DadosOportunidade {
  titulo?: string;
  descricao?: string | null;
  valor?: number | null;
  probabilidade?: number | null;
  prioridade?: string | null;
  responsavelId?: number | null;
  tipoId?: number;
}

export interface CriarOportunidade extends DadosOportunidade {
  pessoaId: number;
  pipelineId: number;
  estagioId: number;
  tipoId: number;
  titulo: string;
}

export interface ItemSimples {
  id: number;
  nome: string;
}

export type StatusTicket = "open" | "pending" | "closed";

/** Ticket sem a última mensagem (conteúdo de conversa é mensagens:ler). */
export interface Ticket {
  id: number;
  uuid: string;
  status: string;
  contatoId: number | null;
  pessoaId: number | null;
  filaId: number | null;
  usuarioId: number | null;
  whatsappId: number | null;
  canal: string | null;
  naoLidas: number;
  /**
   * 1.24: slug do app que atende a conversa (`tickets.assumir`/`tickets.liberar`); null = nenhum app. Um atendente
   * assumindo o ticket ou o ticket fechando limpa o campo (evento `ticket.app-responsavel-alterado`).
   */
  appResponsavel?: string | null;
  /** 1.33: ISO 8601 da última mensagem recebida do cliente; null = nenhuma. */
  ultimaRecebidaEm?: string | null;
  /** 1.33: ISO 8601 da última mensagem enviada ao cliente (sem notas internas); null = nenhuma. */
  ultimaEnviadaEm?: string | null;
  criadoEm: string;
  atualizadoEm: string;
}

export interface ListarTicketsParams {
  status?: StatusTicket;
  filaId?: number;
  contatoId?: number;
  pessoaId?: number;
  usuarioId?: number;
  whatsappId?: number;
  atualizadoDesde?: string;
  pagina?: number;
  porPagina?: number;
}

export interface NotaTicket {
  id: number;
  ticketId: number;
  texto: string;
  /** `chave`: nota feita por uma chave de integração da empresa. */
  autor:
    | { tipo: "app"; slug: string }
    | { tipo: "usuario"; usuarioId: number }
    | { tipo: "chave"; chaveId: number; nome: string };
  criadoEm: string;
}

export interface TransferirTicket {
  filaId?: number;
  usuarioId?: number;
  /** Sem `mensagem`, nada é enviado ao cliente. */
  mensagem?: string;
}

export interface Mensagem {
  id: number;
  ticketId: number;
  contatoId: number | null;
  deMim: boolean;
  tipo: string;
  texto: string | null;
  transcricao: string | null;
  transcricaoConfianca: number | null; // 1.37: 0–1, só áudio do cliente; null = sem indicador
  transcricaoNivel: import("./tiposAtendimento").NivelTranscricao | null; // 1.37: alta ≥ 0,80 · media 0,50–0,79 · baixa < 0,50
  midiaId: number | null;
  /** 0 falhou, 1 aguardando, 2 enviada, 3 entregue, 4 lida, 5 reproduzida (áudio ouvido). Nunca volta atrás. */
  ack: number | null;
  /** 1.54: por que não saiu, com `ack` 0. `conversa_recusada`: o WhatsApp não deixou iniciar a conversa; `recusada`: outro motivo. */
  falha?: "conversa_recusada" | "recusada" | null;
  /** Sempre `false`: nota e recado da equipe não aparecem no histórico da API. */
  interna: boolean;
  editada: boolean;
  encaminhada: boolean;
  citadaId: number | null;
  citada?: import("./tiposMensagens").MensagemCitada | null; // 1.48
  apagada?: boolean; // 1.48: só vem true com `incluirApagadas`
  localizacao?: import("./tiposMensagens").LocalizacaoMensagem | null; // 1.48
  /** 1.55: mensagem estruturada; null em texto e mídia comuns, e nas de antes da 1.55. */
  conteudo?: import("./tiposConteudo").ConteudoMensagem | null;
  /** 1.56: reações, votos, respostas e fixação; null = nada. Quem fez o quê: `mensagens.interacoes`. */
  interacoes?: import("./tiposInteracoes").InteracoesMensagem | null;
  criadoEm: string;
}

/** Página por cursor (histórico de mensagens): o cursor é opaco, só repasse. */
export interface PaginaCursor<T> {
  dados: T[];
  proximoCursor: string | null;
}

// ---------------------------------------------------------------------------
// API 1.12: complementos da pessoa (contatos, documentos, endereços e tipos) e catálogos.
// Escopos: leitura pessoas:ler, escrita pessoas:escrever.
// ---------------------------------------------------------------------------

/** Tipos de contato aceitos na escrita (GET /tipos-contato traz o nome de cada um). */
export type TipoContatoPessoa = "whatsapp" | "celular" | "telefone_residencial" | "telefone_comercial" | "email";

/** Item de GET /tipos-contato. */
export interface TipoContato {
  /** Valor usado em `tipo` dos contatos. */
  tipo: TipoContatoPessoa;
  nome: string;
}

/**
 * Contato da ficha da pessoa (GET /pessoas/:id/contatos). Não confundir com `Contato`, o contato do
 * atendimento (GET /contatos).
 */
export interface ContatoPessoa {
  id: number;
  /** Tipo do contato (veja GET /tipos-contato). */
  tipo: TipoContatoPessoa | (string & {});
  /** WhatsApp sai só com dígitos. */
  valor: string;
  observacao: string | null;
}

/** Criar contato: WhatsApp já usado por outra pessoa → 409 ERR_CONTATO_EXISTENTE. */
export interface CriarContatoPessoa {
  tipo: TipoContatoPessoa;
  /** 3 a 200 caracteres. */
  valor: string;
  observacao?: string | null;
}

/** Alterar contato: só os campos enviados mudam (ao menos um). */
export type DadosContatoPessoa = Partial<CriarContatoPessoa>;

/** Tipo de documento (GET /tipos-documento). */
export interface TipoDocumento extends ItemSimples {
  /** 1.17: cpf, cnpj, rg… (a tela usa para a máscara); `null` sem referência. No documento da pessoa não vem. */
  referencia?: string | null;
}
/** Tipo de endereço da empresa (GET /tipos-endereco). */
export type TipoEndereco = ItemSimples;
/** Tipo da pessoa da empresa: cliente, fornecedor... (GET /tipos-pessoa). */
export interface TipoPessoa extends ItemSimples {
  /** 1.17 */
  cor?: string | null;
}

export interface DocumentoPessoa {
  id: number;
  tipo: TipoDocumento;
  numero: string;
  /** AAAA-MM-DD */
  dataEmissao: string | null;
  orgaoEmissor: string | null;
  /** UF com 2 letras. */
  ufEmissao: string | null;
  /** AAAA-MM-DD */
  dataValidade: string | null;
  observacao: string | null;
}

/** Na alteração, só os campos enviados mudam (ao menos um) e `null` limpa o campo. */
export interface DadosDocumentoPessoa {
  /** Id de GET /tipos-documento (tipo de outra empresa → 404). */
  tipoId?: number;
  numero?: string;
  /** AAAA-MM-DD */
  dataEmissao?: string | null;
  orgaoEmissor?: string | null;
  ufEmissao?: string | null;
  /** AAAA-MM-DD */
  dataValidade?: string | null;
  observacao?: string | null;
}

export interface CriarDocumentoPessoa extends DadosDocumentoPessoa {
  tipoId: number;
  numero: string;
}

/** Cidade resumida, como vem no endereço. */
export interface CidadeResumo {
  id: number;
  nome: string;
  uf: string;
}

/** Item de GET /cidades (catálogo IBGE). */
export interface Cidade extends CidadeResumo {
  /** Código IBGE do município; `null` em distritos. */
  ibge: string | null;
}

export interface ListarCidadesParams {
  /** Compara o nome sem acento e sem caixa. */
  busca?: string;
  /** UF com 2 letras. */
  uf?: string;
  /** 1.17: código IBGE do município (7 dígitos). */
  ibge?: string;
  pagina?: number;
  /** Padrão 50, máximo 200. */
  porPagina?: number;
}

export interface EnderecoPessoa {
  id: number;
  tipo: TipoEndereco;
  nome: string | null;
  /** 8 dígitos. */
  cep: string | null;
  logradouro: string;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: CidadeResumo | null;
  contato: string | null;
  telefone: string | null;
  /** Exclusivo: marcar um endereço como padrão desmarca os outros da pessoa. */
  padrao: boolean;
  observacao: string | null;
  /** 1.13: `null` quando o endereço não tem coordenadas. Opcional no tipo; a API 1.13 sempre envia. */
  coordenadas?: CoordenadasEndereco | null;
  /** 1.13 */
  revisado?: boolean;
}

/** 1.13: latitude de -90 a 90 e longitude de -180 a 180. */
export interface CoordenadasEndereco {
  latitude: number;
  longitude: number;
}

/** Na alteração, só os campos enviados mudam (ao menos um) e `null` limpa o campo (menos `cidadeId`, que é obrigatório). */
export interface DadosEnderecoPessoa {
  /** Id de GET /tipos-endereco (tipo de outra empresa → 404). */
  tipoId?: number;
  /** Id de GET /cidades. */
  cidadeId?: number;
  logradouro?: string;
  nome?: string | null;
  /** Aceita máscara; grava os 8 dígitos. */
  cep?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  contato?: string | null;
  telefone?: string | null;
  /** `true` desmarca os outros endereços. O primeiro endereço da pessoa já nasce padrão. */
  padrao?: boolean;
  observacao?: string | null;
  /** 1.13: `null` limpa. */
  coordenadas?: CoordenadasEndereco | null;
  /** 1.13 */
  revisado?: boolean;
}

export interface CriarEnderecoPessoa extends DadosEnderecoPessoa {
  tipoId: number;
  cidadeId: number;
  logradouro: string;
}

// ---------------------------------------------------------------- 1.15: webhooks da empresa

/** Quem criou o webhook: um usuário (tela) ou uma chave de integração. */
export interface OrigemWebhook {
  tipo: "usuario" | "chave";
  chaveId: number | null;
  chaveNome: string | null;
  /** `false` = a chave foi revogada ou expirou (o webhook fica pausado). Nulo quando `tipo` = "usuario". */
  chaveValida: boolean | null;
}

export type StatusWebhookEmpresa = "ativo" | "pausado" | "desativado";
export type StatusEntregaWebhook = "pendente" | "entregue" | "falhou" | "retida" | "descartada";

export interface WebhookEmpresa {
  id: number;
  nome: string;
  url: string;
  /** Pela chave, sempre `false` (a URL vem completa). */
  urlMascarada: boolean;
  eventos: (Evento | EventoApp)[];
  ativo: boolean;
  /** pausado = `ativo: false`; desativado = muitas falhas seguidas (reative com `reativar`). */
  status: StatusWebhookEmpresa;
  /** `whsec_…` + os 4 últimos caracteres. */
  segredoMascarado: string;
  falhandoDesde: string | null;
  desativadoEm: string | null;
  motivo: string | null;
  criadoEm: string | null;
  ultimaEntrega: { status: StatusEntregaWebhook; em: string | null } | null;
  origem: OrigemWebhook;
}

/** Resposta de `criar` e `regenerarSegredo`: o segredo em claro só aparece aqui. Guarde-o. */
export interface WebhookEmpresaComSegredo {
  webhook: WebhookEmpresa;
  segredo: string;
}

export interface ListaWebhooksEmpresa {
  dados: WebhookEmpresa[];
  /** O plano da empresa tem o recurso de chaves de integração. */
  planoPermite: boolean;
  /** Teto de webhooks da empresa (tela e chaves somados). */
  limite: number;
}

export interface CriarWebhookEmpresa {
  /** 2 a 80 caracteres, único na empresa. Use um nome estável: repetir dá 409 (sem Idempotency-Key). */
  nome: string;
  /** https, até 500 caracteres; destinos internos são recusados. */
  url: string;
  /** Pela chave, só eventos que ela pode ler (senão 422 ERR_EVENTO_SEM_ESCOPO); 1.30: também eventos de app. */
  eventos: (Evento | EventoApp)[];
  ativo?: boolean;
}

export type DadosWebhookEmpresa = Partial<CriarWebhookEmpresa>;

export interface FiltroEntregasWebhook {
  status?: StatusEntregaWebhook;
  evento?: Evento;
  /** Cursor: o `proximo` da página anterior. */
  antesDe?: string;
  /** 1 a 100 (padrão 50). */
  limite?: number;
}

export interface EntregaWebhookEmpresa {
  id: string;
  eventoId: string;
  evento: Evento;
  recurso: { tipo: string; id: number };
  status: StatusEntregaWebhook;
  tentativas: number;
  proximaEm: string | null;
  ultimoStatus: number | null;
  ultimoErro: string | null;
  duracaoMs: number | null;
  criadoEm: string | null;
  entregueEm: string | null;
}

export interface TesteWebhookEmpresa {
  ok: boolean;
  status: number | null;
  duracaoMs: number | null;
  erro: string | null;
}
