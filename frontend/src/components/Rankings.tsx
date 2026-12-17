import { useMemo, useState } from 'react';
import { ordenarRedes } from '../data/redes';
import { fmtDate, fmtInt } from '../domain/format';
import { extremos, interacoes, porProposta, titulo, urlDe } from '../domain/metrics';
import type { Dataset, Post } from '../types';
import { Empty, Logo, Segmented } from './ui';

interface Item { id: string; titulo: string; url: string | null; sobre: string; meta: string; interacoes: number | null; visualizacoes: number | null; publicacao: string | null }

/** publicação da proposta com mais interações que tenha endereço */
const principal = (posts: Post[]) => [...posts].sort((a, b) => (interacoes(b) ?? -1) - (interacoes(a) ?? -1)).map(urlDe).find(Boolean) ?? null;

const Card = ({ item, pos }: { item: Item; pos: number }) => (
  <li className="rk-card">
    <div className="rk-left">
      <div className="rk-title">
        <span className="rank-badge">{pos}º</span>
        {item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.titulo}</a> : <b>{item.titulo}</b>}
      </div>
      <div className="rk-metrics">
        <span><small>Interações</small><b>{fmtInt(item.interacoes)}</b></span>
        <span><small>Visualizações</small><b>{fmtInt(item.visualizacoes)}</b></span>
      </div>
    </div>
    <div className="rk-right">
      <p className="rk-about" title={item.sobre}>{item.sobre}</p>
      <p className="rk-meta">{item.meta}</p>
    </div>
    {item.publicacao && (
      <a className="rk-seta" href={item.publicacao} target="_blank" rel="noopener noreferrer" title="Abrir publicação" aria-label={`Abrir publicação de ${item.titulo}`}>
        <svg viewBox="0 0 12 12" aria-hidden><path d="M3 9 9 3M4.5 3H9v4.5" /></svg>
      </a>
    )}
  </li>
);

/** Rankings +5 / −5 por rede, no desenho dos cartões do Câmara nas Redes. `posts` já vem filtrado. */
export function Rankings({ ds, posts }: { ds: Dataset; posts: Post[] }) {
  const redes = useMemo(() => ordenarRedes([...new Set(posts.map((p) => p.rede))]), [posts]);
  const [escolhida, setEscolhida] = useState('Instagram');
  const [modo, setModo] = useState<'proposta' | 'postagem'>('proposta');
  const rede = redes.includes(escolhida) ? escolhida : redes[0];

  const { mais, menos } = useMemo(() => {
    const daRede = posts.filter((p) => p.rede === rede);
    const itens: Item[] = modo === 'proposta'
      ? porProposta(daRede, ds.propostas, ds.pesos).map((g) => ({
        id: g.id, titulo: g.id, url: g.info.link, sobre: g.info.ementa ?? 'Sem ementa na planilha.',
        meta: `${g.info.tema ?? 'Sem tema'} · ${fmtInt(g.posts.length)} ${g.posts.length === 1 ? 'publicação' : 'publicações'}`,
        interacoes: g.interacoes, visualizacoes: g.visualizacoes, publicacao: principal(g.posts),
      }))
      : daRede.map((p) => ({
        id: p.link, titulo: p.proposta!, url: urlDe(p), sobre: titulo(p), meta: `${fmtDate(p.data)} · ${p.midia ?? 'Tipo não informado'}`,
        interacoes: interacoes(p), visualizacoes: p.visualizacoes, publicacao: urlDe(p),
      }));
    return extremos(itens, (i) => i.interacoes, (i) => i.visualizacoes);
  }, [posts, rede, modo, ds]);

  return (
    <section>
      <div className="sec-h"><h2>Rankings por rede</h2></div>
      {!rede ? <Empty>Nenhuma publicação para os filtros selecionados.</Empty> : (
        <>
          <div className="rk-bar">
            <div className="rk-nets" role="tablist" aria-label="Rede do ranking">
              {redes.map((r) => (
                <button type="button" role="tab" key={r} className="rk-net" aria-selected={r === rede} title={r} aria-label={r} onClick={() => setEscolhida(r)}>
                  <Logo rede={r} size={26} />{r === rede && <span>{r}</span>}
                </button>
              ))}
            </div>
            <Segmented value={modo} label="Ranking de" options={[{ id: 'proposta', label: 'Por proposta' }, { id: 'postagem', label: 'Por postagem' }]} onChange={setModo} />
          </div>
          <div className="grid g2">
            {([['5 com mais interações', mais], ['5 com menos interações', menos]] as const).map(([nome, lista]) => (
              <div key={nome}>
                <h3 className="rk-h">{nome}</h3>
                {lista.length ? <ol className="rk-list">{lista.map((i, n) => <Card key={i.id} item={i} pos={n + 1} />)}</ol> : <Empty>Sem itens suficientes no recorte.</Empty>}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
