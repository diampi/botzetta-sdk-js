// API 1.45: departamentos da empresa (o antigo catálogo de filas).

export type DiaSemana = "segunda" | "terca" | "quarta" | "quinta" | "sexta" | "sabado" | "domingo";

/** Horas em `HH:MM`; o fim é depois do início. */
export interface TurnoDepartamento {
  inicio: string;
  fim: string;
}

export interface HorarioDepartamento {
  dia: DiaSemana;
  /** Até 2 turnos, em ordem; vazio = fechado no dia. */
  turnos: TurnoDepartamento[];
}

export interface Departamento {
  /** O mesmo id de `Fila` e do `filaId` dos tickets e das mensagens. */
  id: number;
  nome: string;
  /** `#RRGGBB`. */
  cor: string;
  ordem: number | null;
  /** Vazio = sem horário próprio. */
  horarios: HorarioDepartamento[];
  usuarioIds: number[];
  criadoEm: string;
  atualizadoEm: string;
}

export interface CriarDepartamento {
  /** De 2 a 50 caracteres, único na empresa. */
  nome: string;
  /** `#RRGGBB`, única na empresa. */
  cor: string;
  ordem?: number | null;
  /** Com algum dia informado, os omitidos ficam fechados; vazio = sem horário próprio. */
  horarios?: HorarioDepartamento[];
  /** Substitui a lista de usuários do departamento. */
  usuarioIds?: number[];
}

/** Só o que vier muda; ao menos um campo. */
export type DadosDepartamento = Partial<CriarDepartamento>;
