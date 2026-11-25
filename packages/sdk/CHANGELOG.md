# @botzetta/sdk

## 1.1.0

### Minor Changes

- API 1.12: complementos da pessoa. Novos `pessoas.contatos`, `pessoas.documentos` e `pessoas.enderecos` (`listar`, `criar` com Idempotency-Key, `atualizar` e `remover`), `pessoas.definirTipos` e os catálogos `tiposContato`, `tiposDocumento`, `tiposEndereco`, `tiposPessoa` e `cidades` (paginado). `PessoaDetalhe` passa a trazer `contatos`, `documentos`, `enderecos` e `tipos` (opcionais no tipo, para não quebrar quem monta o objeto; a API 1.12 sempre envia). Novos tipos `ContatoPessoa`, `DocumentoPessoa`, `EnderecoPessoa`, `TipoPessoa`, `Cidade` e afins, e `contextoComplementoPessoa(evento)` para ler o contexto de `pessoa.atualizada` quando o que mudou foi um complemento. O `contexto` de `EventoWebhook` passa a aceitar valores `string`.

## 1.0.1

### Patch Changes

- README: seção "Origem do pacote", sobre a provenance das versões publicadas pelo GitHub Actions e como conferir com `npm audit signatures`. Primeira versão publicada por trusted publishing (OIDC).
