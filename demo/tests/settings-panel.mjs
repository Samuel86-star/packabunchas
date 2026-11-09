import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const out=new URL('../validation/settings-close-only/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
  for(const native of [false,true]){
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto('http://127.0.0.1:8765/'+(native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
    await page.waitForFunction(()=>!!window.render_game_to_text);
    await waitForResources(page);
    const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const pos=async(x,y)=>page.evaluate(({x,y,native})=>{
      if(native){const v=wechatViewport();return {x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};}
      const b=document.querySelector('canvas').getBoundingClientRect();return {x:b.x+x*b.width/390,y:b.y+y*b.height/844};
    },{x,y,native});
    const click=async id=>{await waitForResources(page);const b=(await state()).buttons.find(b=>b.id===id);assert(b,id);const p=await pos(b.x+b.w/2,b.y+b.h/2);await page.mouse.click(p.x,p.y);await waitForResources(page);await page.evaluate(()=>advanceTime(0));};
    await click('home-continue');const before=await state(),hint=before.buttons.find(b=>b.id==='hint');await click('menu');
    assert.deepEqual((await state()).buttons.filter(b=>['modal-close','modal-dismiss'].includes(b.id)).map(b=>b.id),['modal-dismiss']);
    await waitForResources(page);await page.screenshot({path:new URL((native?'native':'web')+'-play.png',out).pathname});
    if(!native){assert.equal(await page.locator('#control-modal-sound').getAttribute('role'),'switch');const checked=await page.locator('#control-modal-sound').getAttribute('aria-checked');await click('modal-sound');assert.notEqual(await page.locator('#control-modal-sound').getAttribute('aria-checked'),checked);}
    const left=(await state()).buttons.find(b=>b.id==='modal-outside-left'),inside=await pos(left.x+left.w+8,left.y+65),outside=await pos(left.x+left.w/2,left.y+left.h/2);
    await page.mouse.click(inside.x,inside.y);await waitForResources(page);await page.evaluate(()=>advanceTime(0));assert.equal((await state()).modal,'menu');
    await page.mouse.move(outside.x,outside.y);await page.mouse.down();await page.mouse.move(inside.x,inside.y,{steps:4});await page.mouse.up();await page.evaluate(()=>advanceTime(0));assert.equal((await state()).modal,'menu');
    const under=await pos(hint.x+hint.w/2,hint.y+hint.h/2);await page.mouse.click(under.x,under.y);await waitForResources(page);await page.evaluate(()=>advanceTime(0));assert.equal((await state()).modal,null);assert(!(await state()).hintUsed);assert.deepEqual((await state()).pieces,before.pieces);
    for(const edge of ['top','bottom','left','right']){await click('menu');await click('modal-outside-'+edge);assert.equal((await state()).modal,null);}
    await click('menu');await click('modal-restart-confirm');await click('modal-outside-top');assert.equal((await state()).modal,null);assert.deepEqual((await state()).pieces,before.pieces);
    await click('menu');await click('modal-dismiss');assert.equal((await state()).modal,null);
    results.push({host:native?'wechat-canvas-browser':'web',passed:true});await page.close();
  }
  assert.deepEqual(errors,[]);await fs.writeFile(new URL('interaction-report.json',out),JSON.stringify({passed:true,results,errors},null,2));console.log({passed:true,results,errors});
}finally{await browser.close();}
