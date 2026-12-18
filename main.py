"""Flow do painel Redes Sociais - Classificação.

python main.py                          # lê a planilha e gera docs/dados/; publica no git só com PUBLICAR_GIT=1
python main.py --sem-publicar           # nunca faz git (use ao testar)
python main.py --do-cache --sem-publicar  # reprocessa o último CSV baixado, sem Google nem git
python main.py --forcar                 # baixa mesmo que a planilha não tenha mudado
python main.py --agendar                # fica ativo: a cada 15 min só atualiza se a planilha mudou + API em 127.0.0.1
"""
import argparse

from prefect import flow

from src import config, estado
from src.carga import carregar
from src.coleta import coletar, data_modificacao
from src.publicacao import publicar_dados_git
from src.transformacao import transformar


@flow(name="Atualizar painel de classificação", log_prints=True)
def atualizar_painel(publicar: bool | None = None, do_cache: bool = False, forcar: bool = False):
    """Só sobrescreve docs/dados/ se coleta, validação e transformação passarem."""
    publicar = config.PUBLICAR_GIT if publicar is None else publicar
    if not estado.adquirir_trava():
        print("Já há uma atualização em andamento; nada a fazer.")
        return None
    try:
        modificado = None
        if not do_cache:
            try:
                modificado = data_modificacao()
            except Exception:
                if not forcar:
                    raise
            if not forcar and modificado == estado.ler().get("modificado_em"):
                estado.atualizar(ultima_verificacao=estado.agora())
                print("sem mudanças")
                return None
        manifest = carregar(transformar(coletar(do_cache)))
        if publicar:
            publicar_dados_git()
        estado.atualizar(ultima_atualizacao=estado.agora(), ultima_verificacao=estado.agora(),
                         ultimo_erro=None, **({"modificado_em": modificado} if modificado else {}))
        print("atualizado")
        return manifest
    except Exception as erro:
        estado.atualizar(ultimo_erro=f"{estado.agora()}: {erro}")
        print(f"Falha na atualização; docs/dados mantido: {erro}")
        raise
    finally:
        estado.liberar_trava()


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--do-cache", action="store_true", help="usa cache/consolidado.csv, sem acessar o Google")
    ap.add_argument("--sem-publicar", action="store_true", help="não faz commit nem push, mesmo com PUBLICAR_GIT=1")
    ap.add_argument("--forcar", action="store_true", help="atualiza mesmo sem mudança na planilha")
    ap.add_argument("--agendar", action="store_true", help="agenda a cada 15 min e sobe a API local")
    ap.add_argument("--sem-api", action="store_true", help="com --agendar: não sobe a API local")
    args = ap.parse_args()
    if args.agendar:
        from prefect.schedules import Cron

        from src import api

        if not args.sem_api:
            api.iniciar(lambda: atualizar_painel(forcar=True))
            print(f"API em http://127.0.0.1:{config.PORTA_API}/api/status")
        atualizar_painel.serve(name="a-cada-15-min", schedule=Cron("*/15 * * * *", timezone="America/Sao_Paulo"),
                               limit=1)
    else:
        atualizar_painel(publicar=False if args.sem_publicar else None, do_cache=args.do_cache,
                         forcar=args.forcar or args.do_cache)
