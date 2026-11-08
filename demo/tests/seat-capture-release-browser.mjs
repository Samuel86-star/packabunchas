// Replays the user's L62 sequence: C aligned, lostcapture(buttons=0), pointerup 13ms later.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const out='/tmp/packabunchas-capture-release';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],checks=[];
try{
 for(const [width,height] of [[390,844],[320,568]])for(const scenario of ['early-release','normal','held-loss','cancel','blur']){
  const page=await browser.newPage({viewport:{width,height}});page.on('pageerror',e=>errors.push(String(e)));
  await page.goto((process.env.GAME_URL??'http://127.0.0.1:18770')+'/demo/?prototype=62');
  await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const physical=async p=>{const s=await read(),v=s.viewport,b=await page.locator('canvas').boundingBox();return{x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  const dragTo=async(id,pose)=>{
   let s=await read(),p=s.pieces.find(p=>p.id===id),[cx,cy]=p.cells[0];
   let from=await physical({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u});
   await page.mouse.click(from.x,from.y);
   for(let n=0;n<4&&(await read()).pieces.find(p=>p.id===id).rotation!==pose.r;n++)await page.locator('#control-rotate').click();
   s=await read();p=s.pieces.find(p=>p.id===id);[cx,cy]=p.cells[0];const b=s.level.geometry;
   from=await physical({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u});
   const to=await physical({x:b.x+(pose.x+cx+.5)*b.u,y:b.y+(pose.y+cy+.5)*b.u});
   await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:10});
   await page.waitForFunction(pose=>{const p=JSON.parse(render_game_to_text()).preview;return p?.valid&&JSON.stringify(p.pose)===JSON.stringify(pose);},pose);
   return to;
  };
  await dragTo('A',{x:0,y:0,r:0});await page.mouse.up();
  await dragTo('B',{x:1,y:0,r:0});await page.mouse.up();
  const to=await dragTo('C',{x:0,y:2,r:2}),before=await read();
  if(scenario==='early-release')await page.screenshot({path:`${out}/${width}-aligned.png`});
  if(['early-release','held-loss'].includes(scenario))await page.evaluate(({to,buttons})=>document.querySelector('canvas').dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:1,pointerType:'mouse',buttons,clientX:to.x,clientY:to.y,bubbles:true})),{to,buttons:scenario==='held-loss'?1:0});
  if(scenario==='cancel')await page.evaluate(()=>document.querySelector('canvas').dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,pointerType:'mouse',buttons:0,bubbles:true})));
  if(scenario==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(13);await page.mouse.up();
  const s=await read(),commits=['early-release','normal'].includes(scenario);
  assert.equal(s.mode,commits?'launch':'play',`${width} ${scenario}`);
  assert.equal(s.undoCount,before.undoCount+(commits?1:0));
  assert.deepEqual(s.pieces.find(p=>p.id==='C').placed,commits?{x:0,y:2,r:2}:null);
  if(scenario==='early-release'){await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='preview-complete');await page.screenshot({path:`${out}/${width}-complete.png`});}
  checks.push({width,scenario,commits});await page.close();
 }
 assert.deepEqual(errors,[]);console.log(JSON.stringify({checks,errors}));
}finally{await browser.close();}
