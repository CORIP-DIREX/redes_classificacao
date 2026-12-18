import rodape from '../assets/rodape-camara.png';
import { fmtDate, fmtInt } from '../domain/format';
import type { useAtualizacao } from '../data/atualizar';
import type { Dataset } from '../types';
import { Modal } from './ui';

export type TabId = 'propostas' | 'painel';
const TABS: { id: TabId; label: string; sub: string }[] = [
  { id: 'propostas', label: 'Propostas', sub: 'Repercussão das proposições e rankings' },
  { id: 'painel', label: 'Painel Redes', sub: 'Todas as publicações, collabs e exportação' },
];

export function Cover({ ds, atualizacao }: { ds: Dataset; atualizacao: ReturnType<typeof useAtualizacao> }) {
  const { disponivel, estado, erro, atualizarAgora } = atualizacao;
  return (
    <header className="cover">
      <div className="wrap cover-in">
        <span className="selo">REDES SOCIAIS DA CÂMARA</span>
        <h1>Redes Sociais · Classificação</h1>
        <div className="cover-row">
          <span className="strip">Atualizado até {fmtDate(ds.fim)}<small>gerado em {new Date(ds.geradoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</small></span>
          {disponivel && (
            <button type="button" className="btn dark" disabled={estado === 'atualizando'} onClick={() => void atualizarAgora()}>
              {estado === 'atualizando' ? 'Atualizando…' : 'Atualizar agora'}
            </button>
          )}
          {disponivel && estado === 'falhou' && <span className="demo-flag" role="alert" title={erro ?? ''}>Última atualização falhou; dados anteriores mantidos</span>}
        </div>
      </div>
    </header>
  );
}

export function Nav({ tab, setTab, onMethod }: { tab: TabId; setTab: (t: TabId) => void; onMethod: () => void }) {
  return (
    <nav className="nav" aria-label="Seções do painel">
      <div className="wrap nav-in" role="tablist">
        {TABS.map((t) => (
          <button type="button" key={t.id} role="tab" className="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}<small>{t.sub}</small></button>
        ))}
        <button type="button" className="btn dark nav-btn" onClick={onMethod}>Metodologia</button>
        <span className="brand-seal bs-bar nav-brand" role="img" aria-label="Desenvolvido por Corip-Direx">
          <span className="bs-rule" aria-hidden />
          <span className="bs-text" aria-hidden><small>Desenvolvido por</small><span className="bs-name">Corip-Direx</span></span>
        </span>
      </div>
    </nav>
  );
}

export function Method({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} label="Metodologia">
      <div className="flex between" style={{ marginBottom: 14 }}>
        <h2 className="modal-title">Metodologia</h2>
        <button type="button" className="x" onClick={onClose} aria-label="Fechar">×</button>
      </div>
      <dl className="kv kv-wide">
        <dt>Fonte</dt><dd>Planilha “Consolidado Redes Sociais - Simplificado”, somente leitura. Publicações repetidas (mesmo link na mesma rede) contam uma vez.</dd>
        <dt>Visualizações</dt><dd>Contagem de visualizações informada pela planilha em cada publicação.</dd>
        <dt>Interações</dt><dd>Curtidas + comentários + compartilhamentos. A coluna de interações calculada na planilha não é usada.</dd>
        <dt>Repercussão (Corip)</dt><dd>Visualizações + interações.</dd>
        <dt>Repercussão Composta</dt><dd>Compartilhamentos × 0,0875 + comentários × 0,125 + curtidas × 0,025 + visualizações × 0,0125.</dd>
        <dt>Aba Propostas</dt><dd>Considera a primeira proposição (Prop 1) de cada publicação.</dd>
        <dt>Rankings</dt><dd>5 maiores e 5 menores por interações, na rede escolhida. Quem não tem nenhuma das três métricas fica de fora; publicações recentes ainda podem subir.</dd>
        <dt>Collab</dt><dd>“Colab” = sim, tipo de mídia “- Colab” ou mais de um autor. Os nomes vêm de “Autor Colab” e “Autor”; publicações ainda não verificadas aparecem como “Não”.</dd>
        <dt>n/d</dt><dd>A fonte não informa o dado (diferente de zero).</dd>
      </dl>
    </Modal>
  );
}

export function Footer({ ds }: { ds: Dataset }) {
  return (
    <footer>
      <div className="foot"><div className="wrap"><img src={rodape} alt="Coordenação de Relacionamento, Inteligência e Participação · Diretoria Executiva de Comunicação e Mídias Digitais · 200 anos da Câmara dos Deputados" /></div></div>
      <div className="foot-note"><div className="wrap">Uso interno · {fmtInt(ds.posts.length)} publicações de {fmtDate(ds.inicio)} a {fmtDate(ds.fim)}.</div></div>
    </footer>
  );
}
