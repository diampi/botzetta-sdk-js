# @botzetta/sdk-frame

## 1.2.0

### Minor Changes

- `ContextoFrame.extensao` é uma união por `ponto` (`ExtensaoDoFrame`): além de `ticket.acoes`, o host pode abrir a página como card embutido na ficha da pessoa (`pessoa.ficha`, com `pessoa: { id }`), hoje só em apps internos da Botzetta. `extensao?.ticket` continua compilando. Nenhuma mudança em tempo de execução.
- Documentação de `redimensionar()`: sem argumento, a altura não encolhe.

## 1.1.0

### Minor Changes

- `ContextoFrame.idioma` (opcional): idioma da interface do host em BCP 47 (hoje sempre `"pt-BR"`). Campo aditivo do protocolo `frame/1`; host anterior ao campo não o envia, então trate a ausência como `"pt-BR"`.

## 1.0.1

### Patch Changes

- README: seção "Origem do pacote", sobre a provenance das versões publicadas pelo GitHub Actions e como conferir com `npm audit signatures`. Primeira versão publicada por trusted publishing (OIDC).
