import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, LogOut, UserRound, X } from 'lucide-react';

export default function AccountMenu({ name, email, role, companyName, onProfile, onSignOut, actions = [] }) {
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const trigger = useRef(null);
  const dialog = useRef(null);
  const menuId = useId();
  const profileTitle = useId();
  const displayName = name?.trim() || email || role;
  const company = companyName?.trim();

  useEffect(() => {
    if (!open) return;
    const dismiss = event => {
      if (!container.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  function run(action) {
    setOpen(false);
    trigger.current?.focus();
    action();
  }

  function showProfile() {
    if (onProfile) onProfile();
    else dialog.current?.showModal();
  }

  return (
    <div ref={container} className="relative min-w-0 max-w-full"
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={event => {
        if (event.key === 'Escape' && open) {
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}>
      <button ref={trigger} type="button" className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-lg px-2"
        aria-label={`Account menu for ${displayName}`} aria-expanded={open} aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(value => !value)}>
        <span className="min-w-0 max-w-[clamp(4rem,12vw,12rem)] truncate text-sm font-semibold" title={displayName}>{displayName}</span>
        <UserRound size={18} aria-hidden="true" className="shrink-0" />
        <ChevronDown size={13} aria-hidden="true" className="shrink-0" />
      </button>
      {open && <div id={menuId} className="account-menu-panel absolute end-0 top-full z-40 mt-2 grid w-64 max-w-[calc(100vw-1.5rem)] gap-1 rounded-xl border bg-[var(--app-canvas)] p-2 shadow-lg">
        <div className="mb-1 min-w-0 border-b px-2 pb-2 pt-1">
          <div className="truncate text-sm font-semibold" title={displayName}>{displayName}</div>
          <div className="text-xs">{role}</div>
          {company && <div className="mt-1 break-words text-xs font-medium">{company}</div>}
        </div>
        <button type="button" className="account-menu-action" onClick={() => run(showProfile)}>
          <UserRound size={16} aria-hidden="true" /> Profile
        </button>
        {actions.map(({ label, icon: Icon, onSelect, disabled }) =>
          <button key={label} type="button" className="account-menu-action" disabled={disabled} onClick={() => run(onSelect)}>
            <Icon size={16} aria-hidden="true" /> {label}
          </button>
        )}
        <button type="button" className="account-menu-action" onClick={() => run(onSignOut)}>
          <LogOut size={16} aria-hidden="true" /> Sign out
        </button>
      </div>}
      {!onProfile && <dialog ref={dialog} aria-labelledby={profileTitle}
        className="account-profile-dialog m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl border p-5" onClose={() => trigger.current?.focus()}>
        <div className="flex items-center justify-between gap-4 border-b pb-3">
          <h2 id={profileTitle} className="text-base font-semibold">Profile</h2>
          <form method="dialog">
            <button type="submit" aria-label="Close profile" className="rounded-lg p-2"><X size={16} aria-hidden="true" /></button>
          </form>
        </div>
        <dl className="mt-4 grid gap-3 break-words text-sm">
          <div><dt className="text-xs">Name</dt><dd className="font-medium">{displayName}</dd></div>
          {email && <div><dt className="text-xs">Email</dt><dd className="font-medium">{email}</dd></div>}
          <div><dt className="text-xs">Role</dt><dd className="font-medium">{role}</dd></div>
          {company && <div><dt className="text-xs">Organization</dt><dd className="font-medium">{company}</dd></div>}
        </dl>
      </dialog>}
    </div>
  );
}
