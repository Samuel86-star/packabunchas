import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {journalPrintedStars} from '../journal-atmosphere.js';
const out=process.env.STARS_OUTPUT??'/tmp/printed-stars',base=process.env.GAME_URL??'http://127.0.0.1:8769';
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch(),results=[],errors=[];
try{
 for(const [width,height]of [[390,844],[320,568]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2}),page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};});
  await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html');
  await page.waitForFunction(()=>{if(!window.render_game_to_text)return false;advanceTime(0);return Object.values(JSON.parse(render_game_to_text()).art).every(v=>v==='ready');},null,{polling:100});
  const p=await page.evaluate(()=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id==='home-continue'),v=wechatViewport();return {x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};});
  await page.mouse.click(p.x,p.y);await page.evaluate(()=>advanceTime(0));
  const star=journalPrintedStars(0,390,844,720,1280)[0];
  const pixel=()=>page.evaluate(({star,width,height})=>{const c=document.querySelector('canvas'),x=star.x/390*width,y=star.y/844*height;return Array.from(c.getContext('2d').getImageData(Math.round(x*c.width/width),Math.round(y*c.height/height),1,1).data);},{star,width,height});
  await page.evaluate(()=>advanceTime(Math.PI/2*610));const bright=await pixel();await page.screenshot({path:`${out}/${width}-bright.png`});
  await page.evaluate(()=>advanceTime(Math.PI*610));const dim=await pixel();await page.screenshot({path:`${out}/${width}-dim.png`});
  assert(bright[0]-dim[0]>55,'the printed star itself must visibly dim, not just nearby specks');
  results.push({width,height,bright,dim});await context.close();
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({results,errors}));
}finally{await browser.close();}
