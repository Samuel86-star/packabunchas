// Generated from demo/linked-guide.js by build.mjs. Do not edit.
const {occupied,validPlacement,cabinTurnStatus}=require('./core.js');
const {nextLinkedHint,hintPosition}=require('./linked-hint.js');

// Keep one live teaching step per level, not a solver call on every paint.
const shiftSteps=new WeakMap();

// Teaching never gates input. Completed lessons stay dismissed across undo/replay.
function linkedGuide(level,a,save){
  const states=[...a.history,a];
  // Follow the latch change through its first actual turn. Wrong locks and
  // undo must not dismiss the lesson or leave a target for the old state.
  if(['shift-solo','shift-switch','shift-release'].includes(level.lessonKind)){
    if(save?.cleared?.[level.id]||(level.lessonKind==='shift-solo'?a.moves>0:states.some(s=>s.cabinTurns.some(t=>t!==0))))return {stage:'done'};
    if(level.lessonKind!=='shift-solo'){
      const desired=level.lessonKind==='shift-switch'?1-level.initialHeldCabin:null;
      if(a.heldCabin!==desired){
        const index=desired??a.heldCabin,name=index?'右':'左';
        return {stage:'hold',button:'hold-'+index,text:desired===null?`点${name}舱锁 · 两舱恢复联动`:`点${name}舱锁 · 换${index?'左':'右'}舱转`};
      }
      const position=hintPosition(a);let cached=shiftSteps.get(level);
      if(cached?.position!==position){cached={position,hint:nextLinkedHint(level,a)};shiftSteps.set(level,cached);}
      const hint=cached.hint;
      if(hint.status!=='ready')return null;
      const text=hint.type==='turn'?(a.heldCabin===null?`点${hint.index?'右':'左'}舱转 · 两舱一起动`:`${a.heldCabin?'右':'左'}舱保持 · 点${hint.index?'右':'左'}舱转`):hint.text;
      return {stage:'shift-step',button:hint.button,hint,text};
    }
    const held=a.heldCabin;if(held===null)return null;
    const other=1-held,name=i=>i?'右':'左';
    return cabinTurnStatus(level,a,other).allowed?{stage:'solo',button:other?'turn-cabin-1':'turn-cabin',text:`${name(held)}舱已固定，点${name(other)}舱转`}:null;
  }
  if(level.lessonKind==='duet'){
    if(save?.cleared?.[level.id]||states.some(s=>s.cabinTurns.some(t=>t!==0)))return {stage:'done'};
    const status=cabinTurnStatus(level,a,0),heavy=level.pieces.filter(p=>p.heavy);
    if(status.allowed&&heavy.every(p=>status.carried.includes(p.id)))return {stage:'turn',button:'turn-cabin',text:'点舱角，两位重型一起转'};
    return null;
  }
  if((level.lessonKind??(level.id===2?'heavy':null))==='heavy'){
    const p=level.pieces.find(p=>p.heavy),cb=level.cabin;
    if(save?.learned?.heavy||save?.cleared?.[level.id]||states.some(s=>s.rotations[p.id]!==p.initialRotation))return {stage:'done'};
    const status=cabinTurnStatus(level,a);
    if(status.blocked.length)return {stage:'blocked',text:'先移开跨过金框的伙伴，再转舱'};
    if(status.carried.includes(p.id))return {stage:'turn',button:'turn-cabin',text:'转动船舱，带重型伙伴调头'};
    for(let y=cb.y;y<cb.y+cb.size;y++)for(let x=cb.x;x<cb.x+cb.size;x++){
      const pose={x,y,r:a.rotations[p.id]};
      if(validPlacement(level,a.placements,p.id,pose)&&occupied(p,pose).every(([xx,yy])=>xx>=cb.x&&xx<cb.x+cb.size&&yy>=cb.y&&yy<cb.y+cb.size))return {stage:'load',piece:p.id,pose,text:'把重型伙伴拖到虚线处'};
    }
    return {stage:'space',text:'中舱还装不下它，先转舱或移开其他伙伴'};
  }
  if((level.lessonKind??(level.id===5?'hold':null))==='hold'){
    const learned=states.some((s,i)=>{
      const prev=states[i-1],held=prev?.heldCabin;
      return Number.isInteger(held)&&s.heldCabin===held&&s.cabinTurns[held]===prev.cabinTurns[held]&&s.cabinTurns[1-held]!==prev.cabinTurns[1-held];
    });
    if(save?.learned?.hold||save?.cleared?.[level.id]||learned)return {stage:'done'};
    if(a.heldCabin===null)return {stage:'hold',buttons:['hold-0','hold-1'],text:'点舱旁小锁，固定这一边'};
    const other=1-a.heldCabin;
    if(cabinTurnStatus(level,a,other).blocked.length)return {stage:'blocked',text:'先移开跨舱伙伴，固定的那边会保持不动'};
    return {stage:'solo',button:other?'turn-cabin-1':'turn-cabin',text:`${a.heldCabin===0?'左':'右'}舱固定，转动${other===0?'左':'右'}舱`};
  }
  if(level.lessonKind!=='none'&&save&&!save.learned?.turn&&(level.lessonKind==='turn'?!save.cleared?.[level.id]:!Object.keys(save.cleared??{}).length)&&states.every(s=>s.cabinTurns.every(t=>t===0)))return {stage:'intro',button:'turn-cabin',text:'点舱角按钮，整舱一起转'};
  return null;
}

function learnCabin(level,a,save,status){
 save.learned??={};save.learned.turn=true;
 if(level.pieces.some(p=>p.heavy&&status.carried.includes(p.id)))save.learned.heavy=true;
 if(level.clutch&&a.heldCabin!==null)save.learned.hold=true;
}

module.exports={linkedGuide,learnCabin};
