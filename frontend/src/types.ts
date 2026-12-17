export interface Post {
  data: string; rede: string; rede_local: string | null; assunto: string | null; midia: string | null;
  projeto: string | null; tag: boolean; autor: string | null; descricao: string | null; link: string;
  visualizacoes: number | null; compartilhamentos: number | null; comentarios: number | null; curtidas: number | null;
  st_visitas: number | null; st_cliques: number | null; st_respostas: number | null; st_toques: number | null;
  collab: boolean; colaboradores: string | null; proposta: string | null;
}
export interface Proposta { ementa: string | null; tema: string | null; link: string | null }
export interface Pesos { compartilhamentos: number; comentarios: number; curtidas: number; visualizacoes: number }
export interface Dataset {
  geradoEm: string; inicio: string; fim: string; pesos: Pesos;
  posts: Post[]; propostas: Record<string, Proposta>;
}

export type PlatformId = 'instagram' | 'facebook' | 'tiktok' | 'x' | 'threads' | 'bluesky' | 'linkedin' | 'youtube' | 'youtube_shorts' | 'kwai' | 'pinterest';
