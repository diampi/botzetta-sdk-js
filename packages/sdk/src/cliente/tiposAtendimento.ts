// API 1.25 (agente-ia-app F2): follow-up da oportunidade, empresa, presença no ticket e cópia das integrações.

export type TipoFollowup = "ligacao" | "whatsapp" | "email" | "reuniao" | "visita" | "tarefa";
export type StatusFollowup = "pendente" | "concluido" | "cancelado" | "falhou";
export type OrigemFollowup = "manual" | "automatico" | "ia";

/** Follow-up (próxima ação) de uma oportunidade. */
export interface FollowupOportunidade {
  id: number;
  oportunidadeId: number;
  tipo: TipoFollowup;
  titulo: string;
  descricao: string | null;
  status: StatusFollowup;
  /** ISO 8601. */
  dataAgendada: string;
  mensagem: string | null;
  envioAutomatico: boolean;
  whatsappId: number | null;
  ticketId: number | null;
  origem: OrigemFollowup;
  /** 1.33: usuário responsável; null = nenhum. */
  responsavelId?: number | null;
  criadoEm: string;
}

export interface CriarFollowup {
  tipo: TipoFollowup;
  titulo: string;
  descricao?: string | null;
  /** ISO 8601 com fuso (ex.: 2026-12-10T14:00:00-03:00). */
  dataAgendada: string;
  /** Texto do WhatsApp; obrigatório com `envioAutomatico`. */
  mensagem?: string | null;
  /** Só com `tipo: "whatsapp"` e `mensagem`: o núcleo envia sozinho na data. */
  envioAutomatico?: boolean;
  whatsappId?: number | null;
  ticketId?: number | null;
  /** Padrão "automatico". "ia" = criado por um agente de IA (conta no funil de IA). */
  origem?: "automatico" | "ia";
  /** 1.33: usuário da empresa responsável pelo follow-up (de outra empresa → 404). */
  responsavelId?: number | null;
}

/** 1.25: empresa do token. */
export interface Empresa {
  id: number;
  nome: string;
}

/** 1.25: presença mostrada ao cliente no WhatsApp. */
export type EstadoDigitando = "digitando" | "gravando" | "parado";

/** 1.25, integracoes:copiar (só app interno): integração da empresa, sem segredo. */
export interface IntegracaoResumo {
  id: number;
  nome: string;
  tipo: string | null;
  ativo: boolean;
}

/** 1.25, integracoes:copiar: a cópia, com o segredo em claro. Não guarde em log nem em cache. */
export interface IntegracaoCopiada {
  id: number;
  nome: string;
  tipo: "openai" | "elevenlabs";
  apiKey: string;
  /** Demais parâmetros da integração, sem campos sensíveis. */
  parametros: Record<string, unknown>;
}

/**
 * 1.31, whatsapps:credenciais (só app interno): credencial da API oficial da Meta da conexão. `token` é segredo:
 * guarde cifrado, nunca em log, cache ou resposta ao navegador. `versao` é a versão da Graph API (ex.: "v21.0").
 */
export interface CredencialMetaWhatsapp {
  whatsappId: number;
  /** WABA (WhatsApp Business Account). */
  contaId: string;
  /** Phone number id na Meta. */
  numeroId: string;
  token: string;
  versao: string;
}

/**
 * 1.37: nível da confiança de uma transcrição de áudio, calculado pelo núcleo: alta ≥ 0,80, media 0,50–0,79,
 * baixa < 0,50. Use o nível devolvido; não recalcule com limites próprios.
 */
export type NivelTranscricao = "alta" | "media" | "baixa";

/** 1.37: o que o app sabe do STT, para o núcleo calcular a confiança do áudio. Ignorado em imagem e documento. */
export interface OpcoesTranscricao {
  /** Confiança do provedor de STT, de 0 a 1 (ex.: derivada dos logprobs). */
  confianca?: number;
  /** Duração do áudio em segundos, maior que 0. */
  duracaoSegundos?: number;
}

/** 1.26, tickets:escrever: resultado de `mensagens.transcrever` (a transcrição gravada, ou a que já existia). */
export interface MensagemTranscrita {
  id: number;
  transcricao: string;
  /** 1.37: confiança 0–1 calculada pelo núcleo (só áudio; imagem/documento → null). Já transcrita → a gravada. */
  confianca: number | null;
  /** 1.37: nível da confiança; null quando não há confiança. */
  nivel: NivelTranscricao | null;
}

/** 1.43: plano contratado do app chamador e os limites que ele declara no manifesto (`GET /plano`, sem escopo). */
export interface PlanoDoApp {
  /** `contrato`: a empresa escolheu um plano do app. `plano`: o app vem do plano fechado da empresa. */
  origem: "contrato" | "plano";
  situacao: "ativo" | "teste" | "nao_contratado";
  /** null quando o app vem do plano fechado da empresa ou não está contratado. */
  plano: { id: number; nome: string; cobranca: "gratuito" | "mensal" } | null;
  /** Fim do teste grátis (ISO 8601); null fora do teste. */
  testeAte: string | null;
  /**
   * Todos os limites declarados em `limites` no manifesto, pelo `slug`. Número; `null` = sem limite;
   * `true`/`false` = módulo ligado ou desligado. Não contratado: `0` ou `false`.
   */
  limites: Record<string, number | boolean | null>;
}

/** 1.27: recurso do plano que libera o app chamador (`GET /plano/recurso`, sem escopo). */
export interface RecursoPlano {
  slug: string;
  /** "limite" | "booleano" | "cota"; null se o recurso não está no plano. */
  tipo: string | null;
  habilitado: boolean;
  /** null = ilimitado; 0 = não concedido (ou sem assinatura vigente). */
  limite: number | null;
}

/** 1.27, crm:escrever: resultado de `crm.oportunidades.definirResumoCaso`. */
export interface ResumoCasoGravado {
  id: number;
  /** false: a oportunidade já tem um resumo gerado pelo vendedor (nunca sobrescrito). */
  gravado: boolean;
  origem: "agente" | "oportunidade";
}
