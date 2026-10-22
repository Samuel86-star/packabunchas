import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const browser=await chromium.launch({headless:true}),errors=[],checks=[],out=process.env.LINKED_OUT??'/tmp/linked-clutch';await fs.mkdir(out,{recursive:true});
try{
 for(const [width,height]of [[320,480],[320,568],[390,844]])for(const level of [5,6]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true}),page=await context.newPage(),tag=`${width}-${height}-L${level}`;
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(process.env.LINKED_URL??'http://127.0.0.1:8766/demo/?sample=linked');await page.waitForFunction(()=>window.render_game_to_text);
  const read=()=>page.evaluate(()=>({game:JSON.parse(render_game_to_text()),visual:window.clutchVisual}));
  const click=async id=>{await page.locator('#control-'+id).tap();await page.waitForTimeout(40);};
  await click('sample-route');await click('level-'+level);await page.waitForFunction(()=>Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  const install=()=>page.evaluate(async()=>{
   const {linkedUI}=await import('./linked-ui.js'),{clutchStates}=await import('./linked-clutch.js');const original=linkedUI.cabinBadge;
   linkedUI.cabinBadge=(c,api,ui,b,i)=>{window.clutchVisual=clutchStates(ui);return original(c,api,ui,b,i);};
   linkedUI.note=()=>{}; // Inspect mechanical signals with the instruction strip hidden.
   advanceTime(1);
  });await install();
  const verify=async held=>{const s=await read();assert.equal(s.game.heldCabin,held);assert.deepEqual(s.visual.map(s=>s.held),[held===0,held===1]);assert(s.visual.every(s=>s.coupled===(held===null)));};
  await verify(null);await page.screenshot({path:`${out}/${tag}-coupled.png`});
  for(const held of [0,1]){
   const before=(await read()).game.pieces.map(p=>p.placed);await click('hold-'+held);await verify(held);assert.deepEqual((await read()).game.pieces.map(p=>p.placed),before);
   if(held===1){await page.evaluate(()=>advanceTime(60));await page.screenshot({path:`${out}/${tag}-swapping.png`});}
   await page.evaluate(()=>advanceTime(300));await verify(held);assert((await read()).visual.every(s=>!s.changing));
   await page.screenshot({path:`${out}/${tag}-held-${held}.png`});
   const snapshot=(await read()).game,free=1-held;await click(free?'turn-cabin-1':'turn-cabin');
   let s=await read();assert(s.visual[free].turns);assert.equal(s.visual[held].turns,0);assert.equal(s.game.cabin.turns[held],snapshot.cabin.turns[held]);
   const fixedIds=snapshot.pieces.filter(p=>p.locked&&s.game.cabinMotion.groups.every(g=>!g.carried.includes(p.id))).map(p=>p.id);
   for(const id of fixedIds)assert.deepEqual(s.game.pieces.find(p=>p.id===id).placed,snapshot.pieces.find(p=>p.id===id).placed);
   await page.screenshot({path:`${out}/${tag}-turn-${free}.png`});await page.evaluate(()=>advanceTime(600));await verify(held);
  }
  await click('hold-1');await verify(null);await page.evaluate(()=>advanceTime(300));await page.screenshot({path:`${out}/${tag}-released.png`});
  await click('turn-cabin');assert.deepEqual((await read()).visual.map(s=>s.turns),[1,3]);await page.evaluate(()=>advanceTime(600));
  await click('undo');await click('undo');await verify(1);await page.reload();await page.waitForFunction(()=>window.render_game_to_text);await install();await verify(1);
  // Status remains visible after disabling both decorative feedback and sound.
  await click('menu');await click('modal-feedback');await click('modal-sound');await click('modal-motion');await click('modal-dismiss');
  await click('hold-0');await verify(0);assert((await read()).visual.every(s=>!s.changing));await page.screenshot({path:`${out}/${tag}-effects-off.png`});
  await click('hold-1');await verify(1);await click('hold-1');await verify(null);
  checks.push(`${tag}: hidden hints; lock, swap, release, actual moving groups, undo/reload and feedback-off states agree`);await context.close();
 }
 assert.deepEqual(errors,[]);const report={passed:true,checks,errors};await fs.writeFile(`${out}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
