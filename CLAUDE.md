# Painel "Redes Sociais · Classificação"

Réplica em HTML, para **uso interno**, das abas **Propostas** e **Teste - Painel Redes** do relatório Looker Studio
"Redes Sociais - Classificação (Simplificado)"
(<https://datastudio.google.com/reporting/771807ec-ef8c-4453-b8fb-ce4123b368f3>). Arquitetura e design system do
projeto irmão `..\dashboard_redes_sociais_test`; cartões de ranking inspirados em `..\camara_nas_redes_prefect`.

## Fluxo

`main.py` (Prefect): `src/coleta.py` (CSV da aba `Consolidado`, somente leitura) → `src/transformacao.py` →
`src/carga.py` (JSONs em `docs/dados/`) → `src/publicacao.py` (commit só de `docs/dados/`, `pull --rebase --autostash` e
`push` na branch atual). O front (`frontend/`, React + TypeScript + Vite) é compilado para `docs/` e commitado junto.
`docs/dados/` **é versionado** (o site publicado lê esses JSONs). **`python main.py` faz push de verdade**: ao testar,
use `--sem-publicar`.

## Comandos (PowerShell, na raiz do projeto)

```powershell
.\.venv\Scripts\python.exe main.py --sem-publicar             # lê a planilha e gera os dados (teste)
.\.venv\Scripts\python.exe main.py --sem-publicar --do-cache  # reprocessa o último CSV (sem Google nem git)
.\.venv\Scripts\python.exe main.py                              # gera os dados e publica (commit + push)
.\.venv\Scripts\python.exe main.py --agendar                    # todo dia às 11:30, publicando
.\.venv\Scripts\python.exe -m pytest tests -q
.\.venv\Scripts\python.exe -m http.server 8770 -d docs --bind 127.0.0.1
$env:Path = "C:\Users\P_924875\tools\node;$env:Path"; npm --prefix frontend ci      # uma vez
$env:Path = "C:\Users\P_924875\tools\node;$env:Path"; npm --prefix frontend run build
```

Credencial: `src/credentials.json`; sem ela, usa a do projeto irmão. Nunca versionar nem imprimir.

## Regras de negócio

- A palavra "alcance" não aparece na tela: `Mtrc - Alcance` é **Visualizações**.
- **Interações = curtidas + comentários + compartilhamentos.** Nunca usar `Mtrc/Calc - Interações` nem `(Corip)` da planilha.
- Repercussão (Corip) = visualizações + interações. Repercussão Composta (antes "Índice de Desempenho"): pesos em
  `config/colunas.py`, mesma fórmula da coluna da planilha. Big numbers sem variação percentual.
- Vazio é n/d (`null`), nunca zero (exceção: parcelas da Repercussão Composta, como na planilha).
- Deduplicação por link normalizado **e rede**; vence a linha mais completa. O relatório original soma linhas
  repetidas, então alguns números dele são maiores (ex.: o dobro em post duplicado).
- Linhas de conta (data no lugar do link, sem descrição) não são publicações.
- Aba Propostas e rankings usam só a **Prop 1**. Linhas com proposta "Múltiplos" são
  removidas na transformação (saem das duas abas).
- Collab: `Colab` = sim, ou tipo de mídia "- Colab", ou mais de um autor. Nomes de `Autor Colab` + `Autor`.
  Só há dado onde a planilha foi preenchida (ver o projeto `..\extrator_colabs`).
- Histórico completo; `DATA_INICIO_DADOS` (variável de ambiente) corta, se a equipe quiser.

## Modelo por etapa (economia de tokens)

| Etapa | Agente / skill | Modelo |
|---|---|---|
| Rodar pipeline, testes, build; atualizar dados | `executor-pipeline`, skill `atualizar-dados` | haiku |
| Mudar ETL | `etl-painel` | sonnet |
| Mudar tela; validar no navegador | `frontend-painel`, skill `validar-painel` | sonnet |
| Auditar cálculos (só quando um número for contestado) | `revisor-painel` | opus |

Não leia `docs/dados/*.json`, `cache/` nem `docs/assets/js/app.js` inteiros: consulte com um script curto.
Tarefa de uma ou duas edições se faz direto, sem subagente.

## Convenções

Python e comentários em português. Coluna nova: `config/colunas.py` → `src/transformacao.py` →
`frontend/src/types.ts`. Coluna obrigatória ausente derruba a coleta. Depois de mudar o front, rode o build.
