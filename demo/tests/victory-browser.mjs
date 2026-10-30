import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
import {PRODUCTION_CAMPAIGN as CAMPAIGN} from '../production-campaign.js';
const base=process.env.GAME_URL??'http://127.0.0.1:8769',output='/tmp/xingji-victory-browser';
await mkdir(output,{recursive:true});const browser=await chromium.launch(),reports=[];
try{
 for(const native of [false,true])for(const [width,height] of [[390,844],[320,568]]){
  const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const save=freshSave(CAMPAIGN);save.music=true;save.sound=true;save.reducedMotion=false;
  save.current=newAttempt(CAMPAIGN.levels[0]);save.current.placements={A:CAMPAIGN.levels[0].solution.A};save.current.rotations.B=0;
  await page.addInitScript(({save,key})=>{
   localStorage.setItem(key,JSON.stringify(save));
   const Original=window.Audio;window.audioPlayers=[];window.audioEvents=[];
   window.Audio=function(...args){const p=new Original(...args);audioPlayers.push(p);for(const type of ['playing','ended','pause','error'])p.addEventListener(type,()=>audioEvents.push({type,src:p.src,at:performance.now(),position:p.currentTime}));return p;};
  },{save,key:native?'packabunchas.rescue.wechat.v1':CAMPAIGN.saveKey??'packabunchas.rescue.stage-a.v1'});
  await page.goto(base+(native?'/spikes/wechat-minigame/tests/browser-harness.html':'/demo/?preview=reward-mix-20261029'));
  await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  async function point(x,y){return page.evaluate(({x,y})=>{const s=JSON.parse(render_game_to_text()),v=typeof wechatViewport==='function'?wechatViewport():s.viewport,b=document.querySelector('canvas').getBoundingClientRect();return{x:b.x+v.offsetX+x*v.scale,y:b.y+v.offsetY+y*v.scale};},{x,y});}
  async function click(id){await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id),id);const b=(await read()).buttons.find(b=>b.id===id);assert(b,id);const p=await point(b.x+b.w/2,b.y+b.h/2);await page.mouse.click(p.x,p.y);}
  await click('home-continue');await page.waitForFunction(()=>audioPlayers.some(p=>p.loop&&p.volume>.2&&!p.paused)&&audioPlayers.some(p=>!p.loop&&p.readyState>=2));
  const s=await read(),p=s.pieces.find(p=>p.id==='B'),b=s.level.geometry,pose=CAMPAIGN.levels[0].solution.B;
  const from=await point(p.view.x+p.view.u/2,p.view.y+p.view.u/2),to=await point(b.x+(pose.x+.5)*b.u,b.y+(pose.y+.5)*b.u+Math.min(24,b.u*.25));
  await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:6});await page.mouse.up();
  await writeFile(output+'/last-drop.json',JSON.stringify({native,width,state:await read(),audio:await page.evaluate(()=>audioEvents)},null,2));
  await page.waitForFunction(()=>audioPlayers.some(p=>!p.loop&&!p.paused&&p.currentTime>.12));
  assert.equal((await read()).mode,'launch');
  assert.equal(await page.evaluate(()=>audioPlayers.find(p=>!p.loop).volume),.6);
  const duck=await page.evaluate(()=>audioPlayers.filter(p=>p.loop).map(p=>p.volume));assert(duck.every(v=>v<.009));
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).launchTime>1200);
  await page.screenshot({path:`${output}/${native?'native':'web'}-${width}-launch.png`});
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='chapter');
  await page.waitForFunction(()=>audioEvents.some(e=>e.type==='ended'&&e.src.includes('level-complete')));
  await page.waitForFunction(()=>audioPlayers.some(p=>p.loop&&!p.paused&&p.volume>.25));
  await page.screenshot({path:`${output}/${native?'native':'web'}-${width}-route.png`});
  const events=await page.evaluate(()=>audioEvents),start=events.find(e=>e.type==='playing'&&e.src.includes('level-complete')),end=events.find(e=>e.type==='ended'&&e.src.includes('level-complete'));
  assert(end.at-start.at>2800);assert.deepEqual((await read()).progress.cleared,[1]);
  await click('level-2');assert.equal((await read()).mode,'play');
  assert.deepEqual(errors,[]);reports.push({native,width,duck,jingleElapsedMs:end.at-start.at,events,errors});await context.close();
 }
 await writeFile(output+'/report.json',JSON.stringify(reports,null,2));console.log(JSON.stringify(reports.map(({native,width,duck,jingleElapsedMs,errors})=>({native,width,duck,jingleElapsedMs,errors})),null,2));
}finally{await browser.close();}
