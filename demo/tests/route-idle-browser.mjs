// Real RAF + real touch input through both front ends; isolated fixture saves.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const out=process.env.ROUTE_OUTPUT??'/tmp/route-idle',base=process.env.GAME_URL??'http://127.0.0.1:8769';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),reports=[];
try{
 for(const native of [true,false])for(const [width,height] of [[390,844],[320,568]]){
  const tag=`${native?'native':'web'}-${width}`,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,reducedMotion:'no-preference'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const save=freshSave(catalog);save.sound=save.music=false;for(let id=1;id<=5;id++)save.cleared[id]=true;
  await page.addInitScript(({key,save})=>{
   localStorage.setItem(key,JSON.stringify(save));window.paints=[];window.islands=[];
   const clear=CanvasRenderingContext2D.prototype.clearRect,draw=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.id==='canvas'){paints.push(performance.now());islands=[];}return clear.apply(this,args);};
   CanvasRenderingContext2D.prototype.drawImage=function(img,...args){if(img?.src?.includes('route-islands'))islands.push({x:args[4],y:args[5],alpha:this.globalAlpha});return draw.call(this,img,...args);};
  },{key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY,save});
  await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?preview=route-idle-20261029'));
  await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const tap=async id=>{await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id&&!b.disabled),id);const p=await page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id&&!b.disabled),v=typeof wechatViewport==='function'?wechatViewport():s.viewport;return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.touchscreen.tap(p.x,p.y);};
  await tap('home-route');await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='chapter');
  await page.waitForTimeout(120);const entering=await page.evaluate(()=>({s:JSON.parse(render_game_to_text()),islands}));
  assert(entering.s.ambient.active);assert(entering.islands.some(p=>p.alpha<1),'islands unfold on entry without another touch');
  await page.screenshot({path:`${out}/${tag}-entry.png`});
  await page.waitForTimeout(1100);const settled=await read();
  assert(settled.routeElapsed>entering.s.routeElapsed+900,'clock advances automatically');
  const geometry=s=>s.buttons.map(({id,x,y,w,h})=>({id,x,y,w,h}));
  assert.deepEqual(geometry(entering.s),geometry(settled),'entry does not move hit rectangles');
  const sample=async(name,run)=>{
   await page.evaluate(()=>paints=[]);await run();
   const stamps=await page.evaluate(()=>paints),dt=stamps.slice(1).map((t,i)=>t-stamps[i]).sort((a,b)=>a-b);
   const fps=(stamps.length-1)*1000/(stamps.at(-1)-stamps[0]),p95=dt[Math.floor(dt.length*.95)];
   assert(fps>=55,`${tag} ${name}: ${fps}fps`);assert(p95<27,`${tag} ${name}: p95 ${p95}`);
   return {fps:+fps.toFixed(1),p95Ms:+p95.toFixed(1),maxMs:+dt.at(-1).toFixed(1)};
  };
  const first=await page.evaluate(()=>islands);
  const idle=await sample('idle',()=>page.waitForTimeout(2400));
  assert.notDeepEqual(first,await page.evaluate(()=>islands),'current node floats without input');
  await page.screenshot({path:`${out}/${tag}-idle.png`});
  const pan=await page.evaluate(()=>{const s=JSON.parse(render_game_to_text()),v=typeof wechatViewport==='function'?wechatViewport():s.viewport;return{x:v.offsetX+195*v.scale,y:v.offsetY+(s.route.top+s.route.bottom)/2*v.scale};});
  const cdp=await context.newCDPSession(page);
  const touch=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:pan.x,y,radiusX:2,radiusY:2,force:1,id:1}]});
  await touch('touchStart',pan.y);let dragState;
  const drag=await sample('drag',async()=>{
   for(let n=1;n<=120;n++){
    await touch('touchMove',pan.y-40*Math.sin(n/120*Math.PI*2));
    if(n===30)dragState=await read();
    await page.waitForTimeout(16);
   }
  });
  await touch('touchEnd',pan.y);
  assert(dragState.route.offset>settled.route.offset,'touch pan changes scroll position');
  await page.screenshot({path:`${out}/${tag}-drag.png`});
  await tap('menu');await page.waitForTimeout(80);const paused=(await read()).ambient.time;await page.waitForTimeout(200);assert.equal((await read()).ambient.time,paused);
  await tap('modal-motion');await tap('modal-dismiss');await page.waitForTimeout(150);
  await page.evaluate(()=>paints=[]);await page.waitForTimeout(250);assert.equal((await page.evaluate(()=>paints)).length,0,'reduced mode has no ambient RAF paints');
  assert.deepEqual(errors,[]);reports.push({tag,idle,drag,automaticEntry:true,stableTouchTargets:true,errors});await context.close();
 }
 await fs.writeFile(out+'/performance.json',JSON.stringify(reports,null,2));console.log(JSON.stringify(reports));
}finally{await browser.close();}
