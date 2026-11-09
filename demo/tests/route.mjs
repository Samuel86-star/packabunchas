import {waitForResources} from './resource-ready.mjs';
import {returnHome} from './browser-navigation.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {newAttempt,move} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';
const out=new URL('../validation/route-polish/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
  for(const native of [false,true])for(const id of [8,18]){
    const save=freshSave();for(let i=1;i<id;i++)save.cleared[i]=save.independent[i]=true;
    save.current=newAttempt(LEVELS[id-1]);move(LEVELS[id-1],save.current,'A',LEVELS[id-1].solution.A);
    save.hintUsed[`${id}:1`]=true;save.sound=false;save.reducedMotion=true;
    const context=await browser.newContext({viewport:{width:428,height:926},hasTouch:true,isMobile:true}),page=await context.newPage();
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.addInitScript(({save,key})=>{
      localStorage.setItem(key,JSON.stringify(save));window.paints=0;
      const clear=CanvasRenderingContext2D.prototype.clearRect;
      CanvasRenderingContext2D.prototype.clearRect=function(...args){window.paints++;return clear.apply(this,args);};
    },{save,key:native?'packabunchas.rescue.wechat.v1':SAVE_KEY});
    await page.goto('http://127.0.0.1:8765/'+(native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
    await page.waitForFunction(()=>!!window.render_game_to_text);
    await waitForResources(page);
    const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const tap=async id=>{await waitForResources(page);
      const p=await page.evaluate(({id,native})=>{
        const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id);if(!b)throw new Error('Missing '+id);
        const x=b.x+b.w/2,y=b.y+b.h/2;
        if(native){const v=wechatViewport();return {x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};}
        const c=document.querySelector('canvas').getBoundingClientRect();return {x:c.x+x*c.width/390,y:c.y+y*c.height/844};
      },{id,native});await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.evaluate(()=>advanceTime(0));
    };
    await tap('home-route');const route=await read();
    assert.equal(route.buttons.find(b=>b.id===`level-${id}`).label,`第 ${String(id).padStart(2,'0')} 关 · 继续`);
    assert(!route.buttons.some(b=>['back','continue','level-19'].includes(b.id)));
    await waitForResources(page);await page.screenshot({path:new URL(`${native?'native':'web'}-${id}.png`,out).pathname});
    const paints=await page.evaluate(()=>paints);await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>paints),paints);
    if(id===8){await tap('level-9');assert.equal((await read()).mode,'chapter');await tap('chapter-2');assert.equal((await read()).journey.chapterId,1);}
    else{
      await tap('chapter-1');await tap('postcard');assert.equal((await read()).mode,'postcard');await tap('scene-back');
      await tap('chapter-2');await tap('friends');assert.equal((await read()).journey.chapterId,2);await tap('return');
    }
    await tap(`level-${id}`);let state=await read();assert.equal(state.mode,'play');assert.equal(state.level.id,id);
    assert.deepEqual(state.pieces[0].placed,LEVELS[id-1].solution.A);assert.equal(state.undoCount,1);assert(state.hintUsed);
    await tap('back');await tap('menu');await returnHome(page);
    assert.equal((await read()).mode,'home');await tap('home-route');
    if(id===18)await tap('chapter-1');
    await tap('level-4');state=await read();assert.equal(state.mode,'play');assert.equal(state.level.id,4);
    assert.equal(state.progress.cleared.length,id-1);
    results.push({host:native?'wechat-canvas-browser':'web',level:id,passed:true});
    await context.close();
  }
  assert.deepEqual(errors,[]);
  await fs.writeFile(new URL('interaction-report.json',out),JSON.stringify({passed:true,results,errors},null,2));
  console.log({passed:true,results,errors});
}finally{await browser.close();}
