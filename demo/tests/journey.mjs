import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt,move} from '../core.js';
const browser=await chromium.launch({headless:true}),checks=[],errors=[];
const out='/tmp/packabunchas-demo/journey';await fs.mkdir(out,{recursive:true});
async function selectFriend(f,level){for(let i=0;i<4&&(await f.read()).journey.selectedFriendLevel!==level;i++){await f.click((await f.read()).journey.selectedFriendLevel<level?'friend-next':'friend-prev');await f.page.evaluate(()=>advanceTime(240));}assert.equal((await f.read()).journey.selectedFriendLevel,level);}
async function fixture(save){
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(({key,save})=>{
    if(!sessionStorage.getItem('seeded')){localStorage.setItem(key,JSON.stringify(save));sessionStorage.setItem('seeded','yes');}
    window.paints=0;const clear=CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect=function(...args){window.paints++;return clear.apply(this,args);};
  },{key:SAVE_KEY,save});
  await page.goto('http://127.0.0.1:8765/demo/');await page.waitForFunction(()=>!!window.render_game_to_text);
  return {page,context,read:()=>page.evaluate(()=>JSON.parse(window.render_game_to_text())),click:async id=>{await page.locator('#control-'+id).click();await page.waitForTimeout(50);}};
}
function cleared(n){const s=freshSave();for(let i=1;i<=n;i++)s.cleared[i]=s.independent[i]=true;return s;}
async function idle(page){await page.waitForFunction(()=>Object.values(JSON.parse(window.render_game_to_text()).art).every(s=>s==='ready'));await page.waitForTimeout(150);const n=await page.evaluate(()=>window.paints);await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>window.paints),n,'milestone pages stop drawing when idle');}
try{
  // A previously finished twelve-level save has no new milestone fields.
  let f=await fixture(cleared(12));await f.click('home-continue');assert.equal((await f.read()).level.id,13);
  await f.click('menu');await f.click('modal-chapter');await f.click('chapter-1');await f.click('postcard');
  assert.equal((await f.read()).mode,'postcard');await idle(f.page);
  assert(!(await f.read()).buttons.some(b=>b.id==='journey-next'));await f.click('scene-back');await f.click('chapter-2');await f.click('level-13');assert.equal((await f.read()).level.id,13);
  checks.push('legacy twelve-level save unlocks chapter two and its postcard');await f.context.close();
  // Memory browsing must not replace an ongoing later puzzle or refill its help.
  const s=cleared(17);s.current=newAttempt(LEVELS[17]);move(LEVELS[17],s.current,'A',LEVELS[17].solution.A);s.hintUsed['18:1']=true;
  f=await fixture(s);await f.click('home-continue');await f.click('menu');await f.click('modal-chapter');await f.click('chapter-1');await f.click('postcard');await f.click('scene-back');await f.click('chapter-2');await f.click('level-18');
  assert.equal((await f.read()).level.id,18);assert.deepEqual((await f.read()).pieces[0].placed,LEVELS[17].solution.A);assert((await f.read()).hintUsed);assert.equal((await f.read()).undoCount,1);
  await f.click('menu');await f.click('modal-chapter');await f.click('friends');await f.click('memory-16');assert.equal((await f.read()).mode,'arrival');await idle(f.page);
  await f.click('journey-next');assert.equal((await f.read()).mode,'friends');await f.click('return');await f.click('level-18');
  assert.equal((await f.read()).level.id,18);assert.deepEqual((await f.read()).pieces[0].placed,LEVELS[17].solution.A);
  await f.click('menu');await f.click('modal-chapter');assert((await f.read()).buttons.find(b=>b.id==='level-19').disabled);assert((await f.read()).buttons.some(b=>b.id==='postcard'&&!b.disabled));
  checks.push('postcard and reunion memories preserve current puzzle, undo and help; unavailable content stays locked');await f.context.close();
  f=await fixture(freshSave());await f.click('home-album');assert.equal((await f.read()).mode,'album');
  assert((await f.read()).buttons.find(b=>b.id==='album-card-1').disabled);await idle(f.page);await f.click('album-return');assert.equal((await f.read()).mode,'home');await f.context.close();
  f=await fixture(s);await f.click('home-album');await f.click('album-card-1');await f.click('scene-back');assert.equal((await f.read()).mode,'album');await idle(f.page);
  await f.click('album-return');await f.click('home-friends');await selectFriend(f,8);assert.equal((await f.read()).journey.selectedFriendLevel,8);await idle(f.page);
  await selectFriend(f,16);await f.click('memory-16');await f.click('journey-next');assert.equal((await f.read()).mode,'friends');await f.click('return');await f.click('home-continue');
  assert.equal((await f.read()).level.id,18);assert.deepEqual((await f.read()).pieces[0].placed,LEVELS[17].solution.A);assert.equal((await f.read()).undoCount,1);assert((await f.read()).hintUsed);
  checks.push('album locked/owned cards and selectable companion stories preserve ongoing rescue and stay idle');await f.context.close();
  for(const [id,stage] of [[12,'postcard'],[16,'arrival']]){
    const save=cleared(id);save.current=newAttempt(LEVELS[id-1]);save.current.placements=structuredClone(LEVELS[id-1].solution);for(const [p,pose]of Object.entries(save.current.placements))save.current.rotations[p]=pose.r;
    save.pendingResult={levelId:id,first:true,independent:true,stage};f=await fixture(save);
    if(id===12){assert.equal((await f.read()).mode,'postcard');await idle(f.page);await f.page.reload();assert.equal((await f.read()).mode,'postcard');await f.click('journey-next');await f.page.evaluate(()=>advanceTime(1320));assert.equal((await f.read()).mode,'chapter');await f.click('level-13');}
    else{assert.equal((await f.read()).mode,'play');await f.page.reload();await f.click('home-continue');}
    assert.equal((await f.read()).mode,'play');assert.equal((await f.read()).level.id,id+1);
    checks.push(stage+' legacy save resolves its automatic destination and survives reload');await f.context.close();
  }
  for(const id of [2,12,16,18,24,30]){
    const save=cleared(id);save.current=newAttempt(LEVELS[id-1]);save.current.placements=structuredClone(LEVELS[id-1].solution);
    for(const [p,pose]of Object.entries(save.current.placements))save.current.rotations[p]=pose.r;
    save.pendingResult={levelId:id,first:true,independent:true};f=await fixture(save);
    await f.click('menu');await f.click('modal-home');
    assert.equal((await f.read()).buttons.find(b=>b.id==='home-continue').label,id===30?'回看救援旅途':`继续第 ${String(id+1).padStart(2,'0')} 关`);
    if(id===12){
      await f.page.waitForFunction(()=>Object.values(JSON.parse(window.render_game_to_text()).art).every(s=>s==='ready'));
      await f.page.evaluate(()=>advanceTime(1000));await f.page.screenshot({path:out+'/home-continue-13.png'});
    }
    await f.click('home-continue');assert.equal((await f.read()).mode,id===30?'chapter':'play');
    if(id<30){
      assert.equal((await f.read()).level.id,id+1);
      await f.page.reload();await f.click('home-continue');assert.equal((await f.read()).level.id,id+1);assert.equal((await f.read()).mode,'play');
    }
    if(id===12){
      await f.click('menu');await f.click('modal-home');await f.click('home-album');
      assert(!(await f.read()).buttons.find(b=>b.id==='album-card-1').disabled);await f.click('album-card-1');assert.equal((await f.read()).mode,'postcard');
    }
    if(id===16){
      await f.click('menu');await f.click('modal-home');await f.click('home-friends');await selectFriend(f,16);
      await f.click('memory-16');assert.equal((await f.read()).mode,'arrival');
    }
    checks.push(`result ${id} → settings → home names the playable destination; continuation and collections survive reload`);await f.context.close();
  }
  assert.deepEqual(errors,[]);const report={passed:true,checks,errors};await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));console.log(report);
}finally{await browser.close();}
