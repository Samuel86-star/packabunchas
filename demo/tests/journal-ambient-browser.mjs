import {waitForResources} from './resource-ready.mjs';
// Real-time rendering evidence; never uses the player's storage or virtual time.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const base=process.env.GAME_URL??'http://127.0.0.1:8769',out=process.env.AMBIENT_OUTPUT??'/tmp/journal-ambient';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
 for(const [native,width,height] of (process.env.AMBIENT_PERF_ONLY?[[true,390,844]]:[[false,390,844],[true,390,844],[true,320,568]])){
  const tag=`${native?'native':'web'}-${width}`,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,reducedMotion:'no-preference',...(process.env.AMBIENT_RECORD?{recordVideo:{dir:out,size:{width,height}}}:{})}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(tag+': '+e));page.on('console',m=>{if(m.type()==='error')errors.push(tag+': '+m.text());});
  await page.addInitScript(()=>{
   window.__paints=[];const clear=CanvasRenderingContext2D.prototype.clearRect;
   CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.id==='canvas')window.__paints.push(performance.now());return clear.apply(this,args);};
  });
  if(process.env.AMBIENT_PERF_ONLY){
   const save=freshSave(catalog);save.sound=save.music=false;for(let id=1;id<=5;id++)save.cleared[id]=true;
   await page.addInitScript(({key,save})=>localStorage.setItem(key,JSON.stringify(save)),{key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY,save});
  }
  await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/'));
  await waitForResources(page,{flush:false});
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const tap=async id=>{await waitForResources(page,{flush:false});
   const b=(await state()).buttons.find(b=>b.id===id&&!b.disabled);assert(b,tag+' '+id);
   if(native){const v=await page.evaluate(()=>wechatViewport());await page.mouse.click(v.offsetX+(b.x+b.w/2)*v.scale,v.offsetY+(b.y+b.h/2)*v.scale);}
   else await page.locator('#control-'+id).click();
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await waitForResources(page,{flush:false});
  };
  const geometry=s=>s.buttons.map(({id,x,y,w,h})=>({id,x,y,w,h}));
  async function sample(name){
   await page.waitForTimeout(650);assert((await state()).ambient.active,name+' active');
   const controls=geometry(await state());
   const a=await page.screenshot({path:`${out}/${tag}-${name}-a.png`});
   await page.evaluate(()=>window.__paints=[]);await page.waitForTimeout(2000);
   const stamps=await page.evaluate(()=>window.__paints);
   const b=await page.screenshot({path:`${out}/${tag}-${name}-b.png`});
   assert(!a.equals(b),name+' must animate automatically');assert.deepEqual(geometry(await state()),controls,name+' touch geometry stays fixed');
   const deltas=stamps.slice(1).map((t,i)=>t-stamps[i]).sort((a,b)=>a-b);
   const fps=(stamps.length-1)*1000/(stamps.at(-1)-stamps[0]);
   results.push({tag,mode:name,paintFps:+fps.toFixed(1),p95FrameMs:+deltas[Math.floor(deltas.length*.95)].toFixed(1)});
  }
  await sample('home');await tap('home-route');
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).pageTransition);
  await waitForResources(page,{flush:false});await page.screenshot({path:`${out}/${tag}-fade.png`});await sample('route');
  await tap('friends');await sample('friends');await tap('page-home');await page.waitForTimeout(550);
  await tap('home-album');await sample('album');await tap('album-card-1');await sample('postcard');
  await tap('page-home');await page.waitForTimeout(550);await tap('home-continue');await sample('play');
  await tap('menu');await tap('modal-motion');await tap('modal-dismiss');await page.waitForTimeout(200);
  const still=await page.screenshot();await page.waitForTimeout(600);assert(still.equals(await page.screenshot()),'reduced motion must stop all idle painting');
  assert(!(await state()).ambient.active);await tap('menu');await tap('modal-motion');await tap('modal-dismiss');await page.waitForTimeout(100);
  assert((await state()).ambient.active);
  const video=page.video();await context.close();if(video)await video.saveAs(`${out}/${tag}-motion.webm`);
 }
 assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({results,errors},null,2));console.log(JSON.stringify({results,errors}));
}finally{await browser.close();}
