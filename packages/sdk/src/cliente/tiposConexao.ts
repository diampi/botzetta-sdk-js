export interface Whatsapp {
  id: number;
  nome: string;
  /** 1.47: `app` = canal trazido por um app; nunca é a conexão padrão e só alcança os contatos do próprio canal. */
  tipo: "baileys" | "meta" | "app" | string;
  status: string;
  canal: string | null;
  padrao: boolean;
  /** 1.54: limite do WhatsApp para iniciar conversas; null = sem limite. */
  limite?: LimiteConexao | null;
  /** 1.54: por que a conexão parou (ex.: `desconectada_no_celular`, `banida_temporaria`); null = sem falha. Podem surgir novos. */
  motivoDesconexao?: string | null;
  /** 1.57: o que a conexão faz além de texto e uma mídia. O que não está na lista responde 422 em `mensagens.enviar`. */
  recursos?: import("./tiposEnvio").RecursoConexao[];
  /** 1.64: conta do WhatsApp Business ou comum; null = ainda não se sabe. Muda o que aparece em `recursos`. */
  tipoConta?: "business" | "comum" | null;
  /** 1.60: grupos nesta conexão. */
  grupos?: {
    /** A conexão aceita grupos. Desligado, nada de grupo chega. */
    recebe: boolean;
    /** A empresa deixa os apps administrarem os grupos. */
    administra: boolean;
    /** Administração em pausa até esta data (ISO 8601); null = sem pausa. */
    pausadoAte: string | null;
  };
  /** 1.66: a conexão recusa as ligações individuais, e o telefone da empresa para de tocar. Muda em `whatsapps.alterar`. */
  recusarLigacoes?: boolean;
}

/** 1.66: o que `whatsapps.alterar` muda na conexão. */
export interface DadosWhatsapp {
  recusarLigacoes: boolean;
}

/** 1.54: o WhatsApp limitou a conta. Quem já escreveu para a conexão, e grupo, continuam recebendo. */
export interface LimiteConexao {
  /** `bloqueado`: enviar para quem nunca escreveu responde 409 ERR_CONTA_LIMITADA. `perto_do_limite`: ainda envia. */
  novasConversas: "bloqueado" | "perto_do_limite";
  /** `restricao`: imposta à conta; `cota`: conversas novas permitidas no período. */
  motivo: "restricao" | "cota";
  /** Quando acaba (ISO 8601); null = o WhatsApp não disse. */
  ate: string | null;
  /** Conversas novas que ainda cabem no período, só com `motivo: "cota"`. */
  restantes: number | null;
}
