import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PRESETS, presetRange, type Range } from '../domain/filters';
import { fmtDate } from '../domain/format';
import type { Dataset } from '../types';

export interface FilterProps { ds: Dataset; range: Range; setRange: (r: Range) => void; onClear: () => void; active: number; summary: string; children: ReactNode }

/** Os campos (e a ordem) são os do relatório original; cada aba monta os seus em `children`. */
function Bar({ onClear, children }: FilterProps) {
  return (
    <section className="filters" aria-label="Filtros">
      <div className="f-grid">{children}</div>
      <button type="button" className="btn sm f-clear" onClick={onClear}>Redefinir filtros</button>
    </section>
  );
}

/** "Selecionar período": um único seletor, com atalhos e datas. */
export function Periodo({ ds, range, setRange }: { ds: Dataset; range: Range; setRange: (r: Range) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);
  const setDate = (which: 'start' | 'end', iso: string) => {
    if (!iso) return;
    const r = { ...range, [which]: iso < ds.inicio ? ds.inicio : iso > ds.fim ? ds.fim : iso, preset: 'custom' };
    if (r.start > r.end) { if (which === 'start') r.end = r.start; else r.start = r.end; }
    setRange(r);
  };
  return (
    <div className="pop f-periodo" ref={ref}>
      <button type="button" className="inp pop-btn" aria-haspopup="dialog" aria-expanded={open} aria-label="Selecionar período" onClick={() => setOpen(!open)}>
        <span><small>Selecionar período</small>{fmtDate(range.start)} a {fmtDate(range.end)}</span><span aria-hidden>▾</span>
      </button>
      {open && (
        <div className="pop-panel" role="dialog" aria-label="Selecionar período">
          <div className="f-atalhos">
            {PRESETS.map((p) => <button type="button" key={p.id} className="btn sm" aria-pressed={range.preset === p.id} onClick={() => { setRange(presetRange(ds, p.id)); setOpen(false); }}>{p.label}</button>)}
          </div>
          <label>de <input className="inp" type="date" value={range.start} min={ds.inicio} max={ds.fim} onChange={(e) => setDate('start', e.target.value)} /></label>
          <label>até <input className="inp" type="date" value={range.end} min={ds.inicio} max={ds.fim} onChange={(e) => setDate('end', e.target.value)} /></label>
        </div>
      )}
    </div>
  );
}

export const DataInfo = ({ label, iso }: { label: string; iso: string | null }) => (
  <div className="f-data"><small>{label}</small><b>{iso ? fmtDate(iso) : '—'}</b></div>
);

/** Padrão do dashboard integrado: filtros no topo e, ao rolar, uma barra fixa encolhida sob o menu. */
export function StickyFilters(props: FilterProps) {
  const { range, active, summary } = props;
  const anchor = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  const [open, setOpen] = useState(false);
  const [navH, setNavH] = useState(0);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const nav = document.querySelector<HTMLElement>('.nav');
      setNavH(nav?.offsetHeight ?? 0);
      const y = window.scrollY, down = y - last > 8;
      last = y;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      document.documentElement.style.setProperty('--lido', `${max > 0 ? Math.min(100, (y / max) * 100) : 0}%`);
      const past = !!anchor.current && anchor.current.getBoundingClientRect().bottom <= (nav?.offsetHeight ?? 0) - 120;
      setStuck(past);
      const busy = !!document.querySelector('.filters-float [aria-expanded="true"]') || !!document.activeElement?.closest('.filters-float input');
      if (!past || (down && !busy)) setOpen(false);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);
  return (
    <>
      <div ref={anchor}><Bar {...props} /></div>
      {stuck && (
        <div className="filters-float" style={{ top: navH }}>
          <div className="wrap">
            {!open ? (
              <div className="filters-compact" role="group" aria-label="Filtros (resumo)">
                <button type="button" className="fc-nets" onClick={() => setOpen(true)}><b>{summary}</b></button>
                <span className="fc-dates">{fmtDate(range.start)} a {fmtDate(range.end)}</span>
                <button type="button" className="fc-open" onClick={() => setOpen(true)}>Filtros{active > 0 && <em>{active}</em>}<span className="fc-chev" aria-hidden>▾</span></button>
              </div>
            ) : (
              <div className="filters-open">
                <Bar {...props} />
                <button type="button" className="filters-toggle" onClick={() => setOpen(false)}>▴ Encolher</button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export const Group = ({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) => (
  <div className={`f-group ${className}`}><span className="f-label">{label}</span>{children}</div>
);
