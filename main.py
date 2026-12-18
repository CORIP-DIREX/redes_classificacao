"""Flow do painel Redes Sociais - Classificação.

python main.py                          # lê a planilha, gera docs/dados/ e publica (commit + push)
python main.py --sem-publicar           # só gera os dados, sem git (use ao testar)
python main.py --sem-publicar --do-cache  # reprocessa o último CSV baixado, sem Google nem git
python main.py --agendar                # roda todo dia às 11:30 (horário de Brasília) e publica
"""
import argparse

from prefect import flow

from src.carga import carregar
from src.coleta import coletar
from src.publicacao import publicar_dados_git
from src.transformacao import transformar


@flow(name="Atualizar painel de classificação", log_prints=True)
def atualizar_painel(publicar: bool = True, do_cache: bool = False):
    manifest = carregar(transformar(coletar(do_cache)))
    if publicar:
        publicar_dados_git()
    return manifest


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--do-cache", action="store_true", help="usa cache/consolidado.csv, sem acessar o Google")
    ap.add_argument("--sem-publicar", action="store_true", help="não faz commit nem push")
    ap.add_argument("--agendar", action="store_true", help="fica em execução e atualiza todo dia às 11:30")
    args = ap.parse_args()
    if args.agendar:
        from prefect.schedules import Cron

        atualizar_painel.serve(name="diario", schedule=Cron("30 11 * * *", timezone="America/Sao_Paulo"))
    else:
        atualizar_painel(publicar=not args.sem_publicar, do_cache=args.do_cache)
