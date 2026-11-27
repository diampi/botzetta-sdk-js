import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "./erros/AppError";
import { TOLERANCIA_WEBHOOK_SEGUNDOS, type EventoWebhook } from "./eventos";

/**
 * Webhook da EMPRESA (cadastrado na tela ou por uma chave de integração, API 1.15): o Botzetta assina
 * o corpo com o segredo do webhook (`whsec_…`, mostrado só ao criar e ao regenerar):
 *
 *   Botzetta-Webhook-Assinatura: t=<unix>,v1=<hex>   v1 = HMAC-SHA256(segredo, "<t>.<corpo>")
 *
 * Diferente do webhook de app de parceiro (JWT, `verificarWebhook`).
 */

export interface OpcoesVerificarWebhookEmpresa {
  /** Corpo CRU da requisição (os mesmos bytes que chegaram; não use o JSON re-serializado). */
  corpo: string | Buffer;
  /** Valor do cabeçalho Botzetta-Webhook-Assinatura. */
  assinatura: string | string[] | undefined | null;
  /** Segredo do webhook (whsec_…). Durante a troca, passe o novo e o antigo: vale qualquer um. */
  segredo: string | string[];
  /** Idade máxima da assinatura (padrão 300 s). */
  toleranciaSegundos?: number;
  /** Injetável nos testes (ms). */
  agora?: number;
}

const invalida = (mensagem: string) => new AppError("ERR_WEBHOOK_ASSINATURA_INVALIDA", mensagem, 401);

const HEX64 = /^[0-9a-f]{64}$/i;

/**
 * Confere a assinatura HMAC de um webhook da empresa e devolve o evento.
 * Recusa (AppError ERR_WEBHOOK_ASSINATURA_INVALIDA, 401) cabeçalho ausente ou malformado, assinatura
 * fora da tolerância (replay) e HMAC que não bate com nenhum dos segredos.
 */
export function verificarWebhookEmpresa(o: OpcoesVerificarWebhookEmpresa): EventoWebhook {
  const cabecalho = Array.isArray(o.assinatura) ? o.assinatura[0] : o.assinatura;
  if (!cabecalho) throw invalida("Cabeçalho Botzetta-Webhook-Assinatura ausente.");
  if (typeof o.corpo !== "string" && !Buffer.isBuffer(o.corpo))
    throw invalida("Passe o corpo CRU (string ou Buffer), não o JSON já interpretado.");
  const segredos = (Array.isArray(o.segredo) ? o.segredo : [o.segredo]).filter(Boolean);
  if (!segredos.length) throw invalida("Segredo do webhook não configurado.");

  const partes = new Map<string, string[]>();
  for (const parte of cabecalho.split(",")) {
    const i = parte.indexOf("=");
    if (i <= 0) continue;
    const k = parte.slice(0, i).trim();
    partes.set(k, [...(partes.get(k) ?? []), parte.slice(i + 1).trim()]);
  }
  const t = Number(partes.get("t")?.[0]);
  const assinaturas = (partes.get("v1") ?? []).filter(v => HEX64.test(v));
  if (!Number.isInteger(t) || !assinaturas.length) throw invalida("Assinatura do webhook malformada.");

  const tolerancia = o.toleranciaSegundos ?? TOLERANCIA_WEBHOOK_SEGUNDOS;
  const agora = Math.floor((o.agora ?? Date.now()) / 1000);
  if (Math.abs(agora - t) > tolerancia) throw invalida("Assinatura do webhook fora da tolerância de tempo.");

  const corpo = Buffer.isBuffer(o.corpo) ? o.corpo.toString("utf8") : o.corpo;
  const confere = segredos.some(segredo => {
    const esperado = Buffer.from(createHmac("sha256", segredo).update(`${t}.${corpo}`, "utf8").digest("hex"), "utf8");
    return assinaturas.some(v => {
      const recebido = Buffer.from(v.toLowerCase(), "utf8");
      return recebido.length === esperado.length && timingSafeEqual(recebido, esperado);
    });
  });
  if (!confere) throw invalida("Assinatura do webhook não confere.");

  try {
    return JSON.parse(corpo) as EventoWebhook;
  } catch {
    throw new AppError("ERR_WEBHOOK_CORPO_INVALIDO", "Corpo do webhook não é JSON.", 400);
  }
}
