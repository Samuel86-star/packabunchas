import {occupied,validPlacement,cabinTurnStatus} from './core.js';

// Read the real board and undo history. No tutorial gate, save flag or solver.
export function linkedGuide(level,a){
  const states=[...a.history,a];
  if(level.id===2){
    const p=level.pieces.find(p=>p.heavy),cb=level.cabin;
    if(states.some(s=>s.rotations[p.id]!==p.initialRotation))return {stage:'done'};
    const status=cabinTurnStatus(level,a);
    if(status.blocked.length)return {stage:'blocked',text:'先移开跨过金框的伙伴，再转舱'};
    if(status.carried.includes(p.id))return {stage:'turn',button:'turn-cabin',text:'点转船舱，带重型伙伴调头'};
    for(let y=cb.y;y<cb.y+cb.size;y++)for(let x=cb.x;x<cb.x+cb.size;x++){
      const pose={x,y,r:a.rotations[p.id]};
      if(validPlacement(level,a.placements,p.id,pose)&&occupied(p,pose).every(([xx,yy])=>xx>=cb.x&&xx<cb.x+cb.size&&yy>=cb.y&&yy<cb.y+cb.size))return {stage:'load',piece:p.id,pose,text:'把重型伙伴拖到虚线处'};
    }
    return {stage:'space',text:'中舱还装不下它，先转舱或移开其他伙伴'};
  }
  if(level.id===5){
    const learned=states.some((s,i)=>{
      const prev=states[i-1],held=prev?.heldCabin;
      return Number.isInteger(held)&&s.heldCabin===held&&s.cabinTurns[held]===prev.cabinTurns[held]&&s.cabinTurns[1-held]!==prev.cabinTurns[1-held];
    });
    if(learned)return {stage:'done'};
    if(a.heldCabin===null)return {stage:'hold',buttons:['hold-0','hold-1'],text:'点一侧「锁定」，让那一舱保持不动'};
    const other=1-a.heldCabin;
    if(cabinTurnStatus(level,a,other).blocked.length)return {stage:'blocked',text:'先移开跨舱伙伴，固定的那边会保持不动'};
    return {stage:'solo',button:other?'turn-cabin-1':'turn-cabin',text:`${a.heldCabin===0?'左':'右'}舱不动了，点「转${other===0?'左':'右'}舱」`};
  }
  return null;
}
