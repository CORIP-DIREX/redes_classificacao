import { useEffect, useState } from 'react';
import { Cover, Footer, Method, Nav, type TabId } from './components/Layout';
import { loadData } from './data/source';
import { presetRange, SEM_FILTRO_PAINEL, SEM_FILTRO_PROPOSTAS, type Range } from './domain/filters';
import { Painel } from './tabs/Painel';
import { Propostas } from './tabs/Propostas';
import type { Dataset } from './types';
import './styles/global.css';
import './styles/painel.css';

function Shell({ ds }: { ds: Dataset }) {
  const [tab, setTab] = useState<TabId>('propostas');
  const [method, setMethod] = useState(false);
  const [range, setRange] = useState<Range>(() => presetRange(ds, '90'));
  const [propostas, setPropostas] = useState(SEM_FILTRO_PROPOSTAS);
  const [painel, setPainel] = useState(SEM_FILTRO_PAINEL);
  const reset = () => { setRange(presetRange(ds, '90')); setPropostas(SEM_FILTRO_PROPOSTAS); setPainel(SEM_FILTRO_PAINEL); };
  return (
    <>
      <Cover ds={ds} />
      <Nav tab={tab} setTab={(t) => { setTab(t); window.scrollTo({ top: 0 }); }} onMethod={() => setMethod(true)} />
      <main>
        <div className="wrap" role="tabpanel">
          {tab === 'propostas'
            ? <Propostas ds={ds} range={range} setRange={setRange} filtros={propostas} setFiltros={setPropostas} onClear={reset} />
            : <Painel ds={ds} range={range} setRange={setRange} filtros={painel} setFiltros={setPainel} onClear={reset} />}
        </div>
      </main>
      <Footer ds={ds} />
      {method && <Method onClose={() => setMethod(false)} />}
    </>
  );
}

export default function App() {
  const [ds, setDs] = useState<Dataset | null>(null);
  const [erro, setErro] = useState('');
  const [pct, setPct] = useState(0);
  useEffect(() => { loadData(setPct).then(setDs).catch((e: Error) => setErro(e.message)); }, []);
  if (erro) return <div className="wrap" style={{ padding: 40 }}><div className="notice warn">Não foi possível carregar os dados de <code>docs/dados/</code>: {erro}. Rode <code>python main.py</code> e sirva a pasta <code>docs</code> por HTTP (abrir o arquivo direto não funciona).</div></div>;
  if (!ds) return <div className="wrap" style={{ padding: 40 }} role="status">Carregando dados… {pct}%</div>;
  return <Shell ds={ds} />;
}
