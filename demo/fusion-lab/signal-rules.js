// Pure rules shared by the original prototype and authored phase-one candidates.
export const SIGNAL_RULES_VERSION = 1;
export const DEFAULT_SIGNAL_DECK={A:[5,1,5,0,4,1],B:[1,2,3,3,1,0],C:[0,2,2,3,5,1],D:[5,4,2,3,1,5],E:[4,1,4,4,2,4],F:[5,4,1,4,1,2],G:[3,3,0,0,3,1],H:[1,2,4,3,1,0],I:[2,2,3,3,0,0]};

export function signalGroups(report, ids) {
 const remaining=new Set([...ids].sort()),groups=[];
 for(const id of remaining){
  remaining.delete(id);
  const group=[id];
  for(const member of group)for(const edge of report.edges){
   if(!edge.ok)continue;
   const other=edge.a===member?edge.b:edge.b===member?edge.a:null;
   if(remaining.delete(other))group.push(other);
  }
  groups.push(group.sort());
 }
 return groups.sort((a,b)=>b.length-a.length||a[0].localeCompare(b[0]));
}

function readFeedback(report) {
 const {count,bad,ok}=report;
 if(count<7)return {message:`还差 ${7-count} 张`,contacts:[]};
 if(count>7)return {message:`收回 ${count-7} 张`,contacts:[]};
 const wrongLength=bad.find(edge=>edge.contacts.length!==2);
 if(wrongLength)return {
  message:`这里贴了 ${wrongLength.contacts.length} 格，只能贴 2 格`,
  contacts:wrongLength.contacts,
 };
 const mismatch=bad[0];
 if(mismatch)return {
  message:'这一格图案不同',
  contacts:mismatch.contacts.filter(contact=>!contact.match),
 };
 if(ok)return {message:'七张已经连成一组',contacts:[]};
 const linked=new Set(report.edges.flatMap(({a,b})=>[a,b]));
 const groups=count-linked.size+signalGroups(report,linked).length;
 return {message:`还有 ${groups} 组没接通`,contacts:[]};
}

export function createSignalRules({deck=DEFAULT_SIGNAL_DECK, initialPoses={}, initialTurns={}, viewport={cols:11,rows:12}}={}) {
 const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 const turn=v=>Number.isInteger(v)&&v>=0&&v<4;
 if(!record(deck)||Object.keys(deck).length!==9||Object.entries(deck).some(([id,values])=>! /^[A-Z][A-Z0-9]*$/.test(id)||!Array.isArray(values)||values.length!==6||values.some(v=>!Number.isInteger(v)||v<0||v>5)))throw new Error('Invalid nine-card signal deck');
 deck=structuredClone(deck);
 initialPoses=structuredClone(initialPoses);
 initialTurns=structuredClone(initialTurns);
 if(!viewport||!['cols','rows'].every(k=>Number.isSafeInteger(viewport[k])&&viewport[k]>0))throw new Error('Invalid signal viewport');
 viewport={...viewport};
 const IDS=Object.keys(deck);
const k=(x,y)=>`${x},${y}`;
function shape(id,r=0){let cs=deck[id].map((v,i)=>({x:i%2,y:Math.floor(i/2),v}));for(let n=0;n<((r%4)+4)%4;n++){cs=cs.map(c=>({...c,x:-c.y,y:c.x}));const mx=Math.min(...cs.map(c=>c.x)),my=Math.min(...cs.map(c=>c.y));cs=cs.map(c=>({...c,x:c.x-mx,y:c.y-my}));}return cs;}
function cells(s,id){const p=s.poses[id];return p?shape(id,p.r).map(c=>({...c,x:c.x+p.x,y:c.y+p.y})):[];}
function fits(s,id,p){if(!IDS.includes(id)||!p||![p.x,p.y,p.r].every(Number.isSafeInteger)||p.r<0||p.r>3||Math.abs(p.x)>Number.MAX_SAFE_INTEGER-4||Math.abs(p.y)>Number.MAX_SAFE_INTEGER-4)return false;const taken=new Set(IDS.filter(n=>n!==id).flatMap(n=>cells(s,n)).map(c=>k(c.x,c.y)));return shape(id,p.r).every(c=>!taken.has(k(c.x+p.x,c.y+p.y)));}
function inspect(s){const ids=IDS.filter(id=>s.poses[id]),edges=[],bad=[];for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){const a=ids[i],b=ids[j],contacts=[];for(const u of cells(s,a))for(const v of cells(s,b))if(Math.abs(u.x-v.x)+Math.abs(u.y-v.y)===1)contacts.push({a:u,b:v,match:u.v===v.v});if(contacts.length){const ok=contacts.length===2&&contacts.every(c=>c.match),e={a,b,contacts,ok};edges.push(e);if(!ok)bad.push(e);}}
 const seen=new Set(ids.slice(0,1));let changed=true;while(changed){changed=false;for(const e of edges)if(e.ok&&(seen.has(e.a)||seen.has(e.b)))for(const id of [e.a,e.b])if(!seen.has(id)){seen.add(id);changed=true;}}
 const connected=ids.length>0&&seen.size===ids.length,geometry=ids.every(id=>fits(s,id,s.poses[id]));return {count:ids.length,edges,bad,connected,geometry,ok:ids.length===7&&connected&&!bad.length&&geometry};}
const create=()=>({poses:structuredClone(initialPoses),turns:{...Object.fromEntries(IDS.map(id=>[id,0])),...initialTurns,...Object.fromEntries(Object.entries(initialPoses).map(([id,p])=>[id,p.r]))},camera:{x:0,y:0},report:null});
function reduce(s,a){const no=message=>({state:s,message});if(!a)return no('请选择一张卡。');
 if(a.type==='read'){
  const report=inspect(s);
  return {state:{...s,report},message:readFeedback(report).message};
 }
 if(a.type==='pan'&&Number.isSafeInteger(a.dx)&&Number.isSafeInteger(a.dy)&&Number.isSafeInteger(s.camera.x+a.dx)&&Number.isSafeInteger(s.camera.y+a.dy)){if(!a.dx&&!a.dy)return no('纸面没有移动。');return {state:{...s,camera:{x:s.camera.x+a.dx,y:s.camera.y+a.dy}},history:false,message:'移动观察窗口；纸面没有固定外框。'};}
 if(a.type==='focus'){const cs=IDS.flatMap(id=>cells(s,id));const camera=cs.length?{x:Math.floor((Math.min(...cs.map(c=>c.x))+Math.max(...cs.map(c=>c.x))+1-viewport.cols)/2),y:Math.floor((Math.min(...cs.map(c=>c.y))+Math.max(...cs.map(c=>c.y))+1-viewport.rows)/2)}:{x:0,y:0};return {state:{...s,camera},history:false,message:'观察窗口回到当前排布中央。'};}
 if(!IDS.includes(a.id))return no('先点选一张卡。');const id=a.id;
 if(a.type==='return'){if(!s.poses[id])return no('这张卡已在手中。');const poses={...s.poses};delete poses[id];return {state:{...s,poses,report:null},message:'卡已收回，其他卡的位置与朝向保留。'};}
 if(a.type==='rotate'){const r=(s.turns[id]+1)%4,p=s.poses[id];if(p&&!fits(s,id,{...p,r}))return no('转向会重叠，先移开再转向');return {state:{...s,turns:{...s.turns,[id]:r},poses:p?{...s.poses,[id]:{...p,r}}:s.poses,report:null},message:'卡片和六枚符号一起转向；没有翻到另一套符号。'};}
 if(a.type==='place'){const p={x:a.x,y:a.y,r:s.turns[id]};if(!fits(s,id,p))return no('纸卡不能重叠，松手后保持原位。');if(JSON.stringify(s.poses[id])===JSON.stringify(p))return no('位置没有变化。');return {state:{...s,poses:{...s.poses,[id]:p},report:null},message:'已放下。接缝可暂时不匹配，译读时检查；可以自由拆开重排。'};}
 return no('纸卡可以平移、转向、收回；不能复制或翻面换符号。');}
const complete=s=>!!s.report?.ok&&inspect(s).ok;
function extensions(s){const result=[],existing=IDS.flatMap(id=>cells(s,id));for(const id of IDS.filter(id=>!s.poses[id]))for(let r=0;r<4;r++){const candidates=new Map();for(const p of existing)for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]])for(const c of shape(id,r)){const q={x:p.x+dx-c.x,y:p.y+dy-c.y,r};candidates.set(k(q.x,q.y),q);}for(const p of candidates.values())if(fits(s,id,p)){const next={...s,poses:{...s.poses,[id]:p}},report=inspect(next);if(report.connected&&!report.bad.length)result.push({id,...p});}}return result;}
 function validateState(s) {
  if(!record(s)||!record(s.poses)||!record(s.turns)||!record(s.camera)||!Object.hasOwn(s,'report'))return false;
  if(Object.keys(s).some(k=>!['poses','turns','camera','report'].includes(k)))return false;
  if(Object.keys(s.turns).length!==9||IDS.some(id=>!Object.hasOwn(s.turns,id)||!turn(s.turns[id])))return false;
  if(Object.keys(s.camera).length!==2||!['x','y'].every(k=>Number.isSafeInteger(s.camera[k])))return false;
  for(const [id,p] of Object.entries(s.poses)){
   if(!IDS.includes(id)||!record(p)||Object.keys(p).length!==3||!['x','y'].every(k=>Number.isSafeInteger(p[k])&&Math.abs(p[k])<=Number.MAX_SAFE_INTEGER-4)||!turn(p.r)||p.r!==s.turns[id]||!fits(s,id,p))return false;
  }
  // A read report is derived evidence, never a trusted saved victory flag.
  return s.report===null||JSON.stringify(s.report)===JSON.stringify(inspect(s));
 }
 if(!validateState(create()))throw new Error('Invalid signal initial state');
 return {create,reduce,complete,shape,cells,fits,inspect,readFeedback,extensions,validateState};
}
