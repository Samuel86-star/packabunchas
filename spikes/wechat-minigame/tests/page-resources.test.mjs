import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {PACKING_SAVE_KEY} from '../../../demo/packing-storage.js';
import {createFixture,harness,click,root,requireFromTest,SAVE_KEY,LEGACY_KEY,BACKUP_KEY,saveForLevel} from './runtime-harness.mjs';
const runtime=requireFromTest(path.join(root,'runtime.js'));
const {SAVE_KEY:CORE_KEY}=requireFromTest(path.join(root,'dist/storage.js'));
const {PRODUCTION_CAMPAIGN:catalog}=requireFromTest(path.join(root,'dist/production-campaign.js'));
const complete=(h,game)=>{h.completeImages();h.flushFrame(0);assert.equal(game.getState().resources.phase,'ready');};

test('real delayed page entry gates only destination images, releases departed pages, and reloads on return',()=>{
 const {h,game}=createFixture({loadArt:false});
 try{
  assert.equal(game.getState().resources.phase,'loading');
  assert.deepEqual(h.images.map(i=>path.basename(i.src)).sort(),['friends-ui.png','home-icons.png','home-ui.png','loading-button.png','loading-plate.png','pk-paper-panel.png','play-sky.jpg']);
  assert(!h.images.some(i=>i.src.includes('postcard')||i.src.includes('crew-family')));
  complete(h,game);const start=game.getState().resources;assert.equal(start.residentCount,7);
  const home=h.images.find(i=>i.src.endsWith('home-ui.png'));
  click(h,game,'home-album');assert.equal(game.getState().mode,'album');assert.equal(game.getState().resources.phase,'loading');
  assert.equal(home.src,'','departed image drops its source and handlers');assert.equal(home.onload,null);
  assert(!game.getState().buttons.some(b=>b.id==='album-next'));
  complete(h,game);assert(game.getState().buttons.some(b=>b.id==='album-next'));
  const first=h.images.find(i=>i.src.endsWith('postcard-1.jpg'));
  const before=h.images.length;click(h,game,'album-next');assert.equal(game.getState().resources.phase,'loading');assert.equal(first.src,'');
  assert.equal(h.images.length-before,3,'second album spread loads only its three illustrations');complete(h,game);
  click(h,game,'page-home');assert.equal(game.getState().resources.phase,'loading');complete(h,game);
  assert.equal(game.getState().resources.residentCount,7);assert.equal(game.getState().resources.decodedRGBABytes,start.decodedRGBABytes);
  assert.equal(h.images.filter(i=>i.src.endsWith('home-ui.png')).length,1,'returned home owns one new image');
  h.trigger('Hide');assert.equal(game.getState().resources.residentCount,0);h.trigger('Show');h.flushFrame(0);assert.equal(game.getState().resources.phase,'loading');complete(h,game);
 }finally{game.destroy();}
 assert.equal(h.timers.size,0);assert(h.images.every(i=>!i.src));
});

test('page-local failure retries only failed image and preserves progress',()=>{
 const {h,game}=createFixture({loadArt:false});
 try{
  complete(h,game);const progress=game.getState().progress;
  click(h,game,'home-album');const bad=h.images.find(i=>i.src.endsWith('postcard-2.jpg'));bad.onerror();h.completeImages();h.flushFrame(0);
  assert.equal(game.getState().resources.phase,'failed');assert.deepEqual(game.getState().resources.failed,['journal-postcard-2']);
  const count=h.images.length;click(h,game,'retry-art');assert.equal(h.images.length-count,1);complete(h,game);assert.deepEqual(game.getState().progress,progress);
 }finally{game.destroy();}
});

test('packing material atlases resolve from journey and a failed texture retries without losing the board',()=>{
 const {h,game}=createFixture({loadArt:false});
 try{
  complete(h,game);click(h,game,'home-continue');
  for(const file of ['pk-paper-panel.png','pk-pocket-panel.png','pk-leather-button.png'])assert(h.images.some(i=>i.src===`journey-assets/assets/journal/${file}`),file);
  assert(h.images.some(i=>i.src==='journal-assets/assets/journal/pk-cabin-single.png'));
  const bad=h.images.find(i=>i.src.endsWith('pk-pocket-panel.png')),before=game.getState().pieces.map(({id,placed,rotation})=>({id,placed,rotation}));
  bad.onerror();h.completeImages();h.flushFrame(0);
  assert.deepEqual(game.getState().resources.failed,['pk-pocket-panel']);
  const count=h.images.length;click(h,game,'retry-art');assert.equal(h.images.length,count+1);
  complete(h,game);assert.deepEqual(game.getState().pieces.map(({id,placed,rotation})=>({id,placed,rotation})),before);
  assert(game.getState().buttons.some(b=>b.id==='packing-inspect'));
 }finally{game.destroy();}
});

test('P04 gates the first playable frame on both on-demand hangar textures',()=>{
 const saved=saveForLevel(catalog.levels[3]);
 const {h,game}=createFixture({loadArt:false,seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
 try{
  complete(h,game);
  assert(!h.images.some(i=>i.src.includes('packing-hangar-assets/')));
  click(h,game,'home-continue');
  const scene=h.images.find(i=>i.src.endsWith('hangar-scene.jpg'));
  assert(scene&&h.images.some(i=>i.src.endsWith('hangar-hull.png')));
  assert(!game.getState().buttons.some(b=>b.id==='hint'));
  scene.onerror();h.completeImages();h.flushFrame(0);
  assert.deepEqual(game.getState().resources.failed,['pk-hangar-scene']);
  const imageCount=h.images.length;
  click(h,game,'retry-art');assert.equal(h.images.length,imageCount+1);
  complete(h,game);
  const ready=game.getState();
  assert.equal(ready.level.id,4);
  assert.deepEqual(ready.packingMetrics.missingAssets,[]);
  assert(ready.buttons.some(b=>b.id==='hint'));
  assert(!ready.buttons.some(b=>b.id==='packing-inspect'));
 }finally{game.destroy();}
});

test('pending old result starts with its postcard demand, never waits for unrelated home art',()=>{
 const level=catalog.levels[11],saved=saveForLevel(level,{placements:level.solution});saved.cleared[12]=true;saved.pendingResult={levelId:12,first:true,independent:true,stage:'postcard'};
 const {h,game}=createFixture({loadArt:false,seed:new Map([[SAVE_KEY,JSON.stringify(saved)]])});
 try{
  assert.equal(game.getState().mode,'postcard');assert(!h.images.some(i=>i.src.endsWith('home-ui.png')));assert(h.images.some(i=>i.src.endsWith('postcard-1.jpg')));
  complete(h,game);assert(game.getState().buttons.some(b=>b.id==='journey-next'));
 }finally{game.destroy();}
});

test('a late resource subpackage cannot create departed or destroyed images',()=>{
 const h=harness(),requests=[];h.wx.loadSubpackage=request=>requests.push(request);
 const game=runtime.createWechatGame({wx:h.wx,canvas:h.canvas,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,now:h.now,setTimer:h.setTimer,clearTimer:h.clearTimer});
 h.flushFrame();assert.equal(h.images.length,2,'only bootstrap art is available before its package');
 h.trigger('Hide');const count=h.images.length;requests.find(r=>r.name==='journal-assets').success();assert.equal(h.images.length,count);
 game.destroy();for(const r of requests)r.success();assert.equal(h.images.length,count);assert.equal(h.timers.size,0);
});

test('native storage respects new keys and reserves legacy fallback/backups for the original key',()=>{
 const h=harness(),storage=runtime.createWechatStorage(h.wx),newKey='packabunchas.phase-one.test';
 h.storage.set(SAVE_KEY,'{broken');h.storage.set(LEGACY_KEY,'{also-broken');
 assert.equal(storage.getItem(newKey),null);assert.equal(h.storage.has(BACKUP_KEY),false);
 storage.setItem(newKey,'new');assert.equal(storage.getItem(newKey),'new');assert.equal(h.storage.get(SAVE_KEY),'{broken');
 h.storage.set(newKey,'{invalid-new');assert.equal(storage.getItem(newKey),'{invalid-new','new-key corruption reaches its own decoder without fallback');
 h.storage.delete(LEGACY_KEY);assert.equal(storage.getItem(CORE_KEY),null);assert.equal(h.storage.get(BACKUP_KEY),'{broken');
 storage.setItem(CORE_KEY,'{"schema":1}');assert.equal(h.storage.get(SAVE_KEY),'{"schema":1}');assert.equal(h.storage.get(newKey),'{invalid-new');
 assert.equal(storage.getItem(SAVE_KEY),'{"schema":1}');
});


test('native slow packing preserves old challenge saves through hidden resource release',()=>{
 for(const id of [7,11,17,22,26,29])for(const lifecycle of ['hide','destroy']){
  const saved=saveForLevel(catalog.levels[id-1]),oldRaw=JSON.stringify(saved);
  const {h,game}=createFixture({loadArt:false,seed:new Map([[SAVE_KEY,oldRaw]])});
  try{
   complete(h,game);click(h,game,'home-continue');complete(h,game);h.advanceTimers(0);
   assert.equal(game.getState().level.id,id);assert.equal(game.getState().challenge,null);
   game.advanceTime(200000);assert.notEqual(game.getState().modal,'challenge-failed');
   if(lifecycle==='hide')h.trigger('Hide');else game.destroy();
   assert.equal(h.storage.get(SAVE_KEY),oldRaw,'original challenge record remains byte-for-byte');
   const slow=JSON.parse(h.storage.get(PACKING_SAVE_KEY));
   assert.equal(slow.current.levelId,id);assert.equal(slow.current.challenge,undefined);
  }finally{if(lifecycle!=='destroy')game.destroy();}
  assert.equal(h.timers.size,0);
 }
});

test('packing legacy read preserves corrupt primary bytes without prototype fallback',()=>{
 const h=harness(),storage=runtime.createWechatStorage(h.wx);
 h.storage.set(SAVE_KEY,'{unreadable');h.storage.set(LEGACY_KEY,'{prototype-not-valid');
 assert.equal(storage.getLegacyRaw(),'{unreadable');
 assert.equal(h.storage.get(SAVE_KEY),'{unreadable');assert.equal(h.storage.has(BACKUP_KEY),false);
 h.storage.delete(SAVE_KEY);assert.throws(()=>storage.getLegacyRaw());
});
