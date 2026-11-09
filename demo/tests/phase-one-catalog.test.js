import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {PHASE_ONE_ROUTE} from '../phase-one/route-data.js';
import {createRouteCatalog,phaseOneCatalog,collectionProgress} from '../phase-one/catalog.js';

test('150 route slots preserve all 60 packing and 24 convoy source identities',()=>{
  assert.equal(PHASE_ONE_ROUTE.length,150);
  const counts={};
  for(const item of PHASE_ONE_ROUTE)counts[item.kind]=(counts[item.kind]??0)+1;
  assert.deepEqual(counts,{packing:60,jigsaw:22,convoy:24,bridge:22,signal:22});
  assert.equal(PHASE_ONE_ROUTE[2].id,'packing:31');
  assert.equal(PHASE_ONE_ROUTE[5].id,'jigsaw:01');
  assert.equal(PHASE_ONE_ROUTE[149].id,'packing:60');
  assert.equal(PHASE_ONE_ROUTE.filter(x=>x.sourceId).length,84);
  assert.equal(phaseOneCatalog.get('signal:01').sourceId,null);
  assert.throws(()=>{phaseOneCatalog.entries[0].id='changed';},TypeError);
});

test('runtime route matches the current CSV; no docs access is needed at runtime',()=>{
  const tool=new URL('../tools/generate-phase-one-route.mjs',import.meta.url);
  assert.match(execFileSync(process.execPath,[tool.pathname,'--check'],{encoding:'utf8'}),/150/);
});

test('reordering changes display position, not completed identity or collection ownership',()=>{
  const entries=structuredClone(PHASE_ONE_ROUTE);
  [entries[0],entries[1]]=[entries[1],entries[0]];
  entries.forEach((x,i)=>{x.globalNo=i+1;});
  const route=createRouteCatalog(entries),save={cleared:{'packing:01':true}};
  assert.equal(route.firstUnfinished(save.cleared).id,'packing:02');
  assert.equal(route.get('packing:01').globalNo,2);
  assert.equal(phaseOneCatalog.get('packing:01').globalNo,1);
  assert.equal(route.isUnlocked('packing:01',save),true,'completed levels remain replayable');
  assert.equal(route.isUnlocked('packing:31',save),false);
});

test('legacy late continuation grants only that session, then returns to first gap',()=>{
  const cleared=Object.fromEntries(Array.from({length:60},(_,i)=>[`packing:${String(i+1).padStart(2,'0')}`,true]));
  const save={cleared,current:{id:'packing:51',complete:false,resumeOnly:true}};
  assert.equal(phaseOneCatalog.continuation(save).id,'packing:51');
  assert.equal(phaseOneCatalog.firstUnfinished(cleared).id,'jigsaw:01');
  assert.equal(phaseOneCatalog.isUnlocked('jigsaw:02',save),false);
  save.current.complete=true;
  assert.equal(phaseOneCatalog.continuation(save).id,'jigsaw:01');
  assert.equal(phaseOneCatalog.continuation({cleared:Object.fromEntries(PHASE_ONE_ROUTE.map(x=>[x.id,true]))}),null);
});

test('source fragments are independent of the new chapter, and duplicates cannot award twice',()=>{
  const cleared={'packing:33':true,'packing:36':true,'packing:38':true,'packing:40':true,'convoy:01':true};
  const progress=collectionProgress(cleared);
  assert.equal(progress.postcards[3].complete,true);
  assert.deepEqual(progress.postcards[3].collected,['packing:33','packing:36','packing:38','packing:40']);
  assert.equal(progress.postcards[0].complete,false);
  assert.deepEqual(progress.friends,[]);
  assert.deepEqual(collectionProgress({...cleared,'packing:33':true}),progress);
  assert.deepEqual(collectionProgress({'packing:04':true}).friends,['packing:04']);
});

test('catalog rejects duplicate identity, malformed IDs and broken slot numbering',()=>{
  for(const change of [a=>{a[1].id=a[0].id;},a=>{a[0].id='__proto__';},a=>{a[0].globalNo=2;},a=>{a[0].kind='bridge';}]){
    const bad=structuredClone(PHASE_ONE_ROUTE);change(bad);assert.throws(()=>createRouteCatalog(bad));
  }
});
