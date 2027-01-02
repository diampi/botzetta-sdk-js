# @botzetta/sdk

## 2.31.0

### Minor Changes

- Chamadas em nome do usuário (API 1.69), só para app interno da Botzetta: escopo `usuarios:representar`, de risco alto, `assistente.catalogo()` e os tipos `XAssistente`, `OperacaoAssistente` e `CatalogoAssistente`. Nada muda para apps de parceiro.
- `nome` do usuário na sessão (`verificarUsuario` e `req.contexto` do `autenticarUsuario`). Ausente em Botzetta anterior.

## 2.30.0

### Minor Changes

- Pessoas vinculadas (API 1.68): `pessoas.vinculos` (`listar`, `criar` com Idempotency-Key, `atualizar` e `remover`) e o catálogo `tiposVinculo.listar()`, com os escopos `pessoas:ler` e `pessoas:escrever`.
- `pessoas.listar` aceita `vinculadaA` e `relacao`, e `PessoaDetalhe` ganha `vinculos` (opcional no tipo).
- `ComplementoPessoa` ganha `vinculo`: cada mudança gera um `pessoa.atualizada` para cada uma das duas pessoas. Versões anteriores do SDK continuam funcionando; nelas, `contextoComplementoPessoa` devolve `null` para esse complemento.
- Na API 1.68, a `busca` por telefone em `pessoas.listar` acha o número com ou sem máscara.

## 2.29.0

### Minor Changes

- Links de chamada (API 1.67): `whatsapps.criarLinkChamada(id, { tipo, inicioEm })` cria um endereço que abre uma chamada de voz ou de vídeo no WhatsApp, com o escopo `mensagens:enviar`. Só cria: o envio é por `mensagens.enviar`.
- O envio de `evento` aceita `chamada: "voz" | "video"`, e o endereço volta em `conteudo.link`. `recursos` ganha `link_chamada`.

## 2.28.0

### Minor Changes

- Ligações (API 1.66): `whatsapps.alterar(id, { recusarLigacoes })`, com o escopo novo `whatsapps:escrever`, de risco alto. `Whatsapp` ganha `recusarLigacoes`, e `recursos` ganha `recusar_ligacao`.
- A ligação não atendida traz `conteudo` do tipo `ligacao`, com `situacao` (`perdida` ou `recusada`) e `video`. O `tipo` continua `call_log`.
- `contextoLigacao` ganha `situacao`, `video` e `ligouEm`, a hora em que a pessoa ligou.

## 2.27.0

### Minor Changes

- Bloqueio de clientes (API 1.65): `conversas.bloquear(id)` e `conversas.desbloquear(id)`, com o escopo novo `conversas:bloquear`, de risco alto.
- `Conversa` ganha `bloqueada`, que também filtra `conversas.listar`, e `conversa.atualizada` avisa com `bloqueada` em `campos`.
- `recursos` ganha `bloquear`, e `NucleoErro.motivo` ganha `grupo`, `conexao_removida` e `sem_identificacao`.
- Enviar para quem está bloqueado responde 422 `ERR_CONTATO_BLOQUEADO`, que é definitivo.

## 2.26.0

### Minor Changes

- Itens do pedido (API 1.64): `conteudo` do tipo `pedido` ganha `itensSituacao`, e `mensagens.buscarItensDoPedido` pede uma nova busca.
- A conexão ganha `tipoConta` (`business`, `comum` ou `null`), e `recursos` ganha `pedido_itens`.
- `NucleoErro.motivo` ganha `nao_e_pedido` e `sem_dados_do_pedido`.

## 2.25.0

### Minor Changes

- Cliente que esconde o telefone no WhatsApp (API 1.63): `Contato` e `Conversa` ganham `nomeUsuario`, e `numero` vem vazio. Responda por `contatoId` ou `conversaId`.
- `conversa.atualizada` com `contato` em `campos`: o telefone que faltava apareceu.

## 2.24.0

### Minor Changes

- `grupos` (API 1.62): `editar` (nome, descrição, foto, mensagens temporárias ou uma regra, um campo por chamada), `removerParticipante`, `promover`, `rebaixar` e `sair`.
- `recursos` da conexão ganha `grupo_administrar`.

## 2.23.0

### Minor Changes

- `grupos` (API 1.61): `criar`, `convite`, `trocarConvite`, `pedidos` e `responderPedidos`. As pessoas entram pelo link; não há como adicionar alguém.
- Escopos `grupos:criar` e `grupos:escrever`, de risco alto. A empresa ainda precisa liberar em cada conexão (`grupos.administra`).
- Evento `grupo.pedido-alterado`, com `contextoPedidoGrupo`.
- `NucleoErro.motivo` também vem em `ERR_GRUPOS_DESLIGADOS`: `conexao`, `recebimento` ou `operacao`.
- `recursos` da conexão ganha `grupo_criar` e `grupo_convite`.
- Só tipos: um valor de `EventoWebhook.contexto` pode ser um `{ id, contatoId }`.

## 2.22.0

### Minor Changes

- `conversas.grupo(id)` (API 1.60): nome, descrição, foto, regras, mensagens temporárias e se a conexão participa e administra. Só leitura.
- `conversas.participantes(id)` ganha `id`, `administrador`, `criador` e `daConexao`. O `id` vale só dentro da conversa. Continua sem telefone.
- Eventos `grupo.atualizado` e `grupo.participantes-alterados`, com `contextoGrupo` e `contextoParticipantesGrupo`.
- `recursos` da conexão ganha `grupo`, e a conexão ganha `grupos`: `recebe`, `administra` e `pausadoAte`.
- Só tipos: um valor de `EventoWebhook.contexto` pode ser uma lista de `{ id, contatoId }`.

## 2.21.0

### Minor Changes

- `mensagens.enviar` manda botões e listas (API 1.59), em `conteudo.tipo: "interativa"`: `formato` `botoes` (respostas, ou link, ligar e copiar) e `lista`. Onde não há botão de verdade a mensagem sai em texto, com as opções numeradas, e a resposta diz isso em `conteudo.apresentacao`.
- A escolha chega como `resposta_interativa` por toque ou digitada (o número ou o título), com o mesmo `opcaoId`. `mensagemId` diz qual pergunta foi respondida e só vem quando a opção foi conferida: sem ele, não aja pela resposta. `digitada: true` quando veio por texto.
- `interativa` recebida ou gravada ganha `formato`, `titulo` e `opcoes[].secao`.
- `textoDeReserva`, também em `@botzetta/sdk/catalogos`: o texto que a API manda onde não há botão, para mostrar numa prévia.
- `recursos` da conexão ganha `botoes`, `botao_link`, `botao_ligar`, `botao_copiar` e `lista`: o que sai com botão de verdade.

## 2.20.0

### Minor Changes

- Ações da empresa sobre uma mensagem que já existe (API 1.58): `mensagens.reagir` e `retirarReacao`, `votar` e `retirarVoto`, `responderEvento`, `fixar` e `desafixar`. Valem para mensagem recebida ou enviada e devolvem as `interacoes` atualizadas. Repetir o estado atual não envia de novo.
- `interacoes.respostas.minha`: o que a empresa respondeu ao evento, ou `null`.
- `NucleoErro.motivo`, preenchido em `ERR_ACAO_INDISPONIVEL`: `sem_segredo`, `enquete_encerrada`, `evento_cancelado`, `nao_enviada` ou `prazo`.
- `recursos` da conexão ganha `reacao`, `voto`, `resposta_evento` e `fixacao`. Confira antes de mostrar a ação.

## 2.19.0

### Minor Changes

- `mensagens.enviar` manda novos tipos de mensagem (API 1.57), em `conteudo.tipo`: `localizacao`, `pedido_localizacao`, `enquete`, `evento`, `figurinha`, `video_redondo` e `visualizacao_unica`. Texto e mídia continuam sem `tipo`, como antes.
- `conteudo.marcas` faz do vídeo um GIF (`gif`) e menciona pessoas em grupo (`mencoes`).
- A resposta a um `pedido_localizacao` chega como `localizacao` ou `localizacao_ao_vivo`, sempre citando o pedido.
- `recursos` em `whatsapps.listar` e `whatsapps.obter`: o que cada conexão faz. O que não está na lista responde 422 `ERR_CANAL_NAO_SUPORTADO`.
- `conversas.participantes(id)`: quem está no grupo, com o `contatoId` que a menção pede, sem telefone.
- `respostaAte` em cada conversa: até quando dá para responder na conexão oficial da Meta; `null` quando o canal não tem prazo.
- A resposta traz `mensagemId`, o id da mensagem no Botzetta, e `conteudo`, como ficou gravado.
- Só tipos: `ItemAlbum.midiaId` pode ser `null`, no pedido de localização que sai em duas mensagens.
- O envio com arquivo a converter (figurinha, GIF, vídeo redondo, visualização única) espera até 45 s, mesmo com `timeoutMs` menor.
- O app que usa os tipos novos precisa da API 1.57: versões anteriores ignoram `tipo` e `marcas` e mandam só o texto e a mídia. Confira `recursos` antes de enviar.

## 2.18.0

### Minor Changes

- **Mudança de comportamento (API 1.56):** reação, voto, resposta de evento e mensagem fixada não chegam mais como mensagem nova (`tipo: "reactionMessage"`) nem geram `mensagem.recebida` ou `mensagem.enviada`. Agora aparecem em `interacoes` da mensagem original. As reações antigas continuam no histórico como estavam.
- Evento `mensagem.atualizada`, também para mensagem editada ou apagada, e `contextoMensagemAtualizada()`.
- `interacoes` em cada mensagem do histórico e `mensagens.interacoes(id)`, com quem reagiu, votou ou respondeu.
- `mensagemFixada` e `clienteJaEscreveu` em cada conversa.

## 2.17.0

### Minor Changes

- Mensagem estruturada (API 1.55): cada mensagem do histórico traz `conteudo` (`ConteudoMensagem`), com enquete, evento, pedido, produto, convite de grupo, botões e listas, resposta escolhida, localização, contatos, álbum, vídeo redondo, figurinha, visualização única e mensagem temporária. `texto` traz sempre um resumo legível: use-o para o tipo que não conhecer.
- `contextoMensagem` e `contextoMensagemConversa` trazem `tipoConteudo`, para decidir sem buscar a mensagem.
- `canais.receber` aceita `conteudo` (`ConteudoDoCanal`).
- `ack` 5: o áudio enviado foi ouvido.

## 2.16.0

### Minor Changes

- Limite do WhatsApp para iniciar conversas (API 1.54): `whatsapps.listar` e `whatsapps.obter` trazem `limite` (`bloqueado` ou `perto_do_limite`, com o motivo, o prazo e o que resta) e `motivoDesconexao`. Com a conta bloqueada, `mensagens.enviar` para quem nunca escreveu responde 409 `ERR_CONTA_LIMITADA`, com `Retry-After` quando há prazo: guarde e tente depois do prazo.
- Evento novo `conexao.limite-alterado` (escopo `whatsapps:ler`), com `contextoLimiteConexao(evento)`.
- Cada mensagem do histórico traz `falha`: `conversa_recusada` ou `recusada` quando não saiu.

### Patch Changes

- 6c95d16: Documentação dos tipos: `mensagem.recebida` e `mensagem.enviada` não trazem mais `ticketId`, então leia esses eventos com `contextoMensagemConversa`; `interna` é sempre `false`; o `ticketId` de `midias.listar` só vem quando a consulta filtra por ele (API 1.52). Nenhum tipo mudou.

## 2.15.0

### Minor Changes

- A versão da API sai da URL (API 1.44): toda chamada vai para `/plataforma/...` com o cabeçalho `X-API-Version: v1`, inclusive OAuth, sessão e JWKS. Não muda nada no código do app, e `apps.chamar` manda no cabeçalho a versão da API do app. A URL antiga, `/plataforma/v1/...`, está obsoleta e vai sair: se o seu app monta essa URL à mão (por exemplo, no `jwksUrl` do `verificarWebhook`), troque por `/plataforma/...`. Um `jwksUrl` na forma antiga continua aceito até lá.
- `PREFIXO_API` passa a `/plataforma`. Constantes novas: `CABECALHO_VERSAO_API` e `VERSAO_API`.
- O `aud` padrão da assertion (`urlTokenEndpoint`) passa a `<url>/plataforma/oauth/token`. O Botzetta aceita os dois durante a transição.
- `apps.chamar` recusa caminho que começa por `token`, `icone` ou `v<N>`: esses começos não são rota de app.

## 2.14.0

### Minor Changes

- Eventos (API 1.51): `conversa.atualizada` avisa quando o contato foi excluído, com `contatoId` em `campos`, `contatoId: null` e `contatoAnteriorId`. Use para apagar os dados dele que o seu app guarda.
- Métricas (API 1.51): `porAtendente` traz `atendimentoMedianaSeg` e `esperaMedianaSeg`.

## 2.13.0

### Minor Changes

- Métricas (API 1.49): `metricas.mensagens`, `atendimentos`, `serie` e `itens`, com o escopo novo `metricas:ler`. Devolvem ids e números; `itens` exige também `tickets:ler`. Uma lista de filtro vazia responde 400, e nunca "todos". Essas chamadas não são repetidas sozinhas em erro.
- `tickets.historico(id)` (API 1.49): por quem o ticket passou.
- `usuarios.listar` (API 1.49) aceita `mesmaEquipeDe`, `ids` e `incluirExcluidos`.

## 2.12.0

### Minor Changes

- Álbum (API 1.48): em `mensagens.enviar`, `conteudo.album: true` junta de 2 a 10 imagens ou vídeos num balão. A resposta traz `itens`, com o que saiu de cada mídia.
- Histórico (API 1.48): cada mensagem traz `citada`, um resumo da mensagem respondida (`id`, `tipo`, `texto`, `deMim` e `apagada`).
- `mensagens.pedirTranscricao(id, { retranscrever? })` (API 1.48, só app interno): o Botzetta transcreve o áudio com a integração da empresa. `mensagens.transcrever` continua gravando uma transcrição pronta.

## 2.11.0

### Minor Changes

- Mensagens (API 1.48): em `mensagens.enviar`, `conteudo` aceita `citadaId` (responder citando), `cartaoContatoId` (cartão de contato) e `encaminharId`. Novos `mensagens.buscar`, `editar` (até 15 min) e `apagar`. `historico.daConversa` aceita `incluirApagadas` (só app interno), e cada mensagem traz `apagada` e `localizacao`.
- Conversas (API 1.48): `conversas.criar({ conexaoId, contatoId })` e `marcarLida(id)`. Evento novo `conversa.ligacao-recebida`, com `contextoLigacao(evento)`. `mensagem.enviada` pode trazer `origem` (`celular`, `api` ou `tela`).
- `Usuario` ganha `online`, `conexaoPadraoId` e `despedida`; `Contato`, `aceitaAudio`; `contatos.listar` filtra por `tags`.

## 2.10.0

### Minor Changes

- Canais trazidos por um app (API 1.47, só app interno): `canais.conexoes()`, `atualizarConexao(id, dados)`, `receber(id, mensagem)` e `situacao(id, dados)`; escopo novo `canais:receber`. Para os outros apps, uma conversa pode ser de um canal que não é o WhatsApp: use `canal` e envie por `conversaId`, `contatoId` ou `pessoaId`. `Contato` ganha `canal` e `whatsappId` (a conexão por onde ele chegou).

## 2.9.0

### Minor Changes

- Conversas (API 1.46): `conversas.listar(filtros?)`, `obter(id)`, `atualizar(id, { iaLigada?, pessoaId? })` e, só para app interno, `assumir(id)` e `liberar(id)`; `historico.daConversa(id)` e `historico.percorrerConversa(id)`; `mensagens.enviar` aceita `destino: { conversaId }`. Escopos novos `conversas:ler` e `conversas:escrever`. Eventos novos `conversa.criada` e `conversa.atualizada`, com `contextoConversa(evento)`.
- Empresa sem atendimento: mensagem pode não ter ticket. `mensagem.recebida` e `mensagem.enviada` ganham `conversaId`, e o `ticketId` vem nulo nessas empresas. `contextoMensagem(evento)` continua devolvendo `null` quando não há ticket: um app que só conhece tickets ignora o evento. Para atender também essas empresas, use `contextoMensagemConversa(evento)`. Em `mensagens.enviar`, a resposta traz `conversaId` e, se você pediu `ticket.abrir`, `ticket: null`.

## 2.8.0

### Minor Changes

- Departamentos (API 1.45): `departamentos.listar()`, `obter(id)`, `criar(dados, { idempotencyKey })`, `atualizar(id, dados)` e `excluir(id)`, com nome, cor, ordem, horários e usuários. Escopos novos `departamentos:ler` e `departamentos:escrever`. Tipos novos: `Departamento`, `CriarDepartamento`, `DadosDepartamento`, `HorarioDepartamento`, `TurnoDepartamento` e `DiaSemana`. O recurso `filas` e o escopo `filas:ler` continuam funcionando, agora como nomes obsoletos.

## 2.7.0

### Minor Changes

- Plano do app (API 1.43): `plano.obter()` devolve o plano que a empresa contratou para o seu app e o valor de cada limite declarado em `limites` no manifesto, sem escopo e sem preço. Evento novo `app.plano-alterado`, entregue ao próprio app quando o plano passa a valer, é trocado ou termina, com `contextoPlanoAlterado(evento)`. Tipos novos: `PlanoDoApp` e `ContextoPlanoAlterado`. `plano.recurso()` continua igual.

## 2.6.1

### Patch Changes

- c14fe55: Rótulo do escopo `midias:escrever` no catálogo passa a dizer que ele também copia mídias e gera links temporários que abrem o arquivo sem login (API 1.42).

## 2.6.0

### Minor Changes

- Cópia e links com validade de mídia (API 1.42): `midias.copiar(id, { entidade? })` cria uma cópia independente (arquivo e registro novos, seus); `midias.criarLink(id, { validadeHoras? })` cria um link que abre o arquivo sem login até expirar (1 h a 90 dias, padrão 7 dias), sem revelar a URL permanente; `midias.listarLinks(id)` e `midias.revogarLink(linkId)`. Tipos novos: `LinkMidia`, `LinkMidiaCriado`, `OpcoesCopiaMidia` e `OpcoesLinkMidia`.

## 2.5.0

### Minor Changes

- `midias.listar(filtros?)` (API 1.41): sem `origem` lista as mídias das mensagens de conversa, como antes; com `origem` `nucleo`, `app`, `chave` ou `todas` lista qualquer mídia da empresa, com filtros por entidade (`entidadeDono`, `entidade`, `entidadeId`), `tipo`, período (`criadoDe`/`criadoAte`) e `busca` pelo nome. Tipos novos: `FiltrosMidias`, `MidiaListada`, `OrigemListagemMidia` e `TipoMidiaFiltro`.

## 2.4.0

### Minor Changes

- API 1.40: a mídia ganha `origem` (quem subiu, já na API 1.39), `entidade` (`{ dono, tipo, id } | null`) e `criadoEm`. `midias.enviar` aceita `entidade: { tipo, id }` para prender a mídia a uma entidade sua já no envio (o dono é sempre a credencial) e o novo `midias.definirEntidade(id, entidade | null)` prende ou solta depois. Mídia presa a outro dono responde 409 `ERR_MIDIA_DE_OUTRO_DONO`. O `entidadeId` solto fica obsoleto.

### Patch Changes

- 2193c5a: `camposPersonalizados.listar` e `camposPersonalizados.grupos.listar`: documenta que `entidade: "oportunidade"` é obsoleto desde a API 1.38 (ainda aceito; sai na `/v2`). Sem mudança de tipo.

## 2.3.0

### Minor Changes

- API 1.37 (qualidade da transcrição de áudio): `mensagens.transcrever(id, transcricao, opcoes?)` aceita `{ confianca?, duracaoSegundos? }` (o que o app sabe do STT: confiança do provedor, 0 a 1, e duração do áudio, maior que 0). O núcleo calcula a confiança final do áudio e devolve `confianca` e `nivel` (`"alta" | "media" | "baixa"`, tipo `NivelTranscricao`) em `MensagemTranscrita`; imagem e documento → `null`. Sem as opções, o núcleo calcula só pelo texto. `Mensagem` (histórico) ganha `transcricaoConfianca` e `transcricaoNivel`. Tipo novo `OpcoesTranscricao`.

## 2.2.0

### Minor Changes

- API 1.34 (CRM no app, F1): `tags.resolver(nome)` (pessoas:escrever) acha a tag de pessoa pelo nome, sem diferenciar maiúsculas, ou cria uma nova, sem vincular a nada; devolve `{ tag, criada }` (tipo `TagResolvida`), é idempotente e seguro em chamadas simultâneas. Evento novo `tag.removida` (`pessoas:ler`, `contexto: { tagId }`), gerado quando uma tag de pessoa é excluída pela API ou pela tela. `eventos.publicar` aceita `oportunidade.criada`, `.movida`, `.ganha` e `.perdida` (tipo `EventoNucleoDeApp`), só para o app `crm` da Botzetta: nome e conteúdo não mudam para quem recebe.

## 2.1.0

### Minor Changes

- API 1.33 (fluxos do CRM no app, F1): `crm.oportunidades.tags(id)`, `adicionarTag(id, tagId | { nome })` e `removerTag(id, tagId)` (tags de pessoa vinculadas à oportunidade; idempotentes). Filtro `ativo` em `crm.oportunidades.listar`. Campos novos: `Pipeline.janelaComercial` (tipo `JanelaComercial`, só leitura), `Oportunidade.estagioDesde`, `Ticket.ultimaRecebidaEm`/`ultimaEnviadaEm`, `FollowupOportunidade.responsavelId` e `CriarFollowup.responsavelId`. `ContextoMensagem.pessoaId` em `mensagem.recebida` (lido por `contextoMensagem`).

## 2.0.0

### Major Changes

- API 1.32: os templates do WhatsApp saíram do núcleo e passaram a ser do app de agendamentos. **Incompatível:** saem o recurso `templates` (`listar`/`obter`), o tipo `Template`, o escopo `templates:ler` (de `ESCOPOS` e `CATALOGO_ESCOPOS`) e `conteudo.templateId` em `mensagens.enviar` (o núcleo recusa o campo com 400). Para enviar o texto de um template, mande o texto já pronto em `conteudo.texto`. Para ler os templates, use a API pública do app de agendamentos: `apps.chamar("agendamentos", 1, "GET", "templates")`, com o escopo `agendamentos.templates:ler`.

## 1.17.0

### Minor Changes

- API 1.31 (templates do WhatsApp no app, F1): escopo novo `whatsapps:credenciais` (risco alto, só app interno: entra em `ESCOPOS_SO_INTERNO`; nunca vai para chave de integração nem para app de parceiro) e `whatsapps.credenciaisMeta(id)`, que devolve a credencial da API oficial da Meta da conexão (`{ whatsappId, contaId, numeroId, token, versao }`, tipo `CredencialMetaWhatsapp`). Conexão que não é Meta ou sem configuração → 422 `ERR_WHATSAPP_NAO_META`.

## 1.16.0

### Minor Changes

- API 1.30 (agente sobre a API pública, F5 — contrato entre apps): `eventos.publicar(evento, { recursoId, contexto?, ocorridoEm? }, { idempotencyKey })` publica um evento de app (só app interno; `eventoId` null quando ninguém assina) e `apps.contribuicoes()` lê os blocos `eventos`, `automacao`, `variaveis` e `dependencias` dos apps internos habilitados na empresa. Tipo `EventoApp` (`<slug>.<entidade>.<acao>`) em `EventoWebhook.evento` e nos eventos dos webhooks da empresa, com `ehEventoApp`. O item de `webhooksEmpresa.eventos()` ganha `origem`, `app`, `escopo` e `descricao`.

## 1.15.0

### Minor Changes

- API 1.28 (agente sobre a API pública, F1): `chamar(metodo, caminho, { corpo, consulta, idempotencyKey })` chama qualquer rota da `/plataforma/v1` com o mesmo token, a mesma renovação e as mesmas novas tentativas dos métodos tipados (POST só repete com `idempotencyKey`); caminho com `..`, `?`, `#`, `\` ou `%` é recusado antes da chamada. `agente.catalogo()` (só app interno, sem escopo) devolve as operações marcadas com `x-agente` do núcleo e dos apps internos habilitados na empresa. Tipos novos `CatalogoAgente`, `OperacaoAgente` e `XAgente`.

## 1.14.0

### Minor Changes

- API 1.27 (agente de IA como app, F5): `plano.recurso()` (sem escopo) devolve o recurso do plano que libera o próprio app (`{ slug, tipo, habilitado, limite }`, com add-ons; `limite: null` = ilimitado), para o app aplicar o próprio limite. `crm.oportunidades.definirResumoCaso(id, { resumo, ticketId? })` (crm:escrever) semeia o resumo do caso com `origem: "agente"` sem nunca sobrescrever o do vendedor. Tipos novos `RecursoPlano` e `ResumoCasoGravado`.

## 1.13.0

### Minor Changes

- API 1.26 (motor do agente de IA no app): `mensagens.transcrever(id, transcricao)` (tickets:escrever) grava a transcrição ou o texto extraído de uma mensagem recebida de áudio, imagem ou documento, sem nunca sobrescrever uma existente. `apps.chamar(slug, versao, metodo, caminho, { corpo, consulta, idempotencyKey })` chama a API pública de um app interno pelo gateway `/plataforma/apps/<slug>/v<versao>/…` com o mesmo token e as mesmas novas tentativas (POST só repete com Idempotency-Key). Tipo novo `MensagemTranscrita`.

## 1.12.0

### Minor Changes

- API 1.25 (agente de IA como app): `tickets.digitando(id, estado)` (mensagens:enviar), `tickets.adicionarTag`/`removerTag` (tickets:escrever, tags de pessoa; não mexe nas raias do kanban), `crm.oportunidades.followups(id)`/`criarFollowup(id, dados, { idempotencyKey })` (com `envioAutomatico`, exige também `mensagens:enviar`), `empresa.obter()` (sem escopo) e, só para app interno, `integracoes.listar()`/`integracoes.copiar(id)` com o escopo novo `integracoes:copiar` (`ESCOPOS_SO_INTERNO`). `EnviarMensagem.conteudo` aceita `voz` (áudio como PTT) e `transcricao`. `EstagioPipeline` ganha `referencia` e o tipo `"entrada"`. `tickets.assumir`/`liberar` passam a ser só de app interno (403 `ERR_ATOR_NAO_PERMITIDO`).

## 1.11.0

### Minor Changes

- API 1.24: app responsável pela conversa e IA do contato. `Ticket.appResponsavel` (slug do app que atende ou null), `tickets.assumir(id)` e `tickets.liberar(id)` (tickets:escrever, só token de app; 409 `ERR_TICKET_COM_HUMANO`/`ERR_TICKET_COM_OUTRO_APP`, 400 `ERR_VALIDACAO` para ticket fechado). `Contato.iaDesativada`, `contatos.desativarIa(id)` e `contatos.reativarIa(id)` (tickets:escrever). Evento novo `ticket.app-responsavel-alterado` (tickets:ler) com `contextoAppResponsavel`. `mensagem.recebida`/`mensagem.enviada` ganham `whatsappId`, `ticketStatus` e `appResponsavel` no contexto; `mensagem.recebida` também `primeiraMensagem` e `iaDesativada` (`contextoMensagem`). O tipo de `EventoWebhook.contexto` passa a aceitar `boolean`.

## 1.10.0

### Minor Changes

- **Mudança incompatível numa minor (exceção ao SemVer, decisão de 2026-12-01).** API 1.21: os nomes em inglês da recusa de mensagens foram removidos, como avisado na 1.6.0. **O que mudou e como migrar:**
  
  | Antes (removido) | Agora |
  |---|---|
  | `pessoas.optOut(id)` (`POST /pessoas/:id/opt-out`) | `pessoas.registrarRecusa(id)` (`POST /pessoas/:id/recusa-mensagens`) |
  | `optOut` em `PessoaResumo`/`PessoaDetalhe`, `Contato` e `Aniversariante` | `recusaMensagens` (mesmo valor) |
  | `optOutEm` | `recusaMensagensEm` |
  | `totalOptOut` em `PreviaAniversariantes` | `totalRecusaMensagens` |
  | `"optOut"` em `CampoPessoa` (`contexto.campos` de `pessoa.atualizada`) | `"recusaMensagens"` |
  
  O código de erro `ERR_DESTINO_OPT_OUT` **não muda**. O núcleo 1.21 não envia mais os campos antigos e `POST /pessoas/:id/opt-out` responde 404.

## 1.9.0

### Minor Changes

- API 1.20: campos personalizados e grupos. `camposPersonalizados.listar({ entidade, ativo? })` traz em cada campo `entidade`, `grupoId`, `ordem`, `exibirNaGrade`, `valorPadrao` e `ativo` (`ativo: false` lista os inativos). Novos `camposPersonalizados.criar(dados, { idempotencyKey })`, `atualizar(id, dados)` e `excluir(id)`, e o mesmo em `camposPersonalizados.grupos` (com `listar`). Regras da tela: `nome` e `entidade` não mudam depois de criados; `lista` exige opções (400 `ERR_CAMPO_LISTA_SEM_OPCOES`); nome repetido → 409 (`ERR_CAMPO_PERSONALIZADO_DUPLICADO` / `ERR_GRUPO_PERSONALIZADO_DUPLICADO`); excluir campo apaga os valores gravados; excluir grupo deixa os campos sem grupo. Só campos e grupos de pessoa são escritos (os de oportunidade são só leitura). Criar e editar usam `pessoas:escrever`; excluir usa `pessoas:excluir`. **Atenção:** os rótulos dos dois escopos passam a citar os campos personalizados, e um app que já tem `pessoas:escrever` passa a poder criar e editar definições de campos e grupos.

## 1.8.0

### Minor Changes

- API 1.19: catálogos de tipos de pessoa e tags. Novos `tiposPessoa.criar(dados, { idempotencyKey })`, `tiposPessoa.atualizar(id, dados)` e `tiposPessoa.excluir(id)`, e o mesmo em `tags`. `listar` dos dois aceita `{ busca }`, e cada item de `tags.listar()` traz `usos` (tipo `TagCatalogo`). Regras da tela: tipo com nome repetido → 409 `ERR_PESSOA_TIPO_EXISTENTE`, tipo em uso não se exclui (409 `ERR_PESSOA_TIPO_EM_USO`), excluir tag apaga os vínculos dela. Criar e editar usam o escopo `pessoas:escrever`; excluir usa `pessoas:excluir`. **Atenção:** os rótulos dos dois escopos passam a citar os catálogos, e um app que já tem `pessoas:escrever` passa a poder criar e editar tipos de pessoa e tags.

## 1.7.0

### Minor Changes

- API 1.18: canal ↔ pessoa. `Contato` ganha `canalPadrao` (a ★ da ficha: no máximo um padrão por pessoa e tipo de canal) e `contatos.listar` aceita `pessoaId` (só os canais da pessoa). Novos `contatos.vincularPessoa(id, pessoaId)` (`PUT /contatos/:id/pessoa`; revincular troca a pessoa, como a ficha), `contatos.desvincularPessoa(id)` (`DELETE /contatos/:id/pessoa`; sem vínculo → 400 `ERR_CONTATO_SEM_PESSOA`) e `contatos.definirCanalPadrao(id, canalPadrao)` (`PATCH /contatos/:id`), todos com o escopo `pessoas:escrever`, cujo rótulo passa a citar os canais vinculados. `ComplementoPessoa` ganha `canal`: vincular, desvincular e trocar o padrão geram `pessoa.atualizada`.

## 1.6.0

### Minor Changes

- API 1.17: paridade da pessoa com a tela. `PessoaResumo` ganha `natureza`, `origemCadastro`, `criadoEm`, `atualizadoEm`, `documento`, `cidade`, `telefone`, `recusaMensagens` e `recusaMensagensEm`; `PessoaDetalhe` ganha `observacao`; `TipoPessoa.cor`, `TipoDocumento.referencia`, `Contato.recusaMensagens`, `Aniversariante.recusaMensagens` e `PreviaAniversariantes.totalRecusaMensagens`. `pessoas.listar` aceita `recusaMensagens`, `tipos`, `atualizadoDesde` e `buscarEm: "codigo"`; `cidades.listar` aceita `ibge`. Novos `pessoas.registrarRecusa(id)` e `pessoas.desfazerRecusa(id)` (recusa de mensagens, antigo opt-out). `ComplementoPessoa` ganha `tag` e `campo`; `CampoPessoa` ganha `recusaMensagens` e `recusaMensagensEm`. O rótulo de consentimento de `pessoas:escrever` passa a dizer "recusa de mensagens" em vez de "opt-out".

### Deprecations

- `pessoas.optOut`, `optOut` (pessoa, contato, aniversariante) e `totalOptOut`: use os nomes `recusaMensagens`. Continuam funcionando até a API 1.21, quando o núcleo os remove.

## 1.5.0

### Minor Changes

- API 1.16: `mensagens.enviar` aceita `ticket` e `assinarComoUsuarioId` também com `destino: { pessoaId }` (com `{ numero }` continuam recusados com 400). Com pessoa, o núcleo usa o contato do atendimento do número do envio e o cria, vinculado à pessoa, se faltar; exige também o escopo `pessoas:ler`. Só documentação dos tipos (`EnviarMensagem`, `MensagemEnviada`) e README: o formato não mudou.

## 1.4.0

### Minor Changes

- API 1.15: webhooks da empresa pela chave de integração. Escopos `webhooks:ler` e `webhooks:escrever` (só chave, `ESCOPOS_SO_CHAVE`), cliente `webhooksEmpresa` (eventos, listar, obter, criar, atualizar, excluir, regenerarSegredo, reativar, testar, entregas, reenviar), tipos `WebhookEmpresa`/`OrigemWebhook`/`EntregaWebhookEmpresa` e `verificarWebhookEmpresa` (HMAC de `Botzetta-Webhook-Assinatura`).

## 1.3.0

### Minor Changes

- API 1.14: excluir pessoa e filtros da tela na listagem. Novo `pessoas.remover(id)` (`DELETE /pessoas/:id`, escopo novo `pessoas:excluir`, de risco alto): só pessoa inativa, ativa devolve 409 `ERR_PESSOA_ATIVA`. Novo evento `pessoa.removida` (escopo `pessoas:ler`; o id vem em `recurso.id`), disparado também quando a exclusão é feita na tela. `pessoas.listar` aceita `buscarEm` (`nome`, `nomeFantasia`, `documento`, `telefone`, `cidade`, `uf`), `sexo`, `nascimentoDe`/`nascimentoAte`, `criadoDe`/`criadoAte`, `uf`, `cidadeId` e `origemCadastro`.

## 1.2.0

### Minor Changes

- API 1.13: paridade da pessoa com a tela. `pessoas.listar` aceita os filtros `statusCadastro` e `ativo`, e `PessoaResumo` traz `statusCadastro`. `DadosPessoa` (criar e atualizar) aceita `statusCadastro`, `ativo`, `nacionalidade`, `estadoCivil` e `profissao`; `CriarPessoa` aceita `origemCadastro` (`automatico` | `importacao`). `PessoaDetalhe` traz `nacionalidade`, `estadoCivil`, `profissao` e `origemCadastro`. Endereços ganham `coordenadas` (`{ latitude, longitude }`, `null` limpa) e `revisado`. Novo `contextoCamposPessoa(evento)` para ler `contexto.campos` de `pessoa.atualizada` quando mudaram os dados da própria pessoa. Os campos novos das respostas são opcionais no tipo, para não quebrar quem monta os objetos; a API 1.13 sempre envia.

## 1.1.0

### Minor Changes

- API 1.12: complementos da pessoa. Novos `pessoas.contatos`, `pessoas.documentos` e `pessoas.enderecos` (`listar`, `criar` com Idempotency-Key, `atualizar` e `remover`), `pessoas.definirTipos` e os catálogos `tiposContato`, `tiposDocumento`, `tiposEndereco`, `tiposPessoa` e `cidades` (paginado). `PessoaDetalhe` passa a trazer `contatos`, `documentos`, `enderecos` e `tipos` (opcionais no tipo, para não quebrar quem monta o objeto; a API 1.12 sempre envia). Novos tipos `ContatoPessoa`, `DocumentoPessoa`, `EnderecoPessoa`, `TipoPessoa`, `Cidade` e afins, e `contextoComplementoPessoa(evento)` para ler o contexto de `pessoa.atualizada` quando o que mudou foi um complemento. O `contexto` de `EventoWebhook` passa a aceitar valores `string`.

## 1.0.1

### Patch Changes

- README: seção "Origem do pacote", sobre a provenance das versões publicadas pelo GitHub Actions e como conferir com `npm audit signatures`. Primeira versão publicada por trusted publishing (OIDC).
