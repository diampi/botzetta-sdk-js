# @botzetta/sdk-frame

SDK da página de um app de parceiro **dentro do iframe do Botzetta**. Faz o handshake com o host (protocolo `postMessage` `frame/1`), entrega o contexto (empresa, usuário, tema e token) e expõe as ações que o host oferece à página.

ESM, sem dependências, funciona com qualquer framework (ou nenhum).

## Instalação

```bash
npm i @botzetta/sdk-frame
```

## Uso

```ts
import { iniciarFrame, ErroFrame } from "@botzetta/sdk-frame";
import "@botzetta/sdk-frame/tema.css"; // opcional: cores do Botzetta, claro e escuro

try {
  // Só aceita mensagens do window.parent vindas destas origens.
  const botzetta = await iniciarFrame({ origensHost: ["https://app.botzetta.com.br"] });

  const ctx = botzetta.obterContexto(); // { empresa, usuario, tema, idioma?, rota, app, token, expiraEm, extensao? }

  // Token "usuario" para o backend do seu app. O host renova quando falta menos de 30 s.
  const token = await botzetta.obterToken();
  await fetch("/api/minha-rota", { headers: { Authorization: `Bearer ${token}` } });

  if (await botzetta.confirmar({ titulo: "Excluir nota", mensagem: "Tem certeza?", destrutivo: true })) {
    await botzetta.toast("Nota excluída", "sucesso");
  }

  botzetta.aoMudarTema(tema => console.log("tema", tema));
} catch (e) {
  if (e instanceof ErroFrame && e.codigo === "ERR_FRAME_FORA_DO_HOST") {
    // a página foi aberta fora do Botzetta
  }
}
```

**O token e o contexto não são autorização.** Valide o token `usuario` no backend do app (assinatura pelo JWKS do Botzetta) antes de confiar nele.

## API

| Método | O que faz |
|---|---|
| `iniciarFrame({ origensHost, timeoutMs? })` | Conecta ao host e resolve com o cliente. Rejeita com `ErroFrame` se a página não estiver num iframe ou se o host não responder (padrão 10 s) |
| `obterContexto()` | Empresa, usuário, tema, idioma (BCP 47, ex.: `"pt-BR"`; ausente em host antigo), rota, app e, em extensões, os dados do ponto de extensão |
| `obterToken({ minimoSegundos? })` | Token `usuario` válido. Para uma operação longa, peça pelo menos esse tempo de vida (até 300 s) |
| `navegar(caminho)` | Abre um caminho do Botzetta (ex.: `"/pessoas/42"`) |
| `abrirPessoa(id)` | Abre o cadastro da pessoa |
| `toast(mensagem, tipo?)` | Aviso no host: `sucesso`, `erro`, `aviso` ou `info` |
| `confirmar(opcoes)` | Diálogo de confirmação do host; resolve `true` ou `false` |
| `redimensionar(altura?)` | Ajusta a altura do iframe (só em extensões). Sem argumento, usa a altura do documento, que não encolhe; para encolher, passe a altura do elemento raiz |
| `informarRota(caminho)` | Atualiza a URL do host sem recarregar o iframe |
| `fechar({ mudou? })` | Fecha o diálogo (só em páginas abertas em diálogo) |
| `abrirDialogo({ caminho, titulo, tamanho? })` | Abre uma página do app num diálogo acima do host; resolve `{ mudou }` ao fechar. Só no card de `pessoa.ficha` (apps internos) |
| `abrirFichaPessoa(id)` | Abre a ficha da pessoa num diálogo do host; resolve `{ mudou }` ao fechar (só em tela inteira de apps internos) |
| `iniciarConversa({ telefone })` | Abre o diálogo "Nova conversa" do host; resolve `{ iniciada }` (só apps internos) |
| `listarExtensoesTicket()`, `abrirExtensaoTicket({ app, id, ticket })` | Botões que os apps instalados oferecem no ticket e abertura de um deles num diálogo do host; resolve quando fecha (só apps internos, tela inteira) |
| `abrirFichaContato({ contatoId, ocultarNumero? })` | Dados do contato num diálogo do host; resolve `{ mudou }` (só apps internos, tela inteira) |
| `criarContato({ telefone? })` | Cadastro de contato do host; resolve `{ contatoId }` ou `null` (só apps internos, tela inteira) |
| `aoReceberTempoReal(fn)`, `aoMudarConexao(fn)` | Sinais em tempo real do app e estado da conexão. Só sinal: leia os dados na sua API, e recarregue quando a conexão voltar (só apps internos, tela inteira) |
| `observarSobreposicoes({ aoFechar? })` | Na tela inteira, escurece a página do host junto com os modais da sua página (veja "Modais" abaixo). Devolve a função que desliga |
| `avisarSobreposicao(ativa)` | Avisa à mão que um modal abriu (`true`) ou fechou (`false`). Sem suporte do host, não faz nada |
| `aoFecharSobreposicao(fn)` | O usuário clicou no escuro do host ou apertou Esc nele: feche o modal do topo |
| `suporta(recurso)` | Se o host oferece a esta página `abrirDialogo` (`"dialogo"`), `abrirFichaPessoa` (`"ficha-pessoa"`), `iniciarConversa` (`"nova-conversa"`), o escurecimento (`"sobreposicao"`), `"tempo-real"`, `"extensoes-ticket"`, `"ficha-contato"` ou `"novo-contato"` |
| `informarTela({ tipo, id } \| null)` | Conta ao host o que o usuário tem aberto (`ticket`, `pessoa` ou `oportunidade`), para o painel lateral. Sem suporte do host, não faz nada (só apps internos, tela inteira) |
| `alternarPainel()` | Abre ou fecha o painel lateral do host, também pelo Ctrl+J (⌘J). Sem suporte do host, não faz nada (só apps internos, tela inteira) |
| `aoMudarTela(fn)`, `aoMudarPainel(fn)` | No painel lateral (`host.painel`, só apps internos): o que está aberto na tela mudou; o painel abriu ou fechou |
| `aoMudarTema(fn)` / `aoRenovarToken(fn)` | Ouvintes; devolvem a função que cancela |
| `encerrar()` | Remove o listener de mensagens |

Erros chegam como `ErroFrame`, com `codigo` (`ERR_FRAME_TIMEOUT`, `ERR_FRAME_PARAMETRO`, `ERR_FRAME_FORA_DO_HOST`…).

## Modais

O iframe não desenha fora da própria caixa. Por isso, sozinho, o escuro de um modal da página fica só na área do app, e o menu do Botzetta continua claro. Chame `observarSobreposicoes()` uma vez, logo depois do `iniciarFrame`:

```ts
const botzetta = await iniciarFrame({ origensHost });
botzetta.observarSobreposicoes();
```

- O cliente conta os overlays de modal abertos, que são os elementos com o atributo `data-botzetta-sobreposicao` (`ATRIBUTO_SOBREPOSICAO`) e `data-state="open"`.
- Com o primeiro aberto, o host escurece a parte dele (`bg-black/80`). Quando o último fecha, o escuro sai.
- Ponha o atributo no overlay do seu modal: os componentes Radix (e shadcn/ui) já mantêm o `data-state`. Sem o atributo, use `avisarSobreposicao(ativa)`.
- Clique no escuro do host ou Esc nele dispara um `keydown` Escape no elemento com foco, que fecha os modais Radix. Para outro comportamento, passe `aoFechar`.
- Só vale na tela inteira; em extensões não faz nada.
- Se a página recarregar ou não responder em 3 s, o host limpa o escuro sozinho.

## Tema

`@botzetta/sdk-frame/tema.css` define as variáveis de cor do Botzetta (`--background`, `--primary`, `--border`…) para o tema claro (`:root`) e o escuro (`.dark`). O SDK põe e tira a classe `dark` no `<html>` conforme o tema do host. Com Tailwind v4, mapeie as variáveis num bloco `@theme inline` (ex.: `--color-primary: var(--primary)`).

## Origem do pacote

Cada versão a partir da 1.0.1 é publicada pelo GitHub Actions deste repositório com [provenance](https://docs.npmjs.com/generating-provenance-statements): a página do pacote no npm mostra o commit e o workflow que a geraram. Para conferir as assinaturas no seu projeto:

```bash
npm audit signatures
```

## Licença

[MIT](LICENSE) © Diampi
