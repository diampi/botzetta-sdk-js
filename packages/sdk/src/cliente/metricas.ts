import type {
  MetricasAtendimentos, MetricasAtendimentosParams, MetricasItem, MetricasItensParams, MetricasMensagens, MetricasMensagensParams,
  MetricasSerie, MetricasSerieParams, Paginado
} from "./tipos";

/** Lista vazia vai vazia e a API a recusa: um filtro que não sobrou nada nunca vira "todos". */
export const csv = (v?: readonly (string | number)[]) => v?.join(",");

const filtros = (p: { de?: string; ate?: string; usuarioIds?: number[]; departamentoIds?: number[]; conexaoIds?: number[] }) => ({
  de: p.de,
  ate: p.ate,
  usuarioIds: csv(p.usuarioIds),
  departamentoIds: csv(p.departamentoIds),
  conexaoIds: csv(p.conexaoIds)
});

export const criarMetricas = (medir: <T>(caminho: string, consulta: Record<string, string | number | undefined>) => Promise<T>) => ({
  mensagens: (p: MetricasMensagensParams) =>
    medir<MetricasMensagens>("/metricas/mensagens", { de: p.de, ate: p.ate, intervalo: p.intervalo, acumulado: p.acumulado ? "true" : undefined }),
  atendimentos: (p: MetricasAtendimentosParams) => medir<MetricasAtendimentos>("/metricas/atendimentos", { ...filtros(p), incluir: p.incluir }),
  serie: (p: MetricasSerieParams) => medir<MetricasSerie>("/metricas/atendimentos/serie", { ...filtros(p), intervalo: p.intervalo }),
  /** Exige também tickets:ler. Do mais novo ao mais antigo. */
  itens: (p: MetricasItensParams = {}) =>
    medir<Paginado<MetricasItem>>("/metricas/atendimentos/itens", {
      ...filtros(p),
      contatoIds: csv(p.contatoIds),
      status: csv(p.status),
      pagina: p.pagina,
      porPagina: p.porPagina
    })
});
