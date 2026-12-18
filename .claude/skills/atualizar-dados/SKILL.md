---
name: atualizar-dados
description: Atualiza os dados do painel a partir da planilha "Consolidado" (somente leitura) e confere o resultado.
model: haiku
---

1. `.\.venv\Scripts\python.exe main.py --sem-publicar` (ou `--do-cache` para reusar o CSV já baixado). Sem `--sem-publicar`
   o flow faz commit e push de `docs/dados/`: só publique se o usuário pedir.
2. Confira no log: linhas lidas, publicações, duplicadas removidas, avisos de coluna ausente.
3. `.\.venv\Scripts\python.exe -m pytest tests -q`
4. Informe `periodo` e `totais` de `docs/dados/manifest.json`. Não abra os arquivos anuais inteiros.
