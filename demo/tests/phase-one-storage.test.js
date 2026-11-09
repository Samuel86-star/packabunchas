import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTION_CAMPAIGN as legacy} from '../production-campaign.js';
import {freshSave,hintKey} from '../storage.js';
import {newAttempt,move,undo} from '../core.js';
import {phaseOneCatalog,collectionProgress,packingId} from '../phase-one/catalog.js';
import {PHASE_ONE_SAVE_KEY,migratePackingSave,openPhaseOneSave,slowPackingLevel,completePackingAttempt} from '../phase-one/storage.js';

const OLD='legacy-test';
function seed(n=0){const s=freshSave(legacy);for(let i=1;i<=n;i++)s.cleared[i]=s.independent[i]=true;return s;}
function memory(raw){const values=new Map(raw==null?[]:[[OLD,raw]]),writes=[];return {values,writes,getItem:k=>values.get(k)??null,setItem(k,v){writes.push(k);values.set(k,v);}};}
const options={legacyKey:OLD,legacyCatalog:legacy};

test('legacy full completion maps exactly 60 packing IDs, not the first 60 route slots',()=>{
  const raw=JSON.stringify(seed(60)),save=migratePackingSave(raw,legacy);
  assert.equal(Object.keys(save.cleared).length,60);
  assert.equal(save.cleared['jigsaw:01'],undefined);
  assert.equal(phaseOneCatalog.continuation(save).id,'jigsaw:01');
  assert.equal(collectionProgress(save.cleared).friends.length,6);
  assert(collectionProgress(save.cleared).postcards.every(c=>c.complete));
  assert.equal(save.legacy.raw,raw);
});

test('late legacy session retains placement, undo, preferences and assistance without unlocking gaps',()=>{
  const old=seed(50),level=legacy.levels.find(l=>l.id===51),a=newAttempt(level);
  const free=level.pieces.find(p=>!p.locked&&!p.heavy);
  a.rotations[free.id]=(a.rotations[free.id]+1)%4;
  a.history=[newAttempt(level)];a.assisted=true;old.current=a;
  old.music=false;old.sound=false;old.reducedMotion=true;old.hintUsed[hintKey(level)]=true;old.learned={turn:true,heavy:true};
  const save=migratePackingSave(JSON.stringify(old),legacy);
  assert.equal(save.current.id,'packing:51');assert.equal(save.current.resumeOnly,true);
  assert.deepEqual(save.current.attempt.placements,a.placements);
  assert.equal(save.current.attempt.history.length,1);
  assert.equal(save.current.attempt.assisted,true);
  assert.equal(save.hintUsed['packing:51@1'],true);
  assert.deepEqual(save.preferences,{music:false,sound:false,reducedMotion:true});
  assert.deepEqual(save.learned,old.learned);
  assert.equal(phaseOneCatalog.continuation(save).id,'packing:51');
  assert.equal(phaseOneCatalog.isUnlocked('jigsaw:02',save),false);
  const restored=structuredClone(save.current.attempt);undo(restored,slowPackingLevel('packing:51',legacy));
  assert.deepEqual(restored.rotations,newAttempt(level).rotations);
});

test('old challenge resumes as slow thinking; its historical conditions are retained separately',()=>{
  const old=seed(6),level=legacy.levels[6];old.current=newAttempt(level);
  old.current.challenge.elapsedMs=120000;old.current.challenge.started=true;
  const save=migratePackingSave(JSON.stringify(old),legacy),slow=slowPackingLevel('packing:07',legacy);
  assert.equal(slow.challenge,undefined);assert(level.challenge);
  assert.equal(save.current.attempt.challenge,undefined);
  assert.equal(save.current.legacyChallenge.elapsedMs,120000);
  assert.equal(move(slow,save.current.attempt,'A',level.solution.A),true);
  assert.equal(save.current.rulesVersion,'packing-slow:1');
});

test('pending postcard and arrival checkpoints survive without interpreting old chapter as new route',()=>{
  for(const [n,stage]of [[12,'postcard'],[24,'travel'],[16,'arrival']]){
    const old=seed(n);old.pendingResult={levelId:n,first:true,independent:false,stage};
    const save=migratePackingSave(JSON.stringify(old),legacy);
    assert.equal(save.pendingResult.id,packingId(n));assert.equal(save.pendingResult.stage,stage);
    assert.equal(save.pendingResult.legacy,true);
    assert.equal(save.pendingResult.sourceChapterId,legacy.chapterFor(n).id);
    const store=memory(JSON.stringify(old)),session=openPhaseOneSave(store,options);
    assert.equal(session.persist(session.data),true);
    assert.deepEqual(openPhaseOneSave(store,options).data.pendingResult,save.pendingResult);
  }
});

test('source fragment collections survive and finishing a session returns to earliest missing node',()=>{
  const old=seed(11),l=legacy.levels[11];old.current=newAttempt(l);old.current.assisted=true;
  const save=migratePackingSave(JSON.stringify(old),legacy);
  save.current.attempt.placements=structuredClone(l.solution);
  for(const [id,p]of Object.entries(l.solution))save.current.attempt.rotations[id]=p.r;
  const finished=completePackingAttempt(save,legacy);
  assert.equal(finished.cleared['packing:12'],true);assert.equal(finished.independent['packing:12'],undefined);
  assert.equal(finished.current.complete,true);assert.equal(finished.current.resumeOnly,false);
  assert.equal(phaseOneCatalog.continuation(finished).id,'packing:31');
  assert.equal(collectionProgress(finished.cleared).postcards[0].complete,true);
  assert.equal(completePackingAttempt(finished,legacy).pendingResult.first,true,'repeat callback preserves pending event');
  assert.equal(save.cleared['packing:12'],undefined,'completion returns an owned copy');
});

test('migration is read-only until explicit persist, new key wins thereafter, legacy bytes stay intact',()=>{
  const raw=JSON.stringify(seed(60)),store=memory(raw),session=openPhaseOneSave(store,options);
  assert.equal(session.origin,'legacy');assert.equal(store.writes.length,0);
  assert.equal(session.persist(session.data),true);
  assert.deepEqual(store.writes,[PHASE_ONE_SAVE_KEY]);assert.equal(store.values.get(OLD),raw);
  store.values.set(OLD,'changed after migration');
  const reopened=openPhaseOneSave(store,options);
  assert.equal(reopened.origin,'current');assert.equal(reopened.data.legacy.raw,raw);
  assert.deepEqual(reopened.data.cleared,session.data.cleared);
});

test('unreadable/unknown/current-invalid/historical-invalid source is protected, not partially migrated',()=>{
  const invalid=seed(1);invalid.current=newAttempt(legacy.levels[1]);invalid.current.placements.A={x:99,y:0,r:0};
  const badHistory=seed(1);badHistory.current=newAttempt(legacy.levels[1]);badHistory.current.history=[{placements:{},rotations:{}}];
  for(const raw of ['{bad','{"schema":99}',JSON.stringify(invalid),JSON.stringify(badHistory)]){
    const store=memory(raw),session=openPhaseOneSave(store,options);
    assert.equal(session.blocked,true);assert(session.warning);assert.equal(session.persist(session.data),false);
    assert.equal(store.values.get(OLD),raw);assert.equal(store.writes.length,0);
  }
});

test('corrupt new save cannot fall back to legacy and overwrite it',()=>{
  const store=memory(JSON.stringify(seed(4)));store.values.set(PHASE_ONE_SAVE_KEY,'{"schema":200}');
  const session=openPhaseOneSave(store,options);assert(session.blocked);assert.equal(session.persist(session.data),false);
  assert.equal(store.values.get(PHASE_ONE_SAVE_KEY),'{"schema":200}');
});

test('failed writes retain in-memory state, retry works and conflicting writers are refused',()=>{
  const store=memory(JSON.stringify(seed(4))),write=store.setItem;
  const session=openPhaseOneSave(store,options);store.setItem=()=>{throw Error('quota');};
  const next=session.data;next.preferences.music=false;
  assert.equal(session.persist(next),false);assert.equal(session.data.preferences.music,false);assert(session.warning);
  store.setItem=write;assert.equal(session.persist(session.data),true);assert.equal(session.warning,'');
  const other=openPhaseOneSave(store,options),changed=other.data;changed.preferences.sound=false;
  assert(other.persist(changed));assert.equal(session.persist(session.data),false);assert(session.blocked);
});

test('a successful write with failed readback recovers on retry without duplicate migration',()=>{
  const store=memory(JSON.stringify(seed(4))),read=store.getItem,write=store.setItem;
  const session=openPhaseOneSave(store,options);let failRead=false;
  store.setItem=(k,v)=>{write(k,v);failRead=true;};
  store.getItem=k=>{if(failRead){failRead=false;throw Error('interrupted');}return read(k);};
  assert.equal(session.persist(session.data),false);assert.equal(session.blocked,false);
  store.setItem=write;assert.equal(session.persist(session.data),true);
  assert.equal(openPhaseOneSave(store,options).data.legacy.raw,store.values.get(OLD));
});

test('invalid new snapshots and unknown versions are not written',()=>{
  const old=seed(6);old.current=newAttempt(legacy.levels[6]);
  const store=memory(JSON.stringify(old)),session=openPhaseOneSave(store,options);
  for(const mutate of [s=>{s.current.rulesVersion='future';},s=>{s.independent['jigsaw:01']=true;},s=>{s.current.attempt.placements.A={x:999,y:0,r:0};},s=>{s.current.attempt.challenge={kind:'time'};}]){
    const bad=session.data;mutate(bad);assert.equal(session.persist(bad),false);
  }
  assert.equal(store.writes.length,0);assert.equal(session.blocked,false);
});

test('first migration refuses a changed legacy source, including a save created after open',()=>{
  for(const initial of [null,JSON.stringify(seed(1))]){
    const store=memory(initial),session=openPhaseOneSave(store,options);
    store.values.set(OLD,JSON.stringify(seed(2)));
    assert.equal(session.persist(),false);assert.equal(session.blocked,true);
    assert.equal(store.writes.length,0);assert.equal(store.values.has(PHASE_ONE_SAVE_KEY),false);
    const reopened=openPhaseOneSave(store,options);
    assert.equal(reopened.data.cleared['packing:02'],true);assert.equal(reopened.persist(),true);
  }
});

test('pre-challenge and partial challenge saves preserve only the actual historical record',()=>{
  for(const challenge of [undefined,{kind:'time',limit:120,elapsedMs:120500}]){
    const old=seed(6);old.current=newAttempt(legacy.levels[6]);
    if(challenge)old.current.challenge=challenge;else delete old.current.challenge;
    const save=migratePackingSave(JSON.stringify(old),legacy);
    assert.equal(save.current.attempt.challenge,undefined);
    assert.deepEqual(save.current.legacyChallenge,challenge,'do not archive clamped or invented defaults');
    const session=openPhaseOneSave(memory(JSON.stringify(old)),options);assert.equal(session.persist(),true);
  }
});

test('a solved locked board cannot award progress before its eligibility is checked',()=>{
  const session=openPhaseOneSave(memory(null),options),save=session.data,level=legacy.levels[1];
  const attempt=newAttempt(level);attempt.placements=structuredClone(level.solution);
  for(const [id,p]of Object.entries(level.solution))attempt.rotations[id]=p.r;
  for(const complete of [false,true]){
    save.current={id:'packing:02',sourceVersion:level.version,rulesVersion:'packing-slow:1',attempt,complete,resumeOnly:false};
    assert.throws(()=>completePackingAttempt(save,legacy),/not unlocked/);
    assert.deepEqual(save.cleared,{});
  }
});

test('hint restoration rejects malformed targets and false independent status',()=>{
  const old=seed(),level=legacy.levels[0];old.current=newAttempt(level);
  const session=openPhaseOneSave(memory(JSON.stringify(old)),options);
  const hint={status:'ready',type:'place',id:'A',pose:structuredClone(level.solution.A)};
  for(const mutate of [
    s=>{s.current.attempt.hint={...hint,id:'NOT_A_PIECE'};},
    s=>{s.current.attempt.hint={...hint,pose:{x:999,y:999,r:99}};},
    s=>{s.current.attempt.hint=hint;s.current.attempt.assisted=false;},
  ]){
    const bad=session.data;bad.current.attempt.assisted=true;mutate(bad);
    assert.equal(session.persist(bad),false);
  }
  const good=session.data;good.current.attempt.hint=hint;good.current.attempt.assisted=true;
  good.hintUsed['packing:01@1']=true;
  assert.equal(session.persist(good),true);assert.deepEqual(session.data.current.attempt.hint,hint);
});
