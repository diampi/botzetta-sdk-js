// API 1.49: totais e tempos de mensagens e atendimentos (metricas:ler). Só ids e números: os nomes vêm dos catálogos.

/** Dias inclusivos, `AAAA-MM-DD`, no fuso devolvido em `fuso`. Máximo de 366 dias. */
export interface PeriodoMetricas {
  de: string;
  ate: string;
}

export type IntervaloMetricas = "dia" | "hora";

export interface MetricasMensagensParams extends PeriodoMetricas {
  /** Traz a série. `hora` só até 7 dias. */
  intervalo?: IntervaloMetricas;
  /** Traz também o total de sempre. */
  acumulado?: boolean;
}

/** Só o que passou pelo canal, apagadas inclusive. Recado interno nunca entra. */
export interface MetricasMensagens {
  fuso: string;
  de: string;
  ate: string;
  recebidas: number;
  enviadas: number;
  acumulado?: { recebidas: number; enviadas: number; calculadoEm: string };
  serie?: { inicio: string; recebidas: number; enviadas: number }[];
}

/** Até 200 ids por lista. Lista vazia responde 400: ela nunca significa "todos". */
export interface FiltrosMetricasAtendimentos extends PeriodoMetricas {
  usuarioIds?: number[];
  /** 0 = sem departamento. */
  departamentoIds?: number[];
  conexaoIds?: number[];
}

export interface MetricasAtendimentosParams extends FiltrosMetricasAtendimentos {
  /** Só app interno (os outros → 403 ERR_ATOR_NAO_PERMITIDO). */
  incluir?: "legado";
}

export interface TemposLegado {
  tempoAtendimentoMin: number | null;
  tempoEsperaMin: number | null;
}

export interface MetricasAtendente {
  usuarioId: number;
  passagens: number;
  atendimentos: number;
  emAtendimento: number;
  /** null = sem amostra. */
  atendimentoMedioSeg: number | null;
  esperaMediaSeg: number | null;
  /** API 1.51. Não junte medianas de duas chamadas: peça tudo numa só. */
  atendimentoMedianaSeg?: number | null;
  esperaMedianaSeg?: number | null;
  legado?: TemposLegado;
}

/**
 * `atendimentos` conta tickets criados no período. `passagens` conta cada vez que um ticket passou por alguém: transferido
 * ou reaberto, ele tem várias. Média sem amostra é `null`, e não zero.
 */
export interface MetricasAtendimentos {
  fuso: string;
  de: string;
  ate: string;
  /** Situação atual, sem período. `empresa` ignora os filtros. */
  agora: { emAtendimento: number; aguardando: number; empresa: { emAtendimento: number; aguardando: number } };
  atendimentos: { total: number; finalizados: number; semAtendente: number };
  passagens: { total: number; finalizadas: number; grupos: number; demandaAtiva: number; demandaReceptiva: number };
  novosContatos: number;
  /** Recados entre a equipe, da empresa toda. */
  mensagensInternas: { periodo: number; acumulado: number };
  tempos: {
    atendimentoMedioSeg: number | null;
    atendimentoMedianaSeg: number | null;
    esperaMediaSeg: number | null;
    esperaMedianaSeg: number | null;
    amostra: number;
  };
  porAtendente: MetricasAtendente[];
  legado?: TemposLegado;
}

export interface MetricasSerieParams extends FiltrosMetricasAtendimentos {
  /** Padrão `dia`; `hora` só até 7 dias. */
  intervalo?: IntervaloMetricas;
}

/** Tickets por data de criação. Intervalo sem ticket vem com 0. */
export interface MetricasSerie {
  fuso: string;
  intervalo: IntervaloMetricas;
  total: number;
  pontos: { inicio: string; rotulo: string; total: number }[];
}

export interface MetricasItensParams {
  /** Aqui o período é opcional e sem limite de dias. */
  de?: string;
  ate?: string;
  status?: ("open" | "pending" | "closed" | "group" | "lgpd")[];
  /** 0 = sem atendente. */
  usuarioIds?: number[];
  /** 0 = sem departamento. */
  departamentoIds?: number[];
  conexaoIds?: number[];
  contatoIds?: number[];
  pagina?: number;
  /** Padrão 50, máximo 1000. */
  porPagina?: number;
}

export interface MetricasItem {
  id: number;
  uuid: string;
  status: string;
  contatoId: number | null;
  usuarioId: number | null;
  departamentoId: number | null;
  conexaoId: number | null;
  criadoEm: string;
  /** Só com `mensagens:ler`. */
  ultimaMensagem?: string | null;
  ultimaPassagem: { criadaEm: string; finalizadaEm: string | null; duracaoSeg: number | null } | null;
}

export interface EventoTicket {
  id: number;
  tipo: string;
  usuarioId: number | null;
  departamentoId: number | null;
  criadoEm: string;
}

export interface ListarUsuariosParams {
  busca?: string;
  /** 1.49: esta pessoa e quem divide com ela algum grupo de acesso. Sem grupo, só ela. */
  mesmaEquipeDe?: number;
  /** 1.49: até 200. */
  ids?: number[];
  /** 1.49, só com `ids`: traz também quem já saiu. */
  incluirExcluidos?: boolean;
}
