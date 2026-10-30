// Inspect actual pixels (not just changing state), then record real-time frames.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
const out=process.env.IDLE_OUTPUT??'/tmp/play-idle-visible',base=process.env.GAME_URL??'http://127.0.0.1:8769';
await fs.mkdir(out,{recursive:true});const browser=await chromium.launch(),errors=[];
try{
 const save=freshSave(catalog);save.music=save.sound=false;save.current=newAttempt(catalog.levels[16]);for(let id=1;id<17;id++)save.cleared[id]=true;
 async function fixture(frozen){
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:'no-preference'}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({save,key,frozen})=>{localStorage.setItem(key,JSON.stringify(save));if(frozen){window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};}},{save,key:SAVE_KEY,frozen});
  await page.goto(base+'/demo/?preview=play-idle-visible-20261029');
  await page.waitForFunction(frozen=>{if(!window.render_game_to_text)return false;if(frozen)advanceTime(0);return JSON.parse(render_game_to_text()).resources.phase==='ready';},frozen,{polling:100});
  await page.locator('#control-home-continue').click();await page.evaluate(()=>advanceTime(300));
  return {context,page};
 }
 const {context,page}=await fixture(true);
 async function phase(target){await page.evaluate(target=>{const s=JSON.parse(render_game_to_text());advanceTime((target-s.ambient.time%3000+3000)%3000);},target);}
 async function pixels(){return page.evaluate(()=>{
  const s=JSON.parse(render_game_to_text()),b=s.level.geometry,v=s.viewport,c=document.querySelector('canvas'),ctx=c.getContext('2d'),q=b.hullScale*(b.hullTall?.8:.6);
  const read=(x,y,w,h)=>{const k=c.width/v.width;return [...ctx.getImageData(Math.round((v.offsetX+x*v.scale)*k),Math.round((v.offsetY+y*v.scale)*k),Math.max(1,Math.round(w*v.scale*k)),Math.max(1,Math.round(h*v.scale*k))).data];};
  const p=s.pieces.find(p=>!p.locked&&!p.placed),lamp=read(b.x+b.w*.12-12*q,b.y-(b.hullTall?34:32)*q-4*q,24*q,8*q);
  return {lamp,board:read(b.x+b.w*.45,b.y+b.h*.45,8,8),buddy:read(p.tray.x-3/v.scale,p.tray.y-3/v.scale,p.tray.w+6/v.scale,p.tray.h+6/v.scale)};
 });}
 await phase(0);const low=await pixels();await page.screenshot({path:out+'/dim.png'});
 await phase(1500);const high=await pixels();await page.screenshot({path:out+'/bright.png'});
 const luminance=rgba=>rgba.reduce((n,v,i)=>n+(i%4===3?0:v*[.2126,.7152,.0722][i%4]),0)/(rgba.length/4);
 const delta=luminance(high.lamp)-luminance(low.lamp);
 assert(delta>12,`printed lamp must visibly breathe; pixel luminance change=${delta}`);
 const boardMaxDelta=Math.max(...low.board.map((v,i)=>Math.abs(v-high.board[i])));
 assert(boardMaxDelta<=2,'only tiny background compositing differences may show through the grid');
 assert.notDeepEqual(low.buddy,high.buddy,'waiting fabric must visibly move');
 await context.close();
 const live=await fixture(false),frames=[];
 for(let n=0;n<48;n++){
  const at=Date.now(),file=`frame-${String(n).padStart(3,'0')}.png`;await live.page.screenshot({path:out+'/'+file});frames.push({file,at});
  await live.page.waitForTimeout(Math.max(1,125-(Date.now()-at)));
 }
 const quoted=file=>`file '${file}'\n`;
 await fs.writeFile(out+'/frames.txt',frames.map((f,i)=>quoted(f.file)+`duration ${((frames[i+1]?.at??f.at+125)-f.at)/1000}\n`).join('')+quoted(frames.at(-1).file));
 await live.context.close();assert.deepEqual(errors,[]);
 await fs.writeFile(out+'/visibility.json',JSON.stringify({lampLuminanceDelta:delta,boardMaxDelta,frames:frames.length,elapsedMs:frames.at(-1).at-frames[0].at,errors},null,2));
 console.log({lampLuminanceDelta:delta,boardMaxDelta,frames:frames.length,errors});
}finally{await browser.close();}
