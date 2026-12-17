from src.transformacao import chave_link, colaboradores, data_iso, numero, transformar


def linha(**kw):
    base = dict.fromkeys(
        "link descricao projeto proposta prop_link ementa tema rede_local midia assunto autor data rede "
        "visualizacoes compartilhamentos comentarios curtidas st_visitas st_cliques st_respostas st_toques "
        "colab autor_colab tag".split(), "")
    return {**base, "data": "1 de março de 2026", "rede": "Rede X", "link": "https://x.com/a/1", **kw}


def test_conversoes():
    assert numero("2.800.000") == 2800000
    assert numero("13,59") == 13.59
    assert numero("") is None
    assert numero("0") == 0
    assert data_iso("11 de dezembro de 2024") == "2024-12-11"
    assert data_iso("31 de fevereiro de 2024") is None
    assert chave_link("https://www.twitter.com/a/1?s=2") == chave_link("https://x.com/a/1/")


def test_collab():
    assert colaboradores("sim", "Vídeo", "", "TV Câmara") == (True, "TV Câmara")
    assert colaboradores("não", "Vídeo", "", "Câmara dos Deputados") == (False, "")
    assert colaboradores("", "Vídeo - Colab", "Câmara, Plenarinho", "") == (True, "Câmara, Plenarinho")


def test_duplicada_vence_a_mais_completa_e_conta_fica_de_fora():
    dados = transformar.fn([
        linha(curtidas="5", comentarios="1"),
        linha(link="https://twitter.com/a/1"),
        linha(link="30/06/2026"),
    ], inicio="")
    assert [p["curtidas"] for p in dados["posts"]] == [5]
    assert dados["posts"][0]["rede"] == "X"
    assert dados["relatorio"] == {"duplicadas": 1, "linhas_de_conta": 1, "sem_data": 0, "multiplos": 0}


def test_proposta_multiplos_fica_de_fora():
    dados = transformar.fn([linha(proposta="Múltiplos"), linha(link="https://x.com/a/2", proposta="PL 1/2026")], inicio="")
    assert [p["proposta"] for p in dados["posts"]] == ["PL 1/2026"]
    assert list(dados["propostas"]) == ["PL 1/2026"]
    assert dados["relatorio"]["multiplos"] == 1
