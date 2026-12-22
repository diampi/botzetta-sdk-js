// Subcaminho "@botzetta/sdk/catalogos": constantes e catálogos da Plataforma, SEM dependências
// (pode ser importado em qualquer ambiente, inclusive no navegador). A raiz reexporta tudo.
export { PLATAFORMA_ISS, PREFIXO_API } from "./constantes";
export { ESCOPOS, CATALOGO_ESCOPOS, ESCOPOS_SO_CHAVE, ESCOPOS_SO_INTERNO, type Escopo, type RiscoEscopo } from "./escopos";
export {
  CATALOGO_EVENTOS,
  EVENTOS,
  EVENTOS_APP,
  EVENTO_TESTE_WEBHOOK,
  CABECALHO_ASSINATURA,
  CABECALHO_EVENTO,
  CABECALHO_ENTREGA,
  CABECALHO_ASSINATURA_EMPRESA,
  TYP_ASSINATURA_WEBHOOK,
  TOLERANCIA_WEBHOOK_SEGUNDOS,
  contextoComplementoPessoa,
  contextoCamposPessoa,
  contextoAppResponsavel,
  contextoPlanoAlterado,
  contextoMensagem,
  ehEventoApp,
  type Evento,
  type EventoApp,
  type EventoNucleoDeApp,
  type EventoWebhook,
  type ComplementoPessoa,
  type AcaoComplementoPessoa,
  type ContextoComplementoPessoa,
  type CampoPessoa,
  type ContextoCamposPessoa,
  type ContextoAppResponsavel,
  type ContextoPlanoAlterado,
  type MotivoAppResponsavel,
  type ContextoMensagem
} from "./eventos";
