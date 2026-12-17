"""Mapa coluna da planilha -> nome interno. Nomes EXATOS da origem (inclusive typos e espaço duplo)."""

COLUNAS = {
    "Post - Link": "link",
    "Post - Descrição": "descricao",
    "Projeto?": "projeto",
    "Prop 1 - Ident.": "proposta",
    "Prop 1 - link": "prop_link",
    "Prop 1 - Ementa": "ementa",
    "Prop 1 - Tema": "tema",
    "Rede Local Post": "rede_local",
    "Tipo de mídia": "midia",
    "Subtipo Classificação": "assunto",
    "Autor": "autor",
    "01 - Data": "data",
    "02 - Rede": "rede",
    "Mtrc - Alcance": "visualizacoes",  # apesar do nome, são visualizações
    "Mtrc - Compartilhar": "compartilhamentos",
    "Mtrc - Comentários": "comentarios",
    "Mtrc - Curtidas": "curtidas",
    "Stories  - Visitas ao perfil": "st_visitas",
    "Stories - Cliques no link": "st_cliques",
    "Stories - Respostas": "st_respostas",
    "Storires - Toques em figurinhas": "st_toques",
    "Colab": "colab",
    "Autor Colab": "autor_colab",
    "Tag Brandwatch": "tag",
}
# `Mtrc/Calc - Interações` e `(Corip)` ficam de fora de propósito: interações são recalculadas.

NOMES_REDE = {"rede x": "X", "youtube": "YouTube", "tiktok": "TikTok", "linkedin": "LinkedIn"}

# Índice de Desempenho (Repercussão Composta): pesos da planilha.
PESOS_INDICE = {"compartilhamentos": 0.0875, "comentarios": 0.125, "curtidas": 0.025, "visualizacoes": 0.0125}
