import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt,move} from '../core.js';
const out=new URL(process.env.COLLECTION_OUTPUT??'../validation/collection-polish/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
  for(const native of [false,true])for(const owned of [false,true]){
    const save=freshSave(),id=owned?18:1;save.sound=false;save.reducedMotion=true;
    for(let i=1;i<id;i++)save.cleared[i]=save.independent[i]=true;
    save.current=newAttempt(LEVELS[id-1]);
    if(owned){move(LEVELS[17],save.current,'A',LEVELS[17].solution.A);save.hintUsed['18:1']=true;}
    const key=native?'packabunchas.rescue.wechat.v1':SAVE_KEY;
    const context=await browser.newContext({viewport:process.env.COLLECTION_SHORT?{width:320,height:568}:{width:428,height:926},hasTouch:true,isMobile:true}),page=await context.newPage();
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(({save,key})=>{
      localStorage.setItem(key,JSON.stringify(save));window.paints=0;
      const clear=CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect=function(...args){window.paints++;return clear.apply(this,args);};
    },{save,key});
    await page.goto('http://127.0.0.1:8765/'+(native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
    await page.waitForFunction(()=>!!window.render_game_to_text);
    await waitForResources(page);
    await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='home-friends'));
    const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const saved=()=>page.evaluate(key=>localStorage.getItem(key),key);
    const tap=async(id,fx=.5,fy=.5)=>{await waitForResources(page);
      const p=await page.evaluate(({id,fx,fy,native})=>{
        const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id);if(!b)throw Error('Missing '+id);
        const x=b.x+b.w*fx,y=b.y+b.h*fy;
        if(native){const v=wechatViewport();return {x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};}
        const c=document.querySelector('canvas').getBoundingClientRect();return {x:c.x+x*c.width/390,y:c.y+y*c.height/844};
      },{id,fx,fy,native});await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.evaluate(()=>advanceTime(0));
    };
    const selectFriend=async level=>{for(let i=0;i<4&&(await read()).journey.selectedFriendLevel!==level;i++){await tap((await read()).journey.selectedFriendLevel<level?'friend-next':'friend-prev');await page.evaluate(()=>advanceTime(240));}assert.equal((await read()).journey.selectedFriendLevel,level);};
    const shot=async name=>{await waitForResources(page);return page.screenshot({path:new URL(`${native?'native':'web'}-${name}.png`,out).pathname});};
    const before=await saved();
    await tap('home-friends');await selectFriend(owned?8:12);
    assert.equal((await read()).journey.selectedFriendLevel,owned?8:12);
    assert(!(await read()).buttons.some(b=>b.id==='back'));await shot(owned?'coral':'locked');
    await selectFriend(16);assert.equal((await read()).buttons.filter(b=>b.id.startsWith('friend-')).length,2);
    if(owned){
      await shot('bridge');await tap('memory-16');
      assert.deepEqual((await read()).buttons.map(b=>b.id),['menu','journey-next']);await shot('reunion');
      await tap('journey-next');assert.equal((await read()).mode,'friends');
    }else assert(!(await read()).buttons.some(b=>b.id==='memory-16'));
    await tap('page-home');await tap('home-album');await shot(owned?'album':'album-empty');
    await tap('album-card-1',.2,.35);
    if(owned){
      assert.equal((await read()).mode,'postcard');assert.deepEqual((await read()).buttons.map(b=>b.id),['menu','scene-back']);
      await shot('postcard-memory');const n=await page.evaluate(()=>paints);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>paints),n);
      await tap('menu');await tap('modal-outside-bottom');assert.equal((await read()).mode,'postcard');
      await tap('scene-back');assert.equal((await read()).mode,'album');
    }else assert.equal((await read()).mode,'album');
    assert(!(await read()).buttons.some(b=>b.id==='album-card-2'));assert.equal((await read()).mode,'album');
    await tap('page-home');assert.equal(await saved(),before,'browsing does not persist a different attempt or outcome');
    await tap('home-continue');const state=await read();assert.equal(state.mode,'play');assert.equal(state.level.id,id);
    if(owned){assert.deepEqual(state.pieces[0].placed,LEVELS[17].solution.A);assert.equal(state.undoCount,1);assert(state.hintUsed);}
    results.push({host:native?'wechat-canvas-browser':'web',owned,passed:true});await context.close();
  }
  assert.deepEqual(errors,[]);
  await fs.writeFile(new URL('interaction-report.json',out),JSON.stringify({passed:true,results,errors},null,2));
  console.log({passed:true,results,errors});
}finally{await browser.close();}
