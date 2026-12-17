import { useMemo, useState, type ReactNode } from 'react';
import { Rankings } from '../components/Rankings';
import { DataInfo, Group, Periodo, StickyFilters } from '../components/Filters';
import { DataTable, Empty, Logo, MultiSelect, Rede, type Col } from '../components/ui';
import { filtrarPropostas, noPeriodo, type FiltrosPropostas, type Range } from '../domain/filters';
import { addDays, fmtDate, fmtDec, fmtInt } from '../domain/format';
import { indice, interacoes, porProposta, repercussao, soma, titulo, urlDe, type Grupo } from '../domain/metrics';
import { ordenarRedes } from '../data/redes';
import type { Dataset, Post } from '../types';

interface Props { ds: Dataset; range: Range; setRange: (r: Range) => void; filtros: FiltrosPropostas; setFiltros: (f: FiltrosPropostas) => void; onClear: () => void }

const Link = ({ url, children }: { url: string | null; children: ReactNode }) =>
  url ? <a className="link" href={url} target="_blank" rel="noopener noreferrer">{children}</a> : <>{children}</>;

/* ---------- big numbers ---------- */
function resumo(posts: Post[], ds: Dataset) {
  return {
    views: posts.reduce<number | null>((s, p) => soma(s, p.visualizacoes), null),
    props: new Set(posts.map((p) => p.proposta)).size,
    posts: posts.length,
    inter: posts.reduce<number | null>((s, p) => soma(s, interacoes(p)), null),
    indice: posts.reduce<number | null>((s, p) => soma(s, indice(p, ds.pesos)), null),
  };
}

function Big({ label, value, prev }: { label: string; value: number | null; prev: number | null }) {
  const delta = value !== null && prev ? ((value - prev) / prev) * 100 : null;
  const flat = delta === null || Math.abs(delta) < 0.05;
  return (
    <div className="kpi lite hero big">
      <div className="k-label"><span>{label}</span></div>
      <div className={`k-value${value === null ? ' k-na' : ''}`}>{fmtInt(value)}</div>
      <div className={`k-delta ${flat ? 'flat' : delta! > 0 ? 'up' : 'down'}`}>
        {delta === null ? '● variação não calculável' : `${flat ? '●' : delta > 0 ? '▲' : '▼'} ${delta > 0 ? '+' : ''}${delta.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% vs. período anterior`}
      </div>
    </div>
  );
}

/* ---------- cartões: propostas com maior interação com postagens ---------- */
function PropostaCard({ g }: { g: Grupo }) {
  const [aberto, setAberto] = useState(false);
  const ordenados = useMemo(() => [...g.posts].sort((a, b) => (interacoes(b) ?? -1) - (interacoes(a) ?? -1)), [g]);
  const redes = ordenarRedes([...new Set(g.posts.map((p) => p.rede))]);
  return (
    <article className="pc">
      <header>
        <h3><Link url={g.info.link}>{g.id}</Link></h3>
        <span className="pill etapa">{g.info.tema ?? 'Sem tema'}</span>
      </header>
      <p className="pc-ementa" title={g.info.ementa ?? undefined}>{g.info.ementa ?? 'Sem ementa na planilha.'}</p>
      <dl className="pc-metrics">
        <div><dt>Interações</dt><dd>{fmtInt(g.interacoes)}</dd></div>
        <div><dt>Visualiz.</dt><dd>{fmtInt(g.visualizacoes)}</dd></div>
        <div><dt>Coment.</dt><dd>{fmtInt(g.comentarios)}</dd></div>
        <div><dt>Posts</dt><dd>{fmtInt(g.posts.length)}</dd></div>
      </dl>
      <div className="pc-nets">{redes.map((r) => <span key={r} title={r}><Logo rede={r} />{fmtInt(g.posts.reduce((n, p) => n + (p.rede === r ? 1 : 0), 0))}</span>)}</div>
      <ul className="pc-posts">
        {ordenados.slice(0, aberto ? 15 : 3).map((p) => (
          <li key={`${p.rede}|${p.link}`}>
            <Logo rede={p.rede} />
            <span className="pc-t" title={titulo(p)}><Link url={urlDe(p)}>{titulo(p)}</Link><small>{fmtDate(p.data)} · {p.rede_local ?? p.midia ?? '—'}</small></span>
            <b title="Interações">{fmtInt(interacoes(p))}</b>
          </li>
        ))}
      </ul>
      {g.posts.length > 3 && (
        <button type="button" className="btn sm" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
          {aberto ? 'Mostrar menos' : `Ver ${g.posts.length > 15 ? 'as 15 maiores' : `as ${g.posts.length}`} publicações`}
        </button>
      )}
    </article>
  );
}

export function Propostas({ ds, range, setRange, filtros, setFiltros, onClear }: Props) {
  const set = (p: Partial<FiltrosPropostas>) => setFiltros({ ...filtros, ...p });
  const opcoes = useMemo(() => ({
    redes: ordenarRedes([...new Set(ds.posts.filter((p) => p.proposta).map((p) => p.rede))]),
    proposicoes: Object.keys(ds.propostas).sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })),
    temas: [...new Set(Object.values(ds.propostas).map((p) => p.tema).filter((t): t is string => !!t))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    postagens: [...new Set(ds.posts.filter((p) => p.proposta).map(titulo))],
  }), [ds]);
  const base = useMemo(() => filtrarPropostas(ds, filtros), [ds, filtros]);
  const posts = useMemo(() => base.filter((p) => noPeriodo(p, range.start, range.end)), [base, range]);
  const atual = useMemo(() => resumo(posts, ds), [posts, ds]);
  const anterior = useMemo(() => {
    const dias = Math.round((Date.parse(range.end) - Date.parse(range.start)) / 864e5) + 1;
    const start = addDays(range.start, -dias);
    if (start < ds.inicio) return null;
    return resumo(base.filter((p) => noPeriodo(p, start, addDays(range.start, -1))), ds);
  }, [base, range, ds]);
  const grupos = useMemo(() => porProposta(posts, ds.propostas, ds.pesos), [posts, ds]);
  const porInteracao = useMemo(() => [...grupos].sort((a, b) => (b.interacoes ?? -1) - (a.interacoes ?? -1)), [grupos]);
  const [cartoes, setCartoes] = useState(6);
  const active = filtros.redes.length + filtros.proposicoes.length + filtros.temas.length + filtros.projeto.length + filtros.postagens.length;
  const primeiraData = posts.length ? posts[posts.length - 1].data : null;

  const colPosts: Col<Post>[] = [
    { id: 'post', label: 'Postagem', render: (p) => <span className="clamp" title={titulo(p)}><Link url={urlDe(p)}>{titulo(p)}</Link></span> },
    { id: 'prop', label: 'Proposta', render: (p) => <span className="nowrap-t"><Link url={ds.propostas[p.proposta!]?.link ?? null}>{p.proposta}</Link></span>, sort: (p) => p.proposta },
    { id: 'data', label: 'Data', render: (p) => fmtDate(p.data), sort: (p) => p.data },
    { id: 'rede', label: 'Rede', render: (p) => <Rede rede={p.rede} />, sort: (p) => p.rede },
    { id: 'local', label: 'Local', render: (p) => p.rede_local ?? '—' },
    { id: 'midia', label: 'Tipo de mídia', render: (p) => p.midia ?? '—' },
    { id: 'autor', label: 'Autor', render: (p) => p.autor ?? '—' },
    { id: 'views', label: 'Visualizações', num: true, render: (p) => fmtInt(p.visualizacoes), sort: (p) => p.visualizacoes },
    { id: 'curtidas', label: 'Curtidas', num: true, render: (p) => fmtInt(p.curtidas), sort: (p) => p.curtidas },
    { id: 'coment', label: 'Coment.', num: true, render: (p) => fmtInt(p.comentarios), sort: (p) => p.comentarios },
    { id: 'compart', label: 'Compart.', num: true, render: (p) => fmtInt(p.compartilhamentos), sort: (p) => p.compartilhamentos },
    { id: 'inter', label: 'Interações', num: true, render: (p) => fmtInt(interacoes(p)), sort: interacoes },
    { id: 'corip', label: 'Reperc. (Corip)', num: true, render: (p) => fmtInt(repercussao(p)), sort: repercussao },
    { id: 'indice', label: 'Índice', num: true, render: (p) => fmtDec(indice(p, ds.pesos)), sort: (p) => indice(p, ds.pesos) },
  ];
  const colProps: Col<Grupo>[] = [
    { id: 'prop', label: 'Proposta', render: (g) => <span className="nowrap-t"><Link url={g.info.link}>{g.id}</Link></span>, sort: (g) => g.id },
    { id: 'ementa', label: 'Ementa', render: (g) => <span className="clamp wide" title={g.info.ementa ?? undefined}>{g.info.ementa ?? '—'}</span> },
    { id: 'tema', label: 'Tema', render: (g) => g.info.tema ?? '—', sort: (g) => g.info.tema },
    { id: 'tag', label: 'Tag Brandwatch', render: (g) => (g.tag ? <span className="pill req">Sim</span> : <span className="muted">Não</span>), sort: (g) => (g.tag ? 1 : 0) },
    { id: 'indice', label: 'Índice de Desempenho', num: true, render: (g) => fmtDec(g.indice), sort: (g) => g.indice },
    { id: 'views', label: 'Visualizações', num: true, render: (g) => fmtInt(g.visualizacoes), sort: (g) => g.visualizacoes },
    { id: 'coment', label: 'Coment.', num: true, render: (g) => fmtInt(g.comentarios), sort: (g) => g.comentarios },
    { id: 'inter', label: 'Interações', num: true, render: (g) => fmtInt(g.interacoes), sort: (g) => g.interacoes },
  ];

  return (
    <>
      <StickyFilters ds={ds} range={range} setRange={setRange} onClear={onClear} active={active}
        summary={filtros.redes.length ? filtros.redes.join(', ') : 'Todas as redes'}>
        <Periodo ds={ds} range={range} setRange={setRange} />
        <Group label="Rede"><MultiSelect label="Rede" options={opcoes.redes} value={filtros.redes} onChange={(redes) => set({ redes })} allLabel="Todas" /></Group>
        <Group label="Proposição"><MultiSelect label="Proposição" options={opcoes.proposicoes} value={filtros.proposicoes} onChange={(proposicoes) => set({ proposicoes })} allLabel="Todas" /></Group>
        <DataInfo label="Início em" iso={primeiraData} />
        <DataInfo label="Atualizado até" iso={ds.fim} />
        <Group label="Projeto?"><MultiSelect label="Projeto?" options={['Sim', 'Não']} value={filtros.projeto} onChange={(projeto) => set({ projeto })} allLabel="Todos" /></Group>
        <Group label="Postagem"><MultiSelect label="Postagem" options={opcoes.postagens} value={filtros.postagens} onChange={(postagens) => set({ postagens })} allLabel="Todas" /></Group>
        <Group label="Tema" className="f-tema"><MultiSelect label="Tema" options={opcoes.temas} value={filtros.temas} onChange={(temas) => set({ temas })} allLabel="Todos" /></Group>
      </StickyFilters>

      <div className="stack">
        <div className="kpis">
          <Big label="Visualizações" value={atual.views} prev={anterior?.views ?? null} />
          <Big label="Propostas" value={atual.props} prev={anterior?.props ?? null} />
          <Big label="Postagens" value={atual.posts} prev={anterior?.posts ?? null} />
          <Big label="Interações" value={atual.inter} prev={anterior?.inter ?? null} />
          <Big label="Índice de Desempenho" value={atual.indice} prev={anterior?.indice ?? null} />
        </div>

        <section>
          <div className="sec-h"><h2>Postagens com maior interação</h2></div>
          <DataTable rows={posts} cols={colPosts} rowKey={(p) => `${p.rede}|${p.link}`} pageSize={10} defaultSort="indice" />
        </section>

        <section>
          <div className="sec-h"><h2>Propostas com maior interação com postagens</h2></div>
          {porInteracao.length ? <div className="pc-grid">{porInteracao.slice(0, cartoes).map((g) => <PropostaCard key={g.id} g={g} />)}</div> : <Empty>Nenhuma proposta para os filtros selecionados.</Empty>}
          {porInteracao.length > cartoes && <div className="sec-actions"><button type="button" className="btn" onClick={() => setCartoes(cartoes + 6)}>Mostrar mais propostas</button></div>}
        </section>

        <section>
          <div className="sec-h"><h2>Propostas com maior interação</h2></div>
          <DataTable rows={grupos} cols={colProps} rowKey={(g) => g.id} pageSize={15} defaultSort="indice" />
        </section>

        <Rankings ds={ds} posts={posts} />
      </div>
    </>
  );
}
