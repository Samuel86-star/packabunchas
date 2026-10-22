import {newAttempt,turnCabin,move,validPlacement,solve} from '../core.js';

// Explore every heavy-crew position/orientation and coupled cabin orientation.
// Ordinary crew can only obstruct these actions, so leaving them in the tray
// is sufficient to disprove a solution without the hold control.
export function canFinishWithoutHolding(level){
  const heavy=level.pieces.find(p=>p.heavy),queue=[newAttempt(level)],seen=new Set();
  for(let n=0;n<queue.length;n++){
    const a=queue[n];
    if(a.placements[heavy.id]&&solve(level,a.placements).status==='solved')return true;
    const add=fn=>{
      const next=structuredClone(a);next.history=[];
      if(!fn(next))return;
      const key=JSON.stringify([next.cabinTurns,next.rotations[heavy.id],next.placements[heavy.id]]);
      if(!seen.has(key)){seen.add(key);queue.push(next);}
    };
    for(let i=0;i<level.cabins.length;i++)add(next=>turnCabin(level,next,i));
    for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++){
      const pose={x,y,r:a.rotations[heavy.id]};
      if(validPlacement(level,a.placements,heavy.id,pose))add(next=>move(level,next,heavy.id,pose));
    }
    if(a.placements[heavy.id])add(next=>move(level,next,heavy.id,null));
  }
  return false;
}
