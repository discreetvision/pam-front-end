import { requestJson } from '../../services/requestJson.mjs';

const base=(import.meta.env.VITE_API_BASE_URL||'http://localhost:3000').replace(/\/$/,'');
export async function workspaceApi(path,token,method='GET',body){
 return requestJson(base+path,{method,cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},...(body?{body:JSON.stringify(body)}:{})},{details:true});
}
export const date=value=>value?new Date(value).toLocaleString():'—';
export const active=s=>s.status==='active'&&new Date(s.expiresAt)>new Date()&&(!s.deadline||new Date(s.deadline)>new Date());
export function downloadReport(name,columns,rows){
 const cell=value=>'"'+String(value??'').replace(/^(?=\s*[=+@-])/,"'").replaceAll('"','""')+'"';
 const csv=[columns,...rows].map(row=>row.map(cell).join(',')).join('\r\n');
 downloadFile(name, new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
}
export function downloadFile(name, file) {
 const url = URL.createObjectURL(file);
 const link = document.createElement('a');
 link.href = url;
 link.download = name;
 link.click();
 setTimeout(() => URL.revokeObjectURL(url), 1000);
}
