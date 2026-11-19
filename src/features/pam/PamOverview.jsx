import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Boxes, CircleAlert, KeyRound, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { connectionApi } from './connections/connectionApi';
import { navigateBrowser } from './useBrowserRoute';
import { Gauge } from './DashboardCharts';
import './pam-overview.css';

function Card({ title, note, children, className = '' }) { return <section className={'po-card '+className}><header><h2>{title}</h2>{note && <p>{note}</p>}</header>{children}</section>; }
function Trend({ rows }) {
  const [selected, setSelected] = useState(null);
  const max = Math.max(1, ...rows.flatMap(r => [r.logins, r.sessions]));
  const x = i => 38 + i * (602 / 13), y = n => 172 - n / max * 140;
  const pick = selected == null ? rows[rows.length - 1] : rows[selected];
  return <><div className="po-trend-legend"><span><i style={{ background:'#00758f' }}/> Logins</span><span><i style={{ background:'#24a383' }}/> Access sessions</span><strong>{pick ? `${pick.date} · ${pick.logins} logins · ${pick.sessions} sessions` : 'No records'}</strong></div><svg className="po-trend" viewBox="0 0 670 210" role="img" aria-label="Daily administrator logins and database or gateway session starts over 14 days, in UTC">
    {[0,1,2,3,4].map(i => <g key={i}><line x1="38" x2="640" y1={172-i*35} y2={172-i*35} stroke="#e8eff3"/><text x="28" y={176-i*35} textAnchor="end" fill="#879aa7" fontSize="10">{Math.round(max*i/4*10)/10}</text></g>)}
    {['logins','sessions'].map((key,k) => <polyline key={key} fill="none" stroke={k ? '#24a383' : '#00758f'} strokeWidth="2.5" strokeLinejoin="round" points={rows.map((r,i) => `${x(i)},${y(r[key])}`).join(' ')}/>)}
    {rows.map((r,i) => <g key={r.date} onMouseEnter={() => setSelected(i)} onFocus={() => setSelected(i)} onClick={() => setSelected(i)} tabIndex={0} role="button" aria-label={`${r.date}: ${r.logins} logins, ${r.sessions} access sessions`}><rect x={x(i)-15} y="20" width="30" height="158" fill="transparent"/>{['logins','sessions'].map((key,k) => <circle key={key} cx={x(i)} cy={y(r[key])} r={selected===i?5:3} fill="white" stroke={k?'#24a383':'#00758f'} strokeWidth="2"/>)}{i%3===0 || i===13 ? <text x={x(i)} y="198" textAnchor="middle" fill="#879aa7" fontSize="10">{r.date.slice(5)}</text> : null}</g>)}
  </svg></>;
}
export default function PamOverview({ accessToken }) {
  const [data, setData] = useState(null), [loading, setLoading] = useState(true), [error, setError] = useState(''), [revision, setRevision] = useState(0), [showFailures, setShowFailures] = useState(true);
  useEffect(() => {
    let live = true;
    async function load() { if (live) setLoading(true); try { const response = await connectionApi(accessToken,'/overview'); if (live) { setData(response); setError(''); } } catch(err) { if(live) setError(err.message); } finally { if(live) setLoading(false); } }
    load(); const timer=setInterval(() => { if(document.visibilityState==='visible') load(); },30000);
    return () => { live=false; clearInterval(timer); };
  },[accessToken,revision]);
  const total = data?.categories.reduce((n,r)=>n+r.total,0), active = data?.categories.reduce((n,r)=>n+r.active,0), users = data ? Object.values(data.users).reduce((n,v)=>n+v,0) : null;
  const recent = data ? showFailures ? data.recentFailures : data.recentCommands : [];
  const metrics = [['PAM users',users,Users,'#6577c6','/users'],['Vault accounts',total,KeyRound,'#00758f','/accounts'],['Registered assets',data?.assets,Boxes,'#24886f','/connections/assets'],['Access assignments',data?.assignments,ShieldCheck,'#a16b2d','/connections/account-assignments']];
  return <div className="pam-overview">
    <header className="po-hero"><div><span className="po-eyebrow"><ShieldCheck size={13}/> PRIVILEGED ACCESS</span><h1>Control access. See everything.</h1><p>Your vault, identities and privileged activity in one view.</p></div><div className="po-hero-actions"><span className="po-live"><i/>{data ? 'Live overview' : 'Connecting'}{data && <small>Updated {new Date(data.updatedAt).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</small>}</span><button aria-label="Refresh PAM overview" disabled={loading} onClick={()=>setRevision(n=>n+1)}><RefreshCw size={16} className={loading?'animate-spin':''}/></button><button onClick={()=>navigateBrowser('/connections')}>Open connections <ArrowUpRight size={15}/></button></div></header>
    {error && <p role="alert" className="po-error">{error}{data?' Showing the last successful snapshot.':''}</p>}
    <div className="po-metrics">{metrics.map(([label,value,Icon,color,path])=><button key={label} style={{'--metric-color':color}} onClick={()=>navigateBrowser(path)}><span className="po-metric-icon"><Icon size={19}/></span><div><p>{label}</p><strong>{value ?? '—'}</strong></div><ArrowUpRight size={14}/></button>)}</div>
    <div className="po-main-grid"><div className="po-main-column"><div className="po-gauges">
      <Card title="Administrator MFA" note="Active administrator accounts"><Gauge value={data?.admins.mfa||0} total={data?.admins.total||0} label={data?.admins.total?'MFA enabled':'No active administrators'} color="#00758f"/><div className="po-gauge-footer"><span><i className="po-blue"/>{data?.admins.mfa ?? '—'} protected</span><span><i className="po-amber"/>{data ? data.admins.total-data.admins.mfa : '—'} need enrollment</span></div></Card>
      <Card title="Vault account readiness" note="Active records, not password compliance"><Gauge value={active||0} total={total||0} label={total?'Active accounts':'No vault accounts'} color="#24a383"/><div className="po-gauge-footer"><span><i className="po-green"/>{active ?? '—'} active</span><span><i className="po-amber"/>{data ? total-active : '—'} other statuses</span></div></Card>
    </div><Card title="Access activity" note="Last 14 days · Daily session starts · UTC"><Trend rows={data?.trend||[]}/><details className="po-data-table"><summary>View chart data</summary><table><thead><tr><th>Date (UTC)</th><th>Logins</th><th>Access sessions</th></tr></thead><tbody>{data?.trend.map(r=><tr key={r.date}><td>{r.date}</td><td>{r.logins}</td><td>{r.sessions}</td></tr>)}</tbody></table></details></Card></div>
    <Card title="Activity needing attention" note="From the latest 100 audited database commands" className="po-attention"><div className="po-switch"><button aria-pressed={showFailures} onClick={()=>setShowFailures(true)}>Needs attention</button><button aria-pressed={!showFailures} onClick={()=>setShowFailures(false)}>Recent activity</button></div><div className="po-events">{recent.map(r=><article key={r.id}><span className={'po-event-icon '+(r.status==='Failed'?'is-failed':'')}><Activity size={15}/></span><div><strong>{r.command}</strong><p>{r.actor} · {r.asset}</p><small>{new Date(r.occurredAt).toLocaleString()} · {r.errorCode || r.status}</small></div></article>)}{!recent.length && <div className="po-empty"><ShieldCheck size={30}/><strong>{!data ? loading?'Loading activity…':'Activity unavailable' : showFailures?'No blocked or failed commands in recent activity':'No command activity yet'}</strong><p>Audited MySQL and MongoDB console activity appears here.</p></div>}</div><button className="po-text-link" onClick={()=>navigateBrowser('/dashboard')}>View command activity <ArrowUpRight size={13}/></button></Card></div>
    <div className="po-bottom-grid"><Card title="Vault composition" note="All saved account types"><div className="po-composition">{(data?.categories||['Database','Server','API','Web','Cloud'].map(label=>({label,total:0}))).map((r,i)=><button key={r.label} onClick={()=>navigateBrowser('/accounts')}><span>{r.label}</span><div><i style={{width:`${total?r.total/total*100:0}%`,background:['#00758f','#24a383','#7784c4','#c18a48','#5b9ba9'][i]}}/></div><strong>{data?r.total:'—'}</strong></button>)}</div></Card><Card title="Security watch" note="Actionable signals from current records"><div className="po-watch">
      <button onClick={()=>navigateBrowser('/users')}><Users size={17}/><span>Inactive PAM users<small>Suspended and inactive records</small></span><strong>{data ? (data.users.suspended||0)+(data.users.inactive||0) : '—'}</strong></button>
      <button onClick={()=>navigateBrowser('/accounts')}><KeyRound size={17}/><span>Expired API credentials<small>{data?data.apiExpiry.tracked:'—'} credentials have an expiry date</small></span><strong>{data?.apiExpiry.expired ?? '—'}</strong></button>
      <div><CircleAlert size={17}/><span>Password compliance<small>Policy assessment is not tracked yet</small></span><em>Not tracked</em></div>
      <div><ShieldCheck size={17}/><span>Breach monitoring<small>No breach detection source connected</small></span><em>Not tracked</em></div>
    </div></Card></div>
  </div>;
}
