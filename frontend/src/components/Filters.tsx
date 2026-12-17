import { useEffect, useRef, useState, type ReactNode } from 'react';
import { PRESETS, presetRange, type Range } from '../domain/filters';
import { fmtDate } from '../domain/format';
import type { Dataset } from '../types';
import { Segmented } from './ui';

export interface FilterProps { ds: Dataset; range: Range; setRange: (r: Range) => void; onClear: () => void; active: number; summary: string; children: ReactNode }

function Bar({ ds, range, setRange, onClear, children }: FilterProps) {
  const setDate = (which: 'start' | 'end', iso: string) => {
    if (!iso) return;
    const r = { ...range, [which]: iso < ds.inicio ? ds.inicio : iso > ds.fim ? ds.fim : iso, preset: 'custom' };
    if (r.start > r.end) { if (which === 'start') r.end = r.start; else r.start = r.end; }
    setRange(r);
  };
  return (
    <section className="filters" aria-label="Filtros">
      <div className="f-row f-extra f-top">{children}</div>
      <div className="f-row f-main f-bottom">
        <div className="f-group f-period">
          <span className="f-label">Período de Análise</span>
          <Segmented value={range.preset} label="Período de análise predefinido"
            options={[...PRESETS, ...(range.preset === 'custom' ? [{ id: 'custom', label: 'Personalizado' }] : [])]}
            onChange={(id) => { if (id !== 'custom') setRange(presetRange(ds, id)); }} />
        </div>
        <div className="f-group f-dates">
          <span className="f-label">Datas</span>
          <div className="flex">
            <label className="flex small nowrap">de <input className="inp" type="date" value={range.start} min={ds.inicio} max={ds.fim} onChange={(e) => setDate('start', e.target.value)} /></label>
            <label className="flex small nowrap">até <input className="inp" type="date" value={range.end} min={ds.inicio} max={ds.fim} onChange={(e) => setDate('end', e.target.value)} /></label>
          </div>
        </div>
        <button type="button" className="btn sm f-clear" onClick={onClear}>Redefinir filtros</button>
      </div>
    </section>
  );
}

/** Padrão do dashboard integrado: filtros no topo e, ao rolar, uma barra fixa encolhida sob o menu. */
export function StickyFilters(props: FilterProps) {
  const { ds, range, setRange, active, summary } = props;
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
                <div className="fc-periods" role="group" aria-label="Período de análise">
                  {PRESETS.map((p) => <button type="button" key={p.id} aria-pressed={range.preset === p.id} onClick={() => setRange(presetRange(ds, p.id))}>{p.label}</button>)}
                </div>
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

export const Group = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="f-group"><span className="f-label">{label}</span>{children}</div>
);
