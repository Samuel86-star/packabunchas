import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {newAttempt,cabinTurnStatus} from '../core.js';
import {applyLinkedStep} from '../linked-hint.js';
const routes=(await Promise.all(['31-40','41-50'].map(async range=>JSON.parse(await fs.readFile(new URL(`./fixtures/levels-${range}.json`,import.meta.url))).candidates))).flat();
const browser=await chromium.launch({headless:true}),out=process.env.MOTION_OUT??'/tmp/production50-motion',errors=[],checks=[];
await fs.mkdir(out,{recursive:true});
try{
 const context=await browser.newContext({viewport:{width:320,height:568},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await context.addInitScript(()=>{const s=sessionStorage.getItem('case-save');if(s)localStorage.setItem('packabunchas.rescue.wechat.v1',s);});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(`${process.env.GAME_BASE_URL??'http://127.0.0.1:8767'}/spikes/wechat-minigame/tests/browser-harness.html`);
 for(const id of [31,33,37,40,42,44,47,50]){
  const l=catalog.levels[id-1];let a=newAttempt(l),witness;
  for(const step of routes.find(c=>c.id===id).referenceSteps){
   if(step.type==='turn')witness={a:structuredClone(a),step,status:cabinTurnStatus(l,a,step.index)};
   assert(applyLinkedStep(l,a,step));
  }
  assert(witness);const cleared=Object.fromEntries(catalog.levels.filter(l=>l.id<id).map(l=>[l.id,true]));
  const save={schema:1,current:witness.a,cleared,independent:cleared,hintUsed:{},pendingResult:null,sound:false,reducedMotion:false};
  await page.evaluate(save=>sessionStorage.setItem('case-save',JSON.stringify(save)),save);await page.reload();
  await waitForResources(page);
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text())),vp=await page.evaluate(()=>wechatViewport());
  async function press(id){await waitForResources(page);const s=await read(),b=s.buttons.find(b=>b.id===id);assert(b,id);await page.touchscreen.tap(vp.offsetX+(b.x+b.w/2)*vp.scale,vp.offsetY+(b.y+b.h/2)*vp.scale);await waitForResources(page);}
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-continue'));
  await press('home-continue');await waitForResources(page);await page.screenshot({path:`${out}/L${id}-before.png`});
  await press(witness.step.index?'turn-cabin-1':'turn-cabin');await page.evaluate(()=>advanceTime(160));
  const s=await read();assert(s.cabinMotion,`L${id} has a real animated turn`);assert.deepEqual(s.cabinMotion.groups,witness.status.groups);
  await waitForResources(page);await page.screenshot({path:`${out}/L${id}-turn.png`});await page.evaluate(()=>advanceTime(600));assert.equal((await read()).cabinMotion,null);
  await waitForResources(page);await page.screenshot({path:`${out}/L${id}-after.png`});checks.push({level:id,groups:witness.status.groups});
 }
 await context.close();assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,cases:checks.length,errors}));
}finally{await browser.close();}
