import {decodeSave} from '../storage.js';
import {validLayout,validCabinState,complete} from '../core.js';
import {phaseOneCatalog,packingId} from './catalog.js';

export const PHASE_ONE_SAVE_KEY='packabunchas.phase-one.foundation.v1';
const RULES='packing-slow:1';
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const clone=x=>structuredClone(x);
const absent=x=>x===null||x===undefined||x==='';
function sourceLevel(id,catalog){
  assert(/^packing:\d{2}$/.test(id),'Unknown packing identity');
  const level=catalog.levels.find(l=>packingId(l.id)===id);
  assert(level,'Missing source level');return level;
}
export function slowPackingLevel(id,catalog){
  const result=clone(sourceLevel(id,catalog));delete result.challenge;return result;
}
function snapshotValid(level,s){
  return record(s)&&record(s.placements)&&validLayout(level,s.placements)&&validCabinState(level,s)&&record(s.rotations)&&
    Object.keys(s.rotations).length===level.pieces.length&&level.pieces.every(p=>Number.isInteger(s.rotations[p.id])&&s.rotations[p.id]>=0&&s.rotations[p.id]<4&&(!s.placements[p.id]||s.placements[p.id].r===s.rotations[p.id]));
}
function assertAttempt(level,a){
  assert(record(a)&&a.levelId===level.id&&a.version===level.version&&snapshotValid(level,a),'Invalid packing attempt');
  assert(Array.isArray(a.history)&&a.history.length<=100&&a.history.every(s=>snapshotValid(level,s)),'Invalid packing history');
  assert(typeof a.assisted==='boolean'&&Number.isSafeInteger(a.moves)&&a.moves>=0,'Invalid attempt counters');
}
function assertHint(level,a,catalog){
  if(a.hint===null||a.hint===undefined)return;
  const h=a.hint;
  assert(record(h)&&h.status==='ready'&&a.assisted===true,'Invalid hint assistance');
  if(level.cabin){
    assert(catalog.restoreHint?.(level,clone(a),h),'Invalid linked hint');
  }else{
    // Match the existing packing hint contract: a revealed target may remain
    // visible after later moves, but its piece and standalone geometry are valid.
    assert(level.pieces.some(p=>p.id===h.id&&!p.locked)&&['place','remove'].includes(h.type)&&
      (h.type==='remove'||validLayout(level,{[h.id]:h.pose})),'Invalid packing hint');
  }
}
// Shared by the isolated slice adapter; validation only, never a storage read.
export function validatePackingAttempt(level,attempt,catalog){
  try{assertAttempt(level,attempt);assertHint(level,attempt,catalog);return !own(attempt,'challenge');}
  catch{return false;}
}
function flags(value,allowed){
  assert(record(value),'Invalid flag map');
  for(const [id,enabled]of Object.entries(value))assert(allowed(id)&&typeof enabled==='boolean','Unknown flag identity');
}
function fresh(){return {schema:1,campaign:'phase-one',cleared:{},independent:{},hintUsed:{},unreadFriends:{},learned:{},preferences:{music:true,sound:true,reducedMotion:false},current:null,pendingResult:null,legacy:null};}

// Pure conversion: exact old bytes are archived, no storage or awards happen here.
// Invalid attempts/history stop migration instead of silently losing a continuation.
export function migratePackingSave(raw,catalog){
  assert(typeof raw==='string','Legacy save must be text');
  const old=JSON.parse(raw);assert(record(old)&&old.schema===1,'Unsupported legacy schema');
  const known=id=>catalog.levels.some(l=>String(l.id)===id);
  for(const field of ['cleared','independent','unreadFriends'])if(old[field]!==undefined)flags(old[field],known);
  if(old.current!==null&&old.current!==undefined)assertAttempt(sourceLevel(packingId(old.current.levelId),catalog),old.current);
  const decoded=decodeSave(raw,catalog);assert(!decoded.recovered,'Legacy continuation needs recovery');
  const previous=decoded.save,save=fresh();
  for(const field of ['cleared','independent','unreadFriends'])for(const [id,value]of Object.entries(previous[field]))if(value)save[field][packingId(id)]=true;
  for(const level of catalog.levels)if(previous.hintUsed[`${level.id}:${level.version}`])save.hintUsed[`${packingId(level.id)}@${level.version}`]=true;
  save.preferences={music:previous.music,sound:previous.sound,reducedMotion:previous.reducedMotion};
  save.learned=clone(previous.learned??{});save.legacy={raw};
  if(previous.current){
    const a=clone(previous.current),source=sourceLevel(packingId(a.levelId),catalog),legacyChallenge=old.current.challenge;
    delete a.challenge;
    const finished=complete(source,a.placements);
    save.current={id:packingId(a.levelId),sourceVersion:source.version,rulesVersion:RULES,attempt:a,complete:finished,resumeOnly:!finished,...(legacyChallenge?{legacyChallenge}: {})};
  }
  if(old.pendingResult){
    assert(previous.pendingResult,'Invalid legacy result checkpoint');
    if(old.pendingResult.stage!==undefined)assert(previous.pendingResult.stage===old.pendingResult.stage,'Unsupported legacy result stage');
  }
  if(previous.pendingResult){
    const {levelId,...rest}=previous.pendingResult;
    save.pendingResult={...rest,id:packingId(levelId),sourceChapterId:catalog.chapterFor(levelId).id,legacy:true};
  }
  return validateSave(save,catalog);
}

function validateSave(value,catalog,{settling=false}={}){
  assert(record(value)&&value.schema===1&&value.campaign==='phase-one','Unsupported phase-one save');
  const data=clone(value),known=id=>!!phaseOneCatalog.get(id);
  for(const field of ['cleared','independent','unreadFriends'])flags(data[field],known);
  for(const [id,on]of Object.entries(data.independent))assert(!on||data.cleared[id]===true,'Independent record without completion');
  flags(data.learned,id=>['turn','heavy','hold'].includes(id));
  flags(data.hintUsed,key=>{
    const m=/^(packing:\d{2})@(\d+)$/.exec(key);
    return !!m&&sourceLevel(m[1],catalog).version===Number(m[2]);
  });
  assert(record(data.preferences)&&['music','sound','reducedMotion'].every(k=>typeof data.preferences[k]==='boolean'),'Invalid preferences');
  assert(data.legacy===null||(record(data.legacy)&&typeof data.legacy.raw==='string'),'Invalid legacy archive');
  if(data.current!==null){
    const current=data.current;assert(record(current),'Invalid current session');
    const level=sourceLevel(current.id,catalog);
    assert(current.rulesVersion===RULES&&current.sourceVersion===level.version,'Unsupported session version');
    assertAttempt(level,current.attempt);
    assertHint(level,current.attempt,catalog);
    assert(!own(current.attempt,'challenge'),'Slow session cannot carry a challenge');
    const finished=complete(level,current.attempt.placements);
    assert(typeof current.complete==='boolean'&&(current.complete===finished||(settling&&!current.complete&&finished)),'Invalid completion state');
    assert(typeof current.resumeOnly==='boolean'&&!(current.complete&&current.resumeOnly),'Invalid continuation grant');
    if(current.resumeOnly){
      const old=JSON.parse(data.legacy?.raw??'null');
      assert(old?.schema===1&&packingId(old.current?.levelId)===current.id,'Continuation grant has no source');
    }
    assert(phaseOneCatalog.isUnlocked(current.id,data),'Session is not unlocked');
    if(own(current,'legacyChallenge')){
      const old=JSON.parse(data.legacy?.raw??'null');
      assert(old?.current?.levelId===level.id&&JSON.stringify(current.legacyChallenge)===JSON.stringify(old.current.challenge),'Changed legacy challenge record');
    }
  }
  if(data.pendingResult!==null){
    const p=data.pendingResult;
    assert(record(p)&&known(p.id)&&data.cleared[p.id]===true&&typeof p.first==='boolean'&&typeof p.independent==='boolean'&&typeof p.legacy==='boolean','Invalid result checkpoint');
    assert(p.stage===undefined||['result','arrival','postcard','travel','route'].includes(p.stage),'Invalid result stage');
    assert(p.id.startsWith('packing:')&&p.sourceChapterId===catalog.chapterFor(sourceLevel(p.id,catalog).id).id,'Invalid result source chapter');
  }
  return data;
}

// Records an actual completed packing board. An existing result must be presented
// or acknowledged before replacing it; duplicate completion callbacks are harmless.
export function completePackingAttempt(value,catalog){
  assert(value.current,'No active packing session');
  // Check eligibility against pre-award progress; setting cleared first would
  // make any solved but locked board appear to have been unlocked all along.
  const data=validateSave(value,catalog,{settling:true}),current=data.current,level=sourceLevel(current.id,catalog);
  assertAttempt(level,current.attempt);assert(complete(level,current.attempt.placements),'Packing is not complete');
  if(data.pendingResult){
    assert(data.pendingResult.id===current.id&&data.cleared[current.id]===true,'Previous result is still pending');
    return validateSave(data,catalog);
  }
  const first=data.cleared[current.id]!==true;
  data.cleared[current.id]=true;if(!current.attempt.assisted)data.independent[current.id]=true;
  if(first&&current.id==='packing:12')data.unreadFriends[current.id]=true;
  current.complete=true;current.resumeOnly=false;
  data.pendingResult={id:current.id,first,independent:!current.attempt.assisted,sourceChapterId:catalog.chapterFor(level.id).id,stage:'result',legacy:false};
  return validateSave(data,catalog);
}

// Callers supply a synchronous getItem/setItem adapter and the specific old key.
// A single new-key write contains both the new state and the exact source archive;
// the old key is never written. A readback failure can be retried without reimport.
export function openPhaseOneSave(storage,{legacyKey,legacyCatalog,key=PHASE_ONE_SAVE_KEY}={}){
  assert(legacyCatalog?.levels&&typeof legacyKey==='string'&&legacyKey&&key!==legacyKey,'Explicit distinct storage keys and legacy catalog required');
  let data=fresh(),blocked=false,warning='',origin='fresh',expected=null,pending=null,expectedLegacy=null;
  try{
    const raw=storage.getItem(key);expected=absent(raw)?null:raw;
    if(expected!==null){data=validateSave(JSON.parse(raw),legacyCatalog);origin='current';}
    else{const old=storage.getItem(legacyKey);expectedLegacy=absent(old)?null:old;if(expectedLegacy!==null){data=migratePackingSave(old,legacyCatalog);origin='legacy';}}
  }catch{blocked=true;warning='存档无法安全读取或迁移，原记录保留，尚未写入。';}
  return {
    get data(){return clone(data);},get blocked(){return blocked;},get warning(){return warning;},get origin(){return origin;},
    persist(next=data){
      if(blocked)return false;
      let encoded;
      try{
        const checked=validateSave(next,legacyCatalog);
        assert(JSON.stringify(checked.legacy)===JSON.stringify(data.legacy),'Legacy archive cannot change');
        for(const field of ['cleared','independent','hintUsed'])for(const [id,on]of Object.entries(data[field]))assert(!on||checked[field][id]===true,'Progress cannot be removed');
        encoded=JSON.stringify(checked);data=checked;
      }catch{warning='局面或版本无效，未写入；此前记录保留。';return false;}
      try{
        const raw=storage.getItem(key),actual=absent(raw)?null:raw;
        if(actual!==expected&&actual!==pending){blocked=true;warning='存档已被其他会话更改，未覆盖；当前局面仍保留。';return false;}
        if(actual===null){
          const old=storage.getItem(legacyKey);
          if((absent(old)?null:old)!==expectedLegacy){blocked=true;warning='旧档在迁移期间发生变化，未提交过期迁移；请重新读取。';return false;}
        }
        pending=encoded;storage.setItem(key,encoded);
        assert(storage.getItem(key)===encoded,'Save readback failed');
        expected=encoded;pending=null;origin='current';warning='';return true;
      }catch{warning='保存未确认，内存局面和旧档保留，可重试保存。';return false;}
    },
  };
}
