
// Keep every valid path available, while counting and displaying each destination once.
export function resourcePaths(resources){
 const grouped=new Map();for(const r of resources){const key=r.smart?.accountKey||r.assetId;const list=grouped.get(key)||[];list.push(r);grouped.set(key,list);}
 const rank={view:0,connect:1,reveal:2,manage:3};
 return [...grouped.values()].map(paths=>{paths.sort((a,b)=>{const ready=r=>r.smart?r.smart.eligible:!!r.accessPolicy?.enabled;return Number(ready(b))-Number(ready(a))||(rank[b.smart?.level||'connect']-rank[a.smart?.level||'connect']);});return {...paths[0],accessPaths:paths};});
}
