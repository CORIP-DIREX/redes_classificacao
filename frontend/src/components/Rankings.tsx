import { useMemo, useState, type ReactNode } from 'react';
import { ordenarRedes } from '../data/redes';
import { fmtDate, fmtInt } from '../domain/format';
import { extremos, interacoes, porProposta, soma, titulo, urlDe } from '../domain/metrics';
import type { Dataset, Post } from '../types';
import { Empty, Logo, Segmented } from './ui';

/** Métricas dos cartões; a chave define também a cor (painel.css). */
const METRICAS = [
  ['curtidas', 'Curtidas'], ['comentarios', 'Coment.'], ['compartilhamentos', 'Compart.'],
  ['interacoes', 'Interações'], ['visualizacoes', 'Visualizações'],
] as const;
type Chave = (typeof METRICAS)[number][0];
type Valores = Record<Chave, number | null>;

interface Item {
  id: string; titulo: string; ficha: string | null; sobre: string; meta: string; valores: Valores;
  /** só nos itens de postagem */
  post?: { rede: string; url: string | null };
}

const Externo = ({ href, className, children, label }: { href: string; className: string; children: ReactNode; label?: string }) => (
  <a className={className} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}>{children}</a>
);
const Seta = () => <svg viewBox="0 0 12 12" aria-hidden><path d="M3 9 9 3M4.5 3H9v4.5" /></svg>;

/** Cinco métricas com barra proporcional ao maior valor do ranking. A de interações é dividida pelo que a compõe. */
function Metricas({ v, max }: { v: Valores; max: Valores }) {
  const pct = (valor: number | null, teto: number | null) => (valor && teto ? (valor / teto) * 100 : 0);
  return (
    <dl className="rk-metricas">
      {METRICAS.map(([k, rotulo]) => (
        <div key={k} className={`m-${k}`}>
          <dt>{rotulo}</dt>
          <dd>{fmtInt(v[k])}</dd>
          <span className="rk-trilho" aria-hidden>
            {k === 'interacoes'
              ? (['curtidas', 'comentarios', 'compartilhamentos'] as const).map((parte) => <i key={parte} className={`m-${parte}`} style={{ width: `${pct(v[parte], max.interacoes)}%` }} />)
              : <i style={{ width: `${pct(v[k], max[k])}%` }} />}
          </span>
        </div>
      ))}
    </dl>
  );
}

const Card = ({ item, pos, max }: { item: Item; pos: number; max: Valores }) => (
  <li className="rk-card">
    <div className="rk-topo">
      <span className="rank-badge">{pos}º</span>
      {item.ficha ? <Externo className="rk-nome" href={item.ficha} label="Abrir ficha de tramitação">{item.titulo}</Externo> : <b className="rk-nome">{item.titulo}</b>}
      <span className="rk-meta">{item.meta}</span>
      {!item.post && item.ficha && <Externo className="rk-seta" href={item.ficha} label={`Abrir ficha de tramitação de ${item.titulo}`}><Seta /></Externo>}
    </div>
    <p className="rk-about" title={item.sobre}>{item.sobre}</p>
    <Metricas v={item.valores} max={max} />
    {item.post && (item.post.url ? (
      <Externo className="rk-abrir" href={item.post.url}><Logo rede={item.post.rede} size={20} /><span>Abrir publicação</span><Seta /></Externo>
    ) : (
      <div className="rk-abrir sem-link"><Logo rede={item.post.rede} size={20} /><span>Publicação sem link na planilha</span></div>
    ))}
  </li>
);

/** Rankings +5 / −5 por rede, a partir do desenho dos cartões do Câmara nas Redes. `posts` já vem filtrado. */
export function Rankings({ ds, posts }: { ds: Dataset; posts: Post[] }) {
  const redes = useMemo(() => ordenarRedes([...new Set(posts.map((p) => p.rede))]), [posts]);
  const [escolhida, setEscolhida] = useState('Instagram');
  const [modo, setModo] = useState<'proposta' | 'postagem'>('proposta');
  const rede = redes.includes(escolhida) ? escolhida : redes[0];

  const { mais, menos, max } = useMemo(() => {
    const daRede = posts.filter((p) => p.rede === rede);
    const somar = (lista: Post[], f: (p: Post) => number | null) => lista.reduce<number | null>((s, p) => soma(s, f(p)), null);
    const itens: Item[] = modo === 'proposta'
      ? porProposta(daRede, ds.propostas, ds.pesos).map((g) => ({
        id: g.id, titulo: g.id, ficha: g.info.link, sobre: g.info.ementa ?? 'Sem ementa na planilha.',
        meta: `${g.info.tema ?? 'Sem tema'} · ${fmtInt(g.posts.length)} ${g.posts.length === 1 ? 'publicação' : 'publicações'}`,
        valores: {
          curtidas: somar(g.posts, (p) => p.curtidas), comentarios: g.comentarios, compartilhamentos: somar(g.posts, (p) => p.compartilhamentos),
          interacoes: g.interacoes, visualizacoes: g.visualizacoes,
        },
      }))
      : daRede.map((p) => ({
        id: p.link, titulo: p.proposta!, ficha: ds.propostas[p.proposta!]?.link ?? null, sobre: titulo(p),
        meta: `${fmtDate(p.data)} · ${p.midia ?? 'Tipo não informado'}`, post: { rede: p.rede, url: urlDe(p) },
        valores: { curtidas: p.curtidas, comentarios: p.comentarios, compartilhamentos: p.compartilhamentos, interacoes: interacoes(p), visualizacoes: p.visualizacoes },
      }));
    const r = extremos(itens, (i) => i.valores.interacoes, (i) => i.valores.visualizacoes);
    // as barras comparam os cartões das duas colunas entre si
    const teto = Object.fromEntries(METRICAS.map(([k]) => [k, Math.max(0, ...[...r.mais, ...r.menos].map((i) => i.valores[k] ?? 0))])) as Valores;
    return { ...r, max: teto };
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
                {lista.length ? <ol className="rk-list">{lista.map((i, n) => <Card key={i.id} item={i} pos={n + 1} max={max} />)}</ol> : <Empty>Sem itens suficientes no recorte.</Empty>}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
