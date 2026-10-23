// Generate reviewable routes with the production planner, without shipping solutions.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {TRANSFER_CAMPAIGN_LEVELS as levels} from '../../../demo/transfer-campaign-data.js';
import {newAttempt,validLayout,validCabinState,complete,cabinTurnStatus,cabinsFor,occupied} from '../../../demo/core.js';
import {planLinked,applyLinkedStep} from '../../../demo/linked-hint.js';
const candidates=[];
for(const level of levels){
 const a=newAttempt(level),start=performance.now(),plan=planLinked(level,a);
 assert(validLayout(level,a.placements));assert(validCabinState(level,a));assert(!complete(level,a.placements));
 assert.equal(level.board.length,level.pieces.reduce((n,p)=>n+p.cells.length,0));assert.equal(plan.status,'ready');
 const evidence={hintMilliseconds:Math.round(performance.now()-start),nodes:plan.nodes,initialHeld:a.heldCabin,initialBlocked:cabinsFor(level).map((_,i)=>cabinTurnStatus(level,a,i).blocked),turns:[],holds:[],transfers:[],removals:[]};
 const side=(id,pose)=>pose?cabinsFor(level).findIndex(cb=>occupied(level.pieces.find(p=>p.id===id),pose).every(([x,y])=>x>=cb.x&&x<cb.x+cb.size&&y>=cb.y&&y<cb.y+cb.size)):-1;
 for(const [i,step]of plan.steps.entries()){
  if(step.type==='turn'){const status=cabinTurnStatus(level,a,step.index);evidence.turns.push({step:i,index:step.index,held:a.heldCabin,groups:status.groups.map(g=>({...g,heavy:g.carried.filter(id=>level.pieces.find(p=>p.id===id).heavy)}))});}
  if(step.type==='hold')evidence.holds.push({step:i,from:a.heldCabin,to:a.heldCabin===step.index?null:step.index});
  if(step.type==='remove')evidence.removals.push({step:i,id:step.id,heavy:!!level.pieces.find(p=>p.id===step.id).heavy});
  if(step.type==='place'&&a.placements[step.id])evidence.transfers.push({step:i,id:step.id,from:side(step.id,a.placements[step.id]),to:side(step.id,step.pose)});
  assert(applyLinkedStep(level,a,step));assert(validLayout(level,a.placements));assert(validCabinState(level,a));
 }
 assert(complete(level,a.placements));candidates.push({id:level.id,title:level.title,referenceSteps:plan.steps,evidence});
}
await fs.writeFile(new URL('candidates.json',import.meta.url),JSON.stringify({scope:'Legal reference routes, not exclusive solutions, shortest paths or human difficulty ratings',candidates},null,2)+'\n');
console.log(JSON.stringify(candidates.map(c=>({id:c.id,steps:c.referenceSteps.length,nodes:c.evidence.nodes,ms:c.evidence.hintMilliseconds}))));
