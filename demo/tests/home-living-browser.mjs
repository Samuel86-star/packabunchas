// Real RAF on both hosts; isolated saves, fixed hit targets and reduced motion.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const out=process.env.HOME_OUTPUT??'/tmp/home-living';await fs.mkdir(out,{recursive:true});const browser=await chromium.launch(),reports=[];
try{for(const native of [true,false])for(const [width,height]of [[390,844],[320,568]]){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,reducedMotion:'no-preference'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));const save=freshSave(catalog);save.sound=save.music=false;for(let i=1;i<=22;i++)save.cleared[i]=true;
 await page.addInitScript(({key,save})=>{
  localStorage.setItem(key,JSON.stringify(save));window.paints=[];window.homeDraws=[];
  const clear=CanvasRenderingContext2D.prototype.clearRect,draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.id==='canvas'){paints.push(performance.now());homeDraws=[];}return clear.apply(this,args);};
  CanvasRenderingContext2D.prototype.drawImage=function(img,...args){if(img?.src?.includes('home-ui')){const m=this.getTransform();homeDraws.push({args,m:[m.a,m.b,m.c,m.d,m.e,m.f]});}return draw.call(this,img,...args);};
 },{key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY,save});
 await page.goto('http://127.0.0.1:8769'+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?preview=home-living-20261029'));
 await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');await page.waitForTimeout(350);
 const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
 async function tap(id){await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id),id);const p=await page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id),v=typeof wechatViewport==='function'?wechatViewport():s.viewport;return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.mouse.click(p.x,p.y);}
 const before=await read(),geometry=s=>s.buttons.map(({id,x,y,w,h})=>({id,x,y,w,h})),first=await page.evaluate(()=>homeDraws);
 if(!native)await page.evaluate(()=>window.savedControl=document.querySelector('#control-home-continue'));
 await page.evaluate(()=>paints=[]);await page.waitForTimeout(2600);
 const stamps=await page.evaluate(()=>paints),d=stamps.slice(1).map((t,i)=>t-stamps[i]).sort((a,b)=>a-b),fps=(stamps.length-1)*1000/(stamps.at(-1)-stamps[0]);
 assert(fps>=55);assert(d[Math.floor(d.length*.95)]<27);
 assert.deepEqual(geometry(before),geometry(await read()));assert.notDeepEqual(first,await page.evaluate(()=>homeDraws));
 if(!native)assert(await page.evaluate(()=>savedControl===document.querySelector('#control-home-continue')),'accessibility node is retained');
 await page.screenshot({path:`${out}/${native?'native':'web'}-${width}.png`});
 await tap('menu');await page.waitForTimeout(150);const paused=(await read()).ambient.time;await page.waitForTimeout(250);assert.equal((await read()).ambient.time,paused);
 await tap('modal-motion');await tap('modal-dismiss');await page.waitForTimeout(200);await page.evaluate(()=>paints=[]);await page.waitForTimeout(250);assert.equal((await page.evaluate(()=>paints)).length,0);
 await tap('home-continue');await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='play');assert.equal((await read()).level.id,23);assert.deepEqual(errors,[]);
 reports.push({native,width,fps:+fps.toFixed(1),p95:+d[Math.floor(d.length*.95)].toFixed(1),max:+d.at(-1).toFixed(1),fixedTargets:true,reducedStops:true,starts23:true,errors});await context.close();
}console.log(JSON.stringify(reports));await fs.writeFile(out+'/performance.json',JSON.stringify(reports,null,2));}finally{await browser.close();}
