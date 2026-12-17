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
function Bloco({ g, pos, fixo, rodape, aberto, alternar }: { g: Grupo; pos: number; fixo: boolean; rodape: boolean; aberto: boolean; alternar: () => void }) {
  const ordenados = useMemo(() => maiores(g.posts), [g]);
  const redes = ordenarRedes([...new Set(g.posts.map((p) => p.rede))]);
  const temMais = ordenados.length > VISIVEIS;
  return (
    <tbody className="grupo" data-id={g.id}>
      <tr className={`g-head${fixo ? ' fixo' : ''}`}>
        <td>
          <div className="g-titulo">
            <span className="rank-badge">{pos}º</span>
            {g.info.link ? <a href={g.info.link} target="_blank" rel="noopener noreferrer">{g.id}</a> : <b>{g.id}</b>}
            <span className="pill etapa">{g.info.tema ?? 'Sem tema'}</span>
            <span className="g-total">{fmtInt(g.posts.length)} {g.posts.length === 1 ? 'publicação' : 'publicações'}</span>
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
      {temMais && (
        <tr className={`g-mais${rodape ? ' fixo' : ''}`}><td colSpan={5}>
          <button type="button" aria-expanded={aberto} onClick={alternar}
            title={aberto && ordenados.length > MAXIMO ? `Na tela, as ${MAXIMO} maiores; a exportação inclui todas.` : undefined}>
            {aberto ? '▴ Recolher' : '▾ Ver mais'}
          </button>
        </td></tr>
      )}
    </tbody>
  );
}

const CABECALHO = ['Posição', 'Proposta', 'Tema', 'Ementa', 'Rede', 'Data', 'Rede Local Post', 'Postagem', 'Link', 'Visualizações', 'Comentários', 'Interações'];

/** Propostas com maior interação e suas publicações. `grupos` já vem ordenado. */
export function PropostasPostagens({ grupos, nome }: { grupos: Grupo[]; nome: string }) {
  const { n, ref, onScroll } = useRolagem(grupos.length, 15, grupos);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const [fixa, setFixa] = useState<string | null>(null);
  const [rodape, setRodape] = useState<string | null>(null);
  const rolar = () => {
    onScroll();
    const caixa = ref.current, topo = caixa?.querySelector<HTMLTableCellElement>('thead th');
    if (!caixa || !topo) return;
    caixa.style.setProperty('--topo', `${topo.offsetHeight}px`);
    const limite = topo.getBoundingClientRect().bottom;
    const fundo = caixa.getBoundingClientRect().top + caixa.clientTop + caixa.clientHeight;
    const expandidas = [...caixa.querySelectorAll<HTMLTableSectionElement>('tbody')].filter((b) => abertos.has(b.dataset.id ?? ''));
    const alturas = (b: HTMLTableSectionElement) => [b.rows[0]?.offsetHeight ?? 0, b.rows[b.rows.length - 1]?.offsetHeight ?? 0];
    setFixa(expandidas.find((b) => {
      const r = b.getBoundingClientRect();
      return r.top < limite - 1 && r.bottom > limite + alturas(b)[0];
    })?.dataset.id ?? null);
    setRodape(expandidas.find((b) => {
      const r = b.getBoundingClientRect(), [resumo, ultima] = alturas(b);
      return r.bottom > fundo + 1 && r.top + resumo + ultima < fundo;
    })?.dataset.id ?? null);
  };
  useEffect(() => { setAbertos(new Set()); setFixa(null); setRodape(null); }, [grupos]);
  useEffect(rolar, [abertos]); // eslint-disable-line
  const alternar = (id: string) => setAbertos((a) => {
    const novo = new Set(a);
    if (!novo.delete(id)) novo.add(id);
    return novo;
  });
  /** ao expandir, leva o resumo ao topo da tabela e centraliza a tabela na tela, abaixo do menu e dos filtros fixos */
  const expandir = (id: string) => {
    alternar(id);
    requestAnimationFrame(() => {
      const caixa = ref.current;
      const bloco = [...(caixa?.querySelectorAll('tbody') ?? [])].find((b) => b.dataset.id === id);
      const topo = caixa?.querySelector<HTMLTableCellElement>('thead th');
      if (!caixa || !bloco || !topo) return;
      caixa.scrollBy({ top: bloco.getBoundingClientRect().top - topo.getBoundingClientRect().bottom, behavior: 'smooth' });
      const menu = document.querySelector<HTMLElement>('.nav')?.offsetHeight ?? 0;
      const filtros = document.querySelector<HTMLElement>('.filters-compact')?.offsetHeight ?? 60;
      const livre = menu + filtros + 20;
      const folga = Math.max(0, window.innerHeight - livre - caixa.offsetHeight);
      window.scrollBy({ top: caixa.getBoundingClientRect().top - livre - folga / 2, behavior: 'smooth' });
    });
  };
  /** ao recolher com o começo da proposta fora da tela, a rolagem volta até ele */
  const recolher = (id: string) => {
    alternar(id);
    requestAnimationFrame(() => {
      const caixa = ref.current;
      const bloco = [...(caixa?.querySelectorAll('tbody') ?? [])].find((b) => b.dataset.id === id);
      const topo = caixa?.querySelector<HTMLTableCellElement>('thead th');
      if (!caixa || !bloco || !topo) return;
      const desvio = bloco.getBoundingClientRect().top - topo.getBoundingClientRect().bottom;
      if (desvio < 0) caixa.scrollTop += desvio;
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
        <div className="tbl-wrap grupos" ref={ref} onScroll={rolar} tabIndex={0}>
          <table className="tbl">
            <thead><tr><th>Proposta e publicações</th><th>Redes · data</th><th className="num">Visualizações</th><th className="num">Coment.</th><th className="num">Interações</th></tr></thead>
            {grupos.slice(0, n).map((g, i) => <Bloco key={g.id} g={g} pos={i + 1} fixo={fixa === g.id} rodape={rodape === g.id} aberto={abertos.has(g.id)} alternar={() => (abertos.has(g.id) ? recolher(g.id) : expandir(g.id))} />)}
          </table>
        </div>
      )}
    </>
  );
}
