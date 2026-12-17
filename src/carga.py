"""Grava os JSONs que o front consome (um arquivo colunar por ano)."""
import json
from datetime import datetime
from pathlib import Path

from prefect import task

from config.colunas import PESOS_INDICE
from src import config


def _gravar(caminho: Path, obj) -> None:
    tmp = caminho.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False), encoding="utf-8")
    tmp.replace(caminho)


@task(name="Gravar JSONs", log_prints=True)
def carregar(dados: dict, pasta: Path | None = None) -> dict:
    pasta = pasta or config.PASTA_DADOS
    pasta.mkdir(parents=True, exist_ok=True)
    posts = dados["posts"]
    colunas = list(posts[0])
    anos: dict[str, list] = {}
    for p in posts:
        anos.setdefault(p["data"][:4], []).append([p[c] for c in colunas])
    for ano, linhas in anos.items():
        _gravar(pasta / f"publicacoes-{ano}.json", {"colunas": colunas, "linhas": linhas})
    _gravar(pasta / "propostas.json", dados["propostas"])
    manifest = {
        "gerado_em": datetime.now().astimezone().isoformat(timespec="seconds"),
        "periodo": {"inicio": posts[-1]["data"], "fim": posts[0]["data"]},
        "totais": {"publicacoes": len(posts), "propostas": len(dados["propostas"])},
        "particoes": [f"publicacoes-{a}.json" for a in sorted(anos)],
        "pesos_indice": PESOS_INDICE,
        "relatorio": dados["relatorio"],
    }
    _gravar(pasta / "manifest.json", manifest)  # por último: só aponta para o que já existe
    for antigo in pasta.glob("publicacoes-*.json"):
        if antigo.name not in manifest["particoes"]:
            antigo.unlink()
    print(f"Gravado em {pasta}: {manifest['totais']} | {manifest['periodo']}")
    return manifest
