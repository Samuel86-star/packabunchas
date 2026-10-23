// Check authored layouts through production rules; reference routes never ship.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {RELAY_CAMPAIGN_LEVELS as levels} from '../../../demo/relay-campaign-data.js';
import {newAttempt,validLayout,validCabinState,complete,cabinTurnStatus} from '../../../demo/core.js';
import {planLinked,applyLinkedStep} from '../../../demo/linked-hint.js';
const candidates=[];
for(const level of levels){
 const a=newAttempt(level),start=performance.now(),plan=planLinked(level,a);
 assert(validLayout(level,a.placements));assert(validCabinState(level,a));assert(!complete(level,a.placements));
 assert.equal(level.board.length,level.pieces.reduce((n,p)=>n+p.cells.length,0));assert.equal(plan.status,'ready');
 const evidence={hintMilliseconds:Math.round(performance.now()-start),nodes:plan.nodes,initialBlocked:cabinTurnStatus(level,a,0).blocked,heavyTurns:[],transfers:[]};
 for(const step of plan.steps){
  if(step.type==='turn'){
   const status=cabinTurnStatus(level,a,step.index);
   evidence.heavyTurns.push({index:step.index,held:a.heldCabin,groups:status.groups.map(g=>({...g,heavy:g.carried.filter(id=>level.pieces.find(p=>p.id===id).heavy)}))});
  }
  if(step.type==='place'&&a.placements[step.id])evidence.transfers.push(step.id);
  assert(applyLinkedStep(level,a,step));assert(validLayout(level,a.placements));assert(validCabinState(level,a));
 }
 assert(complete(level,a.placements));
 if([41,47].includes(level.id)){
  const noHold={...level,clutch:false};evidence.withoutHolding=planLinked(noHold,newAttempt(noHold)).status;assert.equal(evidence.withoutHolding,'unavailable');
 }
 candidates.push({id:level.id,title:level.title,referenceSteps:plan.steps,evidence});
}
await fs.writeFile(new URL('candidates.json',import.meta.url),JSON.stringify({scope:'Legal reference routes, not shortest paths or human difficulty ratings',candidates},null,2)+'\n');
console.log(JSON.stringify(candidates.map(c=>({id:c.id,steps:c.referenceSteps.length,...c.evidence})),null,2));
