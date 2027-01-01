import type { ConteudoParaEnviar } from "./tiposEnvio";

const CONVERTE = new Set<string>(["figurinha", "video_redondo", "visualizacao_unica"]);
/** Evento com chamada espera o WhatsApp criar o link antes. Álbum sobe várias mídias; os tipos com arquivo são baixados e, se preciso, convertidos antes de sair. */
export const esperaDoEnvio = (c: ConteudoParaEnviar): { esperaMinimaMs?: number } => {
  if (c.album) return { esperaMinimaMs: 120_000 };
  return (c.tipo && CONVERTE.has(c.tipo)) || c.marcas?.gif || (c.tipo === "interativa" && c.midiaIds) || (c.tipo === "evento" && c.chamada) ? { esperaMinimaMs: 45_000 } : {};
};
