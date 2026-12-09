import { ArrowLeft, Database } from 'lucide-react';
import { navigateBrowser } from '../../../app/routing/useBrowserRoute';
import { secondary, Status } from '../../user-management/UserUi';
import './admin-database-console.css';

export default function AdminDatabaseHeader({ provider, title, endpoint, state, children }) {
  return <header className="admin-db-header">
    <button type="button" className={secondary} onClick={() => navigateBrowser('/connections')}><ArrowLeft size={15}/> Connections</button>
    <div className="db-console-header admin-db-identity">
      <div className="flex min-w-0 items-start gap-3">
        <span className="db-console-icon shrink-0"><Database size={22}/></span>
        <div className="min-w-0">
          <span className="db-console-provider">{provider}</span>
          <h1 className="break-words text-xl font-semibold">{title || 'Database console'}</h1>
          {endpoint && <p className="mt-1 break-all font-mono text-xs">{endpoint}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Status tone={state === 'Connected' ? 'green' : state === 'Disconnected' ? 'neutral' : 'amber'}>{state}</Status>
        {children}
      </div>
    </div>
  </header>;
}
