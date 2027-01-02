# @botzetta/sdk-frame

## 1.6.0

### Minor Changes

- Painel lateral do host (ponto `host.painel`) e o que está aberto na tela, só para apps internos da Botzetta.
  
  - `contexto.extensao` com `ponto: "host.painel"` e `tela`; `aoMudarTela(fn)` e `aoMudarPainel(fn)`. No painel, `fechar()` só o esconde.
  - `informarTela({ tipo, id } | null)` (`"informar-tela"`): a página conta ao host o que o usuário tem aberto.
  - `alternarPainel()` (`"painel"`), também pelo Ctrl+J (⌘J). Sem suporte do host, os dois métodos não fazem nada.
- `obterToken({ minimoSegundos })`: pede um token com pelo menos esse tempo de vida (até 300 s), para operações longas.
  
  Nada muda no código existente.

## 1.5.0

### Minor Changes

- Recursos novos para a tela inteira de apps internos da Botzetta. Cada um tem o seu `suporta(...)`; sem suporte do host, os métodos rejeitam com `ERR_FRAME_METODO` sem enviar nada.
  
  - `aoReceberTempoReal(fn)` e `aoMudarConexao(fn)` (`"tempo-real"`): sinais em tempo real do app e estado da conexão. Só sinal: os dados vêm da sua API.
  - `listarExtensoesTicket()` e `abrirExtensaoTicket({ app, id, ticket })` (`"extensoes-ticket"`): botões que os apps instalados oferecem no ticket.
  - `abrirFichaContato({ contatoId, ocultarNumero? })` (`"ficha-contato"`) e `criarContato({ telefone? })` (`"novo-contato"`): diálogos de contato do host.
  
  Nada muda no código existente.

## 1.4.0

### Minor Changes

- 9483f34: Modais da página escurecem a página inteira do host.
  - `observarSobreposicoes({ aoFechar? })`: observa os overlays com `data-botzetta-sobreposicao` e `data-state="open"`. Ponha o atributo no overlay do seu modal (Radix e shadcn/ui já mantêm o `data-state`). Na tela inteira, o host escurece o menu e o cabeçalho junto com o modal. Clicar no escuro do host ou apertar Esc nele fecha o modal do topo.
  - `avisarSobreposicao(ativa)`, `aoFecharSobreposicao(fn)` e a constante `ATRIBUTO_SOBREPOSICAO`, para quem não usa o `botzetta-ui`.
  - `suporta("sobreposicao")`: em host antigo, os métodos não fazem nada.
  
  Nada muda no código existente.

## 1.3.0

### Minor Changes

- `abrirFichaPessoa(id)`: abre a ficha da pessoa num diálogo do host, acima da página do app, e resolve `{ mudou }` quando ele fecha. `iniciarConversa({ telefone })`: abre o diálogo "Nova conversa" do host e resolve `{ iniciada }`. Os dois são só para apps internos da Botzetta.
- `suporta("ficha-pessoa")` e `suporta("nova-conversa")` dizem se o host oferece cada um; sem suporte, o método rejeita com `ERR_FRAME_METODO` sem enviar nada. Nada muda no código existente.

## 1.2.0

### Minor Changes

- Página embutida como card na ficha da pessoa (`pessoa.ficha`, com `pessoa: { id }`), hoje só em apps internos da Botzetta. Para tipar os dois pontos, use `iniciarFrame<ExtensaoDoFrame>(…)` (`ClienteFrame` e `ContextoFrame` aceitam o mesmo parâmetro). Sem o parâmetro, `extensao` continua sendo só a de `ticket.acoes`: nada muda no código existente.
- `abrirDialogo({ caminho, titulo, tamanho? })`, só no card de `pessoa.ficha`: abre uma página do app num diálogo acima do host e resolve `{ mudou }` quando ele fecha. `fechar({ mudou })` devolve o sinal. `suporta("dialogo")` (lê `contexto.recursos`) diz se o host oferece o recurso; em host antigo, `abrirDialogo` rejeita com `ERR_FRAME_METODO`. Ao fechar, o foco volta ao elemento que abriu o diálogo.
- Na página aberta por `abrirDialogo`, o Esc fecha o diálogo, a menos que a página o trate com `preventDefault`.
- Documentação de `redimensionar()`: sem argumento, a altura não encolhe.

## 1.1.0

### Minor Changes

- `ContextoFrame.idioma` (opcional): idioma da interface do host em BCP 47 (hoje sempre `"pt-BR"`). Campo aditivo do protocolo `frame/1`; host anterior ao campo não o envia, então trate a ausência como `"pt-BR"`.

## 1.0.1

### Patch Changes

- README: seção "Origem do pacote", sobre a provenance das versões publicadas pelo GitHub Actions e como conferir com `npm audit signatures`. Primeira versão publicada por trusted publishing (OIDC).
