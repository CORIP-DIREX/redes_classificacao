"""Limpeza: tipos, datas, deduplicação, collab e propostas. Célula vazia vira None, nunca 0."""
import re
from datetime import date

from prefect import task

from config.colunas import NOMES_REDE
from src import config

MESES = {m: i for i, m in enumerate(
    "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(), 1)}
NUMERICAS = ("visualizacoes", "compartilhamentos", "comentarios", "curtidas",
             "st_visitas", "st_cliques", "st_respostas", "st_toques")
_RE_EXTENSO = re.compile(r"^(\d{1,2}) de ([a-zç]+) de (\d{4})$", re.IGNORECASE)
_RE_MILHAR = re.compile(r"^-?\d{1,3}(\.\d{3})+$")
_RE_LINK_DATA = re.compile(r"^\d{1,2}/\d{1,2}/\d{4}$")
# publicações marcadas com este valor na proposta ficam fora do painel (pedido da equipe)
PROPOSTAS_EXCLUIDAS = {"múltiplos", "multiplos"}


def numero(texto: str) -> int | float | None:
    s = texto.replace("\xa0", "").replace(" ", "")
    if "," in s:
        s = s.replace(".", "").replace(",", ".")
    elif _RE_MILHAR.match(s):
        s = s.replace(".", "")
    try:
        n = float(s)
    except ValueError:
        return None
    if n != n or n in (float("inf"), float("-inf")):
        return None
    return int(n) if n.is_integer() else n


def data_iso(texto: str) -> str | None:
    m = _RE_EXTENSO.match(texto)
    if not m or m.group(2).lower() not in MESES:
        return None
    try:
        return date(int(m.group(3)), MESES[m.group(2).lower()], int(m.group(1))).isoformat()
    except ValueError:
        return None


def chave_link(link: str) -> str:
    s = re.sub(r"^https?://(www\.)?", "", link.strip().lower())
    s = re.sub(r"^(mobile\.)?twitter\.com/", "x.com/", s)
    s = re.sub(r"&.*$", "", s) if "watch?v=" in s else re.sub(r"[?#].*$", "", s)
    return s.rstrip("/")


def colaboradores(colab: str, midia: str, autor: str, autor_colab: str) -> tuple[bool, str]:
    """É collab se `Colab` = sim, se o tipo de mídia diz "- Colab" ou se há mais de um autor.
    Os nomes juntam `Autor Colab` e `Autor`, sem repetir."""
    nomes: list[str] = []
    for campo in (autor_colab, autor):
        for nome in campo.split(","):
            nome = nome.strip()
            if nome and nome not in nomes:
                nomes.append(nome)
    eh_collab = colab.lower() == "sim" or midia.lower().endswith("colab") or len(nomes) > 1
    return eh_collab, ", ".join(nomes) if eh_collab else ""


def _registro(linha: dict, iso: str) -> dict:
    rede = linha["rede"]
    eh_collab, nomes = colaboradores(linha["colab"], linha["midia"], linha["autor"], linha["autor_colab"])
    return {
        "data": iso,
        "rede": NOMES_REDE.get(rede.lower(), rede),
        "rede_local": linha["rede_local"] or None,
        "assunto": linha["assunto"] or None,
        "midia": re.sub(r"\s*-\s*colab$", "", linha["midia"], flags=re.IGNORECASE).replace("Estática", "estática") or None,
        "projeto": linha["projeto"] or None,
        "tag": linha["tag"].lower() == "sim",
        "autor": linha["autor"] or None,
        "descricao": linha["descricao"] or None,
        "link": linha["link"],
        **{c: numero(linha[c]) for c in NUMERICAS},
        "collab": eh_collab,
        "colaboradores": nomes or None,
        "proposta": linha["proposta"] or None,
    }


@task(name="Transformar", log_prints=True)
def transformar(linhas: list[dict], inicio: str | None = None) -> dict:
    inicio = config.DATA_INICIO_DADOS if inicio is None else inicio
    posts: dict[tuple, tuple[int, dict]] = {}
    propostas: dict[str, dict] = {}
    sem_data = contas = duplicadas = multiplos = 0
    for linha in linhas:
        # linhas de conta (seguidores) trazem uma data no lugar do link e nenhuma descrição
        if not linha["link"] or (_RE_LINK_DATA.match(linha["link"]) and not linha["descricao"]):
            contas += 1
            continue
        if linha["proposta"].strip().lower() in PROPOSTAS_EXCLUIDAS:
            multiplos += 1
            continue
        iso = data_iso(linha["data"])
        if not iso or not linha["rede"]:
            sem_data += 1
            continue
        if inicio and iso < inicio:
            continue
        reg = _registro(linha, iso)
        chave = (chave_link(reg["link"]), reg["rede"])
        pontos = sum(reg[c] is not None for c in NUMERICAS)
        if chave in posts:
            duplicadas += 1
            if pontos < posts[chave][0]:  # vence a mais completa; empate: a mais recente
                continue
        posts[chave] = (pontos, reg)
        if reg["proposta"]:
            p = propostas.setdefault(reg["proposta"], {"ementa": None, "tema": None, "link": None})
            if linha["ementa"]:
                p["ementa"] = linha["ementa"]
            if linha["tema"] and not linha["tema"].startswith("Cadastrar"):
                p["tema"] = linha["tema"]
            if linha["prop_link"].startswith("http"):
                p["link"] = linha["prop_link"]
    lidas = len(linhas) - contas - multiplos  # linhas que deveriam ser publicações
    if lidas and sem_data / lidas > config.LIMITE_SEM_DATA:
        raise ValueError(f"{sem_data} de {lidas} linhas sem data/rede legível (limite {config.LIMITE_SEM_DATA:.0%}); "
                         "a planilha mudou? Os dados publicados foram mantidos.")
    registros = sorted((r for _, r in posts.values()), key=lambda r: r["data"], reverse=True)
    if not registros:
        raise ValueError("Nenhuma publicação válida: a coluna de data ou de link mudou?")
    print(f"Publicações: {len(registros)} | duplicadas removidas: {duplicadas} | "
          f"linhas de conta: {contas} | sem data/rede: {sem_data} | proposta \"Múltiplos\": {multiplos}")
    return {"posts": registros, "propostas": propostas,
            "relatorio": {"duplicadas": duplicadas, "linhas_de_conta": contas, "sem_data": sem_data,
                          "multiplos": multiplos}}
