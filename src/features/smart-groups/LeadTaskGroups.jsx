import { useEffect, useState } from 'react';
import { FolderKanban, Plus, Pencil } from 'lucide-react';
import { Badge, Empty, Panel } from '../../shared/ui/workspace/WorkspaceShell';
import { workspaceApi } from '../../shared/api/workspaceApi';
import { Field, Picker } from './SmartGroupForms';

const endpoint = '/api/v1/admin/smart-groups/task-groups';
const blankGroup = { assetGroupId: '', name: '', description: '', resourceKeys: [], userIds: [] };

export default function LeadTaskGroups({ token, revision, onOpenSource }) {
  const [data, setData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    workspaceApi(endpoint, token).then(result => {
      if (live) setData(result);
    }).catch(failure => {
      if (live) setError(failure.message);
    });
    return () => { live = false; };
  }, [token, revision, reload]);

  const source = data?.sources.find(group => group.id === draft?.assetGroupId);
  const patch = values => setDraft(current => ({ ...current, ...values }));
  const open = group => {
    setError('');
    setNotice('');
    setDraft(group);
  };

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { id, ...body } = draft;
      const result = await workspaceApi(id ? endpoint + '/' + id : endpoint, token, id ? 'PUT' : 'POST', body);
      setNotice(result.message);
      setDraft(null);
      setReload(value => value + 1);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="rw-stack">
    {error && <p className="rw-message rw-error" role="alert">{error}</p>}
    {notice && <p className="rw-message" role="status">{notice}</p>}
    {!data ? (error
      ? <button className="rw-action" onClick={() => { setError(''); setReload(value => value + 1); }}>Retry</button>
      : <p className="rw-loading" role="status">Loading task groups…</p>) : null}
    {data && <Panel title={draft ? (draft.id ? 'Edit task group' : 'Create task group') : 'Task groups'}
      description="Organize task distribution using assigned assets and team members. PAM access is managed through assignments."
      action={!draft && <button className="rw-action rw-primary" disabled={!data.sources.some(group => group.assets.length) || !data.users.length}
        onClick={() => open(blankGroup)}><Plus size={16}/> New task group</button>}>
      {draft ? <form className="rw-stack" onSubmit={save}>
        <fieldset className="rw-form" disabled={busy}>
          <div className="sg-field-pair">
            <Field label="Group name" required minLength={2} maxLength={120} value={draft.name} onChange={event => patch({ name: event.target.value })}/>
            <Field label="Assigned asset group"><select required value={draft.assetGroupId}
              onChange={event => patch({ assetGroupId: event.target.value, resourceKeys: [] })}>
              <option value="">Choose an asset group</option>
              {data.sources.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select></Field>
          </div>
          <Field label="Task or purpose"><textarea rows={3} maxLength={1000} value={draft.description}
            onChange={event => patch({ description: event.target.value })}/></Field>
          <div className="sg-field-pair">
            <div><h3>Assets</h3><Picker key={draft.assetGroupId} label="assets" selected={draft.resourceKeys}
              options={(source?.assets || []).map(asset => ({ id: asset.key, label: asset.name, detail: asset.provider }))}
              onChange={resourceKeys => patch({ resourceKeys })}/></div>
            <div><h3>Members</h3><Picker label="members" selected={draft.userIds}
              options={data.users.map(user => ({ id: user.id, label: user.displayName, detail: user.email }))}
              onChange={userIds => patch({ userIds })}/></div>
          </div>
        </fieldset>
        <div className="sg-form-actions">
          <button type="button" className="rw-action" disabled={busy} onClick={() => open(null)}>Cancel</button>
          <button className="rw-action rw-primary" disabled={busy || !source || !draft.resourceKeys.length || !draft.userIds.length}>
            {busy ? 'Saving…' : 'Save task group'}
          </button>
        </div>
      </form> : data.groups.length ? <div className="sg-task-grid">{data.groups.map(group => {
        const parent = data.sources.find(item => item.id === group.assetGroupId);
        const assets = parent?.assets.filter(asset => group.resourceKeys.includes(asset.key)) || [];
        const members = data.users.filter(user => group.userIds.includes(user.id));
        return <article key={group.id} className="sg-task-card">
          <header><FolderKanban size={19}/><div><h3>{group.name}</h3>{parent
            ? <button className="sg-name" onClick={() => onOpenSource(parent.id)}>{parent.name}</button>
            : <p>Source group unavailable</p>}</div>
            {!parent && <Badge value="unavailable"/>}</header>
          {group.description && <p>{group.description}</p>}
          <details><summary>{assets.length} assets</summary><ul>{assets.map(asset => <li key={asset.key}>{asset.name}</li>)}</ul></details>
          <details><summary>{members.length} members</summary><ul>{members.map(user => <li key={user.id}>{user.displayName} · {user.email}</li>)}</ul></details>
          <button className="rw-action" onClick={() => open(group)}><Pencil size={14}/> Edit group</button>
        </article>;
      })}</div> : <Empty icon={FolderKanban} title="No task groups yet"
        description={!data.sources.some(group => group.assets.length) || !data.users.length
          ? 'An assigned asset group and at least one active member are required.'
          : 'Choose an assigned asset group to create your first task group.'}/>}
    </Panel>}
  </div>;
}
