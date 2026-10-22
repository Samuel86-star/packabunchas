import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {LEVELS} from '/Users/maerun/Projects/maerun-games/packabunchas/demo/levels.js';
import {newAttempt} from '/Users/maerun/Projects/maerun-games/packabunchas/demo/core.js';
import {freshSave} from '/Users/maerun/Projects/maerun-games/packabunchas/demo/storage.js';
const root='/Users/maerun/Projects/maerun-games/packabunchas/';
const out=root+'docs/secondary-development/submission-materials-20261022/';
const evidence=root+'demo/validation/submission-materials-20261022/';
const browser=await chromium.launch({headless:true});const errors=[],shots=[];
async function setup(id){
 const save=freshSave();for(let i=1;i<id;i++)save.cleared[i]=true;save.current=newAttempt(LEVELS[id-1]);save.sound=false;
 const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2});const page=await ctx.newPage();
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.addInitScript(save=>localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save)),save);
 await page.goto('http://127.0.0.1:8765/spikes/wechat-minigame/tests/browser-harness.html');
 await page.waitForFunction(()=>typeof window.render_game_to_text==='function'&&JSON.parse(window.render_game_to_text()).art.ship==='ready');
 const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
 const step=ms=>page.evaluate(ms=>window.advanceTime(ms),ms);
 const at=async p=>{const v=await page.evaluate(()=>window.wechatViewport());return{x:v.offsetX+p.x*v.scale,y:v.offsetY+p.y*v.scale};};
 const tap=async id=>{const s=await read(),b=s.buttons.find(b=>b.id===id);assert(b&&!b.disabled,`Missing ${id}: ${JSON.stringify(s.buttons)}`);const p=await at({x:b.x+b.w/2,y:b.y+b.h/2});await page.mouse.click(p.x,p.y);await page.waitForTimeout(80);};
 const select=async id=>{const p=(await read()).pieces.find(p=>p.id===id),[x,y]=p.cells[0],pt=await at({x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u});await page.mouse.click(pt.x,pt.y);await page.waitForTimeout(30);};
 const place=async id=>{await select(id);for(let i=0;i<4&&(await read()).pieces.find(p=>p.id===id).rotation!==0;i++)await tap('rotate');const s=await read(),p=s.pieces.find(p=>p.id===id),[x,y]=p.cells[0],b=s.level.geometry,pose=LEVELS[s.level.id-1].solution[id];const from=await at({x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u}),to=await at({x:b.x+(pose.x+x+.5)*b.u,y:b.y+(pose.y+y+.5)*b.u+Math.min(24,b.u*.25)});await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:8});await page.mouse.up();await step(400);assert((await read()).pieces.find(p=>p.id===id).placed);};
 const shot=async file=>{await page.waitForTimeout(200);await page.screenshot({path:out+file});const state=await read();await fs.writeFile(evidence+file.replace('/','-')+'.json',JSON.stringify(state,null,2));shots.push({file,mode:state.mode,level:state.level.id,challenge:state.challenge});};
 await page.waitForTimeout(1200);await step(2200);return{ctx,page,read,step,tap,select,place,shot};
}
try{
 const a=await setup(13);await a.shot('scenes/01-home.png');await a.tap('home-route');await a.step(500);await a.shot('scenes/03-route.png');
 await a.tap('chapter-1');await a.step(500);await a.tap('postcard');await a.step(1800);await a.page.waitForTimeout(1000);await a.shot('scenes/04-postcard.png');await a.ctx.close();
 for(const [id,file]of [[9,'01-puzzle'],[7,'02-countdown'],[11,'03-moves']]){
  const a=await setup(id);await a.tap('home-continue');await a.page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).art.hull==='ready');await a.step(500);await a.place('A');await a.select('B');await a.step(250);await a.shot(`gameplay/${file}.png`);await a.ctx.close();
 }
 await fs.copyFile(out+'gameplay/01-puzzle.png',out+'scenes/02-cabin.png');
 await fs.writeFile(evidence+'capture-report.json',JSON.stringify({source:'Current built WeChat adapter in isolated browser harness; not physical-device captures',viewport:[390,844],deviceScaleFactor:2,shots,errors},null,2));
 assert.deepEqual(errors,[]);console.log(JSON.stringify({shots,errors},null,2));
}finally{await browser.close();}
