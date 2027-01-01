# @botzetta/sdk

SDK de backend (Node 22+) para **apps de parceiros** do Botzetta: chave do app, instalação OAuth com PKCE, cliente da API de Plataforma, webhook assinado e validação do usuário que abre o app no iframe.

```bash
npm i @botzetta/sdk
```

ESM e CommonJS, com tipos. A raiz não depende de framework (Node puro, Fastify, Nest…). Quem usa Express 5 tem os middlewares em [`@botzetta/sdk/express`](#botzettasdkexpress).

Todas as URLs do Botzetta passadas ao SDK precisam ser `https://` (`http://` só para `localhost` em desenvolvimento): o JWKS da Plataforma é a raiz de confiança dos tokens e dos webhooks.

## 1. Chave do app

O app se autentica no Botzetta com a própria chave (`private_key_jwt`, RFC 7523). Nenhum segredo passa pelo portal.

```ts
import { criarChaveApp, gerarChaveApp, servirJwks } from "@botzetta/sdk";

// Uma vez: gere o par e guarde a chave privada num cofre ou variável de ambiente (nunca no código).
const { chavePrivadaPem, kid } = gerarChaveApp(); // RS256; gerarChaveApp("ES256") para EC P-256

// No servidor:
const chave = criarChaveApp({ chavePrivada: process.env.APP_CHAVE_PRIVADA!, kid: process.env.APP_CHAVE_KID! });
// GET /.well-known/jwks.json → informe esta URL como jwksUrl no portal do desenvolvedor
const jwks = servirJwks(chave); // (req, res) do node:http
```

`chavePrivada` aceita PEM, PEM em base64 (cabe numa linha do `.env`), JWK privada ou `KeyObject`. RSA precisa ter ao menos 2048 bits.

## 2. Instalação (OAuth com PKCE)

```ts
import { gerarPkce, gerarState, montarUrlInstalacao, trocarCodigo } from "@botzetta/sdk";

// GET /botzetta/instalar (a "URL de instalação" cadastrada no portal)
const { verifier, challenge } = gerarPkce();
const state = gerarState(); // guarde verifier + state na sessão do navegador
const url = montarUrlInstalacao({ urlHost: "https://app.botzetta.com.br", clientId: "meuapp", redirectUri, state, codeChallenge: challenge });

// GET /botzetta/callback?code=...&state=... (confira o state antes)
const tokens = await trocarCodigo({ url: NUCLEO_URL, clientId: "meuapp", chave }, { code, redirectUri, codeVerifier: verifier });
await meuBanco.salvar(tokens.companyId, tokens); // cifrado
```

`renovarToken` e `revogarToken` completam o ciclo (`revogarToken` nunca lança: devolve `false` em falha, para você tentar de novo). O refresh é **rotativo**: reusar um refresh já usado revoga a instalação inteira, por isso salve sempre o par novo antes de usá-lo (o `criarCliente` faz isso por você).

## 3. Cliente da API

```ts
import { criarCliente, type ArmazenamentoTokens } from "@botzetta/sdk";

const tokensInstalacao: ArmazenamentoTokens = {
  obter: companyId => meuBanco.obter(companyId), // TokensInstalacao | null
  salvar: (companyId, tokens) => meuBanco.salvar(companyId, tokens)
};
const botzetta = criarCliente({ url: NUCLEO_URL, clientId: "meuapp", chave, tokensInstalacao });

const pessoa = await botzetta.empresa(companyId).pessoas.obter(42);
await botzetta.empresa(companyId).mensagens.enviar(
  { whatsappId: 1, destino: { pessoaId: 42 }, conteudo: { texto: "Olá!" } },
  { idempotencyKey: `boas-vindas-${pessoa.id}` } // repetir a chave nunca reenvia
);
```

Cada chamada usa o token da instalação daquela empresa, renovado sozinho 60 s antes de expirar, com um refresh por vez **dentro do processo**. Com várias instâncias do app, duas podem tentar renovar juntas: o Botzetta tolera o reuso do refresh por alguns segundos e o cliente usa o par que a outra instância salvou, mas o mais seguro é serializar a renovação por empresa (ex.: um lock no seu banco dentro de `salvar`/`obter`). Leituras e escritas idempotentes são repetidas em 5xx, timeout ou falha de rede. Erros chegam como `NucleoErro` (`codigo`, `status`, `requestId`, `tentarDeNovo`, `final`, `assinaturaBloqueada`).

Recursos: `pessoas`, `contatos`, `whatsapps`, `departamentos`, `conversas`, `tags`, `usuarios`, `mensagens`, `midias`, `realtime`, `notificacoes`, `camposPersonalizados`, `crm` (pipelines e oportunidades), `tickets`, `historico` e os catálogos `tiposContato`, `tiposDocumento`, `tiposEndereco`, `tiposPessoa`, `tiposVinculo` e `cidades`. Os tipos de cada resposta são exportados (`PessoaDetalhe`, `Oportunidade`, `Ticket`…).

Os templates do WhatsApp saíram do núcleo na API 1.32 (SDK 2.0): o recurso `templates`, o tipo `Template`, o escopo `templates:ler` e `conteudo.templateId` foram removidos. Envie o texto pronto em `conteudo.texto` e leia os templates pela API pública do app de agendamentos (`apps.chamar("agendamentos", 1, "GET", "templates")`, escopo `agendamentos.templates:ler`).

### Complementos da pessoa (API 1.12)

Contatos, documentos e endereços da ficha ficam em `pessoas.contatos`, `pessoas.documentos` e `pessoas.enderecos`, todos com `listar(pessoaId)`, `criar(pessoaId, dados, { idempotencyKey })`, `atualizar(pessoaId, id, dados)` e `remover(pessoaId, id)`. Os tipos da pessoa (cliente, fornecedor…) são substituídos de uma vez com `pessoas.definirTipos(pessoaId, ids)`. `pessoas.obter` já traz `contatos`, `documentos`, `enderecos` e `tipos` (opcionais no tipo; a API 1.12 sempre envia). Um 404 em `remover` depois de uma nova tentativa automática pode significar que a primeira já removeu.

```ts
const e = botzetta.empresa(companyId);
const cpf = (await e.tiposDocumento.listar()).dados.find(t => t.nome === "CPF")!;
const cidade = (await e.cidades.listar({ busca: "sao paulo", uf: "SP" })).dados[0]!;

await e.pessoas.contatos.criar(42, { tipo: "email", valor: "ana@exemplo.com" }, { idempotencyKey: "pessoa-42-email" });
await e.pessoas.documentos.criar(42, { tipoId: cpf.id, numero: "12345678909" }, { idempotencyKey: "pessoa-42-cpf" });
await e.pessoas.enderecos.criar(
  42,
  { tipoId: 1, cidadeId: cidade.id, logradouro: "Praça da Sé", numero: "1", padrao: true },
  { idempotencyKey: "pessoa-42-endereco" }
);
await e.pessoas.definirTipos(42, [3]); // ids de e.tiposPessoa.listar()
```

Leitura com `pessoas:ler` e escrita com `pessoas:escrever`. Id de outra pessoa ou de outra empresa devolve 404 `ERR_NAO_ENCONTRADO`; um WhatsApp que já é de outra pessoa, 409 `ERR_CONTATO_EXISTENTE`. Cada mudança dispara `pessoa.atualizada` com o complemento no `contexto`: use `contextoComplementoPessoa(evento)` para lê-lo tipado.

### Pessoas vinculadas (API 1.68)

`pessoas.vinculos` liga duas pessoas da mesma empresa (família, sócio, funcionário, indicação). Um vínculo aparece nas duas fichas: `relacao` é o que a pessoa vinculada é da pessoa consultada, e a outra ficha mostra a relação inversa.

```ts
// João (43) é filho da Maria (42)
const v = await e.pessoas.vinculos.criar(42, { pessoaId: 43, relacao: "filho" }, { idempotencyKey: "vinculo-42-43-filho" });
await e.pessoas.vinculos.listar(43);                            // [{ pessoa: { id: 42, nome: "MARIA" }, relacao: "pai_mae", ... }]
await e.pessoas.vinculos.atualizar(42, v.id, { observacao: "Autorizado a retirar" });
await e.pessoas.listar({ vinculadaA: 42, relacao: "filho" });   // os filhos da Maria
```

As relações estão em `tiposVinculo.listar()`. A resposta traz da pessoa vinculada só `id` e `nome`. Relação repetida entre as mesmas pessoas devolve 409 `ERR_CONFLITO`. Cada mudança gera dois `pessoa.atualizada`, um para cada pessoa, com `complemento: "vinculo"` e o mesmo `id`.

### Status do cadastro e campos da tela (API 1.13)

A pessoa aceita `statusCadastro` (`rascunho` | `incompleto` | `completo`), `ativo`, `nacionalidade`, `estadoCivil` e `profissao` em `criar` e `atualizar`; `null` limpa os textos. Na criação, `origemCadastro` (`automatico` | `importacao`) diz de onde veio o cadastro. `pessoas.listar` filtra por `statusCadastro` e `ativo`. O endereço aceita `coordenadas` (`{ latitude, longitude }`) e `revisado`.

```ts
await e.pessoas.atualizar(42, { statusCadastro: "completo" });
const rascunhos = await e.pessoas.listar({ statusCadastro: "rascunho", ativo: true });
await e.pessoas.enderecos.atualizar(42, 310, { coordenadas: { latitude: -23.5505, longitude: -46.6333 }, revisado: true });
```

Quando mudam os dados da própria pessoa, `pessoa.atualizada` traz os nomes dos campos alterados: `contextoCamposPessoa(evento)` devolve `{ pessoaId, campos }` (ex.: `["statusCadastro"]`).

### Excluir pessoa e filtros da tela (API 1.14)

`pessoas.remover(id)` exclui (soft-delete) uma pessoa **inativa** e exige o escopo `pessoas:excluir` (risco alto). Pessoa ativa devolve 409 `ERR_PESSOA_ATIVA`: inative antes. Contatos do atendimento, oportunidades e tickets ficam como estão. A exclusão, pela API ou pela tela, dispara `pessoa.removida` (o id vem em `recurso.id`).

```ts
await e.pessoas.atualizar(42, { ativo: false });
await e.pessoas.remover(42);
```

`pessoas.listar` ganha os filtros da tela: `sexo`, `nascimentoDe`/`nascimentoAte`, `criadoDe`/`criadoAte` (AAAA-MM-DD, inclusivos), `uf`, `cidadeId` e `origemCadastro`. `buscarEm` diz onde a `busca` procura (`nome`, `nomeFantasia`, `documento`, `telefone`, `cidade`, `uf`; sem ele, nome e documento).

```ts
const paulistas = await e.pessoas.listar({ uf: "SP", criadoDe: "2026-11-01", criadoAte: "2026-11-30" });
const porTelefone = await e.pessoas.listar({ busca: "99999", buscarEm: ["telefone"] });
```

`criarClienteBase` (avançado) monta o mesmo cliente com outra origem de token (ex.: testes ou um cofre de tokens próprio).

### Envio para pessoa com ticket (API 1.16)

`ticket` e `assinarComoUsuarioId` valem com `destino: { contatoId }` e, desde a 1.16, com `{ pessoaId }` (com `{ numero }` dão 400). Com `{ pessoaId }`, a mensagem entra no atendimento: o núcleo usa o contato do atendimento do mesmo número para o qual o envio sai e, se não houver, **cria** esse contato com o nome e o número da pessoa, vinculado a ela. Exige também o escopo `pessoas:ler` (403 sem ele). Variáveis da pessoa (`{{primeiroNome}}`…) e do ticket (`{{protocol}}`…) valem na mesma mensagem. A assinatura exige `ticket.abrir` e não é aceita com chave de integração (400).

```ts
const r = await botzetta.empresa(companyId).mensagens.enviar(
  {
    whatsappId: 1,
    destino: { pessoaId: 42 },
    conteudo: { texto: "Olá, {{primeiroNome}}! Protocolo {{protocol}}." },
    ticket: { abrir: true, filaId: 3, status: "pending" }, // reaproveita o aberto/pendente na conexão
    assinarComoUsuarioId: 7 // opcional; só token de app
  },
  { idempotencyKey: `lembrete-42-${data}` }
);
r.ticketId; // ticket usado
```

### Lista completa, filtros novos e recusa de mensagens (API 1.17)

O item de `pessoas.listar` traz o que a lista da tela mostra: `natureza`, `origemCadastro`, `criadoEm`, `atualizadoEm`, `documento` (CPF ou CNPJ), `cidade` (do endereço padrão), `telefone`, `recusaMensagens` e `recusaMensagensEm`. A ficha (`obter`) traz também `observacao` e a `cor` de cada tipo. Filtros novos: `recusaMensagens`, `tipos`, `buscarEm: ["codigo"]` e `atualizadoDesde` (data e hora com fuso, ou um `Date`), para sincronizar só o que mudou.

```ts
const inicio = new Date();
const mudaram = await e.pessoas.listar({ atualizadoDesde: ultimaSincronizacao, porPagina: 200 }); // percorra todas as páginas
ultimaSincronizacao = inicio;
const clientesQueAceitam = await e.pessoas.listar({ tipos: [clienteId], recusaMensagens: false });
```

**Recusa de mensagens (antigo opt-out).** `recusaMensagens: true` = a pessoa pediu para não receber mensagens; envios de app para ela são recusados com 422 `ERR_DESTINO_OPT_OUT` (o código do erro não mudou). `pessoas.registrarRecusa(id)` registra; `pessoas.desfazerRecusa(id)` desfaz. Desfazer só com consentimento comprovado (formulário, contrato): a ação é auditada e gera `pessoa.atualizada`. Os nomes antigos (`optOut`, `optOutEm`, `totalOptOut`, `pessoas.optOut`) foram removidos na API 1.21 (SDK 1.10): use `recusaMensagens`, `recusaMensagensEm`, `totalRecusaMensagens` e `pessoas.registrarRecusa`.

```ts
await e.pessoas.desfazerRecusa(42); // a pessoa assinou o termo de consentimento
```

`salvarCampos` com `valor: null` remove o valor. `pessoa.atualizada` passa a avisar também mudanças de tags (`complemento: "tag"`, `id` = tag) e de campos personalizados (`complemento: "campo"`, `id` = `campoId`). `tiposDocumento.listar()` traz `referencia` (`cpf`, `cnpj`, `rg`…) e `cidades.listar({ ibge })` acha a cidade pelo código IBGE.

### Canais da pessoa (API 1.18)

Canal = contato do atendimento (`contatos`), por onde a conversa acontece. A ficha da pessoa vincula, desvincula e marca o canal padrão (★); a API faz o mesmo, com o escopo `pessoas:escrever`. `contatos.listar({ pessoaId })` traz só os canais da pessoa, e cada `Contato` diz se é o `canalPadrao`.

```ts
await e.contatos.vincularPessoa(contatoId, pessoaId); // canal de outra pessoa passa para esta; os tickets do canal acompanham
await e.contatos.definirCanalPadrao(contatoId, true); // desmarca os outros canais do mesmo tipo da pessoa
await e.contatos.desvincularPessoa(contatoId);        // sem vínculo → 400 ERR_CONTATO_SEM_PESSOA
const canais = await e.contatos.listar({ pessoaId });
```

As três ações geram `pessoa.atualizada` com `complemento: "canal"` e `id` = contato. Revincular a outra pessoa gera `removido` para a anterior e `criado` para a nova.

### Catálogos de tipos de pessoa e tags (API 1.19)

O app mantém os tipos de pessoa (cliente, fornecedor…) e as tags de pessoa como a tela: criar e editar com `pessoas:escrever`, excluir com `pessoas:excluir`.

```ts
const { dados } = await e.tags.listar({ busca: "vip" }); // cada tag traz `usos`
const tipo = await e.tiposPessoa.criar({ nome: "Parceiro", cor: "#3B82F6" }, { idempotencyKey: randomUUID() }); // nome repetido → 409 ERR_PESSOA_TIPO_EXISTENTE
await e.tiposPessoa.atualizar(tipo.id, { nome: "Parceiro comercial" });
await e.tiposPessoa.excluir(tipo.id); // vinculado a alguma pessoa → 409 ERR_PESSOA_TIPO_EM_USO
await e.tags.excluir(5);               // apaga os vínculos e gera pessoa.atualizada (complemento "tag", removido)
const { tag, criada } = await e.tags.resolver("Cliente VIP"); // 1.34: acha pelo nome (sem caixa) ou cria; seguro em paralelo
```

Desde a API 1.34, excluir uma tag (pela API ou pela tela) também gera `tag.removida` (`pessoas:ler`, `contexto: { tagId }`): se o seu app guarda vínculos por `tagId`, apague-os ao receber.

### Departamentos (API 1.45)

`departamentos` lê e mantém o cadastro de departamentos da empresa: nome, cor, ordem, horários e usuários. Ler exige `departamentos:ler`; criar, atualizar e excluir, `departamentos:escrever`.

```ts
const suporte = await e.departamentos.criar(
  {
    nome: "Suporte",
    cor: "#3B82F6",
    horarios: [{ dia: "segunda", turnos: [{ inicio: "08:00", fim: "12:00" }, { inicio: "13:00", fim: "18:00" }] }],
    usuarioIds: [4, 9]
  },
  { idempotencyKey: randomUUID() }
); // nome ou cor repetidos → 409 ERR_DEPARTAMENTO_EXISTENTE; limite do plano → 422 ERR_LIMITE_DEPARTAMENTOS
await e.departamentos.atualizar(suporte.id, { usuarioIds: [4] }); // substitui a lista
await e.departamentos.excluir(suporte.id); // os tickets dele ficam sem departamento
```

Com algum dia em `horarios`, os dias omitidos ficam fechados; `horarios: []` significa sem horário próprio. O id é o mesmo `filaId` dos tickets e das mensagens. O recurso `filas` e o escopo `filas:ler` continuam funcionando como nomes obsoletos.

### Conversas, com ou sem ticket (API 1.46)

A conversa é a troca com um cliente ou grupo em uma conexão. Ela existe mesmo em empresa que não usa atendimento e, por isso, não tem tickets. Ler exige `conversas:ler`; alterar, `conversas:escrever`; as mensagens, `mensagens:ler`.

```ts
const { dados } = await e.conversas.listar({ atualizadoDesde: "2026-12-25T00:00:00-03:00" });
for await (const m of e.historico.percorrerConversa(dados[0]!.id)) console.log(m.ticketId, m.texto); // ticketId é null nas novas
await e.mensagens.enviar({ whatsappId, destino: { conversaId }, conteudo: { texto: "Olá!" } }, { idempotencyKey });
await e.conversas.atualizar(conversaId, { iaLigada: false }); // pausa a IA só nesta conversa
```

Nos webhooks, `mensagem.recebida` e `mensagem.enviada` trazem `conversaId`, e `ticketId` vem nulo: a mensagem é da conversa. Use `contextoMensagemConversa(evento)`; `contextoMensagem(evento)` devolve `null` sem `ticketId`. `conversa.criada` e `conversa.atualizada` têm `contextoConversa(evento)`. Quando duas conversas são unificadas, sai `conversa.atualizada` com `unificadaEmId`, e `conversas.obter` com o id antigo devolve a que ficou.

Na API oficial da Meta só se envia texto livre até 24 h depois da última mensagem do cliente: fora disso, 422 `ERR_JANELA_FECHADA`.

**Bloquear um cliente (API 1.65).** Com o escopo `conversas:bloquear`, se a conexão tiver `bloquear` em `recursos`:

```ts
await e.conversas.bloquear(conversaId); // { bloqueada: true, bloqueadaEm: "..." }
await e.conversas.desbloquear(conversaId);
```

O bloqueio é do WhatsApp e vale só na conexão da conversa. O que a empresa bloquear pelo celular também aparece em `bloqueada`, e `conversa.atualizada` avisa com `bloqueada` em `campos`. Enviar para quem está bloqueado responde 422 `ERR_CONTATO_BLOQUEADO`: não tente de novo. Bloquear não é a recusa de mensagens (`recusaMensagens`): uma não muda a outra.

**Recusar ligações (API 1.66).** Com o escopo `whatsapps:escrever`, se a conexão tiver `recusar_ligacao` em `recursos`:

```ts
await e.whatsapps.alterar(conexaoId, { recusarLigacoes: true });
```

O telefone da empresa para de tocar. Não use num número em que alguém atende ligações pelo celular. Ligue a opção só a pedido da empresa: ela é uma só por conexão, e vale o que foi gravado por último. Ligação de grupo nunca é recusada.

Com ou sem a opção, toda ligação que ninguém atendeu fica na conversa e gera `conversa.ligacao-recebida`, uma vez:

```ts
const l = contextoLigacao(evento); // { mensagemId, situacao: "recusada", video: false, ligouEm: "..." }
```

`ligouEm` pode ser de horas atrás, se a conexão estava fora do ar: confira antes de responder a quem ligou. Ligação não é mensagem do cliente: não gera `mensagem.recebida`.

**Link de chamada (API 1.67).** Com o escopo `mensagens:enviar`, se a conexão tiver `link_chamada` em `recursos`:

```ts
const { url } = await e.whatsapps.criarLinkChamada(conexaoId, { tipo: "video" }, { idempotencyKey: `consulta-${id}-link` });
await e.mensagens.enviar(
  { whatsappId: conexaoId, destino: { conversaId }, conteudo: { texto: `Entre por aqui: ${url}` } },
  { idempotencyKey: `consulta-${id}-aviso` }
);
```

Quem tem o endereço entra na chamada, e ele não se cancela: não o registre em log. Para um convite com data e botão de entrar, envie um evento com `chamada: "voz"` ou `"video"`; o endereço volta em `conteudo.link`.

A conversa também pode vir de um canal que não é o WhatsApp: olhe o campo `canal`. Nessas conexões não há número de telefone, então envie por `conversaId`, `contatoId` ou `pessoaId`; destino `{ numero }` responde 422 `ERR_CANAL_NAO_SUPORTADO`, e uma pessoa que nunca escreveu por aquele canal, 422 `ERR_DESTINO_SEM_CANAL`. `canais.*` (`canais:receber`, API 1.47) é só para app interno.

Desde a API 1.48, `conversas.criar` abre a conversa com quem ainda não falou pela conexão, e a mensagem pode citar, levar um cartão de contato ou encaminhar outra:

```ts
const conversa = await e.conversas.criar({ conexaoId, contatoId }, { idempotencyKey });
await e.mensagens.enviar({ whatsappId: conexaoId, destino: { conversaId: conversa.id }, conteudo: { texto: "Combinado!", citadaId } }, { idempotencyKey });
await e.mensagens.editar(mensagemId, "Combinado para sexta."); // até 15 min depois do envio
await e.mensagens.apagar(mensagemId);

// Álbum: de 2 a 10 imagens ou vídeos num balão só.
const { itens } = await e.mensagens.enviar(
  { whatsappId: conexaoId, destino: { conversaId: conversa.id }, conteudo: { album: true, midiaIds, texto: "As fotos" } },
  { idempotencyKey }
);
const faltou = itens?.filter(i => !i.whatsappMensagemId); // o que não saiu; repetir com a mesma chave não reenvia nada
```

Nem todo canal faz tudo: o que ele não faz responde 422 `ERR_CANAL_NAO_SUPORTADO`.

### Tipos de mensagem (API 1.57)

`conteudo.tipo` manda localização, enquete, evento, figurinha e outros. `recursos` diz o que cada conexão faz: confira antes de enviar.

```ts
const { recursos } = await e.whatsapps.obter(conexaoId);
if (recursos?.includes("enquete")) {
  const { mensagemId, conteudo } = await e.mensagens.enviar(
    {
      whatsappId: conexaoId,
      destino: { conversaId },
      conteudo: { tipo: "enquete", pergunta: "Qual dia?", opcoes: [{ texto: "Segunda" }, { texto: "Terça" }], maximoEscolhas: 1 }
    },
    { idempotencyKey }
  );
  // Os votos chegam em `interacoes` da mensagem, com o `id` de cada opção de `conteudo.opcoes`.
}
```

`conteudo.marcas` muda o texto ou a mídia comum: `gif` e `mencoes` (em grupo, com `@[<contatoId>]` no texto; os ids vêm de `conversas.participantes`).

A resposta a um `pedido_localizacao` chega como `localizacao` ou `localizacao_ao_vivo`, sempre citando o pedido.

### Reagir, votar, responder a evento e fixar (API 1.58)

Em nome da empresa, numa mensagem recebida ou enviada. Exige `mensagens:enviar` e `conversas:ler`.

```ts
await empresa.mensagens.reagir(mensagemId, "👍");
await empresa.mensagens.votar(mensagemId, [conteudo.opcoes[0].id]);
await empresa.mensagens.responderEvento(mensagemId, "vou", { acompanhantes: 1 });
const { interacoes } = await empresa.mensagens.fixar(mensagemId, 604800); // 7 dias

await empresa.mensagens.retirarReacao(mensagemId); // também: retirarVoto e desafixar
```

Repetir o que já vale não envia de novo. Se a mensagem não aceita a ação, o erro é `ERR_ACAO_INDISPONIVEL`, com o porquê em `erro.motivo`. Antes de mostrar a ação, confira `recursos` da conexão: `reacao`, `voto`, `resposta_evento` e `fixacao`.

### Botões e listas (API 1.59)

A pessoa toca na opção, ou digita o número ou o título. Só em conversa individual.

```ts
const { mensagemId, conteudo } = await empresa.mensagens.enviar(
  {
    whatsappId: conexaoId,
    destino: { conversaId },
    conteudo: {
      tipo: "interativa",
      texto: "Confirma amanhã às 10h?",
      opcoes: [
        { id: "confirmar", titulo: "Confirmar", acao: "responder" },
        { id: "remarcar", titulo: "Remarcar", acao: "responder" }
      ]
    }
  },
  { idempotencyKey }
);
```

- **Ações:** `link`, `ligar` e `copiar`, com `valor`, no lugar de `responder`. **Lista:** `formato: "lista"`, com `descricao` e `secao` em cada opção.
- Onde não há botão de verdade, sai em texto (`1. Confirmar`), e `conteudo.apresentacao` vem `texto`. `textoDeReserva(conteudo)`, de `@botzetta/sdk/catalogos`, devolve esse texto para uma prévia.
- **A escolha** chega em `mensagem.recebida` com `tipoConteudo: "resposta_interativa"`. Confira que `conteudo.mensagemId` é o da pergunta: sem ele, a opção não foi conferida.
- O digitado vale para a última mensagem da empresa, por 24 horas: mande a pergunta por último.
- O `opcaoId` passa pelo aparelho da pessoa. Não ponha segredo nele e confira a quem pertence o que ele aponta.

### Grupos (API 1.60)

O grupo é uma conversa: use o `conversaId`. Exige `conversas:ler`, e a conexão precisa ter `grupo` em `recursos`.

```ts
const grupo = await e.conversas.grupo(conversaId);
const { dados } = await e.conversas.participantes(conversaId);
const administradores = dados.filter(p => p.administrador && !p.daConexao);
```

O `id` do participante vale só dentro da conversa, e o telefone de quem está no grupo não sai. A maioria é gente que nunca falou com a empresa: não use a lista para divulgação.

Para acompanhar mudanças, assine `grupo.atualizado` e `grupo.participantes-alterados`, em vez de consultar de tempos em tempos:

```ts
const mudou = contextoGrupo(evento); // { campos: ["nome"], ... }
const pessoas = contextoParticipantesGrupo(evento); // { acao: "saiu", total: 1, participantes: [{ id, contatoId }], ... }
```

Os eventos podem repetir ou chegar fora de ordem: leia o grupo antes de agir.

#### Criar o grupo e cuidar da entrada (API 1.61)

Exige `grupos:criar` e `grupos:escrever`, e a empresa precisa liberar a administração na conexão (`grupos.administra`). As pessoas entram pelo link: não há como adicionar alguém.

```ts
const grupo = await e.grupos.criar({ whatsappId, nome: "Turma de janeiro" }, { idempotencyKey: `turma-${turmaId}` });
await e.mensagens.enviar({ whatsappId, destino: { contatoId }, conteudo: { texto: `Entre no grupo: ${grupo.link}` } }, { idempotencyKey });

const { dados } = await e.grupos.pedidos(grupo.conversaId); // quem usou o link e espera aprovação
const respostas = await e.grupos.responderPedidos(
  grupo.conversaId,
  { acao: "aprovar", ids: dados.map(p => p.id).slice(0, 20) },
  { idempotencyKey: randomUUID() }
); // { dados: [{ id, resultado: "feito" }] }
```

- `grupo.pendentes` diz o que falhou depois que o grupo já existia.
- Os limites são por conexão e somam todos os apps: `ERR_LIMITE_GRUPOS` (429) e `ERR_GRUPOS_PAUSADOS` (409). Espere o prazo; insistir pode fazer o WhatsApp bloquear o número.
- `ERR_RESULTADO_INCERTO` (422): o WhatsApp não respondeu e pode ter feito. Confira antes de tentar com outra chave.
- `grupo.pedido-alterado` avisa quem pediu, desistiu ou foi recusado (`contextoPedidoGrupo`).

### Métricas (API 1.49)

`metricas` devolve totais e tempos da empresa, com `metricas:ler`. São ids e números: os nomes vêm de `usuarios`, `departamentos` e `whatsapps`.

```ts
const periodo = { de: "2026-11-01", ate: "2026-11-30" }; // dias inclusivos, no fuso devolvido em `fuso`; até 366 dias
const { recebidas, enviadas } = await e.metricas.mensagens(periodo);
const m = await e.metricas.atendimentos({ ...periodo, usuarioIds: [4, 9] });
m.tempos.atendimentoMedioSeg; // null = nenhum atendimento terminado na amostra
const { pontos } = await e.metricas.serie({ ...periodo, intervalo: "dia" });
const { dados } = await e.metricas.itens({ ...periodo, status: ["closed"], porPagina: 1000 }); // exige também tickets:ler
const { dados: equipe } = await e.usuarios.listar({ mesmaEquipeDe: 4 }); // usuarios:ler
```

`atendimentos` conta tickets; `passagens`, cada vez que um ticket passou por alguém. Consulta que demora demais responde 503 `ERR_CONSULTA_DEMORADA`: reduza o período. Muitas ao mesmo tempo respondem 429 com `Retry-After`.

#### Administrar o grupo (API 1.62)

Com `grupos:escrever`, e só se a conexão for administradora (`grupo.administra`). Uma mudança por chamada:

```ts
await e.grupos.editar(conversaId, { nome: "Turma de fevereiro" });
await e.grupos.editar(conversaId, { regras: { soAdministradoresEnviam: true } });

const { dados: pessoas } = await e.conversas.participantes(conversaId);
await e.grupos.promover(conversaId, pessoas[0].id);
await e.grupos.removerParticipante(conversaId, pessoas[1].id);

await e.grupos.sair(conversaId, { idempotencyKey: `sair-${conversaId}` }); // a conversa fica só para leitura
```

### Campos personalizados e grupos (API 1.20)

O app mantém as definições dos campos personalizados de pessoa e os grupos (seções da ficha) como a tela: criar e editar com `pessoas:escrever`, excluir com `pessoas:excluir`.

```ts
const grupo = await e.camposPersonalizados.grupos.criar({ nome: "Perfil", cor: "#3B82F6" }, { idempotencyKey: randomUUID() });
const campo = await e.camposPersonalizados.criar(
  { nome: "segmento", rotulo: "Segmento", tipo: "lista", opcoes: ["Varejo", "Indústria"], grupoId: grupo.id },
  { idempotencyKey: randomUUID() }
); // lista sem opções → 400 ERR_CAMPO_LISTA_SEM_OPCOES; nome repetido → 409 ERR_CAMPO_PERSONALIZADO_DUPLICADO
await e.camposPersonalizados.atualizar(campo.id, { rotulo: "Segmento de mercado" }); // nome e entidade não mudam
const { dados: inativos } = await e.camposPersonalizados.listar({ entidade: "pessoa", ativo: false });
await e.camposPersonalizados.grupos.excluir(grupo.id); // os campos ficam sem grupo
await e.camposPersonalizados.excluir(campo.id);        // apaga os valores e gera pessoa.atualizada (complemento "campo")
```

### App responsável pela conversa e IA do contato (API 1.24)

O ticket tem no máximo um app responsável (`appResponsavel`, o slug do app). Assumir e liberar são só para app interno da Botzetta (API 1.25: parceiro e chave → 403 `ERR_ATOR_NAO_PERMITIDO`); o parceiro pode ler o campo e o evento. O app assume para atender e libera para devolver a conversa; um atendente assumindo o ticket (tela ou API) ou o ticket fechando libera o app na hora. Cada mudança gera `ticket.app-responsavel-alterado` (`tickets:ler`).

```ts
const t = await e.tickets.assumir(ticketId);  // tickets:escrever; já é seu → 200; atendente → 409 ERR_TICKET_COM_HUMANO; outro app → 409 ERR_TICKET_COM_OUTRO_APP
await e.tickets.liberar(ticketId);            // depois, se for o caso, tickets.transferir para a fila/atendente
await e.contatos.desativarIa(contatoId);      // iaDesativada: true (tickets:escrever); reativarIa religa
```

`mensagem.recebida` traz no contexto `conversaId`, `whatsappId`, `appResponsavel`, `primeiraMensagem` e `iaDesativada` (use `contextoMensagemConversa(evento)`); o evento de dono, `contextoAppResponsavel(evento)`.

### Atendimento: digitando, tags do ticket e follow-up (API 1.25)

```ts
await e.tickets.digitando(ticketId);                    // mensagens:enviar; "gravando" ou "parado" no 2º argumento
await e.tickets.adicionarTag(ticketId, tagId);          // tickets:escrever; idempotente, não mexe nas raias do kanban
await e.crm.oportunidades.criarFollowup(opId, { tipo: "whatsapp", titulo: "Retomar", dataAgendada, mensagem, envioAutomatico: true }, { idempotencyKey }); // crm:escrever + mensagens:enviar (envio automático)
await e.mensagens.enviar({ whatsappId, destino: { contatoId }, conteudo: { midiaIds: [audioId], voz: true, transcricao: "Olá!" }, ticket: { abrir: true } }, { idempotencyKey });
const { nome } = await e.empresa.obter();               // sem escopo
```

Estágios de pipeline trazem `referencia` (slug estável). `integracoes.listar()`/`integracoes.copiar(id)` (`integracoes:copiar`) são só para app interno. Desde a API 1.33, `crm.oportunidades.tags(id)`, `adicionarTag(id, tagId | { nome })` e `removerTag(id, tagId)` cuidam das tags da oportunidade; `listar` aceita `ativo`; o pipeline traz `janelaComercial` (só leitura), a oportunidade `estagioDesde` e o ticket `ultimaRecebidaEm`/`ultimaEnviadaEm` (relógio dos gatilhos temporais). Desde a API 1.31, `whatsapps.credenciaisMeta(id)` (`whatsapps:credenciais`, só app interno) devolve a credencial da API oficial da Meta da conexão; prefira buscá-la a cada uso (com cache curto em memória) a guardar cópia, e nunca a escreva em log.

### Transcrição e API pública dos apps (API 1.26)

```ts
await e.mensagens.transcrever(mensagemId, "texto do áudio"); // tickets:escrever; só recebida de áudio/imagem/documento; nunca sobrescreve
// 1.37: em áudio, mande o que o STT sabe; o núcleo calcula a confiança e devolve o nível
const { confianca, nivel } = await e.mensagens.transcrever(mensagemId, texto, { confianca: 0.87, duracaoSegundos: 4.2 });
if (nivel === "baixa") { /* peça ao cliente para repetir ou escrever */ }
const ag = await e.apps.chamar("agendamentos", 1, "POST", "agendamentos", { corpo, idempotencyKey }); // gateway /plataforma/apps, escopo do app
```

### Plano do app e limites (API 1.43)

```ts
const { situacao, plano, limites } = await e.plano.obter(); // sem escopo: só o plano do próprio app, nunca preço
const maximo = limites.projetos; // slug declarado em `limites` no manifesto; null = sem limite
if (typeof maximo === "number" && usados >= maximo) { /* avise que o plano acabou */ }
```

O app confere os próprios limites. Quando a empresa troca, contrata ou encerra o plano, chega o evento `app.plano-alterado` (use `contextoPlanoAlterado(evento)`): leia `plano.obter()` de novo.

### Plano e resumo do caso (API 1.27)

```ts
const { limite } = await e.plano.recurso(); // sem escopo: só o recurso do próprio app; null = ilimitado
await e.crm.oportunidades.definirResumoCaso(opId, { resumo, ticketId }); // crm:escrever; nunca sobrescreve o do vendedor
```

### Chamada genérica e catálogo do agente (API 1.28)

```ts
// Qualquer rota da /plataforma pelo método e caminho (mesmo token e novas tentativas; POST só repete com idempotencyKey)
const nota = await e.chamar("POST", `/tickets/${ticketId}/notas`, { corpo: { texto }, idempotencyKey });
// Só app interno (token servico): operações x-agente do núcleo e dos apps internos habilitados na empresa
const { operacoes, indisponiveis } = await e.agente.catalogo();
```

### Catálogo do assistente (API 1.69)

```ts
// Só app interno, em nome do usuário logado: o que aquele usuário pode pedir, com os rótulos do cartão de confirmação
const { operacoes } = await e.assistente.catalogo();
```

O token do usuário vencido ou encerrado responde 401 `ERR_TOKEN_USUARIO_INVALIDO`. O SDK não repete a chamada: peça um token novo à tela.

### Eventos de apps e contribuições (API 1.30)

```ts
// Só app interno: publica um evento do eventos[] do próprio manifesto (sinal só com ids; eventoId null = ninguém assina)
const { eventoId } = await e.eventos.publicar("agendamentos.agendamento.criado", { recursoId: 42, contexto: { pessoaId: 7 } }, { idempotencyKey });
// Só app interno: eventos, automação, variáveis e dependências dos apps internos habilitados na empresa
const { apps } = await e.apps.contribuicoes();
```

Na entrega, `evento.evento` pode ser um `EventoApp` (`<slug>.<entidade>.<acao>`, veja `ehEventoApp`). O catálogo da empresa (`webhooksEmpresa.eventos()`) traz `origem`, `app` e `escopo` de cada evento.

## 4. Webhook

```ts
import { verificarWebhook, CABECALHO_ASSINATURA, CABECALHO_ENTREGA, EVENTO_TESTE_WEBHOOK } from "@botzetta/sdk";

const evento = await verificarWebhook({
  corpo, // Buffer/string CRU, os mesmos bytes que chegaram
  assinatura: req.headers[CABECALHO_ASSINATURA],
  entrega: req.headers[CABECALHO_ENTREGA],
  slug: "meuapp",
  jwksUrl: `${NUCLEO_URL}/plataforma/.well-known/jwks.json`
});
if (evento.evento !== EVENTO_TESTE_WEBHOOK) await processar(evento); // deduplique por evento.id
```

A assinatura é um JWT RS256 da Plataforma que liga o corpo pelo hash, com validade de 5 minutos. Assinatura ausente, de outro app, expirada ou com corpo adulterado vira `AppError` 401 `ERR_WEBHOOK_ASSINATURA_INVALIDA`. O evento traz só o sinal (tipo + id): busque os detalhes com o cliente. Catálogo em `CATALOGO_EVENTOS`.

### Webhooks da empresa pela chave de integração (API 1.15)

Uma integração (n8n, Make, ERP) com uma chave `bzk_live_…` pode se inscrever sozinha ao ser ligada e se desinscrever ao ser desligada. Ela precisa de `webhooks:escrever` e do escopo de leitura de cada evento (ex.: `pessoas:ler` para `pessoa.*`). A chave só vê os webhooks que ela criou. Se a chave for revogada, regenerada ou expirar, os webhooks dela ficam pausados (com a chave nova, reative com `atualizar(id, { ativo: true })`).

```ts
import { criarClienteBase, verificarWebhookEmpresa, CABECALHO_ASSINATURA_EMPRESA } from "@botzetta/sdk";

const e = criarClienteBase({ url: NUCLEO_URL, obterToken: async () => process.env.BOTZETTA_CHAVE! }).empresa(companyId);

// Inscrever: nome estável (repetir dá 409; não há Idempotency-Key porque a resposta traz o segredo)
const { webhook, segredo } = await e.webhooksEmpresa.criar({
  nome: "n8n — pessoas",
  url: "https://n8n.exemplo.com/webhook/abc",
  eventos: ["pessoa.criada", "pessoa.atualizada"]
});
await guardarSegredo(webhook.id, segredo); // só aparece aqui (e em regenerarSegredo)

// Receber: confira o HMAC com o corpo CRU
const evento = verificarWebhookEmpresa({ corpo, assinatura: req.headers[CABECALHO_ASSINATURA_EMPRESA], segredo });

// Desinscrever
await e.webhooksEmpresa.excluir(webhook.id);
```

Também há `listar`, `obter`, `atualizar`, `regenerarSegredo`, `reativar`, `testar`, `entregas`, `reenviar` e `eventos` (este com `permitido` por evento).

## 5. Usuário da página do app

A página do app (no iframe, com [`@botzetta/sdk-frame`](../sdk-frame)) manda o token "usuario" no `Authorization`. Valide no backend:

```ts
import { criarVerificadorUsuario, tokenDoCabecalho, escritaBloqueada } from "@botzetta/sdk";

const verificarUsuario = criarVerificadorUsuario({ slug: "meuapp", nucleoUrl: NUCLEO_URL });

const usuario = await verificarUsuario(tokenDoCabecalho(req.headers.authorization));
// { usuarioId, companyId, perfil, acessos, nivel } — use SEMPRE este companyId
const bloqueio = req.method !== "GET" ? escritaBloqueada(usuario.nivel) : null; // empresa em paywall/bloqueio
```

O token é conferido pelo JWKS da Plataforma (`aud` = `app:<slug>`), e perfil, acessos e nível vêm da sessão atual no Botzetta (cache de 30 s por token): um acesso retirado deixa de valer em até 30 s. Se o Botzetta estiver fora do ar, o último valor bom vale por até 2 min; sem ele, a resposta é 503 (falha fechada). Exemplo completo sem framework: [`exemplos/node-puro`](../../exemplos/node-puro/servidor.mjs).

## `@botzetta/sdk/express`

Middlewares para Express 5 (`express` é peer opcional; instale também `@types/express` se usar TypeScript).

```ts
import { autenticarUsuario, contextoUsuario, servirJwks, tratarErros } from "@botzetta/sdk/express";

app.get("/.well-known/jwks.json", servirJwks(chave));
app.use("/api", autenticarUsuario({ slug: "meuapp", nucleoUrl: NUCLEO_URL })); // recusa escrita em paywall
app.get("/api/eu", (req, res) => {
  const { companyId, userId } = contextoUsuario(req);
  res.json({ companyId, userId });
});
app.use(tratarErros()); // por último: responde { error, message }; falhas da API do Botzetta viram 502
```

Exemplo completo (iframe + backend + instalação + webhook): [`exemplos/parceiro`](../../exemplos/parceiro).

## Erros

| Classe | Quando | Formato |
|---|---|---|
| `AppError` | Validações do SDK (token, webhook, sessão) e do seu app | `{ error: codigo, message }` com `status` |
| `NucleoErro` | Resposta de erro da API do Botzetta ou falha de rede (`status` 0) | idem, com `requestId` |

## Catálogos

`CATALOGO_ESCOPOS` (rótulo e risco de cada escopo), `CATALOGO_EVENTOS`, `PLATAFORMA_ISS` e `PREFIXO_API` também saem em `@botzetta/sdk/catalogos`, sem nenhuma dependência.

## Origem do pacote

Cada versão a partir da 1.0.1 é publicada pelo GitHub Actions deste repositório com [provenance](https://docs.npmjs.com/generating-provenance-statements): a página do pacote no npm mostra o commit e o workflow que a geraram. Para conferir as assinaturas no seu projeto:

```bash
npm audit signatures
```

## Licença

[MIT](LICENSE)
