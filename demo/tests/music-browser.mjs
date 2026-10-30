import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const output='/tmp/xingji-music-browser',base=process.env.GAME_URL??'http://127.0.0.1:8769';await mkdir(output,{recursive:true});
// Permit the native adapter's non-gesture attempt; real WeChat autoplay still
// needs device acceptance. The web entry must retain its own gesture gate.
const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});const reports=[];
try{
for(const host of ['web','native','ios']){
 const native=host!=='web',ios=host==='ios';
 const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await page.addInitScript(({native,ios})=>{
  if(ios)window.__wechatTestDevice={deviceInfo:{platform:'ios'}};
  const Original=window.Audio;window.testAudio=[];window.handoffFault={fired:false,recovered:false};
  window.Audio=function(...args){
   const a=new Original(...args),play=a.play.bind(a),pause=a.pause.bind(a);
   if(native){
    a.onTimeUpdate=f=>a.addEventListener('timeupdate',f);a.offTimeUpdate=f=>a.removeEventListener('timeupdate',f);
    a.play=()=>{if(a===handoffFault.player){delete a.paused;handoffFault.recovered=true;}return play();};
    a.pause=()=>{
     if(!handoffFault.fired&&a.loop){
      const incoming=testAudio.find(p=>p!==a&&p.loop&&!p.paused&&p.volume>0);
      if(incoming){
       handoffFault.fired=true;handoffFault.player=incoming;handoffFault.at=incoming.currentTime;
       // Freeze real playback but expose the stale paused=false seen on iPhone.
       incoming.pause();Object.defineProperty(incoming,'paused',{get:()=>false,configurable:true});
      }
     }
     return pause();
    };
   }
   testAudio.push(a);return a;
  };
  const C=window.AudioContext;window.audioStats={sources:0,buffers:0,oscillators:0};
  window.AudioContext=function(...args){const a=new C(...args);for(const [method,key] of [['createBufferSource','sources'],['createBuffer','buffers'],['createOscillator','oscillators']]){const f=a[method].bind(a);a[method]=(...v)=>{audioStats[key]++;return f(...v);};}return a;};
 },{native,ios});
 const route=native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/?preview=cozy-audio-20261028';
 await page.goto(base+'/'+route);await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
 async function click(id){
  if(!native){await page.locator('#control-'+id).click();return;}
  await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id),id);
  const p=await page.evaluate(id=>{const b=JSON.parse(render_game_to_text()).buttons.find(b=>b.id===id),v=wechatViewport();if(!b)throw Error('Missing '+id);return {x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);await page.mouse.click(p.x,p.y);
 }
 await page.waitForFunction(()=>!JSON.parse(render_game_to_text()).homeArrival);
 if(native)await page.waitForFunction(()=>testAudio[0]?.volume>.27&&testAudio[0].currentTime>.1);
 else assert.equal(await page.evaluate(()=>testAudio.length),0,'web still waits for a gesture even when the browser permits autoplay');
 await click('menu');await page.waitForFunction(()=>testAudio[0]?.volume>.27&&testAudio[0].currentTime>.1);
 await click('modal-sound');assert(!await page.evaluate(()=>testAudio[0].paused),'effects off must not stop music');
 await click('modal-music');assert(await page.evaluate(()=>testAudio[0].paused&&testAudio[0].volume===0));
 await click('modal-music');await page.waitForFunction(()=>!testAudio[0].paused);
 await click('modal-sound');await page.screenshot({path:output+'/'+host+'-settings.png'});
 await click('modal-dismiss');await click('home-continue');
 await page.waitForFunction(()=>testAudio.filter(a=>a.loop).length===2&&testAudio[1].volume>.01&&testAudio[0].volume>0);
 await page.waitForFunction(ios=>testAudio[0].volume===0&&testAudio[0].paused===!ios&&testAudio[1].volume>.2,ios);
 let handoffRecovery;
 if(ios){
  const at=await page.evaluate(()=>testAudio[1].currentTime);await page.waitForTimeout(2500);
  assert(await page.evaluate(at=>!handoffFault.fired&&testAudio[1].currentTime>at+2&&!testAudio[1].paused,at),'iOS prevents the cross-player pause instead of waiting for recovery');
  handoffRecovery={prevented:true};
 }else if(native){
  await page.waitForFunction(()=>handoffFault.fired&&handoffFault.recovered&&handoffFault.player.currentTime>handoffFault.at+.5);
  handoffRecovery=await page.evaluate(()=>({stalledAt:handoffFault.at,resumedAt:handoffFault.player.currentTime}));
  // A fresh gesture renews the separate one-retry budget for the pause test below.
  await click('menu');await click('modal-dismiss');
 }
 const audio=await page.evaluate(()=>testAudio.filter(a=>a.loop).map(a=>({src:a.src,duration:a.duration,loop:a.loop,volume:a.volume,paused:a.paused})));
 assert(audio.every(a=>Math.abs(a.duration-18.82353)<.1&&a.loop));
 await page.evaluate(()=>{testAudio[1].currentTime=testAudio[1].duration-.3;});await page.waitForFunction(()=>testAudio[1].currentTime>.1&&testAudio[1].currentTime<2&&!testAudio[1].paused);
 // Reproduce a host-side pause while our scene still requests puzzle BGM.
 await page.evaluate(()=>{const p=testAudio.find(a=>a.loop&&a.src.endsWith('quiet-orbit.mp3'));p.pause();});
 await page.waitForFunction(()=>{const p=testAudio.find(a=>a.loop&&a.src.endsWith('quiet-orbit.mp3'));return !p.paused&&p.volume>.2;});
 const resumedAt=await page.evaluate(()=>testAudio.find(a=>a.loop&&a.src.endsWith('quiet-orbit.mp3')).currentTime);
 await page.waitForTimeout(1800);
 assert(await page.evaluate(at=>{const p=testAudio.find(a=>a.loop&&a.src.endsWith('quiet-orbit.mp3'));return !p.paused&&p.currentTime>at+1&&p.volume>.2;},resumedAt),'recovery remains audible, not a brief restart');
 if(ios){
  await click('back');
  await page.waitForFunction(()=>testAudio[0].volume>.27&&testAudio[1].volume===0);
  const at=await page.evaluate(()=>testAudio[0].currentTime);await page.waitForTimeout(2500);
  assert(await page.evaluate(at=>!handoffFault.fired&&!testAudio[0].paused&&!testAudio[1].paused&&(testAudio[0].currentTime-at+testAudio[0].duration)%testAudio[0].duration>2,at),'returning to the route also avoids pausing the outgoing BGM');
 }
 await click('menu');await click('modal-music');await page.reload();await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).resources.phase==='ready');
 await click('menu');assert.equal(await page.evaluate(()=>testAudio.length),0,'music mute survives reload with effects enabled');
 await click('modal-dismiss');await click('home-continue');await click('menu');
 const stats=await page.evaluate(()=>audioStats);assert.equal(stats.oscillators,0);assert(stats.sources>0);assert(stats.buffers<=6);
 await page.screenshot({path:output+'/'+host+'-play-settings.png'});
 assert.deepEqual(errors,[]);reports.push({host,audio,stats,handoffRecovery,errors});await page.close();
}
await writeFile(output+'/report.json',JSON.stringify(reports,null,2));console.log(JSON.stringify(reports,null,2));
}finally{await browser.close();}
