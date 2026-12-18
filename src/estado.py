"""Estado da atualização (cache/estado.json) e trava de execução única entre processos."""
import json
import os
import time
from datetime import datetime

from src import config

TRAVA_VENCE_S = 30 * 60  # trava esquecida (processo morto) deixa de valer depois disso


def agora() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def ler() -> dict:
    try:
        return json.loads(config.ARQUIVO_ESTADO.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def atualizar(**campos) -> dict:
    estado = {**ler(), **campos}
    config.ARQUIVO_ESTADO.parent.mkdir(exist_ok=True)
    tmp = config.ARQUIVO_ESTADO.with_suffix(".tmp")
    tmp.write_text(json.dumps(estado, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(config.ARQUIVO_ESTADO)
    return estado


def _pid_vivo(pid: int) -> bool:
    if os.name == "nt":  # os.kill(pid, 0) mataria o processo no Windows
        import ctypes

        k32 = ctypes.windll.kernel32
        h = k32.OpenProcess(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
        if not h:
            return False
        codigo = ctypes.c_ulong()
        k32.GetExitCodeProcess(h, ctypes.byref(codigo))
        k32.CloseHandle(h)
        return codigo.value == 259  # STILL_ACTIVE
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def em_execucao() -> bool:
    """Trava vale se é recente e o processo que a criou ainda existe (processo morto libera na hora)."""
    try:
        if time.time() - config.ARQUIVO_TRAVA.stat().st_mtime >= TRAVA_VENCE_S:
            return False
        texto = config.ARQUIVO_TRAVA.read_text().strip()
    except OSError:
        return False
    return not texto.isdigit() or _pid_vivo(int(texto))


def adquirir_trava() -> bool:
    config.ARQUIVO_TRAVA.parent.mkdir(exist_ok=True)
    if config.ARQUIVO_TRAVA.exists() and not em_execucao():
        config.ARQUIVO_TRAVA.unlink(missing_ok=True)  # trava vencida
    try:
        fd = os.open(config.ARQUIVO_TRAVA, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        os.write(fd, str(os.getpid()).encode())
        os.close(fd)
        return True
    except FileExistsError:
        return False


def liberar_trava() -> None:
    config.ARQUIVO_TRAVA.unlink(missing_ok=True)


def resumo(iniciando: bool = False) -> dict:
    """Corpo de GET /api/status."""
    e = ler()
    if iniciando or em_execucao():
        situacao = "atualizando"
    else:
        situacao = "falhou" if e.get("ultimo_erro") else "ocioso"
    return {"estado": situacao, "ultima_atualizacao": e.get("ultima_atualizacao"), "ultimo_erro": e.get("ultimo_erro")}
