"""Coleta: baixa a aba `Consolidado` como CSV (somente leitura) e guarda em cache/."""
import csv
import io

from prefect import task

from config.colunas import COLUNAS
from src import config


class ErroColeta(RuntimeError):
    """Falha de coleta com mensagem pronta para o usuário."""


def _sessao():
    from google.auth.transport.requests import AuthorizedSession
    from google.oauth2.service_account import Credentials

    if not config.CAMINHO_CREDENCIAIS.exists():
        raise ErroColeta(f"Credenciais não encontradas em {config.CAMINHO_CREDENCIAIS}.")
    credenciais = Credentials.from_service_account_file(
        str(config.CAMINHO_CREDENCIAIS), scopes=["https://www.googleapis.com/auth/drive.readonly"]
    )
    return AuthorizedSession(credenciais)


def data_modificacao() -> str:
    """Data da última edição da planilha (Drive files.get, só `modifiedTime`; escopo somente leitura)."""
    with _sessao() as sessao:
        r = sessao.get(config.URL_METADADOS.format(id=config.SPREADSHEET_ID),
                       params={"fields": "modifiedTime", "supportsAllDrives": "true"}, timeout=(20, 60))
    r.raise_for_status()
    return r.json()["modifiedTime"]


def _baixar() -> bytes:
    with _sessao() as sessao:
        resposta = sessao.get(
            config.URL_EXPORTACAO.format(id=config.SPREADSHEET_ID),
            params={"format": "csv", "gid": config.GID_CONSOLIDADO},
            timeout=(20, 180),
        )
    resposta.raise_for_status()
    if not resposta.headers.get("content-type", "").startswith("text/csv"):
        raise ErroColeta("A exportação não devolveu CSV; confira o compartilhamento da planilha.")
    return resposta.content


def _ler_csv(conteudo: bytes) -> list[dict]:
    """CSV -> linhas só com as colunas do mapa. Falha se alguma sumiu (planilha mudou)."""
    linhas = csv.reader(io.StringIO(conteudo.decode("utf-8-sig"), newline=""), strict=True)
    cabecalho = [c.strip() for c in next(linhas)]
    faltando = [c for c in COLUNAS if c not in cabecalho]
    if faltando:
        raise ErroColeta(f"Colunas ausentes na planilha: {faltando}. Ajuste config/colunas.py.")
    posicao = {nome: cabecalho.index(origem) for origem, nome in COLUNAS.items()}
    saida = []
    for numero, linha in enumerate(linhas, start=2):
        if len(linha) != len(cabecalho):
            raise ErroColeta(f"CSV incompleto na linha {numero}.")
        saida.append({nome: linha[i].strip() for nome, i in posicao.items()})
    return saida


@task(name="Coletar aba Consolidado", log_prints=True, retries=3, retry_delay_seconds=60)
def coletar(do_cache: bool = False) -> list[dict]:
    if do_cache and config.ARQUIVO_CACHE.exists():
        conteudo = config.ARQUIVO_CACHE.read_bytes()
    else:
        conteudo = _baixar()
    linhas = _ler_csv(conteudo)
    if not do_cache:  # só grava o cache depois de o CSV ter sido validado
        config.ARQUIVO_CACHE.parent.mkdir(exist_ok=True)
        config.ARQUIVO_CACHE.write_bytes(conteudo)
    print(f"Linhas lidas: {len(linhas)}")
    return linhas
