import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {newAttempt} from '../core.js';
import {freshSave} from '../storage.js';
const out=new URL('../validation/challenges/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true}),errors=[],results=[];
try{
for(const host of ['web','wechat'])for(const width of [320,390])for(const id of [7,11,17,22,26,29]){
 const height=width===320?568:844,level=LEVELS[id-1],save=freshSave();for(let i=1;i<id;i++)save.cleared[i]=true;save.current=newAttempt(level);save.sound=false;
 const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(({key,save})=>{if(!sessionStorage.seeded){localStorage.setItem(key,JSON.stringify(save));sessionStorage.seeded='1';}},{key:host==='web'?'packabunchas.rescue.stage-a.v1':'packabunchas.rescue.wechat.v1',save});
 await page.goto('http://127.0.0.1:8765/'+(host==='web'?'demo/':'spikes/wechat-minigame/tests/browser-harness.html'));
 await page.waitForFunction(()=>typeof window.render_game_to_text==='function'&&JSON.parse(window.render_game_to_text()).buttons.length>0);
 const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
 const step=async ms=>{await page.evaluate(ms=>window.advanceTime(ms),ms);};
 const at=async p=>{if(host==='wechat'){const v=await page.evaluate(()=>window.wechatViewport());return {x:v.offsetX+p.x*v.scale,y:v.offsetY+p.y*v.scale};}const b=await page.locator('canvas').boundingBox();return {x:b.x+p.x*b.width/390,y:b.y+p.y*b.height/844};};
 async function tap(id){const s=await read(),b=s.buttons.find(b=>b.id===id);assert(b&&!b.disabled,`${host} ${id} unavailable`);const p=await at({x:b.x+b.w/2,y:b.y+b.h/2});await page.mouse.click(p.x,p.y);await page.waitForTimeout(24);}
 async function select(id){const p=(await read()).pieces.find(p=>p.id===id),[x,y]=p.cells[0],pt=await at({x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u});await page.mouse.click(pt.x,pt.y);await page.waitForTimeout(24);}
 async function drag(id,pose){const s=await read(),p=s.pieces.find(p=>p.id===id),[x,y]=p.cells[0],b=s.level.geometry;const from=await at({x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u}),to=await at(pose?{x:b.x+(pose.x+x+.5)*b.u,y:b.y+(pose.y+y+.5)*b.u+(host==='wechat'?Math.min(24,b.u*.25):0)}:{x:p.tray.x+(x+.5)*p.tray.u,y:p.tray.y+(y+.5)*p.tray.u});await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:5});await page.mouse.up();await page.waitForTimeout(24);}
 await tap('home-continue');await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).art.hull==='ready');await step(400);
 assert.equal((await read()).challenge.kind,level.challenge.kind);
 if([7,11].includes(id))await page.screenshot({path:new URL(`${host}-${width}-L${id}-hud.png`,out).pathname});
 if(level.challenge.kind==='time'){
   assert((await read()).challenge.started);const before=(await read()).challenge.remaining;await step(1000);assert((await read()).challenge.remaining<=before-1000);assert.equal((await read()).selected,null);
   await tap('menu');const paused=(await read()).challenge.remaining;await step(60000);assert.equal((await read()).challenge.remaining,paused);await tap('modal-dismiss');
   for(let i=0;i<3;i++)await step(60000);assert.equal((await read()).modal,'challenge-failed');
 }else{
   await select('A');let s=await read();while(s.pieces[0].rotation!==0){await tap('rotate');s=await read();}assert.equal(s.challenge.remaining,level.challenge.limit);
   while(!(await read()).challenge.failed){const s=await read();await drag('A',s.pieces.find(p=>p.id==='A').placed?null:level.solution.A);}
 }
 assert.equal((await read()).modal,'challenge-failed');
 if([7,11].includes(id))await page.screenshot({path:new URL(`${host}-${width}-L${id}-retry.png`,out).pathname});
 await page.reload();await page.waitForFunction(()=>typeof window.render_game_to_text==='function'&&JSON.parse(window.render_game_to_text()).buttons.length>0);await tap('home-continue');assert.equal((await read()).modal,'challenge-failed');await tap('modal-restart');const retry=(await read()).challenge;if(retry.kind==='time'){assert(retry.started);assert(retry.remaining<=retry.limit*1000&&retry.remaining>retry.limit*1000-1000);}else assert.equal(retry.remaining,retry.limit);
 if(id===11&&width===390){await tap('back');await page.screenshot({path:new URL(`${host}-route.png`,out).pathname});await tap('level-11');}
 for(const p of level.pieces){await select(p.id);let piece=(await read()).pieces.find(q=>q.id===p.id);while(piece.rotation!==0){await tap('rotate');piece=(await read()).pieces.find(q=>q.id===p.id);}await drag(p.id,level.solution[p.id]);assert((await read()).pieces.find(q=>q.id===p.id).placed);}
 assert.equal((await read()).mode,'launch');await step(100);assert.equal((await read()).mode,'launch');await step(3000);assert.equal((await read()).level.id,id+1);assert.equal((await read()).mode,'play');
 results.push({host,width,id,failureReloadRetryWin:true});await context.close();
}
assert.deepEqual(errors,[]);
await fs.writeFile(new URL('browser-results.json',out),JSON.stringify({results,errors},null,2)+'\n');console.log(`PASS: ${results.length} host/size/level flows; failure, reload, retry, complete departure and next level; no page errors.`);
}finally{await browser.close();}
