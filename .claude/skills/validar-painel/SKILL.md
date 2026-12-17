---
name: validar-painel
description: Build do front e verificação das duas abas no navegador (filtros, rankings por rede, exportação CSV e XLSM).
model: sonnet
---

1. `$env:Path = "C:\Users\P_924875\tools\node;$env:Path"; cd frontend; npm run build`
2. Suba o servidor `painel` (.claude/launch.json) e abra http://127.0.0.1:8770.
3. Aba Propostas: big numbers, cartões, tabela e rankings (Instagram selecionado ao abrir; troque de rede).
4. Aba Painel Redes: filtros, coluna Colaboradores, exportações CSV e XLSM.
5. Console sem erros. A palavra "Alcance" não pode aparecer na tela.
