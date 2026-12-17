"""Flow do painel Redes Sociais - Classificação.

python main.py              # lê a planilha e gera docs/dados/
python main.py --do-cache   # reprocessa o último CSV baixado
python main.py --agendar    # roda todo dia às 11:30 (horário de Brasília)
"""
import argparse

from prefect import flow

from src.carga import carregar
from src.coleta import coletar
from src.transformacao import transformar


@flow(name="Atualizar painel de classificação", log_prints=True)
def atualizar_painel(do_cache: bool = False):
    return carregar(transformar(coletar(do_cache)))


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--do-cache", action="store_true", help="usa cache/consolidado.csv, sem acessar o Google")
    ap.add_argument("--agendar", action="store_true", help="fica em execução e atualiza todo dia às 11:30")
    args = ap.parse_args()
    if args.agendar:
        from prefect.schedules import Cron

        atualizar_painel.serve(name="diario", schedule=Cron("30 11 * * *", timezone="America/Sao_Paulo"))
    else:
        atualizar_painel(do_cache=args.do_cache)
