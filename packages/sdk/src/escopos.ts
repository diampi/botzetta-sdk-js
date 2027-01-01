/**
 * Escopos da API de Plataforma 1.x: o que o app pede no manifesto e o admin da empresa consente
 * na instalação. Sem dependências.
 */
export const ESCOPOS = [
  "pessoas:ler",
  "contatos:ler",
  "whatsapps:ler",
  "filas:ler",
  "usuarios:ler",
  "mensagens:enviar",
  "midias:ler",
  "midias:escrever",
  "realtime:emitir",
  "notificacoes:enviar",
  // API ampliada
  "pessoas:escrever",
  "crm:ler",
  "crm:escrever",
  "tickets:ler",
  "tickets:escrever",
  "mensagens:ler",
  // API 1.14.0
  "pessoas:excluir",
  // API 1.15.0 (só chave de integração: veja ESCOPOS_SO_CHAVE)
  "webhooks:ler",
  "webhooks:escrever",
  // API 1.25.0 (só app interno: veja ESCOPOS_SO_INTERNO)
  "integracoes:copiar",
  // API 1.31.0 (só app interno: veja ESCOPOS_SO_INTERNO)
  "whatsapps:credenciais",
  // API 1.45.0 ("filas:ler" continua como nome obsoleto de "departamentos:ler")
  "departamentos:ler",
  "departamentos:escrever",
  // API 1.46.0
  "conversas:ler",
  "conversas:escrever",
  // API 1.47.0 (só app interno: veja ESCOPOS_SO_INTERNO)
  "canais:receber",
  // API 1.49.0
  "metricas:ler",
  // API 1.61.0
  "grupos:criar",
  "grupos:escrever",
  // API 1.65.0
  "conversas:bloquear",
  // API 1.66.0
  "whatsapps:escrever",
  // API 1.69.0 (só app interno: veja ESCOPOS_SO_INTERNO)
  "usuarios:representar"
] as const;

export type Escopo = (typeof ESCOPOS)[number];

export type RiscoEscopo = "baixo" | "medio" | "alto";

/**
 * Rótulo em português e risco de cada escopo, como aparecem na tela de consentimento da instalação.
 * Risco "alto" = envio em nome da empresa, leitura de conversas ou exclusão de cadastro.
 */
export const CATALOGO_ESCOPOS: Record<Escopo, { rotulo: string; risco: RiscoEscopo }> = {
  "pessoas:ler": { rotulo: "Ver pessoas e seus contatos", risco: "medio" },
  "contatos:ler": { rotulo: "Ver contatos do atendimento (inclusive grupos)", risco: "medio" },
  "whatsapps:ler": { rotulo: "Ver as conexões de WhatsApp", risco: "baixo" },
  "filas:ler": { rotulo: "Ver os departamentos (nome antigo da permissão)", risco: "baixo" },
  "usuarios:ler": { rotulo: "Ver nome e perfil dos usuários", risco: "baixo" },
  "mensagens:enviar": { rotulo: "Enviar mensagens de WhatsApp em nome da empresa", risco: "alto" },
  "midias:ler": { rotulo: "Ver arquivos e mídias", risco: "medio" },
  "midias:escrever": { rotulo: "Enviar, copiar e apagar arquivos e mídias, e gerar links temporários que abrem o arquivo sem login", risco: "medio" },
  "realtime:emitir": { rotulo: "Atualizar as telas em tempo real", risco: "baixo" },
  "notificacoes:enviar": { rotulo: "Enviar notificações aos usuários", risco: "baixo" },
  "pessoas:escrever": { rotulo: "Criar e editar pessoas, tags, campos personalizados, canais vinculados, a recusa de mensagens e os catálogos de tipos de pessoa, tags e campos personalizados", risco: "medio" },
  "crm:ler": { rotulo: "Ver pipelines, etapas e oportunidades", risco: "medio" },
  "crm:escrever": { rotulo: "Criar, mover e encerrar oportunidades", risco: "medio" },
  "tickets:ler": { rotulo: "Ver os atendimentos (tickets)", risco: "medio" },
  "tickets:escrever": { rotulo: "Anotar, transferir e fechar atendimentos", risco: "medio" },
  "mensagens:ler": { rotulo: "Ler o histórico das conversas", risco: "alto" },
  "pessoas:excluir": { rotulo: "Excluir pessoas (só as inativas) e itens dos catálogos de tipos de pessoa, tags e campos personalizados", risco: "alto" },
  "webhooks:ler": { rotulo: "Ver os webhooks criados por esta chave e as entregas", risco: "medio" },
  "webhooks:escrever": {
    rotulo: "Criar e gerenciar webhooks que recebem eventos dos recursos que a chave lê",
    risco: "alto"
  },
  "integracoes:copiar": {
    rotulo: "Copiar as chaves das integrações de IA da empresa (OpenAI, ElevenLabs)",
    risco: "alto"
  },
  "whatsapps:credenciais": {
    rotulo: "Obter a credencial da API oficial da Meta das conexões de WhatsApp (token, conta e número)",
    risco: "alto"
  },
  "departamentos:ler": { rotulo: "Ver os departamentos, os horários e os usuários de cada um", risco: "baixo" },
  "departamentos:escrever": {
    rotulo: "Criar, editar e excluir departamentos e definir os usuários de cada um",
    risco: "alto"
  },
  "conversas:ler": {
    rotulo: "Ver as conversas da empresa: com quem, em qual conexão e se a IA está ligada",
    risco: "alto"
  },
  "conversas:escrever": {
    rotulo: "Abrir uma conversa com um contato, ligar ou pausar a IA, marcar como lida, assumir e liberar o atendimento e vincular a uma pessoa",
    risco: "alto"
  },
  "canais:receber": {
    rotulo: "Trazer um canal de conversa: registrar as mensagens que os clientes mandam por ele e informar se as respostas chegaram",
    risco: "alto"
  },
  "metricas:ler": { rotulo: "Ver totais e tempos de atendimento e de mensagens", risco: "medio" },
  "grupos:criar": { rotulo: "Criar grupos de WhatsApp em nome da empresa", risco: "alto" },
  "grupos:escrever": {
    rotulo: "Administrar os grupos de WhatsApp da empresa: link de convite, quem entra, dados e regras do grupo",
    risco: "alto"
  },
  "conversas:bloquear": {
    rotulo: "Bloquear e desbloquear clientes no WhatsApp da empresa",
    risco: "alto"
  },
  "whatsapps:escrever": {
    rotulo: "Mudar as opções das conexões de WhatsApp, como recusar ligações",
    risco: "alto"
  },
  /** 1.69: o app age só com os acessos do usuário logado, provados pelo token dele; sem o token, não lê dado da empresa. */
  "usuarios:representar": {
    rotulo: "Agir em nome do usuário logado, só com as permissões dele",
    risco: "alto"
  }
};

/**
 * 1.15: escopos que só uma chave de integração da empresa recebe. O manifesto de um app não pode
 * pedi-los: o app de parceiro tem o próprio webhook (`/webhook`).
 */
export const ESCOPOS_SO_CHAVE: readonly Escopo[] = ["webhooks:ler", "webhooks:escrever"];

/**
 * 1.25: escopos que só um app interno (da Botzetta) pode pedir no manifesto. O núcleo também recusa em
 * runtime qualquer token que não seja `servico` nas rotas desses escopos.
 */
export const ESCOPOS_SO_INTERNO: readonly Escopo[] = ["integracoes:copiar", "whatsapps:credenciais", "canais:receber", "usuarios:representar"];
