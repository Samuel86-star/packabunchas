// P5 integration evidence: production WeChat build, real final touch input,
// isolated legal near-solved saves. Never invokes the independent Spine preview.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {freshSave} from '../storage.js';
import {newAttempt,move,rotate,validLayout,validCabinState,complete} from '../core.js';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {PACKING_SAVE_KEY} from '../packing-storage.js';

const sourceRoot=fileURLToPath(new URL('../../',import.meta.url));
const root=path.resolve(process.env.PACKING_CANDIDATE??sourceRoot);
const out=path.resolve(process.env.PACKING_EVIDENCE??path.join(root,'docs/review/route/packing/p5'));
const raw=path.resolve(process.env.PACKING_RAW??'/private/tmp/packing-route-p5-frames');
const fixtureOnly=process.env.PACKING_FIXTURE_ONLY==='1';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const origin='http://localhost:8767';
const types={'.html':'text/html;charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json',
 '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.ttf':'font/ttf','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
await fs.mkdir(out,{recursive:true});await fs.mkdir(raw,{recursive:true});
const browser=await chromium.launch({headless:true});
const report={host:'production WeChat game.js in Chromium browser adapter; not physical WeChat',
 entry:'/spikes/wechat-minigame/tests/browser-harness.html?production&clock=manual',
 clock:'manual game time, 20 fps capture; each frame advances 50 ms',isolatedStorage:true,candidate:root,
 fixture:'real catalog solution minus final D; all seed moves validated through core.move; final D via touch drag',
 screenshots:[],cases:[],cancellations:[],raw,sourceHashes:{}};

function fixture(levelId,reducedMotion=false){
 const level=catalog.levels.find(level=>level.id===levelId),save=freshSave(catalog),attempt=newAttempt(level);
 assert(level.solution,'catalog has a solution');
 for(const piece of level.pieces){
  const pose=level.solution[piece.id];
  while(attempt.rotations[piece.id]!==pose.r)assert(rotate(level,attempt,piece.id));
  if(piece.id!=='D')assert(move(level,attempt,piece.id,pose));
 }
 assert(validLayout(level,attempt.placements)&&validCabinState(level,attempt));assert(!complete(level,attempt.placements));
 save.current=attempt;save.sound=false;save.music=false;save.reducedMotion=reducedMotion;
 for(const previous of catalog.levels.filter(candidate=>candidate.id<levelId))save.cleared[previous.id]=true;
 save.packing={rulesVersion:catalog.rulesVersion,sourceNamespace:'packing',pages:{},teachingSeen:{[levelId]:true},slowIndependent:{}};
 return save;
}
async function setup(levelId,width,height,reducedMotion=false){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,
  reducedMotion:reducedMotion?'reduce':'no-preference'});
 await context.route(`${origin}/**`,async route=>{
  const url=new URL(route.request().url()),relative=decodeURIComponent(url.pathname),file=path.resolve(root,`.${relative}`);
  if(!file.startsWith(root+path.sep))return route.fulfill({status:404,body:''});
  try{await route.fulfill({status:200,contentType:types[path.extname(file)]??'application/octet-stream',body:await fs.readFile(file)});}
  catch(error){if(error.code!=='ENOENT')throw error;await route.fulfill({status:404,body:''});}
 });
 await context.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key:PACKING_SAVE_KEY,save:fixture(levelId,reducedMotion)});
 const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 const ready=()=>page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources?.phase==='ready');
 const flush=async(ms=0)=>{await page.evaluate(ms=>advanceTime(ms),ms);await ready();};
 const point=async p=>page.evaluate(({x,y})=>{const v=wechatViewport(),r=document.querySelector('canvas').getBoundingClientRect();return {x:r.x+v.offsetX+x*v.scale,y:r.y+v.offsetY+y*v.scale};},p);
 const tap=async id=>{
  const s=await state(),b=s.buttons.find(b=>b.id===id&&!b.disabled);assert(b,`Missing enabled ${id}: ${s.mode} ${s.buttons.map(b=>b.id)}`);
  const p=await point({x:b.x+b.w/2,y:b.y+b.h/2});await page.touchscreen.tap(p.x,p.y);await flush();
 };
 await page.goto(origin+report.entry);await ready();await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='dock-packing'));await tap('dock-packing');await ready();
 assert.equal((await state()).mode,'chapter');await tap('level-'+levelId);await flush(700);
 assert.equal((await state()).mode,'play');assert.equal((await state()).level.id,levelId);
 return {context,page,state,ready,flush,point,tap,errors,levelId,width,height,reducedMotion};
}
async function shot(test,name,retain=true){const file=`${test.width}-p${test.levelId}-${name}.png`;await test.page.screenshot({path:path.join(retain?out:raw,file)});if(retain)report.screenshots.push(file);return file;}
async function finish(test,{evidence=true}={}){
 const {page,context,state,point,flush,tap,levelId}=test;
 for(let tries=0;tries<3&&(await state()).pieces.find(piece=>piece.id==='D').visible===false;tries++)await tap('page-next');
 const s=await state(),piece=s.pieces.find(piece=>piece.id==='D'),board=s.level.geometry;
 const pose=catalog.levels.find(level=>level.id===levelId).solution.D,[cx,cy]=piece.cells[0];
 assert.equal(piece.placed,null);assert(s.pieces.filter(piece=>piece.id!=='D').every(piece=>piece.placed));
 if(evidence)await shot(test,'last-move',false);
 const from=await point({x:piece.view.x+(cx+.5)*piece.view.u,y:piece.view.y+(cy+.5)*piece.view.u});
 const to=await point({x:board.x+(pose.x+cx+.5)*board.u,y:board.y+(pose.y+cy+.75)*board.u});
 const session=await context.newCDPSession(page);
 await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
 for(let n=1;n<=8;n++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x+(to.x-from.x)*n/8,y:from.y+(to.y-from.y)*n/8}]});
 await page.waitForFunction(pose=>{const s=JSON.parse(render_game_to_text());return s.preview?.pose.x===pose.x&&s.preview?.pose.y===pose.y&&s.preview?.pose.r===pose.r;},pose,{timeout:3000});
 await flush();const held=await state();assert(held.preview?.valid,JSON.stringify({from,to,piece,mode:held.mode,drag:held.drag,preview:held.preview,levelArrival:held.levelArrival,modal:held.modal,notice:held.notice}));assert.deepEqual(held.preview.pose,pose);
 await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await session.detach();await flush();
 await page.waitForFunction(levelId=>JSON.parse(render_game_to_text()).progress.cleared.includes(levelId),levelId);
 assert.equal((await state()).mode,'launch');
 // Tap the actual return/result affordance. No state mutation or controller action injection.
 await tap((await state()).buttons.find(b=>['packing-return','skip'].includes(b.id)&&!b.disabled)?.id);
 for(let tries=0;tries<15&&(await state()).mode!=='chapter';tries++){
  const current=await state();
  if(current.mode==='postcard'&&current.buttons.some(b=>b.id==='journey-next'))await tap('journey-next');
  else if(current.mode==='travel'&&current.buttons.some(b=>b.id==='skip-travel'))await tap('skip-travel');
  else await flush(400);
 }
 await test.ready();const returned=await state();assert.equal(returned.mode,'chapter');
 const done=returned.route.points.find(p=>p.id===levelId),next=returned.route.points.find(p=>p.id===levelId+1);
 assert.equal(done.state,'complete');assert.equal(next.state,'current');
 return {from,to,pose,undoBefore:s.undoCount,completedLevel:levelId,nextLevel:levelId+1,returned};
}
async function centerBerth(test,chapterId){
 const {state,page,context}=test;
 for(let tries=0;tries<4;tries++){
  const s=await state(),g=s.route,tile=g.tiles.find(tile=>tile.sectionId===chapterId);
  assert(tile,'receipt berth tile is part of the visible map strip');
  const anchor=tile.y+1183.125/2*g.s,target=Math.max(g.navBottom+120,Math.min(g.safeBottom-150,test.height*.55));
  const delta=anchor-target;if(Math.abs(delta)<3)return;
  const from={x:Math.round(test.width*.27),y:Math.min(g.safeBottom-30,Math.max(g.navBottom+35,test.height*.62))};
  const to={x:from.x,y:Math.max(g.navBottom+15,Math.min(g.safeBottom-15,from.y-delta))};
  if(Math.abs(from.y-to.y)<2)return;
  const session=await context.newCDPSession(page);
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
  for(let n=1;n<=8;n++)await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:from.x,y:from.y+(to.y-from.y)*n/8}]});
  await page.waitForFunction(offset=>Math.abs(JSON.parse(render_game_to_text()).route.offset-offset)>2,g.offset);
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await session.detach();await test.flush();
 }
}
function motionSample(s){return {motion:s.packingRouteMotion,paint:s.packingRouteMotionPaint??null,route:s.route?{offset:s.route.offset,tiles:s.route.tiles}:null};}
try{
 if(process.env.PACKING_WAIT_ONLY==='1'){
  const checks=[];
  for(const [width,height] of [[390,844],[320,568]]){
   const test=await setup(24,width,height);
   try{
    const result=await finish(test,{evidence:false}),initial=result.returned;
    assert.equal(initial.packingRouteMotion.berthElapsed,null,'offscreen berth has not started');
    await test.flush(1000);const waited=await test.state();
    assert.equal(waited.packingRouteMotion.berthElapsed,null,'offscreen berth stays pending after badge settles');
    assert.equal(waited.route.offset,initial.route.offset,'waiting never moves the map');
    assert.equal(waited.packingRouteMotion.receipt.receiptId,initial.packingRouteMotion.receipt.receiptId);
    await centerBerth(test,2);const visible=await test.state();
    assert.equal(visible.packingRouteMotion.berthElapsed,0,'real scroll starts berth at frame zero');
    assert(visible.packingRouteMotionPaint.tiles.some(tile=>tile.chapterId===2&&tile.visible&&tile.animation==='packing_advance_module'&&tile.frame===0));
    assert.deepEqual(test.errors,[]);
    checks.push({width,height,waitMs:1000,receiptId:initial.packingRouteMotion.receipt.receiptId,
     initialOffset:initial.route.offset,waitedOffset:waited.route.offset,afterTouchOffset:visible.route.offset,
     initialBerthElapsed:initial.packingRouteMotion.berthElapsed,waitedBerthElapsed:waited.packingRouteMotion.berthElapsed,
     visibleBerthElapsed:visible.packingRouteMotion.berthElapsed,errors:test.errors});
   }finally{await test.context.close();}
  }
  await fs.writeFile(path.join(out,'offscreen-wait.json'),JSON.stringify({candidate:root,checks},null,2)+'\n');
  console.log(JSON.stringify(checks));
 }else{
 for(const levelId of [18,24])for(const [width,height] of [[390,844],[320,568]]){
  const test=await setup(levelId,width,height);
  try{
   const result=await finish(test),samples=[],folder=path.join(raw,`${width}-p${levelId}`);await fs.mkdir(folder,{recursive:true});
   if(!fixtureOnly){
    const receipt=result.returned.packingRouteMotion?.receipt;
    assert(receipt,'fresh first clear creates a route motion receipt');assert.equal(receipt.levelId,levelId);assert.equal(receipt.nextLevelId,levelId+1);
    assert.equal(receipt.sectionCompleted,levelId===24);assert(result.returned.packingRouteMotionPaint,'renderer publishes actual paint telemetry');
    assert(result.returned.packingRouteMotionPaint.badges.some(b=>b.id===levelId&&b.animation==='node_check_reveal'),'completed badge paints its check track');
    assert(result.returned.packingRouteMotionPaint.badges.some(b=>b.id===levelId+1&&b.animation==='node_unlock'),'next badge paints its unlock track');
    await shot(test,'route-return',false);await centerBerth(test,receipt.chapterId);
    for(let frame=0;frame<=48;frame++){
     if(frame)await test.flush(50);
     const s=await test.state();samples.push({frame,ms:frame*50,...motionSample(s)});
     await test.page.screenshot({path:path.join(folder,`${String(frame).padStart(3,'0')}.png`)});
     if(frame===6||levelId===24&&[24,48].includes(frame))await shot(test,['advance','close','stable'][[6,24,48].indexOf(frame)]);
    }
    assert.equal((await test.state()).packingRouteMotion?.receipt??null,null,'one-shot receipt consumed');
    const affected=samples.map(sample=>sample.paint.tiles.find(tile=>tile.chapterId===receipt.chapterId));
    assert(affected.every(tile=>tile?.visible),'affected rig remains visibly painted throughout recording');
    assert(affected.some(tile=>tile.animation==='packing_advance_module'),'actual one-step track painted');
    assert(Math.abs(Math.abs(affected[0].hingeY-affected.at(-1).hingeY)-20/receipt.total)<.001,'one confirmed module travels exactly one guide step');
    assert.equal(affected.some(tile=>tile.animation==='packing_close_and_light'),levelId===24,'only full section closes and lights');
    if(levelId===18)assert(affected.every(tile=>tile.windowAlpha===0),'partial section never powers its window');
    else {assert(affected.some(tile=>tile.windowAlpha>=.159),'full section lights its glass');
     for(let n=35;n<affected.length;n++)assert(Math.abs(affected[n].windowAlpha-affected[n-1].windowAlpha)<=.0031,'closing light enters ambient without a brightness jump');
    }
    const identities=new Set(samples.map(sample=>sample.motion?.receipt?.receiptId).filter(Boolean));assert.equal(identities.size,1,'single completion identity');
   }
   assert.deepEqual(test.errors,[]);
   await fs.writeFile(path.join(folder,'samples.json'),JSON.stringify(samples,null,2)+'\n');
   report.cases.push({levelId,width,height,reducedMotion:false,...result,returned:motionSample(result.returned),samples:samples.filter(s=>[0,6,12,24,34,48].includes(s.frame)),errors:test.errors});
   console.log(JSON.stringify({levelId,width,height,fixtureOnly,completed:true}));
  }finally{await test.context.close();}
 }
 if(!fixtureOnly){
  for(const [width,height] of [[390,844],[320,568]]){
   const test=await setup(24,width,height,true);
   try{
    const result=await finish(test,{evidence:false});await centerBerth(test,2);const initial=motionSample(await test.state());await test.flush(2200);
    const later=motionSample(await test.state());assert.equal(initial.motion,null);assert.equal(later.motion,null);
    assert.deepEqual(initial.paint,later.paint,'reduced motion retains the latest stable rig pose');
    await shot(test,'reduced-stable');assert.deepEqual(test.errors,[]);
    report.cases.push({levelId:24,width,height,reducedMotion:true,completedLevel:result.completedLevel,nextLevel:result.nextLevel,initial,later,errors:test.errors});
   }finally{await test.context.close();}
  }
 }
 if(!fixtureOnly)for(const reason of ['settings','background','leave','resize']){
  const test=await setup(18,390,844);
  try{
   await finish(test,{evidence:false});await test.flush(250);const before=(await test.state()).packingRouteMotion;assert(before.receipt);
   if(reason==='settings')await test.tap('menu');
   if(reason==='background')await test.page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide')));
   if(reason==='leave')await test.tap('page-home');
   if(reason==='resize'){await test.page.setViewportSize({width:320,height:568});await test.page.waitForFunction(()=>wechatViewport().width===320);}
   await test.flush();
   if(reason==='resize'){
    const resized=(await test.state()).packingRouteMotion;assert.equal(resized.receipt.receiptId,before.receipt.receiptId);assert.equal(resized.elapsed,before.elapsed);
    await test.tap('page-home');
   }
   assert.equal((await test.state()).packingRouteMotion?.receipt??null,null,reason==='resize'?'explicit leave after resize cancels receipt':reason+' cancels receipt');
   if(reason==='settings'){await test.page.keyboard.press('Escape');await test.flush();}
   if(reason==='background'){await test.page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));await test.flush();}
   if(reason==='leave'||reason==='resize'){await test.page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='dock-packing'));await test.tap('dock-packing');}
   await test.flush(2400);assert.equal((await test.state()).packingRouteMotion?.receipt??null,null,reason+' never replays receipt');
   assert((await test.state()).progress.cleared.includes(18));assert.deepEqual(test.errors,[]);
   report.cancellations.push({reason:reason==='resize'?'resize preserves receipt; explicit page leave cancels':reason,completedLevel:18,progressPreserved:true,receiptReplayed:false,paint:motionSample(await test.state()).paint});
  }finally{await test.context.close();}
 }
 for(const file of ['demo/controller.js','demo/packing-route.js','spikes/wechat-minigame/dist/controller.js','spikes/wechat-minigame/dist/packing-route.js','spikes/wechat-minigame/game.js','spikes/wechat-minigame/dist/packing-route-spine.js','spikes/wechat-minigame/dist/packing-route-spine-data.js'])
  report.sourceHashes[file]=createHash('sha256').update(await fs.readFile(path.join(root,file))).digest('hex');
 report.head=execFileSync('git',['rev-parse','HEAD'],{cwd:sourceRoot,encoding:'utf8'}).trim();
 await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
 if(!fixtureOnly){
  const inputs=[...['390-p18','320-p18','390-p24','320-p24'].flatMap(folder=>['-framerate','20','-i',path.join(raw,folder,'%03d.png')])];
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...inputs,'-filter_complex',
   '[0:v]pad=390:844:0:0:color=0x302c2a[a];[1:v]pad=320:844:0:0:color=0x302c2a[b];[2:v]pad=390:844:0:0:color=0x302c2a[c];[3:v]pad=320:844:0:0:color=0x302c2a[d];[a][b][c][d]hstack=inputs=4[v]',
   '-map','[v]','-c:v','libx264','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',path.join(out,'packing-route-p5-synced.mp4')]);
 }
}
}finally{await browser.close();}
