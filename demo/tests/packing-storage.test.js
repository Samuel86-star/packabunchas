import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {PRODUCTION_CAMPAIGN as legacyCatalog} from '../production-campaign.js';
import {PACKING_SAVE_KEY,PACKING_RULES_VERSION} from '../packing-storage.js';
import {SAVE_KEY,freshSave,hintKey} from '../storage.js';
import {newAttempt,move} from '../core.js';

function memory(entries={}){
  const map=new Map(Object.entries(entries)),writes=[];
  return {map,writes,getItem:key=>map.get(key)??null,setItem(key,value){writes.push(key);map.set(key,value);}};
}
function oldSave(id=1){
  const save=freshSave(legacyCatalog),level=legacyCatalog.levels.find(l=>l.id===id);
  for(let n=1;n<id;n++){save.cleared[n]=true;save.independent[n]=true;}
  save.current=newAttempt(level);return save;
}

test('slow catalog preserves all 60 source identities, versions and geometry, including chapter lookups',()=>{
  assert.equal(catalog.levels.length,60);assert.equal(catalog.packingRuntime,true);
  assert.equal(catalog.saveKey,PACKING_SAVE_KEY);assert.equal(catalog.rulesVersion,PACKING_RULES_VERSION);
  for(const source of legacyCatalog.levels){
    const expected=structuredClone(source);delete expected.challenge;
    const actual=catalog.levels.find(l=>l.id===source.id);assert.deepEqual(actual,expected);assert.notEqual(actual,source);
    assert.equal(catalog.chapterLevels(source.chapterId).find(l=>l.id===source.id),actual);
    assert.equal(catalog.chapterLevels(catalog.chapterFor(source.id)).find(l=>l.id===source.id),actual);
  }
});

test('all six legacy challenge sessions resume as slow puzzles without touching the original bytes',()=>{
  for(const id of [7,11,17,22,26,29]){
    const old=oldSave(id);old.current.challenge.used=old.current.challenge.limit;old.current.challenge.elapsedMs=old.current.challenge.limit*1000;
    const raw=JSON.stringify(old,null,2),storage=memory({[SAVE_KEY]:raw}),loaded=catalog.loadSave(storage,catalog);
    assert.equal(loaded.blocked,false);assert.equal(loaded.save.current.levelId,id);
    assert.equal(loaded.save.current.challenge,undefined);assert.deepEqual(loaded.save.current.placements,old.current.placements);
    assert.equal(loaded.save.packing.legacy.raw,raw);assert.equal(loaded.save.packing.legacy.key,SAVE_KEY);
    assert.deepEqual(loaded.save.independent,old.independent);assert.deepEqual(loaded.save.packing.slowIndependent,{});
    assert.equal(storage.writes.length,0,'loading does not commit migration');
    assert(loaded.persist(loaded.save));assert.equal(storage.map.get(SAVE_KEY),raw);assert.deepEqual(storage.writes,[PACKING_SAVE_KEY]);
    assert.equal(catalog.loadSave(storage,catalog).save.current.challenge,undefined);
  }
});

test('page, teaching, preferences and assistance restore; stale hint targets do not',()=>{
  const old=oldSave(37),level=legacyCatalog.levels.find(l=>l.id===37);old.hintUsed[hintKey(level)]=true;
  old.current.assisted=false;
  const storage=memory({[SAVE_KEY]:JSON.stringify(old)}),loaded=catalog.loadSave(storage,catalog);
  assert.equal(loaded.save.current.assisted,true);
  loaded.save.packing.pages[37]=1;loaded.save.packing.teachingSeen[37]=true;loaded.save.music=false;
  loaded.save.current.hint={status:'ready',type:'place',id:'C',pose:{x:0,y:0,r:0}};
  assert(loaded.persist());
  const resumed=catalog.loadSave(storage,catalog);assert.equal(resumed.blocked,false);
  assert.equal(resumed.save.packing.pages[37],1);assert.equal(resumed.save.packing.teachingSeen[37],true);
  assert.equal(resumed.save.music,false);assert.equal(resumed.save.current.assisted,true);assert.equal(resumed.save.current.hint,null);
  assert.equal(resumed.save.hintUsed[hintKey(level)],true);
});

test('new namespace takes priority and unknown rules, namespace, pages or damaged saves block writes',()=>{
  const storage=memory({[SAVE_KEY]:JSON.stringify(oldSave(2))}),loaded=catalog.loadSave(storage,catalog);assert(loaded.persist());
  const good=storage.map.get(PACKING_SAVE_KEY);
  storage.map.set(SAVE_KEY,'broken old bytes');assert.equal(catalog.loadSave(storage,catalog).blocked,false);
  for(const change of [s=>s.packing.rulesVersion='future',s=>s.packing.sourceNamespace='other',s=>s.packing.pages[1]=1,s=>s.packing.pages[2]=-1,s=>s.packing.teachingSeen[61]=true,s=>s.current.placements={missing:{x:0,y:0,r:0}}]){
    const value=JSON.parse(good);change(value);const raw=JSON.stringify(value);storage.map.set(PACKING_SAVE_KEY,raw);
    const bad=catalog.loadSave(storage,catalog),writes=storage.writes.length;assert.equal(bad.blocked,true);assert.equal(bad.persist(),false);
    assert.equal(storage.writes.length,writes);assert.equal(storage.map.get(PACKING_SAVE_KEY),raw);
  }
  for(const [key,raw] of [[PACKING_SAVE_KEY,'{'],[SAVE_KEY,'{']]){
    const storage=memory({[key]:raw}),bad=catalog.loadSave(storage,catalog);assert(bad.blocked);assert.equal(bad.persist(),false);assert.equal(storage.writes.length,0);
  }
  const broken=oldSave(2);broken.current.history=[{placements:{}}];
  assert(catalog.loadSave(memory({[SAVE_KEY]:JSON.stringify(broken)}),catalog).blocked);
});

test('a failed migration write or readback can retry without touching the legacy key',()=>{
  for(const failure of ['write','readback']){
    const raw=JSON.stringify(oldSave(7)),storage=memory({[SAVE_KEY]:raw}),loaded=catalog.loadSave(storage,catalog);
    const get=storage.getItem,set=storage.setItem.bind(storage);let fail=true,justWrote=false;
    storage.setItem=(key,value)=>{if(failure==='write'&&fail){fail=false;throw Error('full');}set(key,value);justWrote=true;};
    storage.getItem=key=>{if(key===PACKING_SAVE_KEY&&failure==='readback'&&justWrote&&fail){fail=false;throw Error('read failed');}return get(key);};
    assert.equal(loaded.persist(),false);assert.match(loaded.warning,/未确认/);assert.equal(loaded.blocked,false);
    assert(loaded.persist());assert.equal(loaded.warning,'');assert.equal(storage.map.get(SAVE_KEY),raw);
    assert(storage.writes.every(key=>key===PACKING_SAVE_KEY));
  }
});

test('confirmed pending bytes stay recognized across a second failed write and third retry',()=>{
  const storage=memory({[SAVE_KEY]:JSON.stringify(oldSave(7))}),loaded=catalog.loadSave(storage,catalog);
  const get=storage.getItem,set=storage.setItem.bind(storage);let failRead=false,failWrite=false;
  storage.getItem=key=>{if(key===PACKING_SAVE_KEY&&failRead){failRead=false;throw Error('readback');}return get(key);};
  storage.setItem=(key,value)=>{if(failWrite){failWrite=false;throw Error('write');}set(key,value);failRead=true;};
  assert.equal(loaded.persist(),false);const first=storage.map.get(PACKING_SAVE_KEY);
  loaded.save.music=false;failWrite=true;assert.equal(loaded.persist(),false);assert.equal(storage.map.get(PACKING_SAVE_KEY),first);
  storage.setItem=set;assert(loaded.persist());assert.equal(loaded.blocked,false);
  assert.equal(JSON.parse(storage.map.get(PACKING_SAVE_KEY)).music,false);
  storage.map.set(PACKING_SAVE_KEY,'outside bytes');assert.equal(loaded.persist(),false);assert(loaded.blocked);
});

test('read failure and outside writes never overwrite unknown data, including changed legacy during migration',()=>{
  const broken={getItem(){throw Error('unavailable');},setItem(){assert.fail('write after failed read');}};
  const failed=catalog.loadSave(broken,catalog);assert(failed.blocked);assert.equal(failed.persist(),false);
  for(const key of [SAVE_KEY,PACKING_SAVE_KEY]){
    const storage=memory({[SAVE_KEY]:JSON.stringify(oldSave(2))}),loaded=catalog.loadSave(storage,catalog);
    storage.map.set(key,'other session');assert.equal(loaded.persist(),false);assert(loaded.blocked);
    assert.equal(storage.map.get(key),'other session');assert.equal(storage.writes.length,0);
  }
  const storage=memory(),loaded=catalog.loadSave(storage,catalog),get=storage.getItem;
  storage.getItem=()=>{throw Error('read failed');};assert.equal(loaded.persist(),false);assert.equal(storage.writes.length,0);
  storage.getItem=get;assert(loaded.persist());
});

test('native raw legacy read bypasses forgiving adapter and null never falls back',()=>{
  const broken=memory();broken.getLegacyRaw=()=>'{broken native bytes';
  const failed=catalog.loadSave(broken,catalog);assert(failed.blocked);assert.equal(failed.persist(),false);assert.equal(broken.writes.length,0);
  const storage=memory({[SAVE_KEY]:'forgiving adapter must not be consulted'});let raw=null,reads=0;
  storage.getLegacyRaw=()=>{reads++;return raw;};
  const loaded=catalog.loadSave(storage,catalog);assert.equal(loaded.blocked,false);assert(loaded.persist());assert.equal(reads,2);
  const moving=memory();moving.getLegacyRaw=()=>raw;
  const migration=catalog.loadSave(moving,catalog);raw=JSON.stringify(oldSave(2));
  assert.equal(migration.persist(),false);assert(migration.blocked);assert.equal(moving.writes.length,0);
});

test('archives and earned progress cannot be removed and slow independent completion stays separate',()=>{
  const storage=memory({[SAVE_KEY]:JSON.stringify(oldSave(2))}),loaded=catalog.loadSave(storage,catalog);
  loaded.save.packing.slowIndependent[1]=true;assert(loaded.persist());
  const restored=catalog.loadSave(storage,catalog);assert.deepEqual(restored.save.packing.slowIndependent,{1:true});
  delete restored.save.cleared[1];assert.equal(restored.persist(),false);
  restored.save.cleared[1]=true;restored.save.packing.legacy.raw='changed';assert.equal(restored.persist(),false);
  const live=catalog.loadSave(storage,catalog);delete live.save.hintUsed['2:1'];
  move(catalog.levels[1],live.save.current,'A',{x:0,y:0,r:0});assert(live.persist());
});

test('awaitingCompletion remains an in-memory presentation pointer, never persisted or restored',()=>{
  const storage=memory(),loaded=catalog.loadSave(storage,catalog);
  loaded.save.packing.awaitingCompletion=60;assert(loaded.persist());
  assert.equal(loaded.save.packing.awaitingCompletion,60,'saving must not mutate the live pointer');
  const raw=JSON.parse(storage.map.get(PACKING_SAVE_KEY));assert.equal(raw.packing.awaitingCompletion,undefined);
  raw.packing.awaitingCompletion=60;storage.map.set(PACKING_SAVE_KEY,JSON.stringify(raw));
  const restored=catalog.loadSave(storage,catalog);assert.equal(restored.blocked,false);assert.equal(restored.save.packing.awaitingCompletion,undefined);
});

test('documented P09/P12 v1 revisions retain earned records and archive bytes without replaying old geometry',()=>{
  const fixtures=JSON.parse(readFileSync(new URL('./fixtures/levels-v1-saves.json',import.meta.url),'utf8'));
  for(const old of fixtures){
    const raw=JSON.stringify(old,null,2),storage=memory({[SAVE_KEY]:raw}),loaded=catalog.loadSave(storage,catalog);
    assert.equal(loaded.blocked,false);assert.match(loaded.warning,/题面已更新.*旧摆放需重开/);
    assert.deepEqual(loaded.save.cleared,old.cleared);assert.deepEqual(loaded.save.independent,old.independent);
    assert.deepEqual(loaded.save.packing.slowIndependent,{});assert.equal(loaded.save.packing.legacy.raw,raw);
    assert.equal(loaded.save.hintUsed[`${old.current.levelId}:1`],undefined);assert.equal(loaded.save.hintUsed['1:1'],true);
    if(old.current.levelId===9){
      assert.equal(loaded.save.current.levelId,9);assert.equal(loaded.save.current.version,2);assert.deepEqual(loaded.save.current.placements,{});
      assert.deepEqual(loaded.save.current.history,[]);assert.equal(loaded.save.current.assisted,false);assert.equal(loaded.save.current.hint,null);
    }else{assert.equal(loaded.save.current,null);assert.deepEqual(loaded.save.pendingResult,old.pendingResult);}
    assert(loaded.persist());assert.equal(storage.map.get(SAVE_KEY),raw);assert.deepEqual(storage.writes,[PACKING_SAVE_KEY]);
    const restored=catalog.loadSave(storage,catalog);assert.equal(restored.blocked,false);assert.deepEqual(restored.save.cleared,old.cleared);assert.equal(restored.save.packing.legacy.raw,raw);
  }
});

test('known revision recovery does not accept unknown revisions or malformed archived attempts',()=>{
  const source=JSON.parse(readFileSync(new URL('./fixtures/levels-v1-saves.json',import.meta.url),'utf8'))[0];
  for(const change of [s=>s.current.version=100,s=>s.current.placements.A.x=99,s=>s.current.rotations.A=4,s=>s.current.placements.Z={x:0,y:0,r:0},s=>s.current.history[0].rotations={},s=>s.current.moves=-1,s=>s.hintUsed['9:100']=true,s=>s.current.levelId=7]){
    const old=structuredClone(source);change(old);const raw=JSON.stringify(old),storage=memory({[SAVE_KEY]:raw}),loaded=catalog.loadSave(storage,catalog);
    assert(loaded.blocked);assert.equal(loaded.persist(),false);assert.equal(storage.map.get(SAVE_KEY),raw);assert.equal(storage.writes.length,0);
  }
  const current=oldSave(9);current.current.placements.A={x:99,y:0,r:current.current.rotations.A};
  assert(catalog.loadSave(memory({[SAVE_KEY]:JSON.stringify(current)}),catalog).blocked,'current v2 corruption is still rejected');
});
