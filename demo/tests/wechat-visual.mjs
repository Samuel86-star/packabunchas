import {waitForResources} from './resource-ready.mjs';
// Real Canvas/browser host for the built WeChat adapter; not a claim of native WeChat execution.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
const out='/tmp/packabunchas-wechat-migration/visual';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch();const errors=[];
try{
 const context=await browser.newContext({viewport:{width:430,height:932},deviceScaleFactor:3,hasTouch:true,isMobile:true}),page=await context.newPage();
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.goto('http://127.0.0.1:8765/spikes/wechat-minigame/tests/browser-harness.html');await page.waitForFunction(()=>!!window.render_game_to_text);
 const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
 const screen=async(x,y)=>page.evaluate(({x,y})=>{const v=window.wechatViewport();return {x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};},{x,y});
 const tap=async(x,y)=>{await waitForResources(page);const p=await screen(x,y);await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.waitForTimeout(35);};
 const click=async id=>{await waitForResources(page);await page.waitForFunction(id=>JSON.parse(window.render_game_to_text()).buttons.some(b=>b.id===id&&!b.disabled),id);const b=(await read()).buttons.find(b=>b.id===id);await tap(b.x+b.w/2,b.y+b.h/2);};
 const cdp=await context.newCDPSession(page);
 async function place(id,pose){
  let s=await read(),p=s.pieces.find(p=>p.id===id),[cx,cy]=p.cells[0];await tap(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u);
  for(let turns=0;(await read()).pieces.find(p=>p.id===id).rotation!==pose.r;turns++){assert(turns<4,'rotation responds');await click('rotate');}
  s=await read();p=s.pieces.find(p=>p.id===id);[cx,cy]=p.cells[0];const b=s.level.geometry;
  const a=await screen(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u),z=await screen(b.x+(pose.x+cx+.58)*b.u,b.y+(pose.y+cy+.65)*b.u);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...a}]});
  for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:a.x+(z.x-a.x)*i/5,y:a.y+(z.y-a.y)*i/5}]});
  // CDP acknowledgement can precede the browser's coalesced pointer delivery.
  await page.waitForTimeout(50);
  if(!(await read()).preview?.valid){await page.screenshot({path:out+'/failure.png'});await fs.writeFile(out+'/failure.json',JSON.stringify({before:s,after:await read(),a,z,pose},null,2));}
  assert((await read()).preview?.valid,'visible snap '+s.level.id+'/'+id);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await waitForResources(page);
  await page.waitForTimeout(35);
  assert.deepEqual((await read()).pieces.find(p=>p.id===id).placed,pose);
 }
 await click('home-continue');await waitForResources(page);
 await waitForResources(page);await page.screenshot({path:out+'/01-full-ui.png'});
 for(const l of LEVELS){
  assert.equal((await read()).level.id,l.id);
  if(l.id===2){await click('hint');await click('modal-use-hint');}
  for(const p of l.pieces)await place(p.id,l.solution[p.id]);
  await page.evaluate(()=>window.advanceTime(3000));assert(!(await read()).buttons.some(b=>b.id==='next'));
  if(l.id===12){assert.equal((await read()).mode,l.id===12?'postcard':'arrival');await waitForResources(page);await page.screenshot({path:out+'/'+(l.id===12?'12-postcard':'16-arrival')+'.png'});await page.reload();await page.waitForFunction(()=>!!window.render_game_to_text);assert.equal((await read()).mode,l.id===12?'postcard':'arrival');await click('journey-next');await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='chapter');await click('level-13');}
  if(l.id===12){await page.waitForTimeout(80);console.log('chapter-two viewport',await page.evaluate(()=>({width:innerWidth,height:innerHeight,scrollY,visual:{scale:visualViewport.scale,top:visualViewport.offsetTop},canvas:document.querySelector('canvas').getBoundingClientRect().toJSON(),game:window.wechatViewport()})));await waitForResources(page);await page.screenshot({path:out+'/13-play.png'});}
 }
 assert.equal((await read()).mode,'chapter');assert.equal((await read()).progress.cleared.length,18);await waitForResources(page);await page.screenshot({path:out+'/18-chapter.png'});
 assert.deepEqual(errors,[]);const report={passed:true,environment:'Chromium real Canvas host of built WeChat adapter; CDP touch',completed:18,errors};await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(report);
}finally{await browser.close();}
