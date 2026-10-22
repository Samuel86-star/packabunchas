import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LINKED_LEVEL,LINKED_LEVELS,LINKED_CATALOG} from '../linked-level.js';
import {solve} from '../core.js';
import {SAVE_KEY} from '../storage.js';

const base=process.env.LINKED_URL??'http://127.0.0.1:8766/demo/?sample=linked';
const out=process.env.LINKED_OUT??'/tmp/packabunchas-linked-browser';
await fs.mkdir(out,{recursive:true});
const witnesses=JSON.parse(await fs.readFile(new URL('./linked-solutions.json',import.meta.url),'utf8'));
const browser=await chromium.launch({headless:true}),checks=[],errors=[];
async function fixture(width,height,touch=false){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:touch,hasTouch:touch});
  const page=await context.newPage(),cdp=touch?await context.newCDPSession(page):null;
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(key=>localStorage.setItem(key,'release-save-sentinel'),SAVE_KEY);
  await page.goto(base);await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.length>0);
  await page.waitForFunction(()=>Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const click=async id=>{const el=page.locator('#control-'+id);if(touch)await el.tap();else await el.click();await page.waitForTimeout(30);};
  const screen=async p=>{const b=await page.locator('canvas').boundingBox();const v=(await read()).viewport;return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  async function tap(p){const v=await screen(p);if(touch)await page.touchscreen.tap(v.x,v.y);else await page.mouse.click(v.x,v.y);await page.waitForTimeout(25);}
  async function drag(from,to){
    const a=await screen(from),b=await screen(to);
    if(touch){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,id:1}]});
      for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:a.x+(b.x-a.x)*i/8,y:a.y+(b.y-a.y)*i/8,id:1}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move(b.x,b.y,{steps:8});await page.mouse.up();}
    await page.waitForTimeout(30);
  }
  async function place(id,pose){
    let state=await read(),p=state.pieces.find(p=>p.id===id),[cx,cy]=p.cells[0];
    await tap({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u});
    for(let i=0;i<4&&(await read()).pieces.find(p=>p.id===id).rotation!==pose.r;i++)await click('rotate');
    state=await read();p=state.pieces.find(p=>p.id===id);[cx,cy]=p.cells[0];const b=state.level.geometry;
    await drag({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u},{x:b.x+(pose.x+cx+.5)*b.u,y:b.y+(pose.y+cy+.5)*b.u+(touch?Math.min(24,b.u*.25):0)});
    assert.deepEqual((await read()).pieces.find(p=>p.id===id).placed,pose,`placed ${id}`);
  }
  return {page,context,read,click,place,drag,tap};
}
try{
 for(const [width,height,touch]of [[390,844,false],[320,568,true]]){
  const f=await fixture(width,height,touch),tag=`${width}-${touch?'touch':'mouse'}`;
  if(!touch){
   const audio=await f.page.evaluate(async()=>{
    const {playLinkedSound}=await import('./linked-sound.js'),result=[];
    for(const linkedLevel of [1,2,3,4,5,6])for(const kind of ['cabin','cabin-seat','full',...(linkedLevel>=5?['cabin-hold']:[])]){
     const context=new OfflineAudioContext(1,48000*2,48000);
     playLinkedSound(context,kind,{linkedLevel,heavy:[2,6].includes(linkedLevel)?'D':null,groups:linkedLevel>=4?[{index:0},{index:1}]:[{index:0}],held:0});
     const buffer=await context.startRendering(),samples=buffer.getChannelData(0);
     let peak=0,energy=0;for(const value of samples){peak=Math.max(peak,Math.abs(value));energy+=value*value;}
     result.push({linkedLevel,kind,peak,rms:Math.sqrt(energy/samples.length)});
    }return result;
   });
   assert(audio.every(a=>a.peak>.01&&a.peak<1&&a.rms>0));
   const departures=audio.filter(a=>a.kind==='full');assert(departures.every((a,i)=>i===0||a.rms>departures[i-1].rms),'departure layers increase across all six levels');
   await fs.writeFile(`${out}/audio.json`,JSON.stringify(audio,null,2));
   checks.push('All six audio stages render without silence or clipping; departure RMS increases, with finale strongest');
  }
  for(const l of LINKED_LEVELS){
   let state=await f.read();assert.equal(state.level.id,l.id);assert.equal(state.mode,'play');
   await f.page.screenshot({path:`${out}/${tag}-level-${l.id}.png`});
   await f.click('menu');await f.click('modal-rules');await f.page.screenshot({path:`${out}/${tag}-rules-${l.id}.png`});await f.click('modal-close');
   const witness=witnesses[l.id-1];
   for(const [i,step]of witness.steps.entries()){
    if(step.kind==='turn'){
     await f.click(step.index?'turn-cabin-1':'turn-cabin');assert((await f.read()).cabinMotion);
     if(l.id===3)assert.equal((await f.read()).buttons.find(b=>b.id===(step.index?'turn-cabin':'turn-cabin-1')).label,'保持不动');
     if(i===witness.steps.findIndex(s=>s.kind==='turn')){await f.page.evaluate(()=>advanceTime(210));await f.page.screenshot({path:`${out}/${tag}-turn-${l.id}.png`});}
     if((await f.read()).cabinMotion?.impact?.heavy){if(i!==witness.steps.findIndex(s=>s.kind==='turn'))await f.page.evaluate(()=>advanceTime(180));await f.page.screenshot({path:`${out}/${tag}-heavy-turn-${l.id}.png`});}
     if(l.id===5&&(await f.read()).heldCabin!==null){await f.page.evaluate(()=>advanceTime(100));await f.page.screenshot({path:`${out}/${tag}-solo-5.png`});}
     await f.page.evaluate(()=>advanceTime(600));
     if((await f.read()).resonance?.impact?.heavy)await f.page.screenshot({path:`${out}/${tag}-heavy-seat-${l.id}.png`});
    }else if(step.kind==='hold'){
     await f.click('hold-'+step.index);assert.equal((await f.read()).heldCabin,step.index);
     await f.page.screenshot({path:`${out}/${tag}-hold-${l.id}.png`});
    }else await f.place(step.id,step.pose);
   }
   if(l.id===5){
    const before=(await f.read()).pieces.map(p=>p.placed),held=(await f.read()).heldCabin;
    await f.page.reload();await f.page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.length>0);
    assert.deepEqual((await f.read()).pieces.map(p=>p.placed),before);assert.equal((await f.read()).heldCabin,held);
   }
   for(const p of l.pieces.filter(p=>!p.locked)){
    if(JSON.stringify((await f.read()).pieces.find(q=>q.id===p.id).placed)!==JSON.stringify(witness.solution[p.id]))await f.place(p.id,witness.solution[p.id]);
   }
   assert.equal((await f.read()).mode,'launch');await f.page.screenshot({path:`${out}/${tag}-launch-${l.id}.png`});
   if(l.id===6){await f.page.evaluate(()=>advanceTime(600));await f.page.screenshot({path:`${out}/${tag}-ignition-6.png`});}
   await f.page.evaluate(()=>advanceTime(1800));
  }
  assert.equal((await f.read()).mode,'chapter');assert.equal((await f.read()).progress.cleared.length,6);
  assert.equal((await f.read()).buttons.filter(b=>b.id.startsWith('level-')).length,6);
  await f.page.screenshot({path:`${out}/${tag}-finished.png`});
  await f.click('level-5');await f.click('hold-0');await f.click('undo');assert.equal((await f.read()).heldCabin,null);
  await f.click('menu');await f.click('modal-restart-confirm');await f.click('modal-restart');assert.deepEqual((await f.read()).cabin.turns,[0,0]);
  await f.click('sample-route');await f.click('level-2');
  const heavy=(await f.read()).pieces.find(p=>p.heavy),[cx,cy]=heavy.cells[0];
  await f.tap({x:heavy.view.x+(cx+.5)*heavy.view.u,y:heavy.view.y+(cy+.5)*heavy.view.u});assert(await f.page.locator('#control-rotate').isDisabled());await f.page.keyboard.press('r');
  assert.equal((await f.read()).pieces.find(p=>p.heavy).rotation,heavy.rotation);assert((await f.read()).notice.includes('不能原地转'));
  await f.click('sample-route');await f.click('level-4');await f.click('turn-cabin');await f.page.evaluate(()=>advanceTime(600));
  await f.place('C',witnesses[3].solution.C);const before=(await f.read()).pieces.map(p=>p.placed);
  await f.click('turn-cabin-1');assert.deepEqual((await f.read()).pieces.map(p=>p.placed),before);assert((await f.read()).notice.includes('跨在舱边'));
  assert.equal((await f.read()).buttons.find(b=>b.id==='turn-cabin-1').label,'转右舱 ↻');
  await f.page.screenshot({path:`${out}/${tag}-blocked.png`});
  assert.equal(await f.page.evaluate(key=>localStorage.getItem(key),SAVE_KEY),'release-save-sentinel');
  checks.push(`${tag}: all six real-input completions, shared rotation/transport/gears/holding, rule screens, automatic progression, save/reload, undo/restart, heavy rotation rejection, atomic border blocking`);
  await f.context.close();
 }
 assert.deepEqual(errors,[]);
 await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,checks,errors},null,2));
}finally{await browser.close();}
