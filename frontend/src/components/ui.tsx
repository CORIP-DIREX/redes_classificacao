import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { logoDe } from '../data/redes';
import { norm } from '../domain/format';

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;

export function Logo({ rede, size = 18 }: { rede: string; size?: number }) {
  const src = logoDe(rede);
  return src ? <img className="plogo" src={src} alt="" width={size} height={size} draggable={false} />
    : <span className="plogo-txt" style={{ width: size, height: size }} aria-hidden>{rede.slice(0, 2)}</span>;
}
export const Rede = ({ rede }: { rede: string }) => <span className="badge"><Logo rede={rede} />{rede}</span>;

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => <button type="button" key={o.id} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>)}
    </div>
  );
}

/** Seleção múltipla com busca. Listas longas mostram só os primeiros resultados. */
export function MultiSelect({ label, options, value, onChange, allLabel = 'Todos' }: { label: string; options: string[]; value: string[]; onChange: (v: string[]) => void; allLabel?: string }) {
  const [open, setOpen] = useState(false);
  const [busca, setBusca] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) { setBusca(''); return; }
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', h); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);
  const q = norm(busca.trim());
  const found = q ? options.filter((o) => norm(o).includes(q)) : options;
  const shown = [...value, ...found.filter((o) => !value.includes(o))].slice(0, 80);
  const text = value.length === 0 ? allLabel : value.length === 1 ? value[0] : `${value.length} selecionados`;
  return (
    <div className="pop" ref={ref}>
      <button type="button" className="inp pop-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>
        <span className="pop-txt">{text}</span><span aria-hidden>▾</span>
      </button>
      {open && (
        <div className="pop-panel" role="listbox" aria-label={label}>
          {options.length > 6 && <input className="inp pop-search" type="search" placeholder="Pesquisar…" aria-label={`Pesquisar em ${label}`} value={busca} autoFocus onChange={(e) => setBusca(e.target.value)} />}
          <label><input type="checkbox" checked={value.length === 0} onChange={() => onChange([])} /> <b>{allLabel}</b></label>
          {shown.map((o) => (
            <label key={o}><input type="checkbox" checked={value.includes(o)} onChange={() => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])} /> {o}</label>
          ))}
          {q && !found.length && <div className="grp">Nenhum resultado</div>}
          {found.length > shown.length && <div className="grp">Mais {found.length - shown.length}: refine a busca</div>}
        </div>
      )}
    </div>
  );
}

export interface Col<T> { id: string; label: string; num?: boolean; render: (r: T) => ReactNode; sort?: (r: T) => number | string | null }

export function DataTable<T>({ rows, cols, rowKey, pageSize, defaultSort, totals }: { rows: T[]; cols: Col<T>[]; rowKey: (r: T) => string; pageSize: number; defaultSort: string; totals?: Record<string, ReactNode> }) {
  const [sort, setSort] = useState({ id: defaultSort, desc: true });
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [rows]);
  const sorted = useMemo(() => {
    const f = cols.find((c) => c.id === sort.id)?.sort;
    if (!f) return rows;
    return [...rows].sort((a, b) => {
      const x = f(a), y = f(b);
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0;
      return sort.desc ? -r : r;
    });
    // cols é recriado a cada render; a ordem só depende das linhas e da coluna escolhida
  }, [rows, sort]); // eslint-disable-line
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const shown = sorted.slice(page * pageSize, (page + 1) * pageSize);
  return (
    <>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>{cols.map((c) => (
              <th key={c.id} className={`${c.num ? 'num ' : ''}${c.sort ? 'sortable' : ''}`} aria-sort={sort.id === c.id ? (sort.desc ? 'descending' : 'ascending') : undefined}
                onClick={c.sort ? () => setSort((s) => ({ id: c.id, desc: s.id === c.id ? !s.desc : true })) : undefined}>
                {c.label}{sort.id === c.id ? (sort.desc ? ' ↓' : ' ↑') : ''}
              </th>
            ))}</tr>
          </thead>
          <tbody>
            {shown.map((r) => <tr key={rowKey(r)}>{cols.map((c) => <td key={c.id} className={c.num ? 'num' : ''}>{c.render(r)}</td>)}</tr>)}
            {!shown.length && <tr><td colSpan={cols.length}><Empty>Nenhum registro para os filtros selecionados.</Empty></td></tr>}
          </tbody>
          {totals && !!shown.length && <tfoot><tr>{cols.map((c, i) => <td key={c.id} className={c.num ? 'num' : ''}>{i === 0 ? 'Total' : totals[c.id]}</td>)}</tr></tfoot>}
        </table>
      </div>
      {sorted.length > pageSize && (
        <div className="pager">
          <span>{(page * pageSize + 1).toLocaleString('pt-BR')}–{Math.min(sorted.length, (page + 1) * pageSize).toLocaleString('pt-BR')} de {sorted.length.toLocaleString('pt-BR')}</span>
          <span className="flex">
            <button type="button" className="btn sm" disabled={page === 0} onClick={() => setPage(page - 1)}>← Anterior</button>
            <button type="button" className="btn sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Próxima →</button>
          </span>
        </div>
      )}
    </>
  );
}

export function Modal({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
  return (
    <div className="scrim center" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={label}>{children}</div>
    </div>
  );
}
