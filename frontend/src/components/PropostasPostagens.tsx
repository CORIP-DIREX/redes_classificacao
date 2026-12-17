import { useEffect, useMemo, useState } from 'react';
import { ordenarRedes } from '../data/redes';
import { fmtDate, fmtInt } from '../domain/format';
import { interacoes, titulo, urlDe, type Grupo } from '../domain/metrics';
import type { Post } from '../types';
import type { Cell, Table } from '../utils/export';
import { Empty, Exportar, Logo, useRolagem } from './ui';

const VISIVEIS = 3;
const MAXIMO = 100; // por proposta, na tela; a exportação leva todas
const maiores = (posts: Post[]) => [...posts].sort((a, b) => (interacoes(b) ?? -1) - (interacoes(a) ?? -1));

/** Um bloco por proposta: a linha-resumo com os totais e, abaixo, as publicações nas mesmas colunas. */
function Bloco({ g, pos, fixo, aberto, alternar }: { g: Grupo; pos: number; fixo: boolean; aberto: boolean; alternar: () => void }) {
  const ordenados = useMemo(() => maiores(g.posts), [g]);
  const redes = ordenarRedes([...new Set(g.posts.map((p) => p.rede))]);
  const resto = Math.min(ordenados.length, MAXIMO) - VISIVEIS;
  return (
    <tbody className="grupo" data-id={g.id}>
      <tr className={`g-head${fixo ? ' fixo' : ''}`}>
        <td>
          <div className="g-titulo">
            <span className="rank-badge">{pos}º</span>
            {g.info.link ? <a href={g.info.link} target="_blank" rel="noopener noreferrer">{g.id}</a> : <b>{g.id}</b>}
            <span className="pill etapa">{g.info.tema ?? 'Sem tema'}</span>
          </div>
          <p className="g-ementa" title={g.info.ementa ?? undefined}>{g.info.ementa ?? 'Sem ementa na planilha.'}</p>
        </td>
        <td><div className="g-redes">{redes.map((r) => <span key={r} title={r}><Logo rede={r} />{g.posts.reduce((n, p) => n + (p.rede === r ? 1 : 0), 0)}</span>)}</div></td>
        <td className="num">{fmtInt(g.visualizacoes)}</td>
        <td className="num">{fmtInt(g.comentarios)}</td>
        <td className="num">{fmtInt(g.interacoes)}</td>
      </tr>
      {ordenados.slice(0, aberto ? MAXIMO : VISIVEIS).map((p) => (
        <tr className="g-post" key={`${p.rede}|${p.link}`}>
          <td>
            <span className="g-linha">
              <Logo rede={p.rede} />
              {urlDe(p) ? <a href={p.link} target="_blank" rel="noopener noreferrer" title={titulo(p)}>{titulo(p)}</a> : <span title={titulo(p)}>{titulo(p)}</span>}
            </span>
          </td>
          <td className="muted nowrap-t">{fmtDate(p.data)} · {p.rede_local ?? p.midia ?? '—'}</td>
          <td className="num">{fmtInt(p.visualizacoes)}</td>
          <td className="num">{fmtInt(p.comentarios)}</td>
          <td className="num">{fmtInt(interacoes(p))}</td>
        </tr>
      ))}
      {resto > 0 && (
        <tr className="g-mais"><td colSpan={5}>
          <button type="button" aria-expanded={aberto} onClick={alternar}>
            {aberto ? '▴ Recolher' : `▾ Ver mais ${resto} ${resto === 1 ? 'publicação' : 'publicações'}`}
          </button>
          {aberto && ordenados.length > MAXIMO && <span className="small muted"> Exibindo as {MAXIMO} maiores de {fmtInt(ordenados.length)}; a exportação inclui todas.</span>}
        </td></tr>
      )}
    </tbody>
  );
}

const CABECALHO = ['Posição', 'Proposta', 'Tema', 'Ementa', 'Rede', 'Data', 'Rede Local Post', 'Postagem', 'Link', 'Visualizações', 'Comentários', 'Interações'];

/** Propostas com maior interação e suas publicações. `grupos` já vem ordenado. */
export function PropostasPostagens({ grupos, nome }: { grupos: Grupo[]; nome: string }) {
  const { n, ref, onScroll } = useRolagem(grupos.length, 15, grupos);
  const [fixa, setFixa] = useState<string | null>(null);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  /** o "Recolher" da própria lista está na tela: o flutuante sai para não repetir */
  const [nativoVisivel, setNativoVisivel] = useState(false);
  /** proposta expandida cujo resumo já saiu por cima, mas ainda tem publicações na tela */
  const rolar = () => {
    onScroll();
    const caixa = ref.current, topo = caixa?.querySelector<HTMLTableCellElement>('thead th');
    if (!caixa || !topo) return;
    caixa.style.setProperty('--topo', `${topo.offsetHeight}px`);
    const limite = topo.getBoundingClientRect().bottom;
    const atual = [...caixa.querySelectorAll<HTMLTableSectionElement>('tbody')].find((b) => {
      const r = b.getBoundingClientRect();
      return abertos.has(b.dataset.id ?? '') && r.top < limite - 1 && r.bottom > limite + (b.rows[0]?.offsetHeight ?? 0);
    });
    setFixa(atual?.dataset.id ?? null);
    const nativo = atual?.querySelector('.g-mais button')?.getBoundingClientRect();
    setNativoVisivel(!!nativo && nativo.top < caixa.getBoundingClientRect().bottom);
  };
  useEffect(() => { setAbertos(new Set()); setFixa(null); }, [grupos]);
  useEffect(rolar, [abertos]); // eslint-disable-line
  const alternar = (id: string) => setAbertos((a) => {
    const novo = new Set(a);
    if (!novo.delete(id)) novo.add(id);
    return novo;
  });
  /** recolhe pelo botão flutuante e leva a rolagem de volta ao começo da proposta */
  const recolher = (id: string) => {
    alternar(id);
    requestAnimationFrame(() => {
      const caixa = ref.current;
      const bloco = [...(caixa?.querySelectorAll('tbody') ?? [])].find((b) => b.dataset.id === id);
      const topo = caixa?.querySelector<HTMLTableCellElement>('thead th');
      if (caixa && bloco && topo) caixa.scrollTop += bloco.getBoundingClientRect().top - topo.getBoundingClientRect().bottom;
    });
  };
  const tabela = (): Table => ({
    name: nome,
    headers: CABECALHO,
    rows: grupos.flatMap((g, i) => maiores(g.posts).map((p): Cell[] => [
      i + 1, g.id, g.info.tema, g.info.ementa, p.rede, { date: p.data }, p.rede_local, p.descricao, p.link, p.visualizacoes, p.comentarios, interacoes(p),
    ])),
  });
  return (
    <>
      <div className="tbl-barra">
        <span className="small muted">{fmtInt(grupos.length)} {grupos.length === 1 ? 'proposta' : 'propostas'}</span>
        <Exportar tabela={tabela} vazio={!grupos.length} />
      </div>
      {!grupos.length ? <Empty>Nenhuma proposta para os filtros selecionados.</Empty> : (
        <div className="g-area">
        <div className="tbl-wrap grupos" ref={ref} onScroll={rolar} tabIndex={0}>
          <table className="tbl">
            <thead><tr><th>Proposta e publicações</th><th>Redes · data</th><th className="num">Visualizações</th><th className="num">Coment.</th><th className="num">Interações</th></tr></thead>
            {grupos.slice(0, n).map((g, i) => <Bloco key={g.id} g={g} pos={i + 1} fixo={fixa === g.id} aberto={abertos.has(g.id)} alternar={() => alternar(g.id)} />)}
          </table>
        </div>
        {fixa && !nativoVisivel && (
          <button type="button" className="g-recolher" onClick={() => recolher(fixa)} aria-label={`Recolher publicações de ${fixa}`}>
            <span aria-hidden>▴</span> Recolher
          </button>
        )}
        </div>
      )}
    </>
  );
}
