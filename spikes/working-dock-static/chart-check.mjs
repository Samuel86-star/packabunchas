// Real touch J01 handoff verification. Setup uses gestures, never app actions or
// successful board injection; the silent video begins only after draft setup.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {driver} from './convoy-check.mjs';
import {prepareDrafts,packingSnapshot} from './draft-fixtures.mjs';
import {BRIDGE_LEVELS} from '../../demo/phase-one/bridge-levels.js';
import {createBridge} from '../../demo/phase-one/bridge.js';
import {boardSnapshot} from '../../demo/star-chart-puzzle/session.js';
import {waitForResources} from '../../demo/tests/resource-ready.mjs';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.join(here,'preview');
const dest=process.argv[2];assert(dest,'Supply a capture directory');await mkdir(dest,{recursive:true});
const payload=page=>page.evaluate(()=>JSON.parse(Object.entries(localStorage).find(([key])=>key.endsWith('working-dock.journey.v1'))[1]));
const unrelated=x=>({packing:x.packing,convoy:x.convoy,bridge:x.bridge});
// Visiting a route legitimately updates recency. Board, undo stack, and all
// other fields must still survive; strip only the documented visit counters.
function withoutRecency(x){
  const copy=structuredClone(x);delete copy.convoy.order;delete copy.bridge.order;
  if(copy.packing){copy.packing=JSON.parse(copy.packing);delete copy.packing.packing.dockVisit;}
  return copy;
}
async function enterBridge(page,d,n){await d.sign(785,703);await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='bridge-start-1'));await d.control('bridge-start-'+n);}
async function bridgePlace(page,d,a){
  await d.control('bridge-piece-'+a.id);
  const s=(await d.read()).dockRoute,v=await page.evaluate(()=>wechatViewport());
  if(s.layer!==a.z)await d.control('bridge-layer-'+a.z);
  const cell=(await d.read()).dockRoute.grid.cells.find(c=>c.x===a.x&&c.y===a.y&&c.z===a.z);assert(cell);
  await d.tap(v.offsetX+cell.px*v.scale,v.offsetY+cell.py*v.scale);
}
async function prepareAll(page){
  const d=driver(page,dest),seed=await prepareDrafts(page,d);
  await enterBridge(page,d,1);await bridgePlace(page,d,{id:'B',x:2,y:1,z:0});await d.control('bridge-run');
  assert.equal((await d.read()).dockRoute.report.ok,true);
  if(!(await d.read()).buttons.some(b=>b.id==='dock-home'))await d.control('bridge-map');
  await d.control('dock-home');await enterBridge(page,d,2);
  const initial=(await d.read()).dockRoute.session;
  await bridgePlace(page,d,{id:'A',x:0,y:0,z:0});
  const bridge=(await d.read()).dockRoute.session;
  assert.deepEqual(bridge,createBridge(BRIDGE_LEVELS[1]).applyAction(initial,{type:'place',id:'A',x:0,y:0,z:0}).session);
  assert(bridge.history.length>0,'B02 has genuine undo history');
  await d.control('bridge-map');await d.control('dock-home');
  const saved=await payload(page);assert.deepEqual(saved.chart.finished,[]);assert.equal(saved.chart.draft,null);
  // An isolated prior-release envelope retains the three genuinely played
  // payloads byte-for-byte. It does not synthesize board or completion state.
  await page.evaluate(()=>{
    const [key,raw]=Object.entries(localStorage).find(([key])=>key.endsWith('working-dock.journey.v1'));
    const {packing,convoy,bridge}=JSON.parse(raw);localStorage.setItem(key,JSON.stringify({version:2,packing,convoy,bridge}));
  });
  await page.reload();await waitForResources(page);assert.deepEqual(unrelated(await payload(page)),unrelated(saved));
  assert.equal((await d.read()).homeLobby.focus,'bridge');
  return {...seed,bridge,bridgeUndo:initial,payloads:unrelated(saved),legacyEnvelopeVersion:2};
}
async function dragChart(page,d,id){
  const s=(await d.read()).dockRoute,v=await page.evaluate(()=>wechatViewport());
  const piece=s.pieces.find(p=>p.id===id),cell=s.grid.cells.find(c=>c.id===id);
  assert(piece?.center&&cell,'Piece and matching target geometry '+id);if(process.env.CHART_DEBUG)console.log('drag-geometry',JSON.stringify({piece,cell,v}));
  const client=await page.context().newCDPSession(page);
  try{
    for(let i=0;i<=22;i++){
      const x=v.offsetX+(piece.center.x+(cell.px-piece.center.x)*i/22)*v.scale;
      const y=v.offsetY+(piece.center.y+(cell.py-piece.center.y)*i/22)*v.scale;
      await client.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y,id:4}]});
      await page.waitForTimeout(65);if(process.env.CHART_DEBUG&&[0,4,22].includes(i))console.log('drag-step',i,JSON.stringify((await d.read()).dockRoute.state));
    }
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }finally{await client.detach();}
  await d.flush();
  assert((await d.read()).dockRoute.state.placed.includes(id),'Touch drop placed '+id);
}
async function verifyChart(page,seed,record=true){
  const d=driver(page,dest,record),{read,control,sign,shot}=d;
  await shot('01-home-three-drafts');await sign(710,350);await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='chart-start-1'));
  assert((await read()).buttons.some(b=>b.id==='chart-start-1'));
  assert(!(await read()).buttons.some(b=>b.id==='chart-start-2'));
  await shot('02-chart-map');await control('chart-start-1');await shot('03-j01-before');
  const initial=(await read()).dockRoute.state;assert.equal(initial.placed.length,3);assert.deepEqual((await read()).dockRoute.textIssues,[]);
  for(const [i,id] of ['J01-r1c1','J01-r2c1','J01-r0c1'].entries()){
    await dragChart(page,d,id);await shot('0'+(i+4)+'-j01-placed-'+(i+1));
    if(i===0){
      const draft=(await read()).dockRoute.state;
      await control('chart-map');await control('dock-home');
      assert.equal((await read()).homeLobby.focus,'chart');assert.equal((await read()).homeLobby.level,1);
      await shot('04a-j01-continue-tag');await page.reload();await waitForResources(page);
      assert.equal((await read()).homeLobby.focus,'chart');await shot('04b-j01-reloaded-continue');
      await sign(726,542);await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='chart-start-1'));await control('chart-start-1');
      const restored=(await read()).dockRoute.state;
      assert.deepEqual(boardSnapshot(restored),boardSnapshot(draft),'J01 saved board and complete undo history survive reload');
      await shot('04c-j01-draft-restored');await control('chart-undo');
      assert.deepEqual((await read()).dockRoute.state.placed,initial.placed);assert.equal((await read()).dockRoute.state.history.length,0);
      await shot('04d-j01-restored-undo');await dragChart(page,d,id);await shot('04e-j01-replaced');
    }
  }
  await page.waitForTimeout(1400);await d.flush();
  const completed=(await read()).dockRoute;
  assert.equal(completed.state.placed.length,6);assert.equal(completed.state.phase,'complete');assert.equal(completed.session.resultStatus,'confirmed');assert.equal(completed.session.saveStatus,'saved');assert.deepEqual(completed.finished,['jigsaw:01']);
  assert.deepEqual(completed.textIssues,[]);assert.equal(completed.target,null);assert(!(await read()).buttons.some(b=>b.id==='chart-start-2'));
  await shot('07-j01-receipt');await control('dock-home');await shot('08-home-j01-complete');
  assert.equal((await read()).homeLobby.focus,'bridge');assert.equal((await read()).homeLobby.level,2);
  const afterChart=await payload(page);
  assert.deepEqual(unrelated(afterChart),seed.payloads,'J01 writes preserve complete unrelated saved payloads');
  await page.reload();await waitForResources(page);assert.equal((await read()).mode,'home');await shot('09-reloaded-home');
  assert.deepEqual(unrelated(await payload(page)),seed.payloads,'Reload preserves unrelated saves');
  await sign(710,350);await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='chart-start-1'));assert(!(await read()).buttons.some(b=>b.id==='chart-start-2'));
  assert.deepEqual((await read()).dockRoute.finished,['jigsaw:01']);assert.equal((await read()).dockRoute.target,null);
  await shot('10-chart-completed-map');await control('dock-home');
  await enterBridge(page,d,2);assert.deepEqual((await read()).dockRoute.session,seed.bridge);
  assert.deepEqual(withoutRecency(unrelated(await payload(page))),withoutRecency(seed.payloads));
  await shot('11-b02-restored');await control('bridge-undo');assert.deepEqual((await read()).dockRoute.session,seed.bridgeUndo);await shot('12-b02-undo');
  await control('bridge-map');await control('dock-home');
  await sign(719,1323);await d.map();await control('convoy-start-2');
  let c=(await read()).dockRoute;assert.deepEqual({tracks:c.tracks,history:c.history},seed.convoy);
  await shot('13-c02-restored');await control('convoy-undo');
  c=(await read()).dockRoute;assert.equal(c.history.length,0);assert.deepEqual(c.tracks,seed.convoy.history.at(-1));await shot('14-c02-undo');
  await control('convoy-map');await control('dock-home');
  await sign(275,1168);await control('level-24');assert.deepEqual(packingSnapshot(await read()),seed.packing);
  await shot('15-p24-restored');await control('undo');assert.deepEqual(packingSnapshot(await read()),seed.packingUndo);await shot('16-p24-undo');
  await control('back');if((await read()).mode==='chapter')await control('page-home');await shot('17-final-home');
  return {viewport:{width:320,height:568},seed,completed,afterChart,payloadsPreserved:true,reload:true,noJ02:true,bridgeBoardAndUndo:true,convoyBoardAndUndo:true,packingBoardAndUndo:true};
}
async function verifyStandard(browser,url){
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  try{
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto(url+'?dock=first');await waitForResources(page);
    const d=driver(page,dest);await d.sign(710,350);await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='chart-start-1'));await d.control('chart-start-1');
    await page.screenshot({path:path.join(dest,'390-j01-before.png')});
    for(const id of ['J01-r1c1','J01-r2c1','J01-r0c1'])await dragChart(page,d,id);
    await page.waitForTimeout(1400);await d.flush();const s=(await d.read()).dockRoute;
    assert.equal(s.state.placed.length,6);assert.equal(s.session.resultStatus,'confirmed');assert.deepEqual(s.textIssues,[]);assert.deepEqual(s.finished,['jigsaw:01']);
    await page.screenshot({path:path.join(dest,'390-j01-receipt.png')});assert.deepEqual(errors,[]);
    return {width:390,height:844,success:true};
  }finally{await context.close();}
}
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const server=createServer(async(req,res)=>{
  try{
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+name);assert(file.startsWith(root+path.sep));
    const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.ttf':'font/ttf','.jpg':'image/jpeg','.png':'image/png','.mp3':'audio/mpeg'})[path.extname(file)]??'application/octet-stream');res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.DOCK_CHROME_PATH});
  const context=await browser.newContext({viewport:{width:320,height:568},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const url='http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html';await page.goto(url+'?dock=packing');await waitForResources(page);
  const cdp=await context.newCDPSession(page),frames=[],writes=[],dir=await mkdtemp(path.join(tmpdir(),'dock-chart-screen-'));
  cdp.on('Page.screencastFrame',f=>{
    const name='frame-'+frames.length+'.jpg';frames.push({name,time:f.metadata.timestamp});writes.push(writeFile(path.join(dir,name),Buffer.from(f.data,'base64')));
    void cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});
  });
  try{
    const seed=await prepareAll(page);await cdp.send('Page.startScreencast',{format:'jpeg',quality:95});
    const result=await verifyChart(page,seed);await cdp.send('Page.stopScreencast');await Promise.all(writes);assert(frames.length>12);
    const sequence=frames.map((f,i)=>`file '${f.name}'\nduration ${Math.max(.016,(frames[i+1]?.time??f.time+1)-f.time)}`).join('\n');
    await writeFile(path.join(dir,'frames.txt'),sequence+"\nfile '"+frames.at(-1).name+"'\n");
    const video=path.join(dest,'j01-route-resume.mp4');
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',path.join(dir,'frames.txt'),'-an','-r','25','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',video]);
    assert.deepEqual(errors,[]);result.standard=await verifyStandard(browser,url);
    result.builtHashes=Object.fromEntries(await Promise.all(['dock-boot.js','dock-view.js','chart-route.js','chart-save.js','chart-data.js','chart-presentation.js','journey.js'].map(async f=>[f,createHash('sha256').update(await readFile(path.join(root,f))).digest('hex')])));
    result.video=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,codec_type,width,height','-show_entries','format=duration','-of','json',video],{encoding:'utf8'}));
    assert.equal(result.video.streams.length,1);assert.equal(result.video.streams[0].codec_name,'h264');assert.equal(result.video.streams[0].width,320);assert.equal(result.video.streams[0].height,568);
    result.videoSha256=createHash('sha256').update(await readFile(video)).digest('hex');
    await writeFile(path.join(dest,'checks.json'),JSON.stringify(result,null,2));await Promise.all(['failure.png','failure-state.json'].map(file=>rm(path.join(dest,file),{force:true})));
    console.log('J01 real touch receipt, no J02, B02/C02/P24 restart + actual undo: PASS');
  }catch(error){await page.screenshot({path:path.join(dest,'failure.png')});await writeFile(path.join(dest,'failure-state.json'),await page.evaluate(()=>render_game_to_text()));throw error;}
  finally{await cdp.detach();await Promise.all(writes);await rm(dir,{recursive:true,force:true});await context.close();}
}finally{await browser?.close();server.close();}
