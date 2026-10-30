// Real-time route camera, shared source and built WeChat adapter, isolated saves.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const base=process.env.GAME_URL??'http://127.0.0.1:8769',out='/tmp/route-focus';
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch(),reports=[];
try{
 for(const native of [true,false])for(const [width,height] of [[390,844],[320,568]]){
  const tag=`${native?'native':'web'}-${width}`,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:true,reducedMotion:'no-preference'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const save=freshSave(catalog);save.sound=save.music=false;for(let n=1;n<=5;n++)save.cleared[n]=true;
  await page.addInitScript(({key,save})=>{
   localStorage.setItem(key,JSON.stringify(save));window.samples=[];let frame;
   const clear=CanvasRenderingContext2D.prototype.clearRect,draw=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.clearRect=function(...args){if(this.canvas.id==='canvas'){frame={at:performance.now()};samples.push(frame);}return clear.apply(this,args);};
   CanvasRenderingContext2D.prototype.drawImage=function(img,...args){if(this.canvas.id==='canvas'&&frame){if(img?.src?.includes('play-sky'))frame.sky=this.getTransform().a;if(img?.src?.includes('route-islands'))frame.island=this.getTransform().a;}return draw.call(this,img,...args);};
  },{key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY,save});
  await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?preview=route-focus-20261029'));
  await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-route'));
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  async function position(id){return page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id&&!b.disabled),v=typeof wechatViewport==='function'?wechatViewport():s.viewport;return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);}
  async function tap(id){const p=await position(id);await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(35);return p;}
  await tap('home-route');await page.waitForTimeout(1200);
  const baseline=await page.evaluate(()=>samples.at(-1));
  const start=await position('level-6');await page.evaluate(()=>samples=[]);await page.touchscreen.tap(start.x,start.y);
  await page.waitForTimeout(70);assert((await state()).routeDeparture);await page.touchscreen.tap(start.x,start.y);
  await page.waitForTimeout(780);assert.equal((await state()).mode,'play');assert.equal((await state()).level.id,6);
  const frames=await page.evaluate(()=>samples),route=frames.filter(f=>f.island),dt=frames.slice(1).map((f,i)=>f.at-frames[i].at).sort((a,b)=>a-b);
  const fg=Math.max(...route.map(f=>f.island))/baseline.island,bg=Math.max(...route.map(f=>f.sky))/baseline.sky;
  assert(fg>1.095&&fg<=1.10001);assert(bg>1.023&&bg<=1.02501);assert(route.length>=25,'camera produces intermediate frames');
  const fps=(frames.length-1)*1000/(frames.at(-1).at-frames[0].at),p95=dt[Math.floor(dt.length*.95)];
  assert(fps>=55&&p95<27,`${tag}: ${fps}fps / p95 ${p95}`);
  await page.screenshot({path:`${out}/${tag}-play.png`});
  await tap('back');await page.waitForTimeout(1200);
  await page.screenshot({path:`${out}/${tag}-before.png`});await tap('level-6');await page.waitForTimeout(220);
  const focusState=await state();assert(focusState.routeDeparture&&focusState.buttons.length===0);
  await page.screenshot({path:`${out}/${tag}-focus.png`});await page.waitForTimeout(650);
  assert.deepEqual(errors,[]);reports.push({tag,foregroundScale:fg,backgroundScale:bg,paintFps:+fps.toFixed(1),p95Ms:+p95.toFixed(1),maxMs:+dt.at(-1).toFixed(1),errors});await context.close();
 }
 await fs.writeFile(out+'/report.json',JSON.stringify(reports,null,2));console.log(JSON.stringify(reports));
}finally{await browser.close();}
