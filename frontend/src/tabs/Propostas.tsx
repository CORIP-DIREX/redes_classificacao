import { useMemo, useState, type ReactNode } from 'react';
import { PropostasPostagens } from '../components/PropostasPostagens';
import { Rankings } from '../components/Rankings';
import { Group, Periodo, StickyFilters } from '../components/Filters';
import { DataTable, MultiSelect, Rede, type Col } from '../components/ui';
import { filtrarPropostas, noPeriodo, type FiltrosPropostas, type Range } from '../domain/filters';
import { addDays, fmtDate, fmtDec, fmtInt, norm } from '../domain/format';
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
  const [busca, setBusca] = useState('');
  const gruposBuscados = useMemo(() => {
    const q = norm(busca.trim());
    return q ? grupos.filter((g) => norm(`${g.id} ${g.info.ementa ?? ''} ${g.info.tema ?? ''}`).includes(q)) : grupos;
  }, [grupos, busca]);
  const recorte = `${range.start}_a_${range.end}`;
  const active = filtros.redes.length + filtros.proposicoes.length + filtros.temas.length + filtros.projeto.length + filtros.postagens.length;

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
    { id: 'tag', label: 'Tag Brandwatch', centro: true, render: (g) => (g.tag ? <span className="pill req">Sim</span> : <span className="muted">Não</span>), sort: (g) => (g.tag ? 1 : 0) },
    { id: 'indice', label: 'Índice de Desempenho', num: true, render: (g) => fmtDec(g.indice), sort: (g) => g.indice },
    { id: 'views', label: 'Visualizações', num: true, render: (g) => fmtInt(g.visualizacoes), sort: (g) => g.visualizacoes },
    { id: 'coment', label: 'Coment.', num: true, render: (g) => fmtInt(g.comentarios), sort: (g) => g.comentarios },
    { id: 'inter', label: 'Interações', num: true, render: (g) => fmtInt(g.interacoes), sort: (g) => g.interacoes },
  ];

  return (
    <>
      <StickyFilters ds={ds} range={range} setRange={setRange} onClear={onClear} active={active}
        summary={filtros.redes.length ? filtros.redes.join(', ') : 'Todas as redes'}>
        <Group label="Período"><Periodo ds={ds} range={range} setRange={setRange} /></Group>
        <Group label="Rede"><MultiSelect label="Rede" options={opcoes.redes} value={filtros.redes} onChange={(redes) => set({ redes })} allLabel="Todas" /></Group>
        <Group label="Proposição"><MultiSelect label="Proposição" options={opcoes.proposicoes} value={filtros.proposicoes} onChange={(proposicoes) => set({ proposicoes })} allLabel="Todas" /></Group>
        <Group label="Tema"><MultiSelect label="Tema" options={opcoes.temas} value={filtros.temas} onChange={(temas) => set({ temas })} allLabel="Todos" /></Group>
        <Group label="Projeto?"><MultiSelect label="Projeto?" options={['Sim', 'Não']} value={filtros.projeto} onChange={(projeto) => set({ projeto })} allLabel="Todos" /></Group>
        <Group label="Postagem"><MultiSelect label="Postagem" options={opcoes.postagens} value={filtros.postagens} onChange={(postagens) => set({ postagens })} allLabel="Todas" /></Group>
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
          <DataTable rows={posts} cols={colPosts} rowKey={(p) => `${p.rede}|${p.link}`} defaultSort="indice"
            exportName={`postagens_propostas_${recorte}`} exportCols={[
              ['Postagem', (p) => p.descricao], ['Link', (p) => p.link], ['Proposta', (p) => p.proposta], ['Data', (p) => ({ date: p.data })],
              ['Rede', (p) => p.rede], ['Rede Local Post', (p) => p.rede_local], ['Tipo de mídia', (p) => p.midia], ['Autor', (p) => p.autor],
              ['Visualizações', (p) => p.visualizacoes], ['Curtidas', (p) => p.curtidas], ['Comentários', (p) => p.comentarios],
              ['Compartilhamentos', (p) => p.compartilhamentos], ['Interações', interacoes], ['Repercussão (Corip)', repercussao],
              ['Índice de Desempenho', (p) => indice(p, ds.pesos)],
            ]} />
        </section>

        <section>
          <div className="sec-h"><h2>Propostas com maior interação com postagens</h2></div>
          <PropostasPostagens grupos={porInteracao} nome={`propostas_com_postagens_${recorte}`} />
        </section>

        <section>
          <div className="sec-h"><h2>Propostas com maior interação</h2></div>
          <DataTable rows={gruposBuscados} cols={colProps} rowKey={(g) => g.id} defaultSort="indice"
            barra={<input className="inp tbl-busca" type="search" placeholder="Pesquisar proposta, ementa ou tema…" aria-label="Pesquisar proposta, ementa ou tema" value={busca} onChange={(e) => setBusca(e.target.value)} />}
            exportName={`propostas_${recorte}`} exportCols={[
              ['Proposta', (g) => g.id], ['Ementa', (g) => g.info.ementa], ['Tema', (g) => g.info.tema], ['Link', (g) => g.info.link],
              ['Tag Brandwatch', (g) => (g.tag ? 'Sim' : 'Não')], ['Índice de Desempenho', (g) => g.indice], ['Visualizações', (g) => g.visualizacoes],
              ['Comentários', (g) => g.comentarios], ['Interações', (g) => g.interacoes],
            ]} />
        </section>

        <Rankings ds={ds} posts={posts} />
      </div>
    </>
  );
}
