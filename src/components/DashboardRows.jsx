import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './dashboard-rows.css';

export default function DashboardRows({ rows, label, filterKey, hideSinglePage = false, fixedPageSize, children }) {
  const [selectedSize, setSize] = useState(5);
  const size = fixedPageSize ?? selectedSize;
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages);
  const start = (current - 1) * size;
  const end = Math.min(start + size, rows.length);
  useEffect(() => setPage(1), [filterKey]);
  useEffect(() => setPage(previous => Math.min(previous, pages)), [pages]);

  return <div className="dashboard-rows">
    {children(rows.slice(start, end))}
    {rows.length > (hideSinglePage ? fixedPageSize ?? 5 : 0) && <nav className="dashboard-pager" aria-label={label + ' pagination'}>
      <span aria-live="polite">{start + 1}–{end} of {rows.length}</span>
      <div className="dashboard-pager-controls">
        {fixedPageSize == null && <label>Rows <select aria-label={label + ' rows per page'} value={size} onChange={event => {
          setSize(Number(event.target.value));
          setPage(1);
        }}><option value={5}>5</option><option value={10}>10</option></select></label>}
        <button type="button" aria-label={'Previous ' + label + ' page'} disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={16}/></button>
        <span>{current} / {pages}</span>
        <button type="button" aria-label={'Next ' + label + ' page'} disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight size={16}/></button>
      </div>
    </nav>}
  </div>;
}
