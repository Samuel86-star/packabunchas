// Generated from demo/packing-storage.js by build.mjs. Do not edit.
const cloneData=value=>JSON.parse(JSON.stringify(value));
const {SAVE_KEY,decodeSave,freshSave,hintKey,unlocked}=require('./storage.js');
const {validLayout,validCabinState,newAttempt,complete}=require('./core.js');
const {PRODUCTION_CAMPAIGN}=require('./production-campaign.js');

const PACKING_SAVE_KEY='packabunchas.packing.slow.v1';
const PACKING_RULES_VERSION='packing-slow:1';
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const absent=value=>value===null||value===undefined||value==='';
const readLegacy=storage=>typeof storage.getLegacyRaw==='function'?storage.getLegacyRaw():storage.getItem(SAVE_KEY);
const assert=(ok,message)=>{if(!ok)throw Error(message);};
const completionId=id=>Number.isSafeInteger(id)&&id>0;
const freshPacking=()=>({rulesVersion:PACKING_RULES_VERSION,sourceNamespace:'packing',pages:{},teachingSeen:{},slowIndependent:{}});
const fresh=catalog=>({...freshSave(catalog),packing:freshPacking()});
// Explicitly documented by levels-v1-saves.json and the native discovery tests.
// Old geometry is not available: retain its bytes and records, never replay it.
const revisedLegacyIds=[9,12];
const revisedLegacy=(level,a)=>!!level&&revisedLegacyIds.includes(level.id)&&level.version===2&&a?.version===1;
const oldHintKey=(value,catalog)=>revisedLegacyIds.some(id=>value===`${id}:1`&&catalog.levels.some(level=>level.id===id&&level.version===2));
function validLegacySnapshot(level,value){
  // Validate only the archived record's structure, not a claim of legal old
  // geometry. Coordinates must remain in the known source puzzle envelope.
  const ids=level.pieces.map(p=>p.id),pose=p=>record(p)&&Object.keys(p).every(k=>['x','y','r'].includes(k))&&Number.isInteger(p.x)&&p.x>=0&&p.x<level.width&&Number.isInteger(p.y)&&p.y>=0&&p.y<level.height&&Number.isInteger(p.r)&&p.r>=0&&p.r<4;
  return record(value)&&record(value.placements)&&record(value.rotations)&&value.cabinTurns===undefined&&value.heldCabin===undefined&&
    Object.keys(value.rotations).length===ids.length&&ids.every(id=>Number.isInteger(value.rotations[id])&&value.rotations[id]>=0&&value.rotations[id]<4)&&
    Object.entries(value.placements).every(([id,p])=>ids.includes(id)&&pose(p)&&p.r===value.rotations[id]);
}

function flags(map,accept){
  assert(record(map),'Invalid flags');
  for(const [id,value] of Object.entries(map))assert(accept(id)&&typeof value==='boolean','Invalid flag identity');
}
function validSnapshot(level,value){
  return record(value)&&record(value.rotations)&&validLayout(level,value.placements)&&validCabinState(level,value)&&
    Object.keys(value.rotations).length===level.pieces.length&&level.pieces.every(piece=>{
      const r=value.rotations[piece.id];return Number.isInteger(r)&&r>=0&&r<4&&(!value.placements[piece.id]||value.placements[piece.id].r===r);
    });
}
// The old decoder is intentionally forgiving for older releases. Before using
// it here, reject data it would silently discard, so migration never erases a
// damaged continuation and then overwrites the only usable source.
function checkBase(data,catalog,{slow=false,legacyRevisions=false}={}){
  assert(record(data)&&data.schema===1,'Unsupported save schema');
  assert(data.current==null||record(data.current),'Invalid continuation');
  assert(data.pendingResult==null||record(data.pendingResult),'Invalid result checkpoint');
  const known=id=>catalog.levels.some(level=>String(level.id)===id);
  for(const name of ['cleared','independent','unreadFriends'])if(data[name]!==undefined)flags(data[name],known);
  if(data.hintUsed!==undefined)flags(data.hintUsed,id=>catalog.levels.some(level=>hintKey(level)===id)||(legacyRevisions&&oldHintKey(id,catalog)));
  for(const [id,value] of Object.entries(data.independent??{}))assert(!value||data.cleared?.[id]===true,'Independent record without completion');
  if(data.current){
    const a=data.current,level=catalog.levels.find(item=>item.id===a.levelId);
    const revised=legacyRevisions&&revisedLegacy(level,a),validate=revised?validLegacySnapshot:validSnapshot;
    assert(level&&(revised||a.version===level.version)&&validate(level,a),'Invalid current puzzle');
    assert(Array.isArray(a.history)&&a.history.length<=100&&a.history.every(s=>validate(level,s)),'Invalid history');
    assert(typeof a.assisted==='boolean'&&Number.isSafeInteger(a.moves)&&a.moves>=0,'Invalid attempt counters');
    if(slow)assert(!Object.prototype.hasOwnProperty.call(a,'challenge'),'Challenge in slow save');
  }
  if(data.pendingResult){
    const result=data.pendingResult;
    assert(record(result)&&known(String(result.levelId))&&data.cleared?.[result.levelId]===true&&typeof result.first==='boolean'&&typeof result.independent==='boolean','Invalid result');
  }
}
function decodeBase(raw,catalog,{slow=false,legacyRevisions=false}={}){
  const data=JSON.parse(raw);checkBase(data,catalog,{slow,legacyRevisions});
  const decoded=decodeSave(raw,catalog),level=data.current&&catalog.levels.find(item=>item.id===data.current.levelId);
  const revised=legacyRevisions&&revisedLegacy(level,data.current);
  assert(!decoded.recovered||(revised&&level.id<=unlocked(decoded.save,catalog)),'Continuation would be lost');
  if(decoded.recovered&&revised&&!decoded.save.pendingResult)decoded.save.current=newAttempt(level);
  if(data.pendingResult?.stage!==undefined)assert(decoded.save.pendingResult?.stage===data.pendingResult.stage,'Result stage would be lost');
  if(decoded.save.current){
    const level=catalog.levels.find(item=>item.id===decoded.save.current.levelId);
    // Revealed actions are not restored across session revisions. Assistance is
    // monotonic even when an obsolete target is discarded or hintUsed is older.
    const assisted=decoded.save.current.assisted||(!revised&&data.current.hint!=null)||decoded.save.hintUsed[hintKey(level)]===true;
    decoded.save.current.hint=null;decoded.save.current.assisted=assisted;
    if(assisted)decoded.save.hintUsed[hintKey(level)]=true;
  }
  return decoded.save;
}
function checkPacking(packing,catalog,save){
  assert(record(packing)&&packing.rulesVersion===PACKING_RULES_VERSION&&packing.sourceNamespace==='packing','Unknown packing rules or namespace');
  assert(record(packing.pages)&&record(packing.teachingSeen),'Invalid packing UI state');
  for(const [id,page] of Object.entries(packing.pages)){
    const level=catalog.levels.find(item=>String(item.id)===id);
    assert(level&&Number.isInteger(page)&&page>=0&&page<Math.max(1,Math.ceil(level.pieces.filter(piece=>!piece.locked).length/3)),'Invalid pocket page');
  }
  for(const [id,seen] of Object.entries(packing.teachingSeen))assert(catalog.levels.some(level=>String(level.id)===id)&&seen===true,'Invalid teaching flag');
  if(packing.slowIndependent!==undefined){
    flags(packing.slowIndependent,id=>catalog.levels.some(level=>String(level.id)===id));
    for(const [id,on] of Object.entries(packing.slowIndependent))assert(!on||save.cleared[id]===true,'Slow independent record without completion');
  }
  if(packing.legacy!==undefined){
    assert(record(packing.legacy)&&packing.legacy.key===SAVE_KEY&&typeof packing.legacy.raw==='string','Invalid legacy archive');
    checkBase(JSON.parse(packing.legacy.raw),PRODUCTION_CAMPAIGN,{legacyRevisions:true});
  }
}
function decodePacking(raw,catalog){
  const data=JSON.parse(raw);checkPacking(data.packing,catalog,data);
  const save=decodeBase(raw,catalog,{slow:true});
  save.packing=cloneData(data.packing);save.packing.slowIndependent??={};
  save.packing.writeRevision??=0;
  assert(Number.isSafeInteger(save.packing.writeRevision)&&save.packing.writeRevision>=0,'Invalid write revision');
  if(save.packing.pendingCompletion!==undefined){
    const level=save.current&&catalog.levels.find(item=>item.id===save.current.levelId);
    assert(completionId(save.packing.pendingCompletion)&&level&&!save.pendingResult&&complete(level,save.current.placements),'Invalid completion checkpoint');
  }
  if(data.pendingResult?.completionId!==undefined){
    assert(completionId(data.pendingResult.completionId),'Invalid completion identity');
    save.pendingResult.completionId=data.pendingResult.completionId;
  }
  // This points at an in-memory unpresented completion. Disk recovery uses
  // current/pendingResult instead; a serialized UI pointer cannot grant it.
  delete save.packing.awaitingCompletion;return save;
}
function migrate(raw,catalog){
  const data=JSON.parse(raw),source=data.current&&PRODUCTION_CAMPAIGN.levels.find(level=>level.id===data.current.levelId);
  const recoveredId=revisedLegacy(source,data.current)?source.id:null;
  const old=decodeBase(raw,PRODUCTION_CAMPAIGN,{legacyRevisions:true});
  // Decode once under the original contract, then adapt under the slow catalog.
  const save=decodeBase(JSON.stringify(old),catalog);
  save.packing={...freshPacking(),legacy:{key:SAVE_KEY,raw}};
  return {save,recoveredId};
}

function loadPackingSave(storage,catalog){
  assert(catalog?.saveKey===PACKING_SAVE_KEY&&catalog.rulesVersion===PACKING_RULES_VERSION,'Packing catalog required');
  let save=fresh(catalog),blocked=false,warning='',expected=null,pending=null,expectedLegacy=null;
  try{
    const raw=storage.getItem(PACKING_SAVE_KEY);expected=absent(raw)?null:raw;
    if(expected!==null)save=decodePacking(raw,catalog);
    else{
      const old=readLegacy(storage);expectedLegacy=absent(old)?null:old;
      if(expectedLegacy!==null){const migrated=migrate(old,catalog);save=migrated.save;if(migrated.recoveredId)warning=`已保留旅途与收藏；P${String(migrated.recoveredId).padStart(2,'0')}题面已更新，旧摆放需重开，原记录已归档。`;}
    }
    warning=storage.warning?.()||warning;
  }catch{blocked=true;warning='存档无法安全读取或迁移；原记录保留，尚未写入。';}
  // Freeze the archive contract separately from the mutable controller save.
  const archive=JSON.stringify(save.packing.legacy??null);
  const progress=data=>({cleared:data.cleared,independent:data.independent,hintUsed:data.hintUsed,slowIndependent:data.packing.slowIndependent});
  let savedProgress=cloneData(progress(save)),writeRevision=save.packing.writeRevision??0;
  function readKnown(){
    assert(!blocked,'Save is blocked');
    const raw=storage.getItem(PACKING_SAVE_KEY),actual=absent(raw)?null:raw;
    if(actual!==expected&&actual!==pending){
      blocked=true;warning='存档已被其他会话更改，未覆盖；请重新读取。';throw Error(warning);
    }
    // Confirm an earlier uncertain write before attempting another change.
    if(actual!==null&&actual===pending&&actual!==expected){
      const committed=decodePacking(actual,catalog);
      savedProgress=progress(committed);writeRevision=committed.packing.writeRevision;
    }
    expected=actual;
    return actual;
  }
  return {
    save,get warning(){return warning;},get blocked(){return blocked;},
    readCheckpoint(){const raw=readKnown();return raw===null?null:decodePacking(raw,catalog);},
    persist(next=save,{completionOwner}={}){
      if(blocked)return false;
      let checked;
      try{
        checked=decodePacking(JSON.stringify(next),catalog);
        assert(JSON.stringify(checked.packing.legacy??null)===archive,'Legacy archive changed');
      }catch{warning='局面或版本无效，未写入；此前记录保留。';return false;}
      try{
        const actual=readKnown();
        if(completionOwner!=null){
          const checkpoint=actual===null?null:JSON.parse(actual);
          assert(checkpoint?.packing.pendingCompletion===completionOwner||
            checkpoint?.pendingResult?.completionId===completionOwner&&checked.pendingResult?.completionId===completionOwner,
          'Completion no longer owns the checkpoint');
        }
        if(actual===null){
          const old=readLegacy(storage);
          if((absent(old)?null:old)!==expectedLegacy){blocked=true;warning='旧档在迁移期间发生变化，未覆盖；请重新读取。';return false;}
        }
        const proposedProgress=progress(checked);
        for(const field of Object.keys(savedProgress))for(const [id,on] of Object.entries(savedProgress[field])){
          if(on&&proposedProgress[field][id]!==true){warning='此前已登记的进度保留，未写入。';return false;}
        }
        checked.packing.writeRevision=writeRevision;
        if(JSON.stringify(checked)!==actual){
          checked.packing.writeRevision=writeRevision+1;
          pending=JSON.stringify(checked);
          storage.setItem(PACKING_SAVE_KEY,pending);
          assert(storage.getItem(PACKING_SAVE_KEY)===pending,'Readback failed');
          expected=pending;
        }
        writeRevision=checked.packing.writeRevision;next.packing.writeRevision=writeRevision;
        savedProgress=proposedProgress;pending=null;warning='';
        return true;
      }catch{if(!blocked)warning='保存未确认，当前局面和旧档保留，可重试保存。';return false;}
    },
  };
}

module.exports={PACKING_SAVE_KEY,PACKING_RULES_VERSION,loadPackingSave};
