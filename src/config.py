"""Planilha, caminhos e corte de datas."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

SPREADSHEET_ID = os.getenv("SPREADSHEET_ID", "1nucAY1rCnKG-lYPMhxRFJQm7U4GV4JrtFntameyFepE")
GID_CONSOLIDADO = os.getenv("GID_CONSOLIDADO", "1568822592")  # aba "Consolidado"
URL_EXPORTACAO = "https://docs.google.com/spreadsheets/d/{id}/export"
URL_METADADOS = "https://www.googleapis.com/drive/v3/files/{id}"

# Conta de serviço: a local, ou a do projeto irmão (evita duplicar o segredo). Nunca versionar.
_LOCAL = BASE_DIR / "src" / "credentials.json"
_IRMAO = BASE_DIR.parent / "dashboard_redes_sociais_test" / "src" / "credentials.json"
CAMINHO_CREDENCIAIS = Path(os.getenv("CAMINHO_CREDENCIAIS", _LOCAL if _LOCAL.exists() else _IRMAO))

ARQUIVO_CACHE = BASE_DIR / "cache" / "consolidado.csv"
PASTA_DADOS = BASE_DIR / "docs" / "dados"

# Vazio = todo o histórico, como no relatório original. Ex.: "2025-06-01" corta o que for anterior.
DATA_INICIO_DADOS = os.getenv("DATA_INICIO_DADOS", "")

# Publicação via git é opcional: no servidor (Caddy) o padrão é NÃO publicar; no PC use PUBLICAR_GIT=1.
PUBLICAR_GIT = os.getenv("PUBLICAR_GIT", "0").strip().lower() in ("1", "true", "sim")

# Validação antes de gravar: acima dessa fração de linhas sem data/rede legível, nada é sobrescrito.
LIMITE_SEM_DATA = float(os.getenv("LIMITE_SEM_DATA", "0.05"))

# Estado da atualização incremental e API local (só 127.0.0.1; o Caddy faz o proxy de /redes_classificacao/api/*).
ARQUIVO_ESTADO = BASE_DIR / "cache" / "estado.json"
ARQUIVO_TRAVA = BASE_DIR / "cache" / "atualizando.lock"
INTERVALO_MANUAL_S = int(os.getenv("INTERVALO_MANUAL_S", "120"))
PORTA_API = int(os.getenv("PORTA_API", "8095"))
