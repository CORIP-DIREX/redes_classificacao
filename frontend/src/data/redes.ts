import { PLATFORM_LOGO } from './logos';

/** Ordem de exibição (Instagram primeiro) e logotipo de cada rede. */
export const ORDEM_REDES = ['Instagram', 'Facebook', 'TikTok', 'X', 'Threads', 'Bluesky', 'LinkedIn', 'YouTube', 'Kwai', 'Pinterest'];
export const logoDe = (rede: string): string | undefined => (PLATFORM_LOGO as Record<string, string>)[rede.toLowerCase()];
export const ordenarRedes = (r: string[]) => [...r].sort((a, b) => (ORDEM_REDES.indexOf(a) + 1 || 99) - (ORDEM_REDES.indexOf(b) + 1 || 99));
