import { useState } from 'react';
import { primary, secondary } from './UserUi';

const modes = [
  ['all', 'All selected'],
  ['department', 'By department'],
  ['individual', 'Per user'],
  ['pending', 'Set later'],
];
const passwordPattern = '(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9\\s]).{8,128}';

export default function UserImportPasswordDialog({ rows, onClose, onImport }) {
  const [mode, setMode] = useState('all');
  const [values, setValues] = useState(() => new Map());
  const departments = new Map();
  for (const row of rows) {
    const department = row.profile.department ?? '';
    if (!departments.has(department)) departments.set(department, []);
    departments.get(department).push(row.id);
  }
  const entries = {
    all: [{ id: 'all', label: 'Shared temporary password', rowIds: rows.map(row => row.id) }],
    department: Array.from(departments, ([department, rowIds]) => ({
      id: department, label: `${department || 'No department'} · ${rowIds.length} users`, rowIds,
    })),
    individual: rows.map(row => ({
      id: row.id, label: row.profile.displayName, detail: row.profile.email, rowIds: [row.id],
    })),
    pending: [],
  }[mode];
  const activeCount = entries.reduce((count, entry) => count + (values.get(entry.id) ? entry.rowIds.length : 0), 0);
  function submit(event) {
    event.preventDefault();
    onImport(entries.filter(entry => values.get(entry.id)).map(entry => ({
      rowIds: entry.rowIds, password: values.get(entry.id),
    })));
  }

  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4">
    <form role="dialog" aria-modal="true" aria-labelledby="confirm-user-import" onSubmit={submit} onKeyDown={event => { if (event.key === 'Escape') onClose(); }} className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-xl bg-white p-5 shadow-xl">
      <h2 id="confirm-user-import" className="font-semibold">Import {rows.length} selected {rows.length === 1 ? 'user' : 'users'}</h2>
      <fieldset className="mt-4">
        <legend className="mb-2 text-xs font-semibold text-slate-600">Temporary passwords</legend>
        <div className="flex flex-wrap gap-2">
          {modes.map(([value, label]) => <button key={value} type="button" className={mode === value ? primary : secondary} aria-pressed={mode === value} onClick={() => { if (mode !== value) { setMode(value); setValues(new Map()); } }}>{label}</button>)}
        </div>
      </fieldset>
      {mode !== 'pending' && <p className="mt-3 text-xs text-slate-500">Use 8–128 characters with uppercase, lowercase, a number and a special character. {mode === 'department' || mode === 'individual' ? 'Blank entries stay pending.' : 'Everyone in this selection starts with the same password.'}</p>}
      {entries.length > 0 && <div className="mt-3 min-h-0 space-y-2 overflow-y-auto pr-1">
        {entries.map(({ id, label, detail }) => <label key={id} className="grid items-center gap-2 rounded-lg bg-slate-50 p-2 text-xs text-slate-700 sm:grid-cols-2">
          <span className="min-w-0 break-words font-semibold">{label}{detail && <span className="block font-normal text-slate-500">{detail}</span>}</span>
          <input className="auth-input" type="password" autoComplete="new-password" minLength={8} maxLength={128} pattern={passwordPattern} required={mode === 'all'} value={values.get(id) ?? ''} onChange={event => { const value = event.target.value; setValues(current => new Map(current).set(id, value)); }}/>
        </label>)}
      </div>}
      <p className="mt-4 text-xs text-slate-600">{activeCount} active after import · {rows.length - activeCount} pending activation. MFA is required.</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={secondary} onClick={onClose}>Cancel</button>
        <button type="submit" className={primary}>Import users</button>
      </div>
    </form>
  </div>;
}
