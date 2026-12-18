import { useCallback, useEffect, useRef, useState } from 'react';

export type SituacaoApi = 'ocioso' | 'atualizando' | 'falhou';
interface StatusApi { estado: SituacaoApi; ultima_atualizacao: string | null; ultimo_erro: string | null }

const get = async (): Promise<StatusApi | null> => {
  try {
    const r = await fetch('./api/status', { cache: 'no-store' });
    if (!r.ok) return null;
    const j = (await r.json()) as StatusApi;
    return j && typeof j.estado === 'string' ? j : null;
  } catch { return null; }
};

/**
 * Botão "Atualizar agora". `disponivel` só é true se a API responder (arquivos estáticos puros: botão escondido).
 * Consulta /api/status a cada 4 s enquanto atualiza e a cada 60 s em repouso; ao mudar `ultima_atualizacao`,
 * chama `recarregar` (sem recarregar a página).
 */
export function useAtualizacao(recarregar: () => Promise<void>) {
  const [disponivel, setDisponivel] = useState(false);
  const [estado, setEstado] = useState<SituacaoApi>('ocioso');
  const [erro, setErro] = useState<string | null>(null);
  const [reinicio, setReinicio] = useState(0); // incrementa para consultar já (após o clique)
  const ultima = useRef<string | null | undefined>(undefined);

  const aplicar = useCallback(async (s: StatusApi) => {
    setEstado(s.estado);
    setErro(s.estado === 'falhou' ? s.ultimo_erro : null);
    if (s.estado === 'atualizando') return;
    if (ultima.current !== undefined && s.ultima_atualizacao !== ultima.current) await recarregar().catch(() => undefined);
    ultima.current = s.ultima_atualizacao;
  }, [recarregar]);

  useEffect(() => {
    let vivo = true;
    let timer: number | undefined;
    const ciclo = async () => {
      const s = await get();
      if (!vivo) return;
      setDisponivel(s !== null);
      if (s) await aplicar(s);
      if (vivo) timer = window.setTimeout(ciclo, s?.estado === 'atualizando' ? 4000 : 60000);
    };
    void ciclo();
    return () => { vivo = false; window.clearTimeout(timer); };
  }, [aplicar, reinicio]);

  const atualizarAgora = useCallback(async () => {
    setEstado('atualizando');
    try { await fetch('./api/atualizar', { method: 'POST' }); } catch { setErro('Sem resposta da API.'); }
    setReinicio((n) => n + 1);
  }, []);

  return { disponivel, estado, erro, atualizarAgora };
}
