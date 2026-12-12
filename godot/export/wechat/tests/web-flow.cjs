const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {createServer}=require('node:http');
const assert=require('node:assert/strict');
const {readFileSync,writeFileSync}=require('node:fs');
const {brotliDecompressSync}=require('node:zlib');
const path=require('node:path');
const {injectedSaveWarnings}=require('./qa-warnings.cjs');
const root=process.env.TEST_PACKAGE||path.resolve('godot/export/wechat/generated/project');
const out=process.env.TEST_EVIDENCE || require('node:fs').mkdtempSync(path.join(require('node:os').tmpdir(), 'wechat-stage1b-web.'));
const names=['game','production-manifest','bootstrap','bridge','boot-status','runtime-adapter','startup-screen','progress-shader','entropy','rewarded-ad-mock','hint-channels','audio','saves','station-packs','sha256','frame-gate','performance','godot-engine','runtime/godot/game'];
const modules=Object.fromEntries(names.map(name=>[name,readFileSync(path.join(root,name+'.js'),'utf8')]));
const manifest=require(path.join(root,'production-manifest'));
const stationEntries=Object.values(manifest.stations);
const packFiles=['core/game.zip',...stationEntries.filter(entry=>!entry.url).map(entry=>entry.path)];
const cdnPaths=Object.fromEntries(stationEntries.filter(entry=>entry.url).map(entry=>[entry.url,'/fixture-cdn/'+entry.subpackage+'.pck']));
const cdnFiles=new Map(stationEntries.filter(entry=>entry.url).map(entry=>[cdnPaths[entry.url],path.join(path.dirname(root),entry.subpackage+'.pck')]));
const wasm=brotliDecompressSync(readFileSync(path.join(root,'runtime/godot/game.wasm.br')));
const packagedPaths = new Set([
  '/startup.jpg', '/runtime/probe.wasm', ...packFiles.map(file=>'/'+file),
]);
const srv=createServer((q,r)=>{
try {
if(q.url==='/'){r.setHeader('Content-Type','text/html');r.end('<meta name=viewport content="width=device-width, initial-scale=1"><style>body{margin:0;background:#000;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>');return;}
if(q.url==='/favicon.ico'){r.writeHead(204).end();return;}
if(cdnFiles.has(q.url)){r.end(readFileSync(cdnFiles.get(q.url)));return;}
if(q.url!=='/engine.wasm'&&!packagedPaths.has(q.url)){r.writeHead(404).end();return;}
if(q.url==='/startup.jpg')r.setHeader('Content-Type','image/jpeg');
r.end(q.url==='/engine.wasm'?wasm:readFileSync(path.join(root,q.url)));
}catch{r.writeHead(404).end();}
});
(async()=>{
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
let browser;const events=[], errors=[], warnings=[];
const saveWarnings=injectedSaveWarnings(process.env.QA==='1');
const w=Number(process.argv[2])||430,h=w===320?568:w===390?844:932;
try {
browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN || undefined,headless:true});
const page=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:3,isMobile:true,hasTouch:true});
const captures = [], dragTasks = [];
const long = process.env.LONG === '1';
const packingPerf = process.env.PACKING_PERF === '1';
const quiet = process.env.QUIET_CHECK === '1';
function onEvent(row) {
  if (row.event === 'qa_bench_start' && row.payload.x !== undefined)
    dragTasks.push(page.evaluate(({x,y,dx,dy,duration})=>globalThis.dragProbe(x,y,dx,dy,duration),row.payload)
      .then(() => null, error => String(error)));
}
page.on('console',m=>{
  const msg=m.text();
  if(msg.startsWith('[wechat-stage1b] ')){
    const row=JSON.parse(msg.slice(17));events.push(row);saveWarnings.observe(row);onEvent(row);
    if(row.event==='qa_snapshot')captures.push(page.screenshot({path:path.join(out,row.payload.name+'-'+w+'.png')}));
    if(row.event==='travel_cover_painted'&&events.filter(x=>x.event===row.event).length===1)captures.push(page.screenshot({path:path.join(out,'transition-'+w+'.png')}));
    if(/scene|station|restore|motion|fail|qa_|travel/.test(row.event))console.log(row.event,row.payload);
  }else if (m.type()==='error'||m.type()==='warning'||/\bERROR:|Shader compilation failed|Godot error|not found|Cannot load/i.test(msg)){
    const injectedSaveWarning = saveWarnings.accept(msg);
    // Headless Chromium can report a synchronous framebuffer read at startup.
    // Keep it in the performance evidence, and keep failing on runtime errors.
    const startupReadback = m.type() === 'warning' && !events.some(row => row.event === 'godot_scene_ready')
      && /^\[\.WebGL-0x[\da-f]+\]GL Driver Message \(OpenGL, Performance, GL_CLOSE_PATH_NV, High\): GPU stall due to ReadPixels(?: \(this message will no longer repeat\))?$/i.test(msg);
    (injectedSaveWarning || startupReadback ? warnings : errors).push(msg);
    console.log(msg);
  }
});
page.on('pageerror',e=>{errors.push(String(e));console.log(e);});
const launch=async (saved=[])=>{
await page.goto('http://127.0.0.1:'+srv.address().port);
await page.evaluate(async({modules,w,h,saved,benchmark,packFiles,subpackageNames,cdnPaths})=>{
const packs=['core',...subpackageNames];
const browserNow=globalThis.performance.now.bind(globalThis.performance);
const nativeFrame=globalThis.requestAnimationFrame.bind(globalThis);
const files=new Map(await Promise.all([...packFiles,'engine.wasm','runtime/probe.wasm'].map(async n=>[n,await(await fetch('/'+n)).arrayBuffer()])));
const screenCanvas=document.querySelector('canvas'),secure=globalThis.crypto, handlers={},dirs=new Set(),store=new Map();
for(const [key,value] of saved){files.set(key,Uint8Array.from(value).buffer);dirs.add(key.slice(0,key.lastIndexOf('/')));dirs.add('/wx-files/packabunchas-godot');}
let first=true;
let rejectedDestination='';
let receiptField='';
globalThis.WechatQAFiles={
  rejectNext(name){rejectedDestination='/wx-files/packabunchas-godot/'+name;receiptField='';},
  rejectReceipt(name,field){this.rejectNext(name);receiptField=field;},
};
const fs={
accessSync(n){if(!files.has(n)&&!dirs.has(n))throw Error(n);}, mkdirSync(n){dirs.add(n);},
readdirSync(n){return [...new Set([...files.keys()].filter(x=>x.startsWith(n+'/')).map(x=>x.slice(n.length+1).split('/')[0]))];},
readFileSync(n){if(!files.has(n))throw Error(n);return files.get(n);}, writeFileSync(n,v){files.set(n,v);},
renameSync(a,b){
  if(b===rejectedDestination){
    // Signal closes the letter before consuming it. Let the first write reach storage.
    const refused=!receiptField || new TextDecoder().decode(fs.readFileSync(a)).includes('"'+receiptField+'": true');
    if(refused){
      const message=receiptField?'QA receipt refusal':'QA checkpoint refusal';
      rejectedDestination='';receiptField='';throw Error(message);
    }
  }
  files.set(b,fs.readFileSync(a));files.delete(a);
}
};
const wx={
 env:{USER_DATA_PATH:'/wx-files'},
 createImage:()=>new Image(),createCanvas:()=>{if(first){first=false;return screenCanvas;}return document.createElement('canvas');},
 getWindowInfo:()=>({windowWidth:w,windowHeight:h,screenWidth:w,screenHeight:h,pixelRatio:3,safeArea:{left:0,right:w,top:w>320?59:20,bottom:h-(w>320?34:0)}}),
 getDeviceInfo:()=>({platform:'ios',system:'iOS fixture'}),getAppBaseInfo:()=>({version:'fixture',SDKVersion:'3.18.1',language:'zh-CN'}),
 getMenuButtonBoundingClientRect:()=>({left:w-93,top:w>320?60:24,right:w-7,bottom:w>320?92:56,width:86,height:32}),
 getFileSystemManager:()=>fs,
 downloadFile({url,success,fail}){
   const fixture=cdnPaths[url];
   if(!fixture){queueMicrotask(()=>fail({errMsg:'Unknown fixture CDN URL'}));return;}
   fetch(fixture).then(async response=>{
     const tempFilePath='/wx-files/download-'+Object.keys(cdnPaths).indexOf(url)+'.pck';
     files.set(tempFilePath,await response.arrayBuffer());
     success({tempFilePath,statusCode:response.status});
   }).catch(fail);
 },
 setEnableDebug({enableDebug}){globalThis.fixtureDebug=enableDebug;},
 createInnerAudioContext(){let playing=()=>{},done=()=>{};return {paused:true,play(){this.paused=false;playing();if(!this.loop)setTimeout(done,40);},pause(){this.paused=true;},stop(){},destroy(){},onEnded(f){done=f;},onPlay(f){playing=f;},onError(){}};},
 loadSubpackage({success,name}){if(![...packs,'runtime'].includes(name))throw Error(name);setTimeout(success,name.startsWith('pack-')?450:35);return {onProgressUpdate(f){f({progress:37});}};},
 getUserCryptoManager:()=>({getRandomValues({length,success}){setTimeout(()=>success({randomValues:secure.getRandomValues(new Uint8Array(length)).buffer}),5);}}),
 getStorageSync:k=>store.get(k),setStorageSync:(k,v)=>store.set(k,v),removeStorageSync:k=>store.delete(k),showLoading(){},hideLoading(){},showToast(){},showModal(arg){console.error(arg.content);},
};
for(const n of ['Show','Hide','TouchStart','TouchMove','TouchEnd','TouchCancel','WindowResize','Error','UnhandledRejection']){
wx['on'+n]=fn=>{(handlers[n]||=[]).push(fn);};wx['off'+n]=()=>{};
}
const capsule = wx.getMenuButtonBoundingClientRect();
const marker = document.createElement('div');
marker.textContent = '•••　○';
Object.assign(marker.style, {
  position: 'fixed', pointerEvents: 'none', display: 'grid', placeItems: 'center',
  left: capsule.left + 'px', top: capsule.top + 'px', width: capsule.width + 'px', height: capsule.height + 'px',
  borderRadius: '18px', background: '#15191da8', color: 'white', font: '14px system-ui',
});
document.body.appendChild(marker);
globalThis.tap=(x,y)=>{const p={identifier:0,clientX:x,clientY:y};for(const fn of handlers.TouchStart||[])fn({touches:[p],changedTouches:[p],timeStamp:Date.now()});for(const fn of handlers.TouchEnd||[])fn({touches:[],changedTouches:[p],timeStamp:Date.now()});};
globalThis.dragProbe=(x,y,dx,dy,duration=10600)=>new Promise(resolve=>{
  const send=(name,a,b,pressed)=>{
    const touch={identifier:0,clientX:a,clientY:b};
    for(const fn of handlers[name]||[])fn({touches:pressed?[touch]:[],changedTouches:[touch],timeStamp:Date.now()});
  };
  send('TouchStart',x,y,true);
  const start=browserNow();
  const animate=()=>{
    const elapsed=browserNow()-start;
    if(elapsed>=duration){send('TouchCancel',x,y,false);resolve();return;}
    const t=(1-Math.cos(elapsed/300))*0.5;
    send('TouchMove',x+(dx-x)*t,y+(dy-y)*t,true);
    nativeFrame(animate);
  };
  nativeFrame(animate);
});
globalThis.fixtureFiles=files;
globalThis.fixtureLifecycle=name=>{for(const fn of handlers[name]||[])fn();};
for(const k of ['crypto','performance','screen'])Object.defineProperty(globalThis,k,{value:undefined,writable:true,configurable:true});
Object.defineProperty(globalThis,'navigator',{value:{platform:'iPhone'},writable:true,configurable:true});
const wasm={instantiate:(n,i)=>WebAssembly.instantiate(files.get(n.endsWith('probe.wasm')?'runtime/probe.wasm':'engine.wasm'),i)};
const loaded={};
function load(n){if(loaded[n])return loaded[n].exports;const m=loaded[n]={exports:{}};new Function('require','module','exports','wx','GameGlobal','WXWebAssembly',modules[n])(q=>load(q.slice(2)),m,m.exports,wx,globalThis,wasm);return m.exports;}
load('game');
if(benchmark) globalThis.WechatSmoke.qaBench=benchmark;
},{modules,w,h,saved,packFiles,subpackageNames:stationEntries.map(entry=>entry.subpackage),cdnPaths,benchmark:process.env.BENCH_STATIONS==='1'
  ? 'signal,chart,bridge,convoy' : process.env.BENCH_STATIONS || '' });
};
await launch();
const wait=async(e,count=1,ms=60000)=>{const end=Date.now()+ms;while(Date.now()<end){if(events.some(e=>e.event.includes('boot_failed')||e.event==='qa_failed'))throw Error('boot failed');if(events.filter(x=>x.event===e).length>=count)return;await new Promise(r=>setTimeout(r,60));}throw Error('missing '+e);};
if(quiet){
  await page.waitForFunction(()=>globalThis.WechatSmoke?.isSceneReady());
  assert.equal(await page.evaluate(()=>globalThis.fixtureDebug),false);
  await page.evaluate(([w,h])=>tap(w*.32,h*.625),[w,h]);
  await page.waitForFunction(()=>globalThis.WechatSmoke.isStationMounted('packing'));
  await page.waitForFunction(()=>globalThis.WechatSmoke.getReports().some(row=>row.event==='travel_target_painted'));
  await page.waitForTimeout(550);
  await page.screenshot({path:path.join(out,'quiet-packing-route-'+w+'.png')});
  assert(!await page.evaluate(()=>globalThis.WechatSmoke.getReports().some(row=>row.event==='perf_window')));
  assert.equal(events.length,0);
  assert.deepEqual(errors, []);
  return;
}
await wait('godot_scene_ready');
await page.evaluate(()=>tap(210,330));
await page.screenshot({path:path.join(out,'home-'+w+'.png')});
await wait('home_motion_attached');
const motion=events.find(row=>row.event==='home_motion_attached').payload;
assert(motion.textures>0 && motion.batches>=Math.ceil(motion.textures/2) && motion.batches<=motion.textures);
assert(motion.wallMs>=motion.durationMs && motion.scanFrames>=0);
await page.screenshot({path:path.join(out,'home-motion-'+w+'.png')});
assert(events.some(row=>row.event==='engine_gl_context'&&row.payload.api==='webgl2'&&row.payload.present));
if(packingPerf){
await wait('qa_packing_perf_complete',1,100000);
await Promise.all(captures);
assert((await Promise.all(dragTasks)).every(error => error === null), 'drag driver failed');
const samples = events.filter(row=>row.event==='qa_perf_result');
assert.equal(samples.length,16);
assert(samples.filter(row=>row.payload.name.startsWith('drag:')).every(row=>row.payload.avgRenderFps>20));
for(const {payload} of samples.filter(row=>row.payload.name.startsWith('return:'))){
  assert(payload.avgDrawCalls<60 && payload.avgVertices<6000, `${payload.name} exceeds the return draw budget`);
}
const decodes = events.filter(row=>row.event==='packing_scene_preload').map(row=>row.payload);
assert.equal(decodes.length,7);
assert(decodes[0]['hangar-hull.png'] >= 0);
assert(decodes.slice(1).every(entry => entry.totalDecodeMs===0 && entry.reusedTextures===decodes[1].reusedTextures));
assert(decodes[1].reusedTextures >= 6);
assert.equal(events.find(row=>row.event==='qa_packing_session_check').payload.releasedTextures,decodes[1].reusedTextures);
assert(events.filter(row=>row.event==='packing_atlas_parked').every(row=>row.payload.textureBytes<=4*1024*1024));
}
else if(long){
await wait('qa_long_complete',1,230000);
assert((await Promise.all(dragTasks)).every(error => error === null), "drag driver failed");
for(const stage of ['board','route']) assert.equal(events.filter(row=>row.event==='qa_long_level'&&row.payload.stage===stage).length,JSON.parse(readFileSync(path.resolve(__dirname,'../../../tests/fixtures/stage1-packing.json'))).levels.length);
assert(!events.some(row=>row.event==='save_sync_failed'));
}
else if(process.env.QA==='1'){
await wait('qa_complete',1,240000);
assert((await Promise.all(dragTasks)).every(error => error === null), "drag driver failed");
await Promise.all(captures);
assert.deepEqual(events.filter(row=>row.event==='qa_station_pass').map(row=>row.payload.station),['bridge','convoy','chart','signal','packing']);
for(const [station,level,reason] of [['chart','J01','cancelled'],['signal','S06','ended']]){
  const drag=events.find(row=>row.event===station+'_interaction_perf'&&row.payload.level===level&&
    row.payload.reason===reason&&row.payload.peakIntervalCpuMs!=null)?.payload;
  assert(drag&&drag.name==='drag'&&drag.peakIntervalCpuMs+drag.peakIntervalWaitMs===drag.maxActiveFrameIntervalMs,
    station+' drag must separate callback time from the remainder of its longest interval');
}
assert(!events.some(row=>row.event==='signal_interaction_perf'&&row.payload.level==='S02'),
  'Paging the tray must not start a card drag sample');
const nextChart=events.find(row=>row.event==='chart_next_painted'&&row.payload.level==='J02')?.payload;
assert(nextChart&&nextChart.openMs>=0&&nextChart.firstFrameMs>=nextChart.openMs,'Chart Continue must paint J02 before Back');
assert(events.some(row=>row.event==='signal_read_prewarm'&&row.payload.level==='S01'&&row.payload.reads.letter_blank>=0),
  'Signal reports the first letter sheet decode after activation');
const readAction=events.find(row=>row.event==='station_action'&&row.payload.action==='signal_read'&&row.payload.level==='S01')?.payload;
assert(readAction&&typeof readAction.saved==='boolean'&&
  ['judgeMs','saveMs','savePrepareMs','saveSerializeMs','saveCommitMs','saveVerifyMs','saveFinishMs',
    'layoutMs','progressMs','ceremonyMs','refreshMs','resolveMs','setupMs'].every(k=>readAction[k]>=0),
  'Signal separates judgment, confirmed writes, progress and ceremony preparation');
assert(events.some(row=>row.event==='signal_read_painted'&&row.payload.level==='S01'&&
  row.payload.toDrawMs>=0&&row.payload.firstFrameMs>=row.payload.toDrawMs),
  'Signal reports the first ceremony frame on the active board');
for(const station of ['convoy','signal']){
  const route=events.find(row=>row.event==='station_route_prepare'&&row.payload.station===station).payload;
  assert(route.entered&&route.loadMs>=0&&route.progressMs>=0&&route.setupMs>=0);
  assert.equal(route.liveAttempts,0,station+' must not create attempts on an empty map');
}
for(const station of ['convoy','chart','signal']){
  const {reads,prepareMs,enterMs,entered}=events.find(row=>row.event==='station_board_prepare'&&row.payload.station===station).payload;
  assert(entered&&prepareMs>=0&&enterMs>=0&&reads.textureMs>=reads.maxTextureMs);
  assert(reads[station+'_board.gd']>=0&&reads[station+'_board.tscn']>=0);
}
const packingReads=events.find(row=>row.event==='packing_scene_attach').payload.reads;
assert(packingReads['packing_board.gd']>=0&&packingReads.boardSceneMs>=0);
const map=events.find(row=>row.event==='packing_route_prepare').payload;
for(const file of ['route_map.gd','packing_route.gd','packing_route.tscn','map.tres','berth_wide_ship.png','packing-route-rails.png','bridge_steam_puff.png'])
  assert(map.resources[file]>=0,'Packing route preloads '+file+' before instantiation');
assert(map.maxSliceMs>=map.maxReadMs&&map.textures>0);
assert.deepEqual(events.filter(row=>row.event==='qa_late_board').map(row=>row.payload.level),[22,27,20,30]);
assert.equal(events.filter(row=>row.event==='qa_nav_axis').length,10);
assert.deepEqual(events.filter(row=>row.event==='qa_touch_bounds').map(row=>row.payload.state),[
  'bridge-opening','bridge-turned','bridge-pending','bridge-receipt-pending',
  'convoy-opening','convoy-edited','convoy-pending','packing-opening','packing-selected',
]);
assert.equal(events.find(row=>row.event==='qa_packing_idle').payload.boardDrawsPerSecond,0);
assert.equal(events.find(row=>row.event==='qa_packing_rotation').payload.inputMs.length,4);
// Cold-entry cancellation, five first clears, and P02's explicit route return.
assert.equal(events.filter(row=>row.event==='travel_cover_painted').length,19);
assert(events.filter(row=>row.event==='travel_target_painted').every(row=>row.payload.covered===true));
assert(events.filter(row=>row.event==='qa_return_gpu').every(row=>row.payload.largest.length===0));
const returns=events.filter(row=>row.event==='scene_render_memory'&&row.payload.stage==='return_home');
assert.equal(returns.length,5);
for(const {payload} of returns){
  assert(payload.bufferBytes>0 && payload.textureBytes>0 && payload.videoBytes>=payload.bufferBytes,
    'Home must report both buffer and texture memory after each station');
}
assert(!events.some(row=>row.event==='audio_error'));
assert.deepEqual(events.filter(row=>row.event==='save_sync_failed').map(row=>[row.payload.path,row.payload.message]), [
  ['bridge-workshop.b01.cfg','Error: QA checkpoint refusal'],
  ['bridge-workshop.b01.cfg','Error: QA checkpoint refusal'],
  ['starport-convoy.c01.cfg','Error: QA checkpoint refusal'],
  ['starport-convoy.c01.cfg','Error: QA receipt refusal'],
  ['star-chart-puzzle/j01.cfg','Error: QA checkpoint refusal'],
  ['star-chart-puzzle/j01.cfg','Error: QA receipt refusal'],
  ['signal-weaving.s01.cfg','Error: QA checkpoint refusal'],
  ['signal-weaving.s01.cfg','Error: QA checkpoint refusal'],
  ['signal-weaving.s01.cfg','Error: QA receipt refusal'],
]);
assert.deepEqual(saveWarnings.counts,{pending:0,matched:3});
assert.deepEqual(events.filter(row=>row.event==='qa_receipt_retried').map(row=>row.payload.station),['convoy','chart','signal']);
assert(events.some(row=>row.event==='audio_play'&&row.payload.bus==='Music'));
assert(await page.evaluate(()=>{
  const key='/wx-files/packabunchas-godot/packing-v2.cfg';
  const previous=fixtureFiles.get(key);
  const encoded=btoa(String.fromCharCode(...new Uint8Array(previous)));
  WechatSmoke.commitSave('packing-v2.cfg',encoded,false);
  if(fixtureFiles.get(key)!==previous) return false;
  fixtureLifecycle('Hide');
  const persisted=fixtureFiles.get(key);
  const audioPaused=WechatSmoke.getAudioStateJson().includes('"hidden":true');
  fixtureLifecycle('Show');
  return persisted!==previous && persisted.byteLength===previous.byteLength && audioPaused;
}));
const saved=await page.evaluate(()=>[...fixtureFiles].filter(([key])=>key.startsWith('/wx-files/packabunchas-godot/')).map(([key,value])=>[key,Array.from(new Uint8Array(value))]));
const beforeRestore=events.filter(row=>row.event==='home_journey_scan').length;
await launch(saved);
await wait('qa_restored');
await wait('qa_chart_replay_saved');
const detail=events.filter(row=>row.event==='chart_detail_painted'&&row.payload.level==='J01'&&row.payload.source==='album');
assert.equal(detail.length,1,'Only the preview still visible after drawing may report');
assert(typeof detail[0].payload.cached==='boolean'&&
  ['setupMs','readMs','layoutMs','audioMs','toDrawMs','firstFrameMs'].every(k=>detail[0].payload[k]>=0),
  'Chart details report original read, layout, audio and first draw separately');
const replayStart=events.findIndex(row=>row.event==='qa_chart_replay_start');
assert(replayStart>=0);
assert.equal(events.slice(replayStart).filter(row=>row.event==='save_file_committed' &&
  row.payload.path==='star-chart-puzzle/j01.cfg').length,0,'ordinary replay edits must use the merge queue');
const replayFile=await page.evaluate(()=>new TextDecoder().decode(
  fixtureFiles.get('/wx-files/packabunchas-godot/star-chart-puzzle/j01.cfg')));
const revision=events.find(row=>row.event==='qa_chart_replay_saved').payload.revision;
assert(replayFile.includes('"revision": '+revision+','),'flush must persist the latest replay edit');
const scans=events.filter(row=>row.event==='home_journey_scan').slice(beforeRestore).map(row=>row.payload);
assert.deepEqual([...new Set(scans.map(scan=>scan.station))].sort(),['bridge','chart','convoy','packing','signal']);
assert(scans.every(scan=>scan.beginMs>=0 && scan.beginMs<=scan.maxSliceMs &&
  scan.maxSliceMs<=scan.activeMs && scan.activeMs<=scan.durationMs));
assert(scans.every(scan=>scan.catalogMs>=0 && scan.recordsMs>=scan.maxRecordMs &&
  scan.maxRecordMs>=0 && Object.values(scan.reads).every(ms=>Number.isFinite(ms) && ms>=0)));
const restored=events.find(row=>row.event==='qa_restored').payload;
for(const station of ['convoy','signal']){
  assert(Object.hasOwn(scans.find(scan=>scan.station===station).reads,station+'_attempt.gd'));
  assert.equal(restored[station].pending,0);
  assert.equal(restored[station].next,2);
}
}
else {
await page.evaluate(([w,h])=>tap(w*.32,h*.625),[w,h]);
await wait('station_pack_mounted');
await wait('travel_target_painted');
await page.waitForTimeout(300);
await Promise.all(captures);
await page.screenshot({path:path.join(out,'packing-route-'+w+'.png')});
}
assert(!events.some(row => row.event === 'engine_entropy_unavailable'), 'secure entropy provider failed');
assert.deepEqual(errors, []);
}finally{writeFileSync(path.join(out,'browser-'+w+'.json'),JSON.stringify({events,errors,warnings},null,2));if(browser)await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
