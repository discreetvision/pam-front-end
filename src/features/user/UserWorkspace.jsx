import { getCurrentLocation } from '../session-access/browserLocation';
import RecentCommandActivity from '../sessions/RecentCommandActivity';
import useModalFocus from '../../shared/hooks/useModalFocus';
import {Terminal,Globe,X} from 'lucide-react';
import {resourcePaths} from './routing/resourcePaths.mjs';
import { useEffect, useState } from 'react';
import { LayoutDashboard, Database, ClipboardList, Monitor, UserRound, Plus, Search } from 'lucide-react';
import WorkspaceShell, { Empty, Panel } from '../../shared/ui/workspace/WorkspaceShell';
import { workspaceApi, active } from '../../shared/api/workspaceApi';
import useUserRoute, { navigateUser } from './routing/useUserRoute';
import { userPaths, withQuery, connectionPath } from './routing/userRoutes.mjs';
import { UserDashboard, UserAssets, UserRequests, UserSessions, UserProfile, UserRequestForm } from './UserWorkspaceViews';
import SessionEvidence from '../audit/SessionEvidence';
import { UserLink, LoadingCards } from './UserWorkspaceUi';
import './user-workspace.css';

const tabs = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'My Assets', icon: Database },
  { label: 'My Requests', icon: ClipboardList },
  { label: 'My Sessions', icon: Monitor },
  { label: 'Profile', icon: UserRound },
].map(tab => ({ ...tab, href: userPaths[tab.label] }));
const descriptions = {
  'My Assets': 'Your assigned resources. Your next secure connection.',
  'My Requests': 'Follow your access requests from submission to review.',
  'My Sessions': 'Your connections and the work behind them.',
  Profile: 'Your identity, security and personal preferences.',
};

export default function UserWorkspace({ token, data, sessions, busy: connectionBusy, error: connectionError, onRefresh, onLogout, onPasswordChanged, revision, children }) {
  const route = useUserRoute();
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [version, setVersion] = useState(0);
  const [connectionChoice,setConnectionChoice]=useState(null);
  useModalFocus(!!connectionChoice,()=>setConnectionChoice(null),false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [sessionView, setSessionView] = useState(() => new URLSearchParams(window.location.search).has('auditEvent') ? 'audit' : 'sessions');

  useEffect(() => {
    let live = true;
    setLoading(true);
    workspaceApi('/api/v1/user/workspace', token)
      .then(result => { if (live) { setWorkspace(result); setError(''); } })
      .catch(cause => { if (live) setError(cause.message); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [token, revision, version]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && route.tab !== 'Profile' && !route.newRequest && !saving) setVersion(value => value + 1);
    }, 30000);
    return () => clearInterval(timer);
  }, [route.tab, route.newRequest, saving]);

  useEffect(() => { setNotice(''); }, [route.path]);
  useEffect(() => {
    document.getElementById('workspace-content')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [route.path]);

  async function act(work) {
    if (saving) return false;
    setSaving(true); setError(''); setNotice('');
    try {
      const result = await work();
      setNotice(result?.message || 'Changes saved.');
      setVersion(value => value + 1);
      return true;
    } catch (cause) { setError(cause.message); return false; }
    finally { setSaving(false); }
  }

  const resources = resourcePaths(data?.resources || []);
  const requests = workspace?.requests || [];
  const liveSessions = sessions.filter(active);
  const pending = requests.filter(request => ['pending', 'lead_approved'].includes(request.status));
  const refreshing = loading || connectionBusy;
  const refresh = () => { onRefresh(); setVersion(value => value + 1); };
  const navigate = tab => navigateUser(userPaths[tab]);
  const filters = fields => navigateUser(withQuery(userPaths[route.tab], {
    q: route.search, status: route.status, view: route.view, ...fields,
  }), { replace: Object.hasOwn(fields, 'q') });
  const openConnection = resource => resource.asset.protocol === "SSH" ? navigateUser(connectionPath(resource.id)) : setConnectionChoice(resource);
  const chooseInterface = mode => {navigateUser(connectionPath(connectionChoice.id,null,mode));setConnectionChoice(null);};
  const assetName = id => resources.find(resource => resource.assetId === id)?.asset.name || workspace?.requestAssets.find(asset => asset.id === id)?.name || requests.find(r=>r.assetId===id)?.resourceName || 'Previously assigned asset';
  const assetLookup = data?.resources.find(resource => resource.id === route.assetId);
  const title = !route.found ? 'Page not found' : route.newRequest ? 'Request access' : route.assetId ? assetLookup?.asset.name || 'Secure connection' : route.requestId ? 'Request details' : route.sessionId ? 'Session details' : route.tab;

  return <WorkspaceShell
    className="user-panel"
    role="User" name={data?.user.displayName} email={data?.user.email} companyName={data?.user.organizationName}
    tabs={tabs} tab={route.tab} setTab={navigate} title={title}
    description={route.newRequest ? undefined : descriptions[route.tab]} pending={pending.length}
    busy={refreshing || saving} error={error || connectionError} notice={notice}
    onRefresh={refresh} onLogout={onLogout}
    headerSearch={<form className="up-global-search" role="search" onSubmit={event => { event.preventDefault(); navigateUser(withQuery(userPaths['My Assets'], { q: globalSearch.trim() })); }}><Search size={15}/><input aria-label="Search assigned assets" placeholder="Find an asset..." value={globalSearch} maxLength={120} onChange={event => setGlobalSearch(event.target.value)}/><kbd>Enter</kbd></form>}
    toolbar={route.path===userPaths['My Requests']&&<div className="up-heading-actions"><UserLink to="/user/requests/new" className="rw-action rw-primary"><Plus size={15}/>Request Access</UserLink></div>}
  >
    {!route.found ? <Panel title="This page is unavailable"><Empty title="We could not find that page" description="Use your workspace navigation to return to your assets, requests or sessions." action={<UserLink to={userPaths.Dashboard}>Back to Dashboard</UserLink>}/></Panel> : <>
      {connectionChoice&&<div className="rw-modal-backdrop"><section className="rw-modal" role="dialog" aria-modal="true" aria-labelledby="connect-choice-title"><div className="rw-panel-head"><div><h2 id="connect-choice-title">Connect to {connectionChoice.asset.name}</h2><p className="text-xs text-slate-500">Choose your interface</p></div><button className="rw-action" aria-label="Close connection chooser" onClick={()=>setConnectionChoice(null)}><X size={16}/></button></div><div className="up-connect-choices"><button onClick={()=>chooseInterface('terminal')}><Terminal size={26}/><strong>Terminal</strong><span>Command history and results in a terminal view.</span></button><button onClick={()=>chooseInterface('web')}><Globe size={26}/><strong>Web</strong><span>Run commands in the browser editor.</span></button></div></section></div>}
      {route.tab === 'Dashboard' && <><UserDashboard {...{ data, workspace, resources, requests, sessions, pending, liveSessions, openConnection, assetName }}/ ><RecentCommandActivity token={token} revision={revision}/></>}
      {route.tab === 'My Assets' && (route.assetId
        ? <div className="rw-stack"><div className="up-context-bar"><UserLink to={userPaths['My Assets']}>Back to My Assets</UserLink><span>Encrypted connection &middot; Policy enforced</span></div>{!data ? <LoadingCards/> : assetLookup ? route.sessionId && !sessions.some(session => session.id === route.sessionId && session.assignmentId === route.assetId && session.resumable && active(session)) ? <Empty title="This session cannot be resumed" description="It has ended, expired or belongs to an earlier sign-in. Start a new connection with your current access policy." action={<UserLink to={connectionPath(route.assetId)}>Start a new connection</UserLink>}/> : <div className="up-console">{children}</div> : <Empty title="Asset not available" description="This resource is no longer assigned to you. Your administrator can review your access." action={<UserLink to={userPaths['My Assets']}>Browse my assets</UserLink>}/>}</div>
        : <UserAssets {...{ resources, route, filters, openConnection, token }} onRefresh={refresh} loading={!data}/>)}
      {route.tab === 'My Requests' && (route.newRequest
        ? <UserRequestForm workspace={workspace} resources={data?.resources} saving={saving} onSubmit={async (body, approval) => {
          const endpoint=approval?'/api/v1/user/smart-groups/requests':'/api/v1/user/requests';
          if (await act(async () => workspaceApi(endpoint, token, 'POST', { ...body, location: await getCurrentLocation() }))) {
            navigateUser(userPaths['My Requests']);
            onRefresh();
          }
        }}/>
        : <UserRequests {...{ requests, route, filters, assetName, saving }} loading={!workspace} onCancel={id => act(() => workspaceApi('/api/v1/user/'+(requests.find(r=>r.id===id)?.smart?'smart-groups/':'')+'requests/' + id + '/cancel', token, 'POST', {}))}/>)}
      {route.tab === 'My Sessions' && !route.sessionId && <SessionEvidence token={token} role="user" mode={sessionView} selectable revision={revision} onViewChange={setSessionView}/>}
      {route.tab === 'My Sessions' && (route.sessionId || sessionView === 'sessions') && <UserSessions {...{ token, sessions, route, filters, assetName }} loading={!data}/> }
      {route.tab === 'Profile' && <UserProfile {...{ data, workspace, saving }} onPreferences={preferences => act(() => workspaceApi('/api/v1/user/preferences', token, 'PUT', preferences))} onPassword={async body => { if (await act(() => workspaceApi('/api/v1/user/profile/password', token, 'POST', body))) onPasswordChanged(); }}/ >}
    </>}
  </WorkspaceShell>;
}
