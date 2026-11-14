import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createBridge} from '../../demo/phase-one/bridge.js';
import {getBridgeLevel} from '../../demo/phase-one/bridge-levels.js';
import {project} from '../../demo/bridge-workshop/gestures.js';
const require=createRequire(import.meta.url),{chromium}=require(process.env.PLAYWRIGHT_CORE??'playwright');
const base=process.env.BRIDGE_URL??'http://127.0.0.1:8781/spikes/wechat-bridge/browser-harness.html',output=process.env.BRIDGE_SCREEN_DIR??'/tmp/bridge-workshop-runtime',SAVE='packabunchas.wechat.bridge-preview.v1',reports=[];
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
function seed(){const game=createBridge(getBridgeLevel('bridge:04'));let session=game.createSession();for(const action of [{type:'place',id:'A',x:1,y:1,z:0},{type:'place',id:'C',x:0,y:0,z:0}])session=game.applyAction(session,action).session;return game.encode(session);}
async function open(name,width,height,safeBottom,level='bridge:04',saved=null){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true}),prefix=`browser-bridge:${name}:`;
 if(saved)await context.addInitScript(({prefix,key,value})=>localStorage.setItem(prefix+key,value),{prefix,key:`${SAVE}.${level}`,value:saved});
 const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
 const url=new URL(base);url.searchParams.set('test',name);url.searchParams.set('safe',String(safeBottom));url.searchParams.set('level',level);await page.goto(url.href);await page.waitForFunction(()=>window.render_game_to_text);await page.waitForFunction(()=>window.__bridgeImagesPending()===0);
 const cdp=await context.newCDPSession(page),state=()=>page.evaluate(()=>JSON.parse(render_game_to_text())),screen=p=>page.evaluate(p=>{const f=wechatViewport();return {x:f.x+p.x*f.scale,y:f.y+p.y*f.scale};},p),center=r=>({x:r.x+r.w/2,y:r.y+r.h/2});
 const hit=async id=>{const value=(await state()).painted.hits.findLast(hit=>hit.id===id);assert.ok(value,`missing ${id}`);return value;};
 async function tapAt(p){const q=await screen(p);await page.touchscreen.tap(q.x,q.y);await page.waitForTimeout(30);}
 async function tap(id){await tapAt(center(await hit(id)));}
 async function face(id,axis=null){const value=(await state()).painted.surfaces.findLast(face=>face.id===id&&face.location==='tray'&&(!axis||face.axis===axis));assert.ok(value,`missing face ${id}/${axis}`);return center({x:Math.min(...value.points.map(p=>p.x)),y:Math.min(...value.points.map(p=>p.y)),w:Math.max(...value.points.map(p=>p.x))-Math.min(...value.points.map(p=>p.x)),h:Math.max(...value.points.map(p=>p.y))-Math.min(...value.points.map(p=>p.y))});}
 async function begin(id){const p=await face(id),q=await screen(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...q}]});await page.waitForTimeout(30);assert.equal((await state()).ui.drag.id,id);}
 async function drop(id,x,y,z,cancel=false){await begin(id);const s=await state(),drag=s.ui.drag,p=project([x+drag.grab[0],y+drag.grab[1],z+drag.grab[2]],s.painted.layout.grid,s.ui.view),q=await screen(p);for(let index=1;index<=5;index++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:q.x,y:q.y}]});await page.waitForTimeout(30);const preview=(await state()).ui.candidate;await cdp.send('Input.dispatchTouchEvent',{type:cancel?'touchCancel':'touchEnd',touchPoints:[]});await page.waitForTimeout(30);return preview;}
 let blankStart=null;async function dragBlank(dx,release=true){const s=await state(),board=s.painted.layout.board,p={x:board.x+board.w-8,y:board.y+90};if(!blankStart){blankStart=await screen(p);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...blankStart}]});}const end=await screen({x:p.x+dx,y:p.y});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,...end}]});if(release){await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});blankStart=null;}await page.waitForTimeout(30);}
 return {context,page,cdp,state,screen,hit,tapAt,tap,face,begin,drop,dragBlank,finishTrial:async()=>page.evaluate(()=>window.__bridgePreview.advanceTime(2000)),errors};
}
try{
 for(const [width,height,safeBottom]of [[320,568,34],[390,844,0]]){
  const h=await open(`touch-b04-${width}`,width,height,safeBottom);await h.drop('A',1,1,0);await h.drop('C',0,0,0);
  const before=await h.state(),preview=await h.drop('B',0,1,0,true);assert.equal(preview.valid,false);assert.equal((await h.state()).session.history.length,before.session.history.length);assert.equal((await h.state()).session.state.poses.B,undefined);assert.equal((await h.state()).ui.drag,null);
  await h.tap('trial');assert.ok((await h.state()).ui.trial);await h.tapAt(await h.face('B'));assert.equal((await h.state()).ui.drag,null);await h.dragBlank(200,false);assert.equal((await h.state()).ui.view,0);await h.finishTrial();await h.dragBlank(200,true);assert.equal((await h.state()).ui.view,0);await h.dragBlank(200,true);assert.equal((await h.state()).ui.view,90);assert.equal((await h.state()).session.history.length,before.session.history.length);
  const observe=await h.state(),stops=observe.painted.layout.observe.stops,track=observe.painted.layout.observe.track;await h.tapAt({x:stops[2],y:track.y});assert.equal((await h.state()).ui.cut,2);assert.equal((await h.state()).ui.layer,0);
  const layer=await h.hit('layer-up');await h.tapAt({x:layer.x+2,y:layer.y+2});assert.equal((await h.state()).ui.layer,1);assert.equal((await h.state()).ui.cut,2);
  const buttons=(await h.state()).painted.layout.tools.buttons,gap={x:(buttons[0].touch.x+buttons[0].touch.w+buttons[1].touch.x)/2,y:buttons[0].touch.y+10},session=(await h.state()).session;await h.tapAt(gap);assert.deepEqual((await h.state()).session,session);
  await h.tapAt(await h.face('B','X'));assert.ok((await h.state()).painted.hits.some(hit=>hit.id==='straighten'));await h.tap('straighten');assert.equal((await h.state()).session.state.turns.B,0);await h.tap('undo');assert.notEqual((await h.state()).session.state.turns.B,0);
  assert.deepEqual(h.errors,[]);reports.push({width,scene:'B04 cancel/trial/edges/gaps',passed:true});await h.context.close();
  const b=await open(`touch-b01-${width}`,width,height,safeBottom,'bridge:01');
  const face=await b.face('B','X');await b.tapAt(face);assert.notEqual((await b.state()).session.state.turns.B,0);
  const straighten=await b.hit('straighten');await b.tapAt(width===390?{x:182,y:705}:{x:straighten.x+2,y:straighten.y+2});assert.equal((await b.state()).session.state.turns.B,0);
  const hint=await b.hit('hint');await b.tapAt({x:hint.x+2,y:hint.y+2});assert.equal((await b.state()).ui.hint.level,'observe');
  const close=await b.hit('hint-close');await b.tapAt({x:close.x+close.w-2,y:close.y+close.h-2});assert.equal((await b.state()).ui.hint,null);
  const legal=await b.drop('B',2,1,0);assert.equal(legal.valid,true);assert.equal((await b.state()).session.state.poses.B.x,2);
  await b.tap('menu');const rules=await b.hit('rules');await b.tapAt({x:rules.x+2,y:rules.y+2});assert.equal((await b.state()).ui.panel,'guide');const guideClose=await b.hit('guide-close');await b.tapAt({x:guideClose.x+2,y:guideClose.y+2});assert.equal((await b.state()).ui.panel,null);
  await b.page.reload();await b.page.waitForFunction(()=>window.render_game_to_text);assert.equal(Object.keys((await b.state()).session.state.poses).length,2);assert.equal((await b.state()).ui.drag,null);assert.equal((await b.state()).ui.panel,null);
  assert.deepEqual(b.errors,[]);reports.push({width,scene:'B01 face/straighten/hint/guide/cold resume',passed:true});await b.context.close();
  const pair=await open(`touch-pair-${width}`,width,height,safeBottom,'bridge:01'),p=await pair.face('B'),a=await pair.screen(p),second={x:a.x+60,y:a.y};
  await pair.cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...a}]});await pair.cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...a},{id:2,...second}]});
  await pair.cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:a.x+35,y:a.y},{id:2,x:second.x+35,y:second.y}]});await pair.page.waitForTimeout(50);
  assert.notEqual((await pair.state()).session.state.turns.B,0,'two-finger quarter turn commits');assert.equal((await pair.state()).session.history.length,1);
  await pair.cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});assert.equal((await pair.state()).ui.drag,null);assert.deepEqual(pair.errors,[]);reports.push({width,scene:'two-finger turn and cancel cleanup',passed:true});await pair.context.close();
 }
 await fs.mkdir(output,{recursive:true});await fs.writeFile(path.join(output,'touch-regression.json'),JSON.stringify(reports,null,2));console.log(JSON.stringify(reports,null,2));
}finally{await browser.close();}
