import { addDays, norm } from './format';
import { titulo } from './metrics';
import type { Dataset, Post } from '../types';

export const PRESETS = [
  { id: '7', label: '7 dias', days: 7 },
  { id: '30', label: '30 dias', days: 30 },
  { id: '90', label: '90 dias', days: 90 },
  { id: '180', label: '180 dias', days: 180 },
  { id: '365', label: '12 meses', days: 365 },
  { id: 'tudo', label: 'Todo o período', days: 0 },
];
export interface Range { start: string; end: string; preset: string }
export function presetRange(ds: Dataset, id: string): Range {
  const days = PRESETS.find((p) => p.id === id)?.days ?? 0;
  const start = days ? addDays(ds.fim, 1 - days) : ds.inicio;
  return { start: start < ds.inicio ? ds.inicio : start, end: ds.fim, preset: id };
}

export interface FiltrosPropostas { redes: string[]; proposicoes: string[]; temas: string[]; projeto: string[]; postagens: string[] }
export interface FiltrosPainel { redes: string[]; locais: string[]; midias: string[]; assuntos: string[]; collab: 'todos' | 'sim' | 'nao'; busca: string }
export const SEM_FILTRO_PROPOSTAS: FiltrosPropostas = { redes: [], proposicoes: [], temas: [], projeto: [], postagens: [] };
export const SEM_FILTRO_PAINEL: FiltrosPainel = { redes: [], locais: [], midias: [], assuntos: [], collab: 'todos', busca: '' };

const tem = (lista: string[], v: string | null) => !lista.length || (v !== null && lista.includes(v));
export const noPeriodo = (p: Post, start: string, end: string) => p.data >= start && p.data <= end;

/** Aba Propostas: só publicações ligadas a uma proposta (Prop 1). Não filtra período. */
export function filtrarPropostas(ds: Dataset, f: FiltrosPropostas): Post[] {
  const escolhidas = new Set(f.postagens);
  return ds.posts.filter((p) => p.proposta !== null && tem(f.redes, p.rede) && tem(f.proposicoes, p.proposta)
    && tem(f.temas, ds.propostas[p.proposta]?.tema ?? null) && tem(f.projeto, p.projeto)
    && (!escolhidas.size || escolhidas.has(titulo(p))));
}

export function filtrarPainel(posts: Post[], f: FiltrosPainel): Post[] {
  const q = norm(f.busca.trim());
  return posts.filter((p) => tem(f.redes, p.rede) && tem(f.locais, p.rede_local) && tem(f.midias, p.midia) && tem(f.assuntos, p.assunto)
    && (f.collab === 'todos' || p.collab === (f.collab === 'sim'))
    && (!q || norm(`${p.descricao ?? ''} ${p.colaboradores ?? ''} ${p.link}`).includes(q)));
}
