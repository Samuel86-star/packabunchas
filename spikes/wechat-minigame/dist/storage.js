// Generated from demo/storage.js by build.mjs. Do not edit.
const cloneData=value=>JSON.parse(JSON.stringify(value));
const {CAMPAIGN}=require('./levels.js');
const {newAttempt,validLayout,complete,challengeStatus,wishSatisfied,validCabinState}=require('./core.js');
const SAVE_KEY='packabunchas.rescue.stage-a.v1';
const freshSave=(catalog=CAMPAIGN)=>({schema:1,cleared:{},independent:{},hintUsed:{},unreadFriends:{},current:null,pendingResult:null,sound:true,reducedMotion:false,...(catalog.sample?{wishBadges:{},feedback:true}:{})});
const hintKey=level=>`${level.id}:${level.version}`;
function unlocked(save,catalog=CAMPAIGN){const LEVELS=catalog.levels;if(catalog.sample)return LEVELS[LEVELS.length-1].id;let n=1;while(n<LEVELS.length&&save.cleared[n])n++;return n;}
// Home's label and action must name the same playable destination, not a saved result scene.
function continuationLevel(save,catalog=CAMPAIGN){
  const LEVELS=catalog.levels;
  if(save.current&&!complete(LEVELS.find(l=>l.id===save.current.levelId),save.current.placements))return save.current.levelId;
  if(LEVELS.every(level=>save.cleared[level.id]))return null;
  if(catalog.sample)return LEVELS.find(level=>!save.cleared[level.id]).id;
  const next=(save.pendingResult?.levelId??0)+1;
  return save.pendingResult&&next<=unlocked(save,catalog)?next:unlocked(save,catalog);
}
function validSnapshot(level,s){
  return s&&validLayout(level,s.placements)&&validCabinState(level,s)&&s.rotations&&level.pieces.every(p=>Number.isInteger(s.rotations[p.id])&&s.rotations[p.id]>=0&&s.rotations[p.id]<4&&(!s.placements[p.id]||s.placements[p.id].r===s.rotations[p.id]));
}
function decodeSave(raw,catalog=CAMPAIGN){
  const {levels:LEVELS,friends:FRIENDS,chapterFor,chapterComplete}=catalog;
  const data=JSON.parse(raw);if(!data||data.schema!==1)throw new Error('存档版本不兼容');
  const save=freshSave(catalog);
  for(const field of ['cleared','independent'])for(const l of LEVELS)if(data[field]?.[l.id]===true)save[field][l.id]=true;
  // Prevent a malformed save from creating independent records for unfinished levels.
  for(const id of Object.keys(save.independent))if(!save.cleared[id])delete save.independent[id];
  for(const l of LEVELS)if(data.hintUsed?.[hintKey(l)]===true)save.hintUsed[hintKey(l)]=true;
  save.sound=data.sound!==false;save.reducedMotion=data.reducedMotion===true;
  if(catalog.sample){save.feedback=data.feedback!==false;for(const l of LEVELS)if(l.wish&&save.cleared[l.id]&&data.wishBadges?.[l.id]===true)save.wishBadges[l.id]=true;}
  for(const f of FRIENDS)if(save.cleared[f.level]&&data.unreadFriends?.[f.level]===true)save.unreadFriends[f.level]=true;
  if(catalog.linked||catalog.cabinLessons)save.learned=Object.fromEntries(['turn','heavy','hold'].filter(k=>data.learned?.[k]===true).map(k=>[k,true]));
  let recovered=false;
  if(data.current){
    const level=LEVELS.find(l=>l.id===data.current.levelId);
    if(level&&level.id<=unlocked(save,catalog)&&data.current.version===level.version&&validSnapshot(level,data.current)){
      const a=newAttempt(level);a.placements=cloneData(data.current.placements);a.rotations={...data.current.rotations};
      if(level.cabin){a.cabinTurns=[...data.current.cabinTurns];a.heldCabin=data.current.heldCabin;}
      a.assisted=data.current.assisted===true;a.moves=Number.isInteger(data.current.moves)&&data.current.moves>=0?data.current.moves:0;
      // Pre-challenge saves retain their puzzle and get a fresh allowance. The
      // old cumulative moves counter included tray rotations: never reuse it.
      const savedChallenge=data.current.challenge;
      if(a.challenge&&savedChallenge?.kind===a.challenge.kind&&savedChallenge.limit===a.challenge.limit){
        a.challenge.used=Number.isInteger(savedChallenge.used)&&savedChallenge.used>=0?Math.min(a.challenge.limit,savedChallenge.used):0;
        a.challenge.elapsedMs=Number.isFinite(savedChallenge.elapsedMs)&&savedChallenge.elapsedMs>=0?Math.min(a.challenge.limit*1000,savedChallenge.elapsedMs):0;
        a.challenge.started=savedChallenge.started===true||a.challenge.elapsedMs>0;
      }
      a.history=Array.isArray(data.current.history)?data.current.history.slice(-100).filter(s=>validSnapshot(level,s)).map(s=>({placements:s.placements,rotations:s.rotations,...(level.cabin?{cabinTurns:s.cabinTurns,heldCabin:s.heldCabin}:{})})):[];
      // Keep the already revealed hint visible after a reload; validate all serialized coordinates.
      const h=data.current.hint;
      if(h&&level.pieces.some(p=>p.id===h.id)&&['place','remove'].includes(h.type)&&
          (h.type==='remove'||validLayout(level,{[h.id]:h.pose}))){a.hint={status:'ready',type:h.type,id:h.id,...(h.pose?{pose:{...h.pose}}:{})};a.assisted=true;save.hintUsed[hintKey(level)]=true;}
      if(catalog.restoreHint)a.hint=catalog.restoreHint(level,a,h);
      save.current=a;
    }else recovered=true;
  }
  if(data.pendingResult&&save.cleared[data.pendingResult.levelId]){
    save.pendingResult={levelId:data.pendingResult.levelId,independent:data.pendingResult.independent===true,first:data.pendingResult.first===true};
    if(catalog.sample)save.pendingResult.wish=data.pendingResult.wish===true;
    const id=save.pendingResult.levelId,c=chapterFor(id),stage=data.pendingResult.stage;
    if(['postcard','travel','route'].includes(stage)&&id===c.end&&chapterComplete(save,c)&&(stage==='postcard'||id<LEVELS[LEVELS.length-1].id))save.pendingResult.stage=stage;
    if(stage==='arrival'&&FRIENDS.some(f=>f.level===id))save.pendingResult.stage=stage;
  }
  return {save,recovered};
}
function loadSave(storage,catalog=CAMPAIGN){
  try{const raw=storage.getItem(catalog.saveKey??SAVE_KEY);if(!raw)return {save:freshSave(catalog),warning:''};const {save,recovered}=decodeSave(raw,catalog);return {save,warning:recovered?'已保留救援进度；这一关的旧摆放需要重新开始。':''};}
  catch{return {save:freshSave(catalog),warning:'暂时无法读取本机存档。本次仍可游玩，原存档未覆盖。',blocked:true};}
}
function persist(storage,save,catalog=CAMPAIGN){
  try{storage.setItem(catalog.saveKey??SAVE_KEY,JSON.stringify(save));return true;}catch{return false;}
}
function settle(save,level,attempt){
  if(!complete(level,attempt.placements)||!validCabinState(level,attempt)||challengeStatus(level,attempt)?.failed)return null;
  const first=!save.cleared[level.id];save.cleared[level.id]=true;
  // The chapter postcard owns the celebration; its companion is introduced in the roster.
  if(first&&level.id===12){save.unreadFriends??={};save.unreadFriends[level.id]=true;}
  if(!attempt.assisted)save.independent[level.id]=true;
  save.current=attempt;
  const result={levelId:level.id,independent:!attempt.assisted,first};
  if(level.wish){result.wish=wishSatisfied(level,attempt.placements);if(result.wish){save.wishBadges??={};save.wishBadges[level.id]=true;}}
  save.pendingResult=result;return result;
}

module.exports={SAVE_KEY,freshSave,hintKey,unlocked,continuationLevel,decodeSave,loadSave,persist,settle};
