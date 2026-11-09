import {runtimeCaptureDirectory} from './runtime-capture-output.mjs';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import {createHash} from 'node:crypto';
import * as B from '../fusion-lab/bridge.js';import {project,contains} from '../bridge-workshop/gestures.js';
const out=fileURLToPath(await runtimeCaptureDirectory('bridge-workshop')),base=process.env.GAME_URL||'http://127.0.0.1:8777',url=base+'/demo/bridge-workshop/?test=1';
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch({headless:true}),errors=[],frames=[];
try{for(const width of [390,320]){
 const context=await browser.newContext({viewport:{width,height:width===320?568:844},deviceScaleFactor:2,hasTouch:true}),page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});const cdp=await context.newCDPSession(page);
 await page.goto(url);await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).regions.length);
 await page.evaluate(()=>{window.events=[];for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])document.querySelector('canvas').addEventListener(type,e=>{events.push({type,id:e.pointerId,x:e.clientX,y:e.clientY});if(events.length>20)events.shift();});});
 const get=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));let fingers=[];
 async function dispatch(type,ps){fingers=ps;await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:ps.map(p=>({...p,radiusX:3,radiusY:3}))});await page.waitForTimeout(35);}
 async function tap(id){const q=await get(),r=q.regions.find(r=>r.id===id);assert(r,`missing ${id}`);await page.touchscreen.tap(r.x+r.w/2,r.y+r.h/2);await page.waitForTimeout(35);}
 async function shot(name){const q=await get();assert.deepEqual(q.textIssues,[],`${width} text ${name}`);const file=`${width}-${name}.png`;await page.locator('canvas').screenshot({path:out+file});frames.push({file,width,height:width===320?568:844,sha256:createHash('sha256').update(await fs.readFile(out+file)).digest('hex')});}
 async function start(id){const q=await get(),r=q.regions.find(r=>r.id==='piece-'+id);assert(r);await dispatch('touchStart',[{id:1,x:r.x+r.w/2,y:r.y+r.h/2}]);assert.equal((await get()).drag.id,id,'first press immediately grabs');}
 async function move(p){await dispatch('touchMove',[{id:1,...p}]);}
 async function rotate(axis){await move({x:100,y:250});const a={id:1,x:100,y:250},b={id:2,x:160,y:250};await dispatch('touchStart',[a,b]);const before=(await get()).undo;
  if(axis==='X')await dispatch('touchMove',[{...a,y:190},{...b,y:190}]);
  if(axis==='Y')await dispatch('touchMove',[{...a,x:160},{...b,x:220}]);
  if(axis==='Z')await dispatch('touchMove',[{...a,x:130,y:220},{...b,x:130,y:280}]);
  assert.equal((await get()).undo,before+1,`two-finger ${axis} creates one immediate undo entry: `+JSON.stringify({state:(await get()).state,drag:(await get()).drag,gesture:(await get()).gesture,events:await page.evaluate(()=>window.events)}));
  const primary=fingers[0],secondary=fingers[1];await dispatch('touchEnd',[secondary]);fingers=[primary];
 }
 function atPose(q,p){return project([p.x+q.gesture.grab[0],p.y+q.gesture.grab[1],p.z+q.gesture.grab[2]],q.grid,q.camera.view);}
 async function drop(p){const q=await get(),at=atPose(q,p);await move(at);assert.equal((await get()).candidate.valid,true,JSON.stringify(p));await dispatch('touchEnd',[]);assert.equal((await get()).drag,null);}
 async function slider(value){const q=await get(),r=q.regions.find(r=>r.id==='cut');await dispatch('touchStart',[{id:3,x:r.x+22,y:r.y+22+value*50}]);await dispatch('touchEnd',[]);await page.evaluate(()=>advanceTime(500));}
 let q=await get();assert.deepEqual(q.state,B.create());assert(!q.regions.some(r=>/rotate|axes|confirm|select-|mode-|orbit/.test(r.id)),'the old button-driven controls stay gone');assert.equal(q.regions.filter(r=>r.id==='hint').length,1,'one hint affordance, not a control panel');await shot('initial');
 // Tap a visible top face turns the body itself, never selects it.
 const face=[...q.surfaces].reverse().find(f=>f.location==='drawer'&&f.id==='A'&&f.axis==='Z');const center={x:face.points.reduce((n,p)=>n+p.x,0)/4,y:face.points.reduce((n,p)=>n+p.y,0)/4};
 await page.touchscreen.tap(center.x,center.y);q=await get();assert.equal(q.drag,null);assert.equal(q.undo,1);await tap('undo');assert.deepEqual((await get()).state,B.create());
 await start('A');await shot('pickup');assert.equal((await get()).inspection.count,0);
 // All three axes work during the same hold; inverse via three more turns.
 await rotate('Z');await rotate('Z');await rotate('Z');await rotate('Z');assert.equal((await get()).state.turns.A,0);
 for(let i=0;i<3;i++)await rotate('X');await shot('held-rotation');
 q=await get();let target=atPose(q,{x:0,y:0,z:0});await move(target);assert((await get()).candidate.valid);assert.equal((await get()).inspection.count,0);await shot('legal-ghost');
 await dispatch('touchEnd',[]);assert.equal((await get()).inspection.count,1);assert((await get()).collapsed);await shot('placed');
 // Re-grab the visible top surface and return to the same spot, not the floor anchor.
 q=await get();const top=[...q.surfaces].reverse().find(f=>f.id==='A'&&f.location==='world'&&f.axis==='Z'),grip={id:1,x:top.points.reduce((n,p)=>n+p.x,0)/4,y:top.points.reduce((n,p)=>n+p.y,0)/4};await dispatch('touchStart',[grip]);await move({x:grip.x+12,y:grip.y});await move(grip);assert.deepEqual((await get()).candidate.cell,q.state.poses.A);assert((await get()).candidate.valid);await shot('regrab');await dispatch('touchEnd',[]);assert.deepEqual((await get()).state,q.state);assert.equal((await get()).undo,q.undo);

 // Same original pointer press, roll B three times, release to place.
 await start('B');q=await get();await move(atPose(q,{x:0,y:0,z:0}));assert.equal((await get()).candidate.valid,false);await shot('overlap');for(let i=0;i<3;i++)await rotate('Y');await drop({x:1,y:0,z:0});
 await slider(1);await shot('upper-cut');await tap('place-up');await start('C');for(let i=0;i<3;i++)await rotate('X');
 q=await get();const before=q.state;target=project([.5,.5,0],q.grid,q.camera.view); // Deliberately outside valid upper footprint, not an automatic correction.
 await move({x:q.stage.x+8,y:q.stage.y+15});assert.equal((await get()).candidate.valid,false);await shot('illegal-ghost');await dispatch('touchEnd',[]);assert((await get()).bounce);assert.deepEqual((await get()).state,before);await shot('bounce');await page.evaluate(()=>advanceTime(300));assert.equal((await get()).bounce,null);
 await tap('place-up');await start('C');await drop({x:0,y:0,z:1});await tap('trial');await page.evaluate(()=>advanceTime(2000));assert((await get()).complete);await shot('complete-upper');await slider(2);await shot('complete-lower');await slider(0);await shot('complete-overall');
 q=await get();const moves=q.undo,poses=q.state.poses;await tap('trial');assert.equal((await get()).undo,moves);await tap('exit');assert.equal((await get()).screen,'route');await shot('route');await tap('enter');await page.reload();await page.waitForFunction(()=>JSON.parse(render_game_to_text()).regions.length);assert((await get()).complete);assert.deepEqual((await get()).state.poses,poses);
 // Camera observes only: it turns the board freely and never touches the pieces.
 q=await get();for(let i=0;i<4;i++){const p={id:4,x:q.stage.x+25,y:q.stage.y+30};await dispatch('touchStart',[p]);await dispatch('touchMove',[{...p,x:p.x+55}]);await dispatch('touchEnd',[]);}assert.deepEqual((await get()).state.poses,q.state.poses,'the camera never moves a piece');assert.equal((await get()).undo,q.undo,'the camera is observation, not a move');assert.notEqual((await get()).state.view,q.state.view,'the camera really turned');
 // Grab placed material, drag outside; restore exact pose, no lost piece.
 q=await get();const world=[...q.surfaces].reverse().find(f=>f.location==='world'&&f.id==='C'),p={id:1,x:world.points.reduce((a,p)=>a+p.x,0)/4,y:world.points.reduce((a,p)=>a+p.y,0)/4};await dispatch('touchStart',[p]);assert.equal((await get()).drag.id,'C');await move({x:4,y:5});await dispatch('touchEnd',[]);assert.deepEqual((await get()).state,q.state);await page.evaluate(()=>advanceTime(300));
 // Touch cancellation also restores the origin without accidentally rotating.
 await dispatch('touchStart',[p]);await move({x:20,y:20});await dispatch('touchCancel',[]);assert.deepEqual((await get()).state,q.state);await page.evaluate(()=>advanceTime(300));
 await tap('reset');await shot('reset');await tap('close');assert((await get()).complete);
 await page.evaluate(()=>{window.oldSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};});await tap('exit');assert.equal((await get()).screen,'play');assert.match((await get()).saveError,/保存失败/);await page.evaluate(()=>Storage.prototype.setItem=window.oldSetItem);await tap('exit');await tap('enter');
 await tap('reset');await tap('reset-yes');assert.deepEqual((await get()).state,B.create());
 // Corrupt saves are never overwritten by routine exit or gestures.
 await page.goto(base+'/demo/tools/bridge-workshop-preview/index.html');await page.evaluate(()=>localStorage.setItem('star-bridge-workshop-test','{bad'));await page.goto(url);await page.waitForFunction(()=>JSON.parse(render_game_to_text()).regions.length);await tap('exit');assert.equal((await get()).screen,'route','a corrupt save no longer traps the player: exit proceeds without writing');assert.equal(await page.evaluate(()=>localStorage.getItem('star-bridge-workshop-test')),'{bad');await tap('enter');await tap('reset');await tap('reset-yes');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await context.close();
 }
 for(const [width,height]of [[390,780],[430,932],[320,500]]){const page=await browser.newPage({viewport:{width,height}});await page.goto(url);await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).regions.length);const q=await page.evaluate(()=>JSON.parse(render_game_to_text()));for(const r of q.regions){assert(r.w>=44&&r.h>=44,r.id+' hit size');assert(r.x>=0&&r.y>=0&&r.x+r.w<=width&&r.y+r.h<=height,r.id+' bounds');}assert.deepEqual(q.textIssues,[]);if(height===500){const file='320-compact.png';await page.locator('canvas').screenshot({path:out+file});frames.push({file,width,height,sha256:createHash('sha256').update(await fs.readFile(out+file)).digest('hex')});}await page.close();}
 assert.deepEqual(errors,[]);await fs.writeFile(out+'manifest.json',JSON.stringify({classification:'Actual current gesture-based bridge Canvas screenshots; isolated test storage',entry:'demo/bridge-workshop/',validation:'Rule/history/gesture regression checks; bounded undo and completed hints; anchored continuous rotation and stationary board; CDP real two-finger X/Y/Z rotations, single-hold placement, exact rule completion, invalid bounce, cancel, camera, slider, undo, save/reload, reset, corrupt/quota protection',limits:['No physical iPhone/WeChat validation','No physical-device frame-time, memory or battery measurement'],frames},null,2));console.log('PASS gesture browser: 390/320 touch, all three axes, one-hold placement, live collision/bounce, success, slider/camera, save/reload, cancellation and reset.');
}finally{await browser.close();}
