import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Cloud, Clock3, Download, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { workspaceApi } from '../../../shared/api/workspaceApi';
import { adminAuthApi } from '../../auth/adminAuthApi';
import { Panel } from '../../../shared/ui/workspace/WorkspaceShell';
import { connectionPaths } from '../../../app/routing/routes.mjs';
import { navigateBrowser } from '../../../app/routing/useBrowserRoute';
import './aws-workspace.css';
import AwsRoleConnect from '../../smart-groups/AwsRoleConnect';

const root = '/api/v1/admin/aws';
const initialBroker = { title: '', region: 'us-east-1', environment: '', tags: '', accessKeyId: '', secretAccessKey: '', sessionToken: '' };
const initial = { accountId: '', accountName: '', name: '', roleArn: '', brokerArn: '', region: 'us-east-1', regions: '', minutes: 60, sessionPolicy: '' };

function downloadTemplate(profile) {
  const path = profile.roleArn.split(':role/')[1].split('/');
  const name = path.pop();
  const template = {
    AWSTemplateFormatVersion: '2010-09-09',
    Description: 'Kubernesis PAM temporary AWS role. Review the trust and choose the IAM permissions before creating the stack.',
    Parameters: { ManagedPolicyArn: { Type: 'String', Description: 'ARN of the IAM managed policy this role will use' } },
    Resources: { PamAccessRole: { Type: 'AWS::IAM::Role', Properties: {
      RoleName: name, Path: '/' + (path.length ? path.join('/') + '/' : ''),
      AssumeRolePolicyDocument: profile.trust, ManagedPolicyArns: [{ Ref: 'ManagedPolicyArn' }],
      MaxSessionDuration: 3600,
    } } }, Outputs: { RoleArn: { Value: { 'Fn::GetAtt': ['PamAccessRole', 'Arn'] } } },
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'kubernesis-pam-aws-role.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AwsCloudWorkspace({ token, accountId, onAssign }) {
  const [data, setData] = useState(null);
  const [broker, setBroker] = useState(accountId || '');
  const [draft, setDraft] = useState(initial);
  const [form, setForm] = useState(() => !accountId && new URLSearchParams(window.location.search).get('setup') === 'broker' ? 'broker' : '');
  const [brokerDraft, setBrokerDraft] = useState(initialBroker);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let live = true;
    workspaceApi(root + '/roles', token).then(result => {
      if (live) {
        setData(result);
        setBroker(id => accountId || (result.accounts.some(account => account.id === id) ? id : result.accounts[0]?.id || ''));
      }
    }).catch(cause => { if (live) setError(cause.message); });
    return () => { live = false; };
  }, [token, accountId, revision]);

  const field = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));
  async function act(path, body, success) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await workspaceApi(root + path, token, 'POST', body);
      setNotice(success);
      refresh(value => value + 1);
      return true;
    } catch (cause) {
      setError(cause.message);
      return false;
    } finally { setBusy(false); }
  }

  async function save(event) {
    event.preventDefault();
    const saved = await act('/accounts/' + broker + '/roles', {
      ...draft, minutes: Number(draft.minutes), regions: draft.regions.split(',').map(value => value.trim()).filter(Boolean),
    }, 'Profile saved. Download the trust template, deploy it in AWS, then test the role.');
    if (saved) { setDraft(initial); setForm(''); }
  }

  function toggleForm(next) {
    setForm(current => current === next ? '' : next);
    setBrokerDraft(initialBroker);
    setError('');
  }

  async function saveBroker(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { tags, ...fields } = brokerDraft;
      const result = await adminAuthApi.addCloudApplicationAccount(token, {
        ...fields, provider: 'aws', tags: tags.split(',').map(tag => tag.trim()).filter(Boolean),
      });
      setBroker(result.account.id);
      setBrokerDraft(initialBroker);
      setForm('profile');
      setNotice('AWS broker verified. Create a role profile to continue.');
      refresh(value => value + 1);
    } catch (cause) {
      setError(cause.message);
    } finally { setBusy(false); }
  }
  const selectedAccount = data?.accounts.find(account => account.id === accountId);
  const visibleAccounts = accountId ? (selectedAccount ? [selectedAccount] : []) : (data?.accounts || []);
  const profileIds = new Set(visibleAccounts.flatMap(account => account.profiles.map(profile => profile.id)));
  const activity = data?.activity.filter(row => profileIds.has(row.metadata.profile?.id)) || [];

  return <div className="rw-stack aws-workspace">
    <div><button type="button" className="rw-action" onClick={() => navigateBrowser(connectionPaths.assets)}><ArrowLeft size={15}/> Back to assets</button></div>
    <header className="dashboard-hero aws-workspace-header">
      <div><h1 className="flex items-center gap-2"><Cloud size={24}/> {selectedAccount?.title || "AWS Cloud Accounts"}</h1><p className="mt-2 text-sm">Configure IAM roles, then connect with temporary AWS access.</p></div>
      <div className="flex flex-wrap gap-2">
        <button className="rw-action" type="button" onClick={() => refresh(value => value + 1)}><RefreshCw size={15}/> Refresh</button>
        {!accountId && <button className="rw-action" type="button" disabled={busy} onClick={() => toggleForm('broker')}><KeyRound size={15}/> {form === 'broker' ? 'Close broker setup' : 'Add AWS broker account'}</button>}
        <button className="rw-action rw-primary" type="button" disabled={busy || !broker || Boolean(accountId && !selectedAccount)} onClick={() => toggleForm('profile')}>{form === 'profile' ? 'Close role setup' : 'New role profile'}</button>
      </div>
    </header>
    {notice && <p className="rw-message" role="status">{notice}</p>}
    {error && <p className="rw-message rw-error" role="alert">{error}</p>}
    {form === 'broker' && <Panel title="Add AWS broker account" description="PAM verifies the credentials with AWS and encrypts them in the existing database.">
      <form className="rw-form" onSubmit={saveBroker} autoComplete="off">
        <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
          {[
            ['title', 'Broker account name', 'text', true, 120],
            ['region', 'AWS region', 'text', true, 32],
            ['environment', 'Environment', 'text', false, 40],
            ['tags', 'Tags (comma-separated)', 'text', false, 500],
            ['accessKeyId', 'Access key ID', 'text', true, 128],
            ['secretAccessKey', 'Secret access key', 'password', true, 256],
            ['sessionToken', 'Session token (optional)', 'password', false, 8192],
          ].map(([key, label, type, required, maxLength]) => <label key={key}>{label}
            <input type={type} required={required} maxLength={maxLength} minLength={key === 'accessKeyId' ? 16 : undefined}
              autoComplete={type === 'password' ? 'new-password' : 'off'} value={brokerDraft[key]}
              onChange={event => setBrokerDraft(previous => ({ ...previous, [key]: event.target.value }))}/>
          </label>)}
        </fieldset>
        <button className="rw-action rw-primary" disabled={busy}>{busy ? 'Verifying…' : 'Verify and save broker'}</button>
      </form>
    </Panel>}
    {form === 'profile' && <Panel title="Set up a role profile">
      <form className="rw-form" onSubmit={save}>
        <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <label>Saved broker account<select required value={broker} disabled={Boolean(accountId)} onChange={event => setBroker(event.target.value)}>
            {visibleAccounts.map(account => <option key={account.id} value={account.id}>{account.title}</option>)}</select></label>
          <label>AWS account name<input required maxLength={80} value={draft.accountName} onChange={event => field('accountName', event.target.value)} placeholder="AWS-Prod-Payments"/></label>
          <label>Target AWS account ID<input required pattern="[0-9]{12}" value={draft.accountId} onChange={event => field('accountId', event.target.value)} placeholder="123456789012"/></label>
          <label>Role profile name<input required maxLength={64} value={draft.name} onChange={event => field('name', event.target.value)} placeholder="ReadOnly"/></label>
          <label>Target IAM role ARN<input required value={draft.roleArn} onChange={event => field('roleArn', event.target.value)} placeholder="arn:aws:iam::123456789012:role/PamReadOnly"/></label>
          <label>Broker IAM principal ARN<input required value={draft.brokerArn} onChange={event => field('brokerArn', event.target.value)} placeholder="arn:aws:iam::123456789012:role/PamBroker"/></label>
          <label>Console and STS region<input required value={draft.region} onChange={event => field('region', event.target.value)}/></label>
          <label>Allowed regions<input value={draft.regions} onChange={event => field('regions', event.target.value)} placeholder="Optional, comma-separated"/></label>
          <label>Maximum duration <strong>{draft.minutes} min</strong><input type="range" min={15} max={60} value={draft.minutes} onChange={event => field('minutes', event.target.value)}/></label>
          <label className="sm:col-span-2">Additional session policy<textarea rows={4} maxLength={2048} className="font-mono" value={draft.sessionPolicy} onChange={event => field('sessionPolicy', event.target.value)} placeholder="Optional IAM policy JSON"/><small>Use Allow statements to restrict the allowed actions, or Deny statements to exclude actions from the saved role.</small></label>
        </fieldset>
        <button className="rw-action rw-primary" disabled={busy || !data?.accounts.some(account => account.id === broker)}><ShieldCheck size={15}/> {busy ? 'Saving…' : 'Save role profile'}</button>
      </form>
    </Panel>}
    <Panel title="Role profiles" description="Assign tested profiles directly or add them to a manual Asset Group.">
      {!data && <p className="p-4 text-sm" role="status">{error ? 'Profiles unavailable' : 'Loading AWS accounts…'}</p>}
      {data && accountId && !selectedAccount && <p role="alert" className="p-4 text-sm">This AWS account is unavailable. Return to Assets and select an active AWS account.</p>}
      {selectedAccount && selectedAccount.profiles.length === 0 && <p className="p-4 text-sm">Create a role profile for this account. Deploy its trust template in AWS, then test the role to enable connections.</p>}
      {!accountId && data?.accounts.length === 0 && <p className="p-4 text-sm">Add and verify an AWS broker account here to get started.</p>}
      <div className="grid gap-3 p-4 md:grid-cols-2">
        {visibleAccounts.flatMap(account => account.profiles.map(profile => {
          const path = '/accounts/' + account.id + '/roles/' + profile.id;
          const active = profile.status === 'active';
          const paused = profile.status === 'paused';
          return <article key={profile.id} className="aws-profile-card" data-state={profile.status}>
            <div className="aws-profile-heading">
              <div><h3>{profile.name}</h3><p>{profile.accountName} · {profile.accountId}</p></div>
              <span className="aws-profile-state">{active && <CheckCircle2 size={14} aria-hidden="true"/>}{active ? 'Ready to connect' : paused ? 'Access paused' : 'Trust setup required'}</span>
            </div>
            <dl className="aws-profile-details">
              <div><dt>Console region</dt><dd>{profile.region}</dd></div>
              <div><dt>Session limit</dt><dd><Clock3 size={13} aria-hidden="true"/> {profile.minutes} min</dd></div>
              <div><dt>Allowed regions</dt><dd>{profile.regions?.join(', ') || 'From role permissions'}</dd></div>
              <div><dt>Last successful test</dt><dd>{profile.testedAt ? new Date(profile.testedAt).toLocaleString() : 'Pending'}</dd></div>
            </dl>
            <details className="aws-role-details">
              <summary>Role ARN and trust template</summary>
              <p className="break-all font-mono text-xs">{profile.roleArn}</p>
              <button className="rw-action" type="button" onClick={() => downloadTemplate(profile)}><Download size={14}/> Download CloudFormation template</button>
            </details>
            {!active && !paused && <p className="text-sm">Deploy the trust template in the target account, then test the role.</p>}
            {paused && <p className="text-sm">New access is blocked. AWS credentials already issued expire on schedule.</p>}
            <div className="aws-profile-actions">
              {active && <AwsRoleConnect token={token}
                resource={{ awsRole: profile, smart: { level: 'connect', eligible: true } }}
                endpoint={root + path + '/connect'} onIssued={() => refresh(value => value + 1)}/>}
              {active && onAssign && <button type="button" className="rw-action" disabled={busy} onClick={() => onAssign(profile.id, account.id)}>Assign role</button>}
              <button className={'rw-action ' + (!active && !paused ? 'rw-primary' : '')} type="button" disabled={busy}
                onClick={() => act(path + '/test', {}, paused ? 'AWS trust verified. The profile is still paused.' : 'AWS trust verified. The role is ready to connect.')}>
                {active ? 'Retest trust' : 'Test trust'}
              </button>
              {paused && <button type="button" className="rw-action rw-primary" disabled={busy} onClick={() => {
                if (window.confirm('Resume new access for this profile and its existing assignments?')) act(path + '/resume', {}, 'AWS trust verified. New role sessions are enabled.');
              }}>Test and resume</button>}
              {active && <button type="button" className="rw-action" disabled={busy} onClick={() => {
                if (window.confirm('Pause new AWS access? Issued credentials expire on schedule.')) act(path + '/pause', {}, 'New AWS sessions are blocked.');
              }}>Pause new access</button>}
            </div>
          </article>;
        }))}
      </div>
    </Panel>
    <Panel title="Recent access grants" description="Recorded credential issuance and expiry for these role profiles.">
      <div className="overflow-x-auto p-4">
        {activity.length ? <table className="rw-table"><thead><tr>{['Issued', 'Role profile', 'Recipient', 'Mode', 'Expires'].map(label => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{activity.map(row => <tr key={row.id}><td>{new Date(row.createdAt).toLocaleString()}</td><td>{row.metadata.profile.accountName} · {row.metadata.profile.name}</td><td title={row.actorId}>{row.actorRole} · {row.actorId.slice(0, 8)}</td><td>{row.metadata.mode}</td><td>{new Date(row.metadata.expiresAt).toLocaleString()}</td></tr>)}</tbody>
        </table> : <p className="text-sm">No AWS sessions issued.</p>}
      </div>
    </Panel>
  </div>;
}
