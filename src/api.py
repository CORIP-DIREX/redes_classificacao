"""API local (só 127.0.0.1): o Caddy encaminha /redes_classificacao/api/* para cá.

GET  /api/status    -> {estado: ocioso|atualizando|falhou, ultima_atualizacao, ultimo_erro}
POST /api/atualizar -> 202; dispara o flow (forçado) em segundo plano, se não houver execução em curso
                       e se a última execução manual tiver mais de INTERVALO_MANUAL_S segundos.
"""
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Callable

from src import config, estado

_lock = threading.Lock()
_thread: threading.Thread | None = None


def _rodando() -> bool:
    return (_thread is not None and _thread.is_alive()) or estado.em_execucao()


def solicitar(executar: Callable[[], object]) -> dict:
    """Dispara `executar` em thread, respeitando execução única e o intervalo mínimo."""
    global _thread
    with _lock:
        ultima = estado.ler().get("ultima_manual_ts", 0)
        iniciada = False
        if not _rodando() and time.time() - ultima >= config.INTERVALO_MANUAL_S:
            estado.atualizar(ultima_manual_ts=time.time())
            _thread = threading.Thread(target=_executar, args=(executar,), daemon=True, name="atualizacao-manual")
            _thread.start()
            iniciada = True
        return {**estado.resumo(iniciando=iniciada or _rodando()), "iniciada": iniciada}


def _executar(executar: Callable[[], object]) -> None:
    try:
        executar()
    except Exception as erro:  # o flow já registrou o erro em estado.json
        print(f"Atualização manual falhou: {erro}")


def _handler(executar: Callable[[], object]):
    class Handler(BaseHTTPRequestHandler):
        def _json(self, codigo: int, corpo: dict) -> None:
            dados = json.dumps(corpo, ensure_ascii=False).encode("utf-8")
            self.send_response(codigo)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(dados)))
            self.end_headers()
            self.wfile.write(dados)

        def do_GET(self):
            if self.path.split("?")[0] == "/api/status":
                self._json(200, estado.resumo(iniciando=_rodando()))
            else:
                self._json(404, {"erro": "não encontrado"})

        def do_POST(self):
            if self.path.split("?")[0] == "/api/atualizar":
                self._json(202, solicitar(executar))
            else:
                self._json(404, {"erro": "não encontrado"})

        def log_message(self, formato, *args):
            pass

    return Handler


def iniciar(executar: Callable[[], object], porta: int | None = None) -> ThreadingHTTPServer:
    """Sobe a API em thread (daemon), só em 127.0.0.1."""
    servidor = ThreadingHTTPServer(("127.0.0.1", porta if porta is not None else config.PORTA_API), _handler(executar))
    threading.Thread(target=servidor.serve_forever, daemon=True, name="api").start()
    return servidor
