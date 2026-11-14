import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createBridge} from '../../demo/phase-one/bridge.js';
import {getBridgeLevel} from '../../demo/phase-one/bridge-levels.js';
import {project} from '../../demo/bridge-workshop/gestures.js';

const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_CORE??'playwright');
const base=process.env.BRIDGE_URL??'http://127.0.0.1:8781/spikes/wechat-bridge/browser-harness.html',output=process.env.BRIDGE_SCREEN_DIR??'/tmp/bridge-workshop-runtime';
const onlyWidth=Number(process.env.BRIDGE_WIDTH??0)||null,SAVE='packabunchas.wechat.bridge-preview.v1',results=[],errors=[];
const commit=execSync('git rev-parse HEAD',{encoding:'utf8'}).trim(),dirty=!!execSync('git status --porcelain',{encoding:'utf8'}).trim();
const buildManifestSha256=createHash('sha256').update(await fs.readFile(new URL('./preview/build-manifest.json',import.meta.url))).digest('hex');
await fs.mkdir(path.join(output,'states'),{recursive:true});await fs.mkdir(path.join(output,'comparisons'),{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
function saved(id,actions){const game=createBridge(getBridgeLevel(id));let session=game.createSession();for(const action of actions)session=game.applyAction(session,action).session;return game.encode(session);}
const twoOfThree=()=>saved('bridge:04',[{type:'place',id:'A',x:1,y:1,z:0},{type:'place',id:'C',x:0,y:0,z:0}]);

async function scenario(name,{width,height,safeBottom,level='bridge:04',seed=null},run){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 const prefix=`browser-bridge:${name}:`;
 if(seed)await context.addInitScript(({prefix,key,value})=>localStorage.setItem(prefix+key,value),{prefix,key:`${SAVE}.${level}`,value:seed});
 const page=await context.newPage();page.on('pageerror',error=>errors.push(`${name}: ${error.message}`));page.on('console',message=>{if(message.type()==='error')errors.push(`${name}: ${message.text()}`);});
 const url=new URL(base);url.searchParams.set('test',name);url.searchParams.set('safe',String(safeBottom));url.searchParams.set('level',level);await page.goto(url.href);await page.waitForFunction(()=>window.render_game_to_text);await page.evaluate(()=>document.fonts.ready);await page.waitForFunction(()=>window.__bridgeImagesPending()===0);
 const cdp=await context.newCDPSession(page),state=()=>page.evaluate(()=>JSON.parse(render_game_to_text())),actions=[];
 const screen=async p=>page.evaluate(p=>{const f=wechatViewport();return {x:f.x+p.x*f.scale,y:f.y+p.y*f.scale};},p),center=r=>({x:r.x+r.w/2,y:r.y+r.h/2});
 const hit=async id=>{const found=(await state()).painted.hits.findLast(hit=>hit.id===id);assert.ok(found,`${name}: missing ${id}`);return found;};
 async function tapAt(p){actions.push(`tapAt (${p.x.toFixed(2)},${p.y.toFixed(2)})`);const q=await screen(p);await page.touchscreen.tap(q.x,q.y);await page.waitForTimeout(35);}
 async function tap(id){actions.push(`tap ${id}`);await tapAt(center(await hit(id)));}
 async function face(id,axis=null,location='tray'){const found=(await state()).painted.surfaces.findLast(face=>face.id===id&&(!axis||face.axis===axis)&&face.location===location);assert.ok(found,`${name}: missing face ${id}/${axis}/${location}`);return center(found.points[0]?{x:Math.min(...found.points.map(p=>p.x)),y:Math.min(...found.points.map(p=>p.y)),w:Math.max(...found.points.map(p=>p.x))-Math.min(...found.points.map(p=>p.x)),h:Math.max(...found.points.map(p=>p.y))-Math.min(...found.points.map(p=>p.y))}:found);}
 async function begin(id,{placed=false,axis=null}={}){const p=await face(id,axis,placed?'world':'tray'),q=await screen(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...q}]});await page.waitForTimeout(35);assert.equal((await state()).ui.drag?.id,id,`${name}: begin ${id}`);}
 async function target(x,y,z){const s=await state(),drag=s.ui.drag,g=s.painted.layout.grid,p=project([x+drag.grab[0],y+drag.grab[1],z+drag.grab[2]],g,s.ui.view);return screen(p);}
 async function moveTo(p){const from=(await state()).ui.drag?.last??null,to=await p;if(from){const a=await screen(from);for(let index=1;index<=6;index++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:a.x+(to.x-a.x)*index/6,y:a.y+(to.y-a.y)*index/6}]});}else await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,...to}]});await page.waitForTimeout(35);}
 async function drop(id,x,y,z,{placed=false,captureBefore=null,cancel=false,through=false}={}){actions.push(`drag ${id} to (${x},${y},${z})${cancel?' then touchCancel':''}`);await begin(id,{placed});if(through){await capture('b04-held-tray');const feedback=(await state()).painted.layout.feedback;await moveTo({x:feedback.x+feedback.w/2,y:feedback.y+feedback.h/2});await capture('b04-held-feedback');}const p=await target(x,y,z);await moveTo(p);const preview=(await state()).ui.candidate;if(captureBefore)await capture(captureBefore);await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});await page.waitForTimeout(35);return preview;}
 async function place(id,x,y,z,options={}){const preview=await drop(id,x,y,z,options);assert.equal(preview?.valid,true,`${name}: legal ${id} ${x},${y},${z}`);}
 async function observe(index){actions.push(`observe ${['overall','upper','lower'][index]}`);const s=await state(),o=s.painted.layout.observe;await tapAt({x:o.stops[index],y:o.track.y});assert.equal((await state()).ui.cut,index);}
 async function rotateView(target){
  actions.push(`orbit to ${target}`);let current=(await state()).ui.view,guard=0;
  while(current!==target&&guard++<4){const board=(await state()).painted.layout.board,from={x:board.x+20,y:board.y+90},a=await screen(from),z=await screen({x:from.x+180,y:from.y});await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...a}]});for(let index=1;index<=5;index++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:a.x+(z.x-a.x)*index/5,y:a.y+(z.y-a.y)*index/5}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(35);current=(await state()).ui.view;}
  assert.equal(current,target,`${name}: camera ${target}`);
 }
 async function swipeGuide(){actions.push('swipe guide left');const r=await hit('guide-swipe'),from=center(r),a=await screen(from),z=await screen({x:from.x-70,y:from.y});await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...a}]});for(let index=1;index<=5;index++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:a.x+(z.x-a.x)*index/5,y:a.y+(z.y-a.y)*index/5}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(35);}
 async function capture(id){
  await page.evaluate(()=>document.fonts.ready);await page.waitForFunction(()=>window.__bridgeImagesPending()===0);await page.waitForTimeout(40);
  const snapshot=await state();assert.deepEqual(snapshot.painted.textIssues,[],`${name}/${id}: text issues`);
  for(const button of snapshot.painted.layout.tools.buttons){assert.ok(button.touch.x<=button.face.x&&button.touch.y<=button.face.y&&button.touch.x+button.touch.w>=button.face.x+button.face.w&&button.touch.y+button.touch.h>=button.face.y+button.face.h,`${name}/${id}: tool face uncovered`);assert.ok(button.touch.y+button.touch.h<=height-safeBottom,`${name}/${id}: safe line`);}
  const file=`${id}-${width}x${height}.png`,target=path.join(output,file);await page.screenshot({path:target});
  const metadata={scene:id,width,height,pixelRatio:snapshot.frame.ratio,safeBottom:snapshot.frame.safeBottom,capsuleCenter:snapshot.frame.capsuleCenter,capsuleLeft:snapshot.frame.capsuleLeft,commit,dirty,buildManifestSha256,entry:url.href,level:snapshot.currentGame.id,count:Object.keys(snapshot.session.state.poses).length,moves:snapshot.session.moves,report:snapshot.session.state.report,ui:{cut:snapshot.ui.cut,view:snapshot.ui.view,layer:snapshot.ui.layer,panel:snapshot.ui.panel,guidePage:snapshot.ui.guidePage,hint:snapshot.ui.hint,drag:snapshot.ui.drag?{id:snapshot.ui.drag.id}:null,candidate:snapshot.ui.candidate},seeded:!!seed,reproduction:[...actions]};
  await fs.writeFile(path.join(output,'states',file.replace(/\.png$/,'.json')),JSON.stringify({metadata,snapshot},null,2));results.push({file,width,height,safeBottom,...metadata});console.log(file);
 }
 async function reload(){actions.push('cold reload');await page.reload();await page.waitForFunction(()=>window.render_game_to_text);await page.evaluate(()=>document.fonts.ready);await page.waitForFunction(()=>window.__bridgeImagesPending()===0);}
 async function advanceTrial(ms){actions.push(`advance trial ${ms}ms`);await page.evaluate(ms=>window.__bridgePreview.advanceTime(ms),ms);await page.waitForTimeout(35);}
 async function finishTrial(){await advanceTrial(2000);}
 async function waitNatural(ms){actions.push(`natural playback ${ms}ms`);await page.waitForTimeout(ms);}
 try{await run({page,state,tap,tapAt,face,begin,drop,place,observe,rotateView,swipeGuide,capture,reload,advanceTrial,finishTrial,waitNatural});}finally{await context.close();}
}

try{
 for(const [width,height,safeBottom]of [[320,568,34],[390,844,0]]){
  if(onlyWidth&&width!==onlyWidth)continue;
  await scenario(`b04-${width}`,{width,height,safeBottom},async h=>{
   await h.capture('b04-00-opening');await h.tap('layer-up');await h.capture('layer-up-selected');await h.tap('layer-down');await h.capture('layer-down-selected');await h.place('A',1,1,0);await h.place('C',0,0,0);
   await h.observe(1);await h.capture('b04-01-upper');await h.observe(2);await h.capture('b04-02-lower');await h.observe(0);
   const invalid=await h.drop('B',0,1,0,{through:true,captureBefore:'b04-03-invalid'});assert.equal(invalid?.valid,false);await h.capture('b04-04-return');
   await h.tap('trial');await h.advanceTrial(450);await h.capture('b04-trial-upper-2of3');await h.advanceTrial(650);await h.capture('b04-trial-lower-2of3');await h.finishTrial();await h.capture('b04-05-two-routes');await h.place('A',1,0,0,{placed:true});
   const legal=await h.drop('B',0,1,0,{captureBefore:'b04-06-legal'});assert.equal(legal?.valid,true);await h.capture('b04-07-ready');
   await h.tap('trial');await h.advanceTrial(450);await h.capture('b04-trial-upper-3of3');await h.advanceTrial(650);await h.capture('b04-trial-lower-3of3');await h.finishTrial();await h.capture('b04-08-receipt');
  });
  for(const [cutName,cutIndex]of [['overall',0],['upper',1],['lower',2]])await scenario(`trial-${cutName}-${width}`,{width,height,safeBottom},async h=>{
   await h.place('A',1,1,0);await h.place('C',0,0,0);await h.observe(cutIndex);
   await h.tap('trial');await h.waitNatural(450);await h.capture(`trial-${cutName}-upper-2of3`);await h.waitNatural(650);await h.capture(`trial-${cutName}-lower-2of3`);await h.waitNatural(900);await h.capture(`trial-${cutName}-result-2of3`);
   await h.place('A',1,0,0,{placed:true});await h.place('B',0,1,0);await h.tap('trial');await h.waitNatural(450);await h.capture(`trial-${cutName}-upper-3of3`);await h.waitNatural(650);await h.capture(`trial-${cutName}-lower-3of3`);await h.waitNatural(900);await h.capture(`trial-${cutName}-receipt-3of3`);
  });
  await scenario(`angles-${width}`,{width,height,safeBottom},async h=>{
   await h.place('A',1,1,0);await h.place('C',0,0,0);
   for(const angle of [0,90,180,270]){await h.rotateView(angle);const preview=await h.drop('B',0,1,0,{captureBefore:`b04-invalid-${angle}deg`,cancel:true});assert.equal(preview?.valid,false);assert.equal(Object.keys((await h.state()).session.state.poses).length,2);assert.equal((await h.state()).session.history.length,2);}
   await h.place('A',1,0,0,{placed:true});await h.place('B',0,1,0);assert.equal(Object.keys((await h.state()).session.state.poses).length,3);
  });
  await scenario(`b01-read-${width}`,{width,height,safeBottom,level:'bridge:01'},async h=>{
   await h.capture('b01-01-read');await h.drop('B',2,1,0,{captureBefore:'b01-02-place'});
  });
  await scenario(`b01-straighten-${width}`,{width,height,safeBottom,level:'bridge:01'},async h=>{
   const face=await h.face('B','X');await h.tapAt({x:face.x,y:face.y});await h.capture('b01-03-straighten');
  });
  await scenario(`b01-run-${width}`,{width,height,safeBottom,level:'bridge:01'},async h=>{
   await h.place('B',1,0,0);await h.tap('trial');await h.finishTrial();await h.observe(2);await h.capture('b01-04-blocked');
   await h.tap('undo');await h.observe(0);await h.place('B',2,1,0);await h.capture('b01-05-ready');await h.tap('trial');await h.finishTrial();await h.capture('b01-06-passed');
  });
  await scenario(`hints-${width}`,{width,height,safeBottom,level:'bridge:01'},async h=>{
   await h.tap('hint');await h.capture('b01-hint-01-observe');await h.tap('hint-more');await h.capture('b01-hint-02-relation');await h.tap('hint-more');await h.capture('b01-hint-03-step');
  });
  await scenario(`b04-hints-${width}`,{width,height,safeBottom},async h=>{
   await h.tap('hint');await h.tap('hint-more');await h.tap('hint-more');await h.capture('b04-hint-03-step');
  });
  await scenario(`b04-straighten-${width}`,{width,height,safeBottom},async h=>{
   const face=await h.face('B','X');await h.tapAt({x:face.x,y:face.y});await h.capture('b04-straighten');
  });
  await scenario(`session-${width}`,{width,height,safeBottom},async h=>{
   await h.place('A',1,1,0);await h.place('C',0,0,0);
   await h.tap('menu');await h.capture('session-01-menu');await h.tap('rules');await h.capture('session-02-guide-look');await h.swipeGuide();await h.capture('session-03-guide-place');await h.swipeGuide();await h.capture('session-04-guide-trial');
   await h.tap('guide-close');await h.tap('menu');await h.tap('reset');await h.capture('session-05-replay');await h.tap('undo');await h.capture('session-06-undo');await h.reload();await h.capture('session-07-resume');
  });
 }
 await fs.writeFile(path.join(output,'verification.json'),JSON.stringify({commit,dirty,base,results,errors},null,2));assert.deepEqual(errors,[],'browser errors');console.log(`Captured ${results.length} frames to ${output}`);
}finally{await browser.close();}
