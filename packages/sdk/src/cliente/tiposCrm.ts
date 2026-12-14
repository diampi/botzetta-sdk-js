// API 1.33 (fluxos-crm-app F1): tipos de CRM que não cabem em tipos.ts (limite de 800 linhas).

/** 1.33: janela comercial do pipeline (só leitura): horário em que automações podem mandar mensagem. */
export interface JanelaComercial {
  /** Fuso IANA (padrão America/Sao_Paulo). */
  timezone: string;
  /** Dias permitidos (0 = domingo); vazio = todos. */
  dias: number[];
  /** "HH:MM"; null = sem limite. */
  horaInicio: string | null;
  horaFim: string | null;
}
