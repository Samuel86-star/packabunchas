import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const out=pathToFileURL((process.env.SETTINGS_OUTPUT??'/tmp/packabunchas-settings-panel')+'/');await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
  for(const native of [false,true]){
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto((process.env.GAME_URL??'http://127.0.0.1:8765')+'/'+(native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
    await page.waitForFunction(()=>!!window.render_game_to_text);
    await waitForResources(page);
    const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const pos=async(x,y)=>page.evaluate(({x,y})=>{
      const v=typeof wechatViewport==='function'?wechatViewport():JSON.parse(render_game_to_text()).viewport;
      const b=document.querySelector('canvas').getBoundingClientRect();return {x:b.x+v.offsetX+x*v.scale,y:b.y+v.offsetY+y*v.scale};
    },{x,y});
    const click=async id=>{await waitForResources(page);const b=(await state()).buttons.find(b=>b.id===id);assert(b,id);const p=await pos(b.x+b.w/2,b.y+b.h/2);await page.mouse.click(p.x,p.y);await waitForResources(page);await page.evaluate(()=>advanceTime(0));};
    await click('home-continue');const before=await state(),hint=before.buttons.find(b=>b.id==='hint');await click('menu');
    assert.deepEqual((await state()).buttons.map(b=>b.id),['modal-music','modal-sound','modal-motion','modal-rules','modal-restart-confirm','modal-resume']);
    await waitForResources(page);await page.screenshot({path:new URL((native?'native':'web')+'-play.png',out).pathname});
    if(!native){assert.equal(await page.locator('#control-modal-sound').getAttribute('role'),'switch');const checked=await page.locator('#control-modal-sound').getAttribute('aria-checked');await click('modal-sound');assert.notEqual(await page.locator('#control-modal-sound').getAttribute('aria-checked'),checked);}
    const first=(await state()).buttons.find(b=>b.id==='modal-music'),inside=await pos(first.x+first.w/2,first.y-10),outside={x:2,y:2};
    await page.mouse.click(inside.x,inside.y);await waitForResources(page);await page.evaluate(()=>advanceTime(0));assert.equal((await state()).modal,'menu');
    await page.mouse.move(outside.x,outside.y);await page.mouse.down();await page.mouse.move(inside.x,inside.y,{steps:4});await page.mouse.up();await page.evaluate(()=>advanceTime(0));assert.equal((await state()).modal,'menu');
    const under=await pos(hint.x+hint.w/2,hint.y+hint.h/2);await page.mouse.click(under.x,under.y);await waitForResources(page);await page.evaluate(()=>advanceTime(0));assert.equal((await state()).modal,'menu');assert(!(await state()).hintUsed);assert.deepEqual((await state()).pieces,before.pieces);
    for(const [x,y] of [[2,2],[388,2],[2,842],[388,842]]){await page.mouse.click(x,y);await page.evaluate(()=>advanceTime(0));assert.equal((await state()).modal,'menu');}
    await click('modal-restart-confirm');await page.mouse.click(2,2);await page.evaluate(()=>advanceTime(0));assert.equal((await state()).modal,'restart-confirm');await click('modal-0');assert.equal((await state()).modal,'menu');assert.deepEqual((await state()).pieces,before.pieces);assert.equal((await state()).undoCount,before.undoCount);
    await click('modal-resume');assert.equal((await state()).modal,null);
    await click('back');await click('menu');await click('modal-outside-top');assert.equal((await state()).modal,null,'browsing backdrop dismisses to the opening scene');
    results.push({host:native?'direct-built-runtime-adapter (not game.js dock boot)':'web',passed:true});await page.close();
  }
  assert.deepEqual(errors,[]);await fs.writeFile(new URL('interaction-report.json',out),JSON.stringify({passed:true,results,errors},null,2));console.log({passed:true,results,errors});
}finally{await browser.close();}
