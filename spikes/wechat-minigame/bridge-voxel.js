const clone=value=>JSON.parse(JSON.stringify(value));
// Level-agnostic rigid-voxel rules. A level supplies its pieces (canonical
// cell sets), board bounds, and goal routes; this kernel derives orientations,
// collision, pathfinding and inspection. No DOM, no rendering, no level names.
function normalize(cs){const min=[0,1,2].map(i=>Math.min(...cs.map(c=>c[i])));return cs.map(c=>c.map((n,i)=>n-min[i])).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);}
function turn(cs,axis){return normalize(cs.map(([x,y,z])=>axis==='X'?[x,-z,y]:axis==='Y'?[z,y,-x]:[-y,x,z]));}
const key=cs=>JSON.stringify(cs),voxel=c=>c.join(',');
// Enumerate rotations of each rigid body, without reflections or deformations.
function enumerate(base){const list=[base],seen=new Set([key(base)]);for(let i=0;i<list.length;i++)for(const axis of ['X','Y','Z']){const cs=turn(list[i],axis),k=key(cs);if(!seen.has(k)){seen.add(k);list.push(cs);}}return list;}
// canonical: {id: [[x,y,z]...]}; baseTurns: {id: 'X'|'Y'|'Z'} applied once to
// reach the pose the piece starts in (omit to start from the canonical pose).
function makePieces(canonical,baseTurns={}){
 const IDS=Object.keys(canonical);
 const BASE=Object.fromEntries(IDS.map(id=>[id,baseTurns[id]?turn(canonical[id],baseTurns[id]):normalize(canonical[id])]));
 const ORIENTATIONS=Object.fromEntries(IDS.map(id=>[id,enumerate(BASE[id])]));
 return {IDS,BASE,ORIENTATIONS};
}
const makeCells=ORIENTATIONS=>(s,id)=>{const p=s.poses[id];return p?ORIENTATIONS[id][s.turns[id]].map(c=>c.map((n,i)=>n+[p.x,p.y,p.z][i])):[];};
const makeFits=({IDS,ORIENTATIONS},bounds,cells)=>(s,id,p,r=s.turns[id])=>{
 if(!IDS.includes(id)||!p||![p.x,p.y,p.z].every(Number.isSafeInteger)||!Number.isInteger(r)||!ORIENTATIONS[id][r])return false;
 const used=new Set(IDS.filter(n=>n!==id).flatMap(n=>cells(s,n)).map(voxel));
 return ORIENTATIONS[id][r].every(c=>{const q=c.map((n,i)=>n+[p.x,p.y,p.z][i]);return q.every((n,i)=>n>=0&&n<bounds[i])&&!used.has(voxel(q));});};
// Four-neighbour paths over a flat layer; `allowed` decides solid or hollow.
function path(allowed,start,end,size=3){const seen=new Map(),queue=[];if(allowed(...start)){queue.push(start);seen.set(start.join(','),null);}for(let i=0;i<queue.length;i++){const p=queue[i];if(p[0]===end[0]&&p[1]===end[1]){const route=[];let cur=p;while(cur){route.unshift(cur);cur=seen.get(cur.join(','));}return {ok:true,route,visited:queue};}for(const [dx,dy]of [[0,1],[1,0],[0,-1],[-1,0]]){const q=[p[0]+dx,p[1]+dy],k=q.join(',');if(q.every(v=>v>=0&&v<size)&&!seen.has(k)&&allowed(...q)){seen.set(k,p);queue.push(q);}}}return {ok:false,route:[],visited:queue};}
// routes: [{key, z, start:[x,y], end:[x,y], solid, size?}] — solid routes run
// over occupied cells, hollow routes over empty ones.
const makeInspect=(IDS,cells,fits,routes)=>s=>{
 const used=new Set(IDS.flatMap(id=>cells(s,id)).map(voxel));
 const report={count:IDS.filter(id=>s.poses[id]).length,volume:used.size,geometry:IDS.every(id=>!s.poses[id]||fits(s,id,s.poses[id]))};
 let ok=report.count===IDS.length&&report.geometry;
 for(const rt of routes){
  const allowed=rt.solid?(x,y)=>used.has(voxel([x,y,rt.z])):(x,y)=>!used.has(voxel([x,y,rt.z]));
  report[rt.key]=path(allowed,rt.start,rt.end,rt.size);
  ok=ok&&report[rt.key].ok;
 }
 return {...report,ok};};
// Why a drop is rejected, as a machine-readable cause; the UI owns the text.
// Layer classification depends only on vertical extent, not other pieces.
function rejectCause({IDS,ORIENTATIONS},bounds,cells,fits,s,id,pose,r){
 const local=ORIENTATIONS[id][r];
 const thick=Math.max(...local.map(c=>c[2]))+1;
 if(thick>bounds[2])return {code:'thick'};
 if(pose.z<0||pose.z+thick>bounds[2])return {code:'layer'};
 const cs=local.map(c=>c.map((n,i)=>n+[pose.x,pose.y,pose.z][i]));
 if(cs.some(q=>q[0]<0||q[0]>=bounds[0]||q[1]<0||q[1]>=bounds[1]))return {code:'bounds'};
 for(const n of IDS.filter(n=>n!==id)){const occ=new Set(cells(s,n).map(c=>c.join(',')));
  if(cs.some(q=>occ.has(q.join(','))))return {code:'overlap',with:n};}
 return {code:'none'};
}

module.exports={normalize,turn,makePieces,makeCells,makeFits,path,makeInspect,rejectCause};
