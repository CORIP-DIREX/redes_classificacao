import { useMemo, useState } from 'react';
import { DataInfo, Group, Periodo, StickyFilters } from '../components/Filters';
import { DataTable, MultiSelect, Rede, Segmented, type Col } from '../components/ui';
import { ordenarRedes } from '../data/redes';
import { filtrarPainel, noPeriodo, type FiltrosPainel, type Range } from '../domain/filters';
import { fmtDate, fmtInt } from '../domain/format';
import { soma, titulo, urlDe } from '../domain/metrics';
import { downloadCsv, downloadXlsm, type Cell, type Table } from '../utils/export';
import type { Dataset, Post } from '../types';

interface Props { ds: Dataset; range: Range; setRange: (r: Range) => void; filtros: FiltrosPainel; setFiltros: (f: FiltrosPainel) => void; onClear: () => void }

const NUMS = [
  ['visualizacoes', 'Visualizações'], ['curtidas', 'Curtidas'], ['compartilhamentos', 'Compartilhamentos'], ['comentarios', 'Comentários'],
  ['st_visitas', 'Stories - Visitas ao perfil'], ['st_cliques', 'Stories - Cliques no link'], ['st_respostas', 'Stories - Respostas'], ['st_toques', 'Stories - Toques em figurinhas'],
] as const;

/** A tabela exportada tem as mesmas colunas da tela, com o título completo e todas as linhas filtradas. */
function tabela(posts: Post[], range: Range): Table {
  return {
    name: `painel_redes_${range.start}_a_${range.end}`,
    headers: ['Data', 'Rede', 'Rede Local Post', 'Assunto', 'Post em Collab', 'Colaboradores', 'Tipo de mídia', 'Título', 'Link', ...NUMS.map(([, l]) => l)],
    rows: posts.map((p): Cell[] => [{ date: p.data }, p.rede, p.rede_local, p.assunto, p.collab ? 'Sim' : 'Não', p.colaboradores, p.midia, p.descricao, p.link, ...NUMS.map(([k]) => p[k])]),
  };
}

export function Painel({ ds, range, setRange, filtros, setFiltros, onClear }: Props) {
  const set = (p: Partial<FiltrosPainel>) => setFiltros({ ...filtros, ...p });
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState('');
  const opcoes = useMemo(() => {
    const unicos = (f: (p: Post) => string | null) => [...new Set(ds.posts.map(f).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return { redes: ordenarRedes(unicos((p) => p.rede)), locais: unicos((p) => p.rede_local), midias: unicos((p) => p.midia), assuntos: unicos((p) => p.assunto) };
  }, [ds]);
  const posts = useMemo(() => filtrarPainel(ds.posts, filtros).filter((p) => noPeriodo(p, range.start, range.end)), [ds, filtros, range]);
  const totals = useMemo(() => Object.fromEntries(NUMS.map(([k]) => [k, fmtInt(posts.reduce<number | null>((s, p) => soma(s, p[k]), null))])), [posts]);
  const active = filtros.redes.length + filtros.locais.length + filtros.midias.length + filtros.assuntos.length + (filtros.collab !== 'todos' ? 1 : 0) + (filtros.busca ? 1 : 0);

  const cols: Col<Post>[] = [
    { id: 'data', label: 'Data', render: (p) => fmtDate(p.data), sort: (p) => p.data },
    { id: 'rede', label: 'Rede', render: (p) => <Rede rede={p.rede} />, sort: (p) => p.rede },
    { id: 'local', label: 'Rede Local Post', render: (p) => p.rede_local ?? '—', sort: (p) => p.rede_local },
    { id: 'assunto', label: 'Assunto', render: (p) => p.assunto ?? '—', sort: (p) => p.assunto },
    { id: 'collab', label: 'Post em Collab', render: (p) => (p.collab ? <span className="pill req">Sim</span> : <span className="muted">Não</span>), sort: (p) => (p.collab ? 1 : 0) },
    { id: 'colaboradores', label: 'Colaboradores', render: (p) => <span className="collab">{p.colaboradores ?? '—'}</span>, sort: (p) => p.colaboradores },
    { id: 'midia', label: 'Tipo de mídia', render: (p) => p.midia ?? '—', sort: (p) => p.midia },
    { id: 'titulo', label: 'Título', render: (p) => <span className="clamp wide" title={p.descricao ?? undefined}>{titulo(p)}</span> },
    { id: 'link', label: 'Link', render: (p) => (urlDe(p) ? <a className="link nowrap-t" href={p.link} target="_blank" rel="noopener noreferrer">Abrir ↗</a> : <span className="muted">{p.link}</span>) },
    ...NUMS.map(([k, label]): Col<Post> => ({ id: k, label, num: true, render: (p) => fmtInt(p[k]), sort: (p) => p[k] })),
  ];

  const exportar = async (tipo: 'csv' | 'xlsm') => {
    setErro(''); setGerando(true);
    try {
      await new Promise((r) => setTimeout(r, 30)); // deixa o aviso aparecer antes do trabalho pesado
      const t = tabela(posts, range);
      if (tipo === 'csv') downloadCsv(t); else await downloadXlsm(t);
    } catch (e) {
      setErro(`Não foi possível gerar o arquivo: ${(e as Error).message}`);
    } finally { setGerando(false); }
  };

  return (
    <>
      <StickyFilters ds={ds} range={range} setRange={setRange} onClear={onClear} active={active}
        summary={filtros.redes.length ? filtros.redes.join(', ') : 'Todas as redes'}>
        <Periodo ds={ds} range={range} setRange={setRange} />
        <DataInfo label="Atualizado até" iso={ds.fim} />
        <Group label="Rede"><MultiSelect label="Rede" options={opcoes.redes} value={filtros.redes} onChange={(redes) => set({ redes })} allLabel="Todas as redes" /></Group>
        <Group label="Rede Local Post"><MultiSelect label="Rede Local Post" options={opcoes.locais} value={filtros.locais} onChange={(locais) => set({ locais })} /></Group>
        <Group label="Tipo de mídia"><MultiSelect label="Tipo de mídia" options={opcoes.midias} value={filtros.midias} onChange={(midias) => set({ midias })} /></Group>
        <Group label="Subtipo Classificação"><MultiSelect label="Subtipo Classificação" options={opcoes.assuntos} value={filtros.assuntos} onChange={(assuntos) => set({ assuntos })} /></Group>
        <Group label="#Colab"><Segmented value={filtros.collab} label="Publicação em collab" options={[{ id: 'todos', label: 'Todas' }, { id: 'sim', label: 'Sim' }, { id: 'nao', label: 'Não' }]} onChange={(collab) => set({ collab })} /></Group>
        <Group label="Busca"><input className="inp" type="search" placeholder="Título, colaborador, link…" aria-label="Buscar no título, colaborador ou link" value={filtros.busca} onChange={(e) => set({ busca: e.target.value })} /></Group>
      </StickyFilters>

      <div className="stack">
        <section className="tbl-rolagem">
          <div className="sec-h sec-tools">
            <h2>Publicações</h2>
            <div className="p-tools">
              <span className="small muted" role="status">{gerando ? 'Gerando arquivo…' : `${posts.length.toLocaleString('pt-BR')} linhas`}</span>
              <button type="button" className="btn sm" disabled={gerando || !posts.length} onClick={() => exportar('csv')}>Exportar CSV</button>
              <button type="button" className="btn sm primary" disabled={gerando || !posts.length} onClick={() => exportar('xlsm')}>Exportar XLSM</button>
            </div>
          </div>
          {erro && <div className="notice warn">{erro}</div>}
          <DataTable rows={posts} cols={cols} rowKey={(p) => `${p.rede}|${p.link}`} pageSize={50} defaultSort="data" totals={totals} />
        </section>
      </div>
    </>
  );
}
