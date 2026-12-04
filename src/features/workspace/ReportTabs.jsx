import { useId } from 'react';

export default function ReportTabs({ label, views, value, onChange, children }) {
  const id = useId();
  const selected = views.findIndex(view => view.id === value);
  function handleKey(event) {
    const count = views.length;
    const next = { ArrowLeft: (selected + count - 1) % count, ArrowRight: (selected + 1) % count, Home: 0, End: count - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(views[next].id);
    event.currentTarget.children[next].focus();
  }
  return <>
    <div className="report-tabs" role="tablist" aria-label={label} onKeyDown={handleKey}>
      {views.map(({ id: key, label: name, icon: Icon }, index) => <button key={key} id={id + '-tab-' + index}
        className="rw-action" type="button" role="tab" aria-controls={id + '-panel'}
        aria-selected={index === selected} tabIndex={index === selected ? 0 : -1} onClick={() => onChange(key)}>
        <Icon size={15} aria-hidden="true"/>{name}
      </button>)}
    </div>
    <div className="report-tab-panel" id={id + '-panel'} role="tabpanel" aria-labelledby={id + '-tab-' + selected} tabIndex={0}>
      {children}
    </div>
  </>;
}
