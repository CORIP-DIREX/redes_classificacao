import type { Dataset, Pesos, Post, Proposta } from '../types';

interface Manifest { gerado_em: string; periodo: { inicio: string; fim: string }; particoes: string[]; pesos_indice: Pesos }
interface Colunar { colunas: string[]; linhas: unknown[][] }

async function json<T>(path: string): Promise<T> {
  const r = await fetch(`./dados/${path}`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return (await r.json()) as T;
}

export async function loadData(onProgress: (pct: number) => void): Promise<Dataset> {
  const m = await json<Manifest>('manifest.json');
  const total = m.particoes.length + 1;
  let done = 0;
  const tick = <T,>(v: T) => { onProgress(Math.round((++done / total) * 100)); return v; };
  const [propostas, ...parts] = await Promise.all([
    json<Record<string, Proposta>>('propostas.json').then(tick),
    ...m.particoes.map((p) => json<Colunar>(p).then(tick)),
  ]);
  const posts: Post[] = [];
  for (const t of parts as Colunar[]) {
    for (const l of t.linhas) {
      const o: Record<string, unknown> = {};
      t.colunas.forEach((c, i) => (o[c] = l[i]));
      posts.push(o as unknown as Post);
    }
  }
  posts.sort((a, b) => b.data.localeCompare(a.data));
  return { geradoEm: m.gerado_em, inicio: m.periodo.inicio, fim: m.periodo.fim, pesos: m.pesos_indice, posts, propostas: propostas as Record<string, Proposta> };
}
