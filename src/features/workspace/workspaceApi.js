const base=(import.meta.env.VITE_API_BASE_URL||'http://localhost:3000').replace(/\/$/,'');
export async function workspaceApi(path,token,method='GET',body){
 const response=await fetch(base+path,{method,cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json();
 if(!response.ok)throw Object.assign(Error([data.message||'Unable to load workspace.',...(data.errors||[]).map(e=>e.field+': '+e.message)].join(' ')),{status:response.status});
 return data;
}
export const date=value=>value?new Date(value).toLocaleString():'—';
export const active=s=>s.status==='active'&&new Date(s.expiresAt)>new Date()&&(!s.deadline||new Date(s.deadline)>new Date());
export function downloadReport(name,columns,rows){
 const cell=value=>'"'+String(value??'').replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"';
 const csv=[columns,...rows].map(row=>row.map(cell).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
