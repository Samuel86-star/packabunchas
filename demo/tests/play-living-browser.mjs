// Isolated saves and real RAF: fixed puzzle geometry, idle vitality and live drags.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const out=process.env.PLAY_OUTPUT??'/tmp/play-living',base=process.env.GAME_URL??'http://127.0.0.1:8769';
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch(),reports=[];
try{for(const native of [true,false])for(const [width,height,id]of [[320,568,4],[390,844,48]]){
 const tag=`${native?'native':'web'}-${id}-${width}`,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,reducedMotion:'no-preference'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const save=freshSave(catalog);save.sound=save.music=false;save.current=newAttempt(catalog.levels[id-1]);for(let i=1;i<id;i++)save.cleared[i]=true;
 await page.addInitScript(({key,save})=>{
  localStorage.setItem(key,JSON.stringify(save));window.paints=[];
  const clear=CanvasRenderingContext2D.prototype.clearRect;
  CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.id==='canvas')paints.push(performance.now());return clear.apply(this,args);};
 },{key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY,save});
 await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?preview=play-idle-visible-20261029'));
 await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
 const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 async function tap(id){await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id),id);const p=await page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id),v=typeof wechatViewport==='function'?wechatViewport():s.viewport;return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);}
 await tap('home-continue');await page.waitForTimeout(1400);assert.equal((await read()).level.id,id);
 const geometry=s=>({board:s.level.geometry,tray:s.tray,pieces:s.pieces.map(({id,cells,view,tray})=>({id,cells,view,tray}))});
 const start=await read(),before=await page.screenshot();
 async function sample(run){await page.evaluate(()=>paints=[]);await run();const stamps=await page.evaluate(()=>paints),d=stamps.slice(1).map((t,i)=>t-stamps[i]).sort((a,b)=>a-b);const fps=(stamps.length-1)*1000/(stamps.at(-1)-stamps[0]),p95=d[Math.floor(d.length*.95)];assert(fps>=55,`${tag} ${fps}fps`);assert(p95<27,`${tag} p95 ${p95}`);return{fps:+fps.toFixed(1),p95:+p95.toFixed(1),max:+d.at(-1).toFixed(1)};}
 const idle=await sample(()=>page.waitForTimeout(2400));assert.deepEqual(geometry(start),geometry(await read()));
 const after=await page.screenshot({path:`${out}/${tag}-idle.png`});assert(!before.equals(after));
 const point=await page.evaluate(()=>{const s=JSON.parse(render_game_to_text()),p=s.pieces.find(p=>!p.locked&&!p.placed),[x,y]=p.cells[0],v=typeof wechatViewport==='function'?wechatViewport():s.viewport;return{x:v.offsetX+(p.view.x+(x+.5)*p.tray.u)*v.scale,y:v.offsetY+(p.view.y+(y+.5)*p.tray.u)*v.scale,id:p.id};});
 const cdp=await context.newCDPSession(page),touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,radiusX:2,radiusY:2,force:1,id:1}]});
 await touch('touchStart',point.x,point.y);let held;
 const drag=await sample(async()=>{for(let i=1;i<=120;i++){await touch('touchMove',point.x+12*Math.sin(i/120*Math.PI*2),point.y-12);if(i===60)held=await read();await page.waitForTimeout(16);}});
 assert.equal(held.drag?.id,point.id);assert.deepEqual(held.level.geometry,start.level.geometry);
 await page.screenshot({path:`${out}/${tag}-drag.png`});await touch('touchEnd',point.x,point.y);await page.waitForTimeout(400);
 assert.equal((await read()).drag,null);assert.equal((await read()).pieces.find(p=>p.id===point.id).placed,null);
 await tap('menu');await page.waitForTimeout(150);const paused=(await read()).ambient.time;await page.waitForTimeout(250);assert.equal((await read()).ambient.time,paused);
 await tap('modal-motion');await tap('modal-dismiss');await page.waitForTimeout(200);await page.evaluate(()=>paints=[]);await page.waitForTimeout(300);assert.equal((await page.evaluate(()=>paints)).length,0);
 assert.deepEqual(errors,[]);reports.push({tag,idle,drag,stableGeometry:true,reducedStops:true,errors});await context.close();
}console.log(JSON.stringify(reports));await fs.writeFile(out+'/performance.json',JSON.stringify(reports,null,2));}finally{await browser.close();}
