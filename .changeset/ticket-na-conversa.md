---
"@botzetta/sdk": patch
---

Documentação dos tipos: `mensagem.recebida` e `mensagem.enviada` não trazem mais `ticketId`, então leia esses eventos com `contextoMensagemConversa`; `interna` é sempre `false`; o `ticketId` de `midias.listar` só vem quando a consulta filtra por ele (API 1.52). Nenhum tipo mudou.
