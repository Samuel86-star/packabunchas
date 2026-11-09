// Real-clock Node diagnostics. Each puzzle/scenario gets a fresh process; no
// solver call creates fixtures or warms caches before the measured request.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {requestPackingStep} from '../packing-guidance.js';
import {newAttempt,move,rotate,turnCabin,holdCabin,complete,snapshot,validLayout,validCabinState} from '../core.js';
const focus=[40,44,47,50,53,54,56,57,59,60];
const apply=(level,a,s)=>s.type==='place'?move(level,a,s.id,s.pose):s.type==='remove'?move(level,a,s.id,null):s.type==='rotate'?rotate(level,a,s.id):s.type==='turn'?turnCabin(level,a,s.index):s.type==='hold'?holdCabin(level,a,s.index):false;
// Legal, deliberately unplanned edits. They do not consult any solution.
export function disturb(level,a){
 const edits=[];
 for(let index=0;index<(level.cabins?.length??1);index++)if(turnCabin(level,a,index)){edits.push({type:'turn',index});break;}
 if(level.clutch&&holdCabin(level,a,1))edits.push({type:'hold',index:1});
 const p=level.pieces.find(p=>!p.locked&&!p.heavy&&!a.placements[p.id]);
 if(p){if(rotate(level,a,p.id))edits.push({type:'rotate',id:p.id});
  outer:for(let y=level.height-1;y>=0;y--)for(let x=level.width-1;x>=0;x--){const pose={x,y,r:a.rotations[p.id]};if(move(level,a,p.id,pose)){edits.push({type:'place',id:p.id,pose});break outer;}}
 }
 assert(validLayout(level,a.placements)&&validCabinState(level,a));return edits;
}
async function worker(id,scenario){
 const level=catalog.levels[id-1],a=newAttempt(level),edits=scenario==='disturbed'?disturb(level,a):[],rows=[];
 const seen=new Set();
 for(let i=0;i<(scenario==='initial'?1:100)&&!complete(level,a.placements);i++){
  const position=JSON.stringify(snapshot(a));assert(!seen.has(position),`P${id} hint cycle at ${i}`);seen.add(position);
  const before=JSON.stringify(a),slices=[];let segmentStart=null,heartbeats=0,lastHeartbeat=performance.now(),maxHeartbeatGapMs=0;
  const timer=setInterval(()=>{const t=performance.now();maxHeartbeatGapMs=Math.max(maxHeartbeatGapMs,t-lastHeartbeat);lastHeartbeat=t;heartbeats++;},1);
  const start=performance.now();
  const hint=await requestPackingStep(level,a,{now:()=>performance.now(),yieldTask:async()=>{
   if(segmentStart!==null)slices.push(performance.now()-segmentStart);
   await new Promise(resolve=>setTimeout(resolve,0));segmentStart=performance.now();
  }});
  if(segmentStart!==null)slices.push(performance.now()-segmentStart);
  const wallMs=performance.now()-start;clearInterval(timer);
  assert.equal(JSON.stringify(a),before,'request must not mutate attempt or assistance');
  rows.push({i,status:hint.status,wallMs,segments:slices.length,maxSegmentMs:Math.max(0,...slices),activeMeasuredMs:slices.reduce((s,x)=>s+x,0),heartbeats,maxHeartbeatGapMs,step:hint.step});
  if(hint.status!=='ready')break;
  assert(apply(level,a,hint.step),`P${id} invalid hint step`);assert(validLayout(level,a.placements)&&validCabinState(level,a));
 }
 return {id,scenario,edits,rows,complete:complete(level,a.placements)};
}
if(process.argv[2]==='--worker')console.log(JSON.stringify(await worker(Number(process.argv[3]),process.argv[4])));
else if(process.argv[1]===fileURLToPath(import.meta.url)){
 const out=process.env.PACKING_HINT_PERFORMANCE_OUT??'/tmp/packing-hint-performance';await fs.mkdir(out,{recursive:true});
 const run=(id,scenario)=>JSON.parse(execFileSync(process.execPath,[fileURLToPath(import.meta.url),'--worker',String(id),scenario],{encoding:'utf8',maxBuffer:8*1024*1024}));
 const initial=Array.from({length:60},(_,i)=>run(i+1,'initial')),paths=focus.map(id=>run(id,'path')),disturbed=focus.map(id=>run(id,'disturbed'));
 const all=[...initial,...paths,...disturbed],rows=all.flatMap(x=>x.rows),sorted=rows.map(x=>x.wallMs).sort((a,b)=>a-b);
 const failures=all.filter(x=>x.rows.some(r=>r.status!=='ready')||(x.scenario!=='initial'&&!x.complete));
 const sourceHashes=Object.fromEntries(await Promise.all(['core.js','linked-hint.js','packing-guidance.js'].map(async name=>[name,createHash('sha256').update(await fs.readFile(new URL('../'+name,import.meta.url))).digest('hex')])));
 const report={sourceHashes,host:'Node, fresh process per puzzle/scenario; real performance.now clock; no solver prewarm; not a phone or browser benchmark',initial,paths,disturbed,summary:{requests:rows.length,timeouts:rows.filter(r=>r.status==='timeout').length,failures:failures.map(x=>({id:x.id,scenario:x.scenario,status:x.rows.at(-1)?.status})),wallMs:{p95:sorted[Math.floor((sorted.length-1)*.95)],max:sorted.at(-1)},maxSegmentMs:Math.max(...rows.map(r=>r.maxSegmentMs))}};
 await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report.summary));assert.equal(failures.length,0,'every initial request and full legal path must finish without timeout/rescue');
}
