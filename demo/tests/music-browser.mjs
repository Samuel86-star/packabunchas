import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const output='/tmp/xingji-music-browser';await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true});const reports=[];
try{
for(const native of [false,true]){
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.addInitScript(()=>{
    const Original=window.Audio;window.testAudio=[];
    window.Audio=function(...args){const a=new Original(...args);window.testAudio.push(a);return a;};
  });
  await page.goto('http://127.0.0.1:8765/'+(native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
  await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).art.ship==='ready');
  async function click(id){
    if(!native){await page.locator('#control-'+id).click();return;}
    await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id),id);
    const p=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id),v=wechatViewport();return {x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);
    await page.mouse.click(p.x,p.y);
  }
  assert.equal(await page.evaluate(()=>testAudio.length),0);
  await click('menu');await page.waitForFunction(()=>testAudio[0]?.currentTime>.15);
  await click('modal-sound');assert(await page.evaluate(()=>testAudio[0].paused));
  await click('modal-sound');await page.waitForFunction(()=>!testAudio[0].paused);
  await click('modal-dismiss');await click('home-continue');
  assert.equal(await page.evaluate(()=>testAudio.length),1);
  await page.evaluate(()=>{testAudio[0].currentTime=testAudio[0].duration-.3;});
  await page.waitForFunction(()=>testAudio[0].currentTime>.15&&testAudio[0].currentTime<2&&!testAudio[0].paused);
  if(!native){
    await page.evaluate(()=>dispatchEvent(new Event('pagehide')));assert(await page.evaluate(()=>testAudio[0].paused));
    await page.evaluate(()=>dispatchEvent(new Event('pageshow')));await page.waitForFunction(()=>!testAudio[0].paused);
  }
  const audio=await page.evaluate(()=>({duration:testAudio[0].duration,loop:testAudio[0].loop,volume:testAudio[0].volume,readyState:testAudio[0].readyState}));
  assert(Math.abs(audio.duration-38.4)<.1);assert(audio.loop);assert.equal(audio.volume,.28);
  await page.screenshot({path:output+'/'+(native?'native':'web')+'.png'});
  await click('menu');await click('modal-sound');await page.reload();
  await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.length>0);
  await click('menu');assert.equal(await page.evaluate(()=>testAudio.length),0,'persisted mute remains silent after reload');
  assert.deepEqual(errors,[]);reports.push({host:native?'native browser harness':'web',...audio,errors});await page.close();
}
await writeFile(output+'/report.json',JSON.stringify(reports,null,2));console.log(JSON.stringify(reports,null,2));
}finally{await browser.close();}
