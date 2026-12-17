"""Planilha, caminhos e corte de datas."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SPREADSHEET_ID = os.getenv("SPREADSHEET_ID", "1nucAY1rCnKG-lYPMhxRFJQm7U4GV4JrtFntameyFepE")
GID_CONSOLIDADO = os.getenv("GID_CONSOLIDADO", "1568822592")  # aba "Consolidado"
URL_EXPORTACAO = "https://docs.google.com/spreadsheets/d/{id}/export"

# Conta de serviço: a local, ou a do projeto irmão (evita duplicar o segredo). Nunca versionar.
_LOCAL = BASE_DIR / "src" / "credentials.json"
_IRMAO = BASE_DIR.parent / "dashboard_redes_sociais_test" / "src" / "credentials.json"
CAMINHO_CREDENCIAIS = Path(os.getenv("CAMINHO_CREDENCIAIS", _LOCAL if _LOCAL.exists() else _IRMAO))

ARQUIVO_CACHE = BASE_DIR / "cache" / "consolidado.csv"
PASTA_DADOS = BASE_DIR / "docs" / "dados"

# Vazio = todo o histórico, como no relatório original. Ex.: "2025-06-01" corta o que for anterior.
DATA_INICIO_DADOS = os.getenv("DATA_INICIO_DADOS", "")
