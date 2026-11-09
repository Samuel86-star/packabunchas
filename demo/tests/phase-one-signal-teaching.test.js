import test from 'node:test';
import assert from 'node:assert/strict';
import {createSignalGame} from '../phase-one/signal.js';

// Every connected final layout can be built through connected subsets. For a
// degree-two graph it suffices to start at an endpoint, or any card in a cycle.
function findBypass(game, branchless) {
 const seen=new Set();
 function search(state,last){
  const entries=Object.entries(state.poses).sort(([a],[b])=>a.localeCompare(b));
  const left=Math.min(...entries.map(([,p])=>p.x)),top=Math.min(...entries.map(([,p])=>p.y));
  const key=JSON.stringify([branchless?last:null,entries.map(([id,{x,y,r}])=>[id,x-left,y-top,r])]);
  if(seen.has(key))return null;
  seen.add(key);
  if(entries.length===7)return state.poses;
  for(const {id,x,y,r} of game.extensions(state)){
   if(!branchless&&r!==state.turns[id])continue;
   const next={...state,poses:{...state.poses,[id]:{x,y,r}},turns:{...state.turns,[id]:r}};
   if(branchless){
    const {edges}=game.inspect(next);
    if(!edges.some(edge=>[edge.a,edge.b].includes(last)&&[edge.a,edge.b].includes(id)))continue;
    if(Object.keys(next.poses).some(card=>edges.filter(edge=>edge.a===card||edge.b===card).length>2))continue;
   }
   const witness=search(next,id);
   if(witness)return witness;
  }
  return null;
 }
 for(const id of Object.keys(game.level.deck)){
  const state=game.create(),r=branchless?0:state.turns[id];
  const result=search({...state,poses:{[id]:{x:0,y:0,r}},turns:{...state.turns,[id]:r}},id);
  if(result)return result;
 }
 return null;
}

test('S02 needs a turn even when the preset is removed and all nine cards are considered',()=>{
 const game=createSignalGame('signal:02');
 assert.equal(findBypass(game,false),null);
});

test('S04 needs a branch even with all rotations, a movable preset and cycles allowed',()=>{
 const game=createSignalGame('signal:04');
 assert.equal(findBypass(game,true),null);
});
