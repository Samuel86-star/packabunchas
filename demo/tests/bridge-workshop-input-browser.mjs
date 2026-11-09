import {chromium} from 'playwright';import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
try{const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto((process.env.GAME_URL||'http://127.0.0.1:8777')+'/demo/bridge-workshop/?test=1');await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).regions.length);
 const get=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 // The camera sweeps instead of snapping, and it never moves a piece.
 const camBefore=(await get()).state.poses;
 await page.mouse.move(120,250);await page.mouse.down();
 const sweep=[];for(let i=1;i<=9;i++){await page.mouse.move(120+i*10,250);sweep.push((await get()).camera.view);}
 await page.mouse.up();await page.waitForTimeout(80);
 assert(new Set(sweep.map(v=>v.toFixed(1))).size>3,'the camera must sweep through intermediate angles, not snap');
 const turned=(await get()).camera.view;
 assert(turned>20&&turned<70,'a short drag turns the board by hand, not by a fixed step');
 await page.mouse.move(120,250);await page.mouse.down();await page.mouse.move(120+400,250);await page.mouse.up();await page.waitForTimeout(80);
 assert(Math.abs((await get()).camera.view-turned)>120,'the azimuth is free: a long drag turns well past a quarter turn');
 assert.deepEqual((await get()).state.poses,camBefore,'the camera never moves a piece');
 assert.equal((await get()).undo,0,'the camera is observation, not a move');
 // The shelf is completely static: its layout AND the pieces drawn in it keep the
 // same shape however the camera turns.
 const shelfLayout=()=>page.evaluate(()=>JSON.parse(render_game_to_text()).regions.filter(r=>r.id.startsWith('piece-')).map(r=>[r.x,r.y,r.w,r.h]));
 const shelfArt=()=>page.evaluate(()=>{const q=JSON.parse(render_game_to_text());const f=q.surfaces.filter(s=>s.location==='drawer');const xs=f.flatMap(s=>s.points.map(p=>p.x)),ys=f.flatMap(s=>s.points.map(p=>p.y));return [Math.round(Math.max(...xs)-Math.min(...xs)),Math.round(Math.max(...ys)-Math.min(...ys))];});
 const shelfBefore=await shelfLayout(),artBefore=await shelfArt();
 await page.mouse.move(120,250);await page.mouse.down();await page.mouse.move(280,250);await page.mouse.up();await page.waitForTimeout(80);
 assert.deepEqual(await shelfLayout(),shelfBefore,'the piece area below must not move when the build area turns');
 assert.deepEqual(await shelfArt(),artBefore,'the pieces on the shelf keep their shape when the build area turns');
 assert((await get()).camera.view!==turned,'the build area turned on its own');
 const elevBefore=(await get()).camera.elev;
 await page.mouse.move(120,250);await page.mouse.down();
 const tilt=[];for(let i=1;i<=9;i++){await page.mouse.move(120,250-i*8);tilt.push((await get()).camera.elev);}
 await page.mouse.up();await page.waitForTimeout(80);
 assert(new Set(tilt.map(v=>v.toFixed(3))).size>3,'the elevation must sweep too');
 assert((await get()).camera.elev<elevBefore,'dragging up tilts towards a side-on look');
 assert.deepEqual((await get()).state.poses,camBefore);assert.equal((await get()).undo,0);
let q=await get(),r=q.regions.find(r=>r.id==='piece-A');await page.mouse.move(r.x+r.w/2,r.y+r.h/2);await page.mouse.down();assert.equal((await get()).drag.id,'A');await page.mouse.move(150,300);await page.mouse.wheel(0,120);await page.waitForTimeout(40);assert.equal((await get()).undo,1);await page.keyboard.press('r');assert.equal((await get()).undo,2);await page.mouse.move(5,5);await page.mouse.up();assert.equal((await get()).drag,null);assert.equal((await get()).inspection.count,0);assert.equal((await get()).undo,2);await page.evaluate(()=>advanceTime(300));
 const cdp=await context.newCDPSession(page),send=async(type,ps)=>{await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:ps});await page.waitForTimeout(40);};
 q=await get();r=q.regions.find(r=>r.id==='piece-A');const first={id:1,x:r.x+r.w/2,y:r.y+r.h/2};await send('touchStart',[first]);const sl=q.regions.find(r=>r.id==='cut'),second={id:2,x:sl.x+22,y:sl.y+72};await send('touchStart',[first,second]);assert.equal((await get()).cutTarget,1);assert.equal((await get()).drag.id,'A');await send('touchEnd',[second]);assert.equal((await get()).drag.id,'A','sliding finger release must preserve primary hold');await send('touchCancel',[]);assert.equal((await get()).drag,null);await page.evaluate(()=>advanceTime(300));assert.equal((await get()).cut,1);
 // A genuine browser resize cancels the hold, not a phantom drop or turn.
 q=await get();r=q.regions.find(r=>r.id==='piece-B');await send('touchStart',[{id:3,x:r.x+r.w/2,y:r.y+r.h/2}]);const before=(await get()).state;await page.setViewportSize({width:390,height:780});await page.waitForTimeout(100);assert.equal((await get()).drag,null);assert.deepEqual((await get()).state,before);// The hint points at a real solution, places it, and is one undo step.
 q=await get();const undoBefore=q.undo,hb=q.regions.find(r=>r.id==='hint');assert(hb,'the hint affordance must exist');
 await page.touchscreen.tap(hb.x+hb.w/2,hb.y+hb.h/2);await page.waitForTimeout(150);
 const hinted=await get();
 assert.match(hinted.hint.text,/A/,'the hint names the piece and how it must sit');
 assert.equal(hinted.state.poses.A,undefined,'the first press coaches, it does not place');
 assert.equal(hinted.state.turns.A,11,'the piece is turned so the shape it needs is visible');
 assert(hinted.undo>undoBefore,'the turn is undoable');
 await page.touchscreen.tap(hb.x+hb.w/2,hb.y+hb.h/2);await page.waitForTimeout(150);
 assert.deepEqual((await get()).state.poses.A,{x:0,y:0,z:0},'the second press puts it where the ghost was');
 assert.deepEqual(errors,[]);console.log('PASS input boundaries: mouse wheel/R, rejected release keeps rotation history, secondary-finger layer slide, smooth camera sweep, hint placement, cancellation and resize.');
}finally{await browser.close();}
