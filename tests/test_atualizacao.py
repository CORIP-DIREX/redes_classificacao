"""Atualização incremental: estado, validação, publicação opcional e API local."""
import json
import time
import urllib.request

import pytest

import main
from src import api, config, estado
from tests.test_regras import linha
from src.transformacao import transformar


@pytest.fixture
def ambiente(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "ARQUIVO_ESTADO", tmp_path / "estado.json")
    monkeypatch.setattr(config, "ARQUIVO_TRAVA", tmp_path / "trava.lock")
    monkeypatch.setattr(config, "PASTA_DADOS", tmp_path / "dados")
    monkeypatch.setattr(config, "ARQUIVO_CACHE", tmp_path / "consolidado.csv")
    monkeypatch.setattr(api, "_thread", None)
    monkeypatch.setattr(main, "carregar", main.carregar.fn)      # tarefas sem servidor temporário do Prefect
    monkeypatch.setattr(main, "transformar", main.transformar.fn)
    return tmp_path


def _fluxo(monkeypatch, linhas, modificado="2026-01-01T00:00:00Z"):
    chamadas = {"coleta": 0, "git": 0}

    def coletar(do_cache=False):
        chamadas["coleta"] += 1
        return linhas

    monkeypatch.setattr(main, "data_modificacao", lambda: modificado)
    monkeypatch.setattr(main, "coletar", coletar)
    monkeypatch.setattr(main, "publicar_dados_git", lambda: chamadas.__setitem__("git", chamadas["git"] + 1))
    return chamadas


def test_pula_sem_mudanca_e_atualiza_quando_muda(ambiente, monkeypatch, capsys):
    chamadas = _fluxo(monkeypatch, [linha(curtidas="1")])
    assert main.atualizar_painel.fn(publicar=False)["totais"]["publicacoes"] == 1
    assert estado.ler()["modificado_em"] == "2026-01-01T00:00:00Z"
    assert main.atualizar_painel.fn(publicar=False) is None          # mesma data de edição
    assert "sem mudanças" in capsys.readouterr().out and chamadas["coleta"] == 1
    monkeypatch.setattr(main, "data_modificacao", lambda: "2026-01-02T00:00:00Z")
    assert main.atualizar_painel.fn(publicar=False) is not None
    assert chamadas["coleta"] == 2
    assert main.atualizar_painel.fn(publicar=False, forcar=True) is not None  # forçar ignora a data


def test_publicar_git_so_com_flag(ambiente, monkeypatch):
    chamadas = _fluxo(monkeypatch, [linha()])
    monkeypatch.setattr(config, "PUBLICAR_GIT", False)
    main.atualizar_painel.fn(forcar=True)
    assert chamadas["git"] == 0
    monkeypatch.setattr(config, "PUBLICAR_GIT", True)
    main.atualizar_painel.fn(forcar=True)
    assert chamadas["git"] == 1
    main.atualizar_painel.fn(publicar=False, forcar=True)           # --sem-publicar vence a flag
    assert chamadas["git"] == 1


def test_validacao_mantem_dados_anteriores(ambiente, monkeypatch):
    chamadas = _fluxo(monkeypatch, [linha(curtidas="1")])
    main.atualizar_painel.fn(publicar=False)
    antes = {p.name: p.read_bytes() for p in config.PASTA_DADOS.iterdir()}
    ruins = [linha(link=f"https://x.com/a/{i}", data="data ruim") for i in range(5)] + [linha()]
    _fluxo(monkeypatch, ruins, modificado="2026-02-01T00:00:00Z")
    with pytest.raises(ValueError, match="sem data"):
        main.atualizar_painel.fn(publicar=False)
    assert {p.name: p.read_bytes() for p in config.PASTA_DADOS.iterdir()} == antes
    e = estado.ler()
    assert "sem data" in e["ultimo_erro"] and e["modificado_em"] == "2026-01-01T00:00:00Z"
    assert not config.ARQUIVO_TRAVA.exists()
    assert estado.resumo()["estado"] == "falhou"


def test_metrica_vazia_nao_bloqueia():
    dados = transformar.fn([linha(), linha(link="https://x.com/a/2", curtidas="3")], inicio="")
    assert {p["curtidas"] for p in dados["posts"]} == {None, 3}


def test_trava_unica_e_vencimento(ambiente):
    assert estado.adquirir_trava() and not estado.adquirir_trava()
    velho = time.time() - estado.TRAVA_VENCE_S - 5
    import os
    os.utime(config.ARQUIVO_TRAVA, (velho, velho))
    assert estado.adquirir_trava()


def test_trava_de_processo_morto_e_liberada(ambiente):
    config.ARQUIVO_TRAVA.write_text("999999")           # pid inexistente
    assert not estado.em_execucao() and estado.adquirir_trava()
    assert estado.em_execucao()                         # agora é o pid deste processo


def test_api_status_e_atualizar(ambiente, monkeypatch):
    rodou = []
    servidor = api.iniciar(lambda: rodou.append(1), porta=0)
    base = f"http://127.0.0.1:{servidor.server_address[1]}"
    try:
        def chamar(caminho, metodo="GET"):
            r = urllib.request.urlopen(urllib.request.Request(base + caminho, method=metodo), timeout=5)
            return r.status, json.loads(r.read())

        assert chamar("/api/status") == (200, {"estado": "ocioso", "ultima_atualizacao": None, "ultimo_erro": None})
        codigo, corpo = chamar("/api/atualizar", "POST")
        assert codigo == 202 and corpo["iniciada"] is True
        api._thread.join(5)
        assert rodou == [1]
        codigo, corpo = chamar("/api/atualizar", "POST")           # dentro do intervalo mínimo
        assert codigo == 202 and corpo["iniciada"] is False and rodou == [1]
        with pytest.raises(urllib.error.HTTPError):
            chamar("/api/outra")
    finally:
        servidor.shutdown()
