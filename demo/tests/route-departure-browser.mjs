// Isolated saves, actual Canvas draw transforms, fixed touch targets on both hosts.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const out='/tmp/living-route',base=process.env.GAME_URL??'http://127.0.0.1:8769';
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch(),reports=[];
try{
 for(const native of [false,true])for(const [width,height] of [[390,844],[320,568]]){
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'no-preference'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const save=freshSave(catalog);save.sound=save.music=false;for(let i=1;i<=5;i++)save.cleared[i]=true;
  await page.addInitScript(({save,key})=>{
   localStorage.setItem(key,JSON.stringify(save));window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};
   window.gleams=0;const stop=CanvasGradient.prototype.addColorStop;CanvasGradient.prototype.addColorStop=function(at,color){if(color==='#ffedb77a')gleams++;return stop.call(this,at,color);};
   window.flows=[];window.skies=[];const arc=CanvasRenderingContext2D.prototype.arc;CanvasRenderingContext2D.prototype.arc=function(x,y,r,...rest){if(this.fillStyle==='#ffe8af')flows.push({x,y,r});return arc.call(this,x,y,r,...rest);};
   window.islandDraws=[];const draw=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(img,...args){if(img?.src?.includes('play-sky')){const m=this.getTransform();skies.push({a:m.a,d:m.d,e:m.e,f:m.f});}if(img?.src?.includes('route-islands')){const m=this.getTransform();islandDraws.push({crop:args.slice(0,4),scale:m.a,x:m.e,y:m.f,top:args[5]});}return draw.call(this,img,...args);};
  },{save,key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY});
  await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?preview=living-route-20261029'));
  await page.waitForFunction(()=>{if(!window.render_game_to_text)return false;advanceTime(0);return JSON.parse(render_game_to_text()).resources.phase==='ready';},null,{polling:100});
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  async function tap(id){const pos=await page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id&&!b.disabled);if(!b)throw Error('Missing '+id);const v=typeof wechatViewport==='function'?wechatViewport():s.viewport,rect=document.querySelector('canvas').getBoundingClientRect();return{x:rect.x+v.offsetX+(b.x+b.w/2)*v.scale,y:rect.y+v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.mouse.click(pos.x,pos.y);await page.evaluate(()=>advanceTime(0));}
  async function frame(ms){return page.evaluate(ms=>{islandDraws=[];gleams=0;flows=[];skies=[];advanceTime(ms);return {islands:islandDraws,gleams,flows,skies};},ms);}
  await tap('home-route');await frame(500);
  await frame(2200-((await read()).routeElapsed+350)%2200+2200);
  const a=await frame(0),buttons=(await read()).buttons;
  await page.screenshot({path:`${out}/${native?'native':'web'}-${width}-rest.png`});
  const b=await frame(800);assert.deepEqual(a.islands.map(({top,...s})=>s),b.islands.map(({top,...s})=>s),'island texture scale and horizontal position stay fixed');
  const movedIslands=b.islands.filter((s,i)=>s.top!==a.islands[i].top);
  assert.equal(movedIslands.length,b.islands.length,'current and surrounding islands all float');
  assert(b.islands.every((s,i)=>Math.abs(s.top-a.islands[i].top)*s.scale<=4.4),'physical movement remains bounded');
  assert(b.flows.length>0&&b.flows.length<=22,'bounded lights on completed routes');assert.notDeepEqual(a.flows,b.flows,'route lights travel');
  assert.equal(a.gleams,0);assert.equal(b.gleams,1,'only the current departure button receives a gleam');
  assert.deepEqual((await read()).buttons,buttons,'touch rectangles do not move');
  await page.screenshot({path:`${out}/${native?'native':'web'}-${width}-gleam.png`});
  const before=await read(),sky=b.skies;
  const pan=await page.evaluate(()=>{const s=JSON.parse(render_game_to_text()),v=typeof wechatViewport==='function'?wechatViewport():s.viewport,r=document.querySelector('canvas').getBoundingClientRect();return {x:r.x+v.offsetX+195*v.scale,y:r.y+v.offsetY+(s.route.top+s.route.bottom)/2*v.scale};});
  await page.mouse.move(pan.x,pan.y);await page.mouse.down();await page.mouse.move(pan.x,pan.y-35,{steps:8});await page.mouse.up();
  const moved=await frame(0),after=await read();assert(after.route.offset>before.route.offset,'map tracks drag');
  assert.notDeepEqual(moved.skies,sky,'background has bounded parallax');
  const oldNode=before.route.points.find(p=>p.l.id===6),newNode=after.route.points.find(p=>p.l.id===6);
  assert(Math.abs((newNode.y-oldNode.y)+(after.route.offset-before.route.offset))<1e-6,'islands track scroll exactly');
  await page.screenshot({path:`${out}/${native?'native':'web'}-${width}-pan.png`});
  await tap('chapter-2');await frame(2200-(await read()).ambient.time%2200);const locked=await frame(800);assert.equal(locked.gleams,0,'locked chapter has no departure gleam');assert.equal(locked.flows.length,0,'locked routes have no flow');await tap('chapter-1');
  await tap('menu');const paused=(await read()).ambient.time;await frame(1400);assert.equal((await read()).ambient.time,paused);
  await tap('modal-motion');await tap('modal-dismiss');const still=await frame(0);assert.equal(still.flows.length,0);assert.deepEqual(await frame(1400),still,'reduced motion freezes island transforms');
  await tap('level-6');assert.equal((await read()).mode,'play');assert.equal((await read()).level.id,6);assert.deepEqual(errors,[]);
  reports.push({native,width,gleamingButtons:b.gleams,stableTouchTargets:true,reducedMotion:true,errors});await context.close();
 }
 await fs.writeFile(out+'/report.json',JSON.stringify(reports,null,2));console.log(JSON.stringify(reports));
}finally{await browser.close();}
