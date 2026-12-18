---
"@botzetta/sdk-frame": minor
---

Modais da página escurecem a página inteira do host (diampi/botzetta-sdk#120).
- `observarSobreposicoes({ aoFechar? })`: observa os overlays com `data-botzetta-sobreposicao` e `data-state="open"`. O `@diampi/botzetta-ui` 0.2.0 já põe o atributo nos overlays. Na tela inteira, o host escurece o menu e o cabeçalho junto com o modal. Clicar no escuro do host ou apertar Esc nele fecha o modal do topo.
- `avisarSobreposicao(ativa)`, `aoFecharSobreposicao(fn)` e a constante `ATRIBUTO_SOBREPOSICAO`, para quem não usa o `botzetta-ui`.
- `suporta("sobreposicao")`: em host antigo, os métodos não fazem nada.

Nada muda no código existente.
