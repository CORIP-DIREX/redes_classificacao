import type { Pesos, Post, Proposta } from '../types';

/** soma que preserva "sem dado": null só quando nenhuma parcela existe */
export const soma = (...v: (number | null)[]) => v.reduce<number | null>((s, x) => (x === null ? s : (s ?? 0) + x), null);

/** Interações = curtidas + comentários + compartilhamentos (nunca a coluna calculada da planilha). */
export const interacoes = (p: Post) => soma(p.curtidas, p.comentarios, p.compartilhamentos);
/** Repercussão (Corip) = visualizações + interações. */
export const repercussao = (p: Post) => soma(p.visualizacoes, interacoes(p));
/** Índice de Desempenho (Repercussão Composta): parcela vazia vale zero, como na planilha. */
export function indice(p: Post, w: Pesos): number | null {
  if (p.visualizacoes === null && interacoes(p) === null) return null;
  return (p.compartilhamentos ?? 0) * w.compartilhamentos + (p.comentarios ?? 0) * w.comentarios
    + (p.curtidas ?? 0) * w.curtidas + (p.visualizacoes ?? 0) * w.visualizacoes;
}

export const titulo = (p: Post) => p.descricao?.split('\n').find((l) => l.trim())?.trim() || `${p.rede} · publicação sem descrição`;
export const urlDe = (p: Post) => (/^https?:\/\//i.test(p.link) ? p.link : null);

export interface Grupo {
  id: string; info: Proposta; posts: Post[]; tag: boolean;
  visualizacoes: number | null; comentarios: number | null; interacoes: number | null; indice: number | null;
}

const SEM_INFO: Proposta = { ementa: null, tema: null, link: null };

export function porProposta(posts: Post[], propostas: Record<string, Proposta>, w: Pesos): Grupo[] {
  const m = new Map<string, Grupo>();
  for (const p of posts) {
    if (!p.proposta) continue;
    let g = m.get(p.proposta);
    if (!g) m.set(p.proposta, (g = { id: p.proposta, info: propostas[p.proposta] ?? SEM_INFO, posts: [], tag: false, visualizacoes: null, comentarios: null, interacoes: null, indice: null }));
    g.posts.push(p);
    g.tag ||= p.tag;
    g.visualizacoes = soma(g.visualizacoes, p.visualizacoes);
    g.comentarios = soma(g.comentarios, p.comentarios);
    g.interacoes = soma(g.interacoes, interacoes(p));
    g.indice = soma(g.indice, indice(p, w));
  }
  return [...m.values()];
}

/** 5 maiores e 5 menores por interações; quem está no topo não repete embaixo; sem dado fica de fora. */
export function extremos<T>(itens: T[], valor: (t: T) => number | null, desempate: (t: T) => number | null, n = 5) {
  const ord = itens.filter((t) => valor(t) !== null).sort((a, b) => valor(b)! - valor(a)! || (desempate(b) ?? 0) - (desempate(a) ?? 0));
  const mais = ord.slice(0, n);
  return { mais, menos: ord.slice(mais.length).slice(-n).reverse() };
}
