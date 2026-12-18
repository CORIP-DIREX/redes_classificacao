import { useMemo, useState, type ReactNode } from 'react';
import { ordenarRedes } from '../data/redes';
import { fmtDate, fmtInt } from '../domain/format';
import { extremos, interacoes, porProposta, soma, titulo, urlDe } from '../domain/metrics';
import type { Dataset, Post } from '../types';
import type { Cell, Table } from '../utils/export';
import { Empty, Exportar, Logo, Segmented } from './ui';

type Valores = Record<'curtidas' | 'comentarios' | 'compartilhamentos' | 'interacoes' | 'visualizacoes', number | null>;

interface Item {
  id: string; titulo: string; ficha: string | null; sobre: string; meta: string; valores: Valores;
  /** só nos itens de postagem */
  post?: { rede: string; url: string | null };
}

const Externo = ({ href, className, children, label }: { href: string; className: string; children: ReactNode; label?: string }) => (
  <a className={className} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}>{children}</a>
);
const Seta = () => <svg viewBox="0 0 12 12" aria-hidden><path d="M3 9 9 3M4.5 3H9v4.5" /></svg>;

const Card = ({ item, pos }: { item: Item; pos: number }) => (
  <li className="rk-card">
    <div className="rk-left">
      <div className="rk-title">
        <span className="rank-badge">{pos}º</span>
        {item.ficha ? <Externo className="rk-nome" href={item.ficha} label="Abrir ficha de tramitação">{item.titulo}</Externo> : <b className="rk-nome">{item.titulo}</b>}
      </div>
      <div className="rk-metrics">
        <span><small>Interações</small><b>{fmtInt(item.valores.interacoes)}</b></span>
        <span><small>Visualizações</small><b>{fmtInt(item.valores.visualizacoes)}</b></span>
      </div>
    </div>
    <div className="rk-right">
      <p className="rk-about" title={item.sobre}>{item.sobre}</p>
      <p className="rk-meta">{item.meta}</p>
      <p className="rk-detalhe">
        <span>Curtidas <b>{fmtInt(item.valores.curtidas)}</b></span>
        <span>Coment. <b>{fmtInt(item.valores.comentarios)}</b></span>
        <span>Compart. <b>{fmtInt(item.valores.compartilhamentos)}</b></span>
      </p>
    </div>
    {!item.post && item.ficha && <Externo className="rk-seta" href={item.ficha} label={`Abrir ficha de tramitação de ${item.titulo}`}><Seta /></Externo>}
    {item.post && (item.post.url
      ? <Externo className="rk-abrir" href={item.post.url}><Logo rede={item.post.rede} size={16} />Abrir publicação<Seta /></Externo>
      : <span className="rk-abrir sem-link" title="A planilha não traz o link desta publicação">Sem link</span>)}
  </li>
);

/** Rankings +5 / −5 por rede, a partir do desenho dos cartões do Câmara nas Redes. `posts` já vem filtrado. */
export function Rankings({ ds, posts, recorte }: { ds: Dataset; posts: Post[]; recorte: string }) {
  const redes = useMemo(() => ordenarRedes([...new Set(posts.map((p) => p.rede))]), [posts]);
  const [escolhida, setEscolhida] = useState('Instagram');
  const [modo, setModo] = useState<'proposta' | 'postagem'>('proposta');
  const rede = redes.includes(escolhida) ? escolhida : redes[0];

  const { mais, menos } = useMemo(() => {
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
    return extremos(itens, (i) => i.valores.interacoes, (i) => i.valores.visualizacoes);
  }, [posts, rede, modo, ds]);

  /** exporta o que está na tela: as duas listas da rede e do modo escolhidos, com todas as métricas */
  const tabela = (): Table => ({
    name: `ranking_${rede}_${modo === 'proposta' ? 'por_proposta' : 'por_postagem'}_${recorte}`.toLowerCase().replace(/\s+/g, '_'),
    headers: ['Ranking', 'Posição', 'Rede', 'Proposta', modo === 'proposta' ? 'Ementa' : 'Postagem', modo === 'proposta' ? 'Tema · publicações' : 'Data · tipo de mídia',
      'Curtidas', 'Comentários', 'Compartilhamentos', 'Interações', 'Visualizações', 'Ficha de tramitação', 'Link da publicação'],
    rows: ([['5 com mais interações', mais], ['5 com menos interações', menos]] as const).flatMap(([nome, lista]) => lista.map((i, n): Cell[] => [
      nome, n + 1, rede, i.titulo, i.sobre, i.meta, i.valores.curtidas, i.valores.comentarios, i.valores.compartilhamentos,
      i.valores.interacoes, i.valores.visualizacoes, i.ficha, i.post?.url ?? null,
    ])),
  });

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
            <div className="rk-ferramentas">
              <Segmented value={modo} label="Ranking de" options={[{ id: 'proposta', label: 'Por proposta' }, { id: 'postagem', label: 'Por postagem' }]} onChange={setModo} />
              <Exportar tabela={tabela} vazio={!mais.length && !menos.length} />
            </div>
          </div>
          <div className="rk-cols">
            {([['5 com mais interações', mais], ['5 com menos interações', menos]] as const).map(([nome, lista]) => (
              <div key={nome} className="rk-col">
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
