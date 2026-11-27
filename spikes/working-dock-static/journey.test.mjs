import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createJourney,KEY}=require('./preview/journey.js');
const {createConvoyRoute}=require('./preview/convoy-route.js');
const {levels}=require('./preview/convoy-levels.js');
const {PACKING_SAVE_KEY}=require('./preview/dist/packing-storage.js');

function memory(raw={}){
  const values=new Map(Object.entries(raw));
  return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
}
const openC01={order:1,finished:[],draft:{key:levels[0].key,version:levels[0].version,tracks:levels[0].initial,history:[]}};
const completed={order:1,finished:[levels[0].key],draft:null};

test('an interrupted readback cannot roll back a confirmed arrival or overwrite packing',()=>{
  const original='{"packing":{"dockVisit":1}}',storage=memory({[PACKING_SAVE_KEY]:original});
  const journal=createJourney(storage);
  journal.saveConvoy(openC01);
  const get=storage.getItem;let interrupt=true;
  storage.getItem=key=>{
    const raw=get(key);
    if(interrupt&&key===KEY&&JSON.parse(raw).convoy.finished.length){interrupt=false;throw Error('readback interrupted');}
    return raw;
  };
  assert.throws(()=>journal.saveConvoy(completed));
  assert.throws(()=>journal.saveConvoy(openC01));
  journal.saveConvoy(completed);
  assert.deepEqual(createJourney(storage).convoy,completed);
  assert.equal(createJourney(storage).storage.getItem(PACKING_SAVE_KEY),original);
  assert.equal(storage.getItem(PACKING_SAVE_KEY),original);
});
test('quota failure and a stale session preserve the confirmed record',()=>{
  const storage=memory(),first=createJourney(storage),other=createJourney(storage);
  const set=storage.setItem;storage.setItem=()=>{throw Error('quota');};
  assert.throws(()=>first.saveConvoy(openC01));assert.equal(storage.getItem(KEY),null);
  storage.setItem=set;first.saveConvoy(openC01);
  const bytes=storage.getItem(KEY);
  assert.throws(()=>other.storage.setItem(PACKING_SAVE_KEY,'{}'));assert.equal(storage.getItem(KEY),bytes);
});
test('damaged JSON and incompatible board versions leave the source bytes intact',()=>{
  for(const raw of ['{',JSON.stringify({version:1,packing:null,convoy:{...openC01,draft:{...openC01.draft,version:'old'}}})]){
    const storage=memory({[KEY]:raw}),journey=createJourney(storage);
    assert(journey.issue);assert.throws(()=>journey.saveConvoy(openC01));assert.equal(storage.getItem(KEY),raw);
  }
});
test('failed art load and map browsing preserve recency; retry opens the real first board',async()=>{
  const storage=memory(),journey=createJourney(storage);let count=0;
  const route=createConvoyRoute(journey,async()=>{if(count++===0)throw Error('offline');return {};});
  const paint=()=>{};route.open(paint);await new Promise(setImmediate);
  assert.match(route.snapshot().status,/重试/);
  route.action('convoy-start-1');assert.equal(storage.getItem(KEY),null);
  route.action('convoy-retry');await new Promise(setImmediate);assert.equal(storage.getItem(KEY),null);
  route.action('convoy-start-1');assert.equal(route.snapshot().level,1);assert.equal(journey.convoy.order,1);
});

test('a v1 dual-route record upgrades only on write and keeps both earlier payloads',()=>{
  const packing='{"packing":{"dockVisit":5}}',raw=JSON.stringify({version:1,packing,convoy:openC01});
  const storage=memory({[KEY]:raw}),j=createJourney(storage);
  assert.equal(storage.getItem(KEY),raw);
  assert.deepEqual(j.bridge,{order:0,finished:[],draft:null});
  assert.equal(j.nextOrder(),6);
  j.saveConvoy(completed);
  const next=JSON.parse(storage.getItem(KEY));
  assert.equal(next.version,3);assert.equal(next.packing,packing);
  assert.deepEqual(next.convoy,completed);assert.deepEqual(next.bridge,j.bridge);
});
test('a damaged bridge draft protects the current record, including other routes',()=>{
  const raw=JSON.stringify({version:2,packing:null,convoy:openC01,bridge:{order:4,finished:[],draft:{key:'bridge:01'}}});
  const storage=memory({[KEY]:raw}),j=createJourney(storage);
  assert(j.issue);assert.throws(()=>j.saveConvoy(completed));
  assert.equal(storage.getItem(KEY),raw);
});

test('a v2 three-route record is read unchanged until a confirmed J01 write',()=>{
  const bridge={order:7,finished:['bridge:01'],draft:null};
  const packing='{"packing":{"dockVisit":5}}';
  const raw=JSON.stringify({version:2,packing,convoy:openC01,bridge});
  const storage=memory({[KEY]:raw}),journey=createJourney(storage);
  assert.equal(journey.issue,'');
  assert.equal(journey.nextOrder(),8);
  assert.deepEqual(journey.chart,{order:0,finished:[],draft:null});
  assert.equal(storage.getItem(KEY),raw);
  const receipt={order:8,finished:['jigsaw:01'],draft:null};
  const set=storage.setItem;storage.setItem=()=>{throw Error('quota');};
  assert.throws(()=>journey.saveChart(receipt));
  assert.equal(storage.getItem(KEY),raw);assert.equal(journey.nextOrder(),8);
  storage.setItem=set;journey.saveChart(receipt);
  const next=JSON.parse(storage.getItem(KEY));
  assert.equal(next.version,3);assert.equal(next.packing,packing);
  assert.deepEqual(next.bridge,bridge);assert.deepEqual(next.convoy,openC01);
  assert.deepEqual(createJourney(storage).chart,receipt);
});
test('invalid current-format chart records preserve all other routes on disk',()=>{
  for(const chart of [undefined,{order:1,finished:['jigsaw:02'],draft:null},{order:2,finished:[],draft:{key:'jigsaw:01',version:99}}]){
    const raw=JSON.stringify({version:3,packing:null,convoy:openC01,bridge:{order:0,draft:null,finished:[]},chart});
    const storage=memory({[KEY]:raw}),journey=createJourney(storage);
    assert(journey.issue);assert.throws(()=>journey.saveConvoy(completed));assert.equal(storage.getItem(KEY),raw);
  }
});
