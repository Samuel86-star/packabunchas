import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
const out=new URL('../validation/fragment-flight/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
  for(const profile of [{name:'web',native:false,width:390,height:844},{name:'wechat',native:true,width:390,height:844},{name:'short',native:true,width:320,height:568}])for(const id of [3,6,9,12]){
    const realtime=profile.name==='wechat'&&id===6,context=await browser.newContext({viewport:{width:profile.width,height:profile.height},hasTouch:true,isMobile:true,...(realtime?{recordVideo:{dir:new URL('video/',out).pathname,size:{width:390,height:844}}}:{})}),page=await context.newPage();
    const key=profile.native?'packabunchas.rescue.wechat.v1':SAVE_KEY,save=freshSave(),l=LEVELS[id-1],last=l.pieces.at(-1);
    for(let n=1;n<id;n++)save.cleared[n]=true;
    save.current=newAttempt(l);save.sound=false;
    for(const p of l.pieces){save.current.rotations[p.id]=0;if(p.id!==last.id)save.current.placements[p.id]={...l.solution[p.id]};}
    await page.addInitScript(({key,save})=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(key,JSON.stringify(save));sessionStorage.setItem('seeded','1');}window.paints=0;const clear=CanvasRenderingContext2D.prototype.clearRect;CanvasRenderingContext2D.prototype.clearRect=function(...args){paints++;return clear.apply(this,args);};},{key,save});
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto('http://127.0.0.1:8765/'+(profile.native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
    const ready=()=>page.waitForFunction(()=>!!window.render_game_to_text&&Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
    await ready();
    const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const screen=(x,y)=>page.evaluate(({x,y,native})=>{if(native){const v=wechatViewport();return {x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};}const b=document.querySelector('canvas').getBoundingClientRect();return {x:b.x+x*b.width/390,y:b.y+y*b.height/844};},{x,y,native:profile.native});
    const tap=async name=>{await page.waitForFunction(name=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===name&&!b.disabled),name);const b=(await read()).buttons.find(b=>b.id===name),p=await screen(b.x+b.w/2,b.y+b.h/2);await page.touchscreen.tap(p.x,p.y);await page.waitForTimeout(35);};
    const shot=async name=>page.screenshot({path:new URL(`${profile.name}-${id}-${name}.png`,out).pathname});
    await tap('home-continue');const s=await read(),p=s.pieces.find(p=>p.id===last.id),[cx,cy]=p.cells[0],b=s.level.geometry,pose=l.solution[last.id];
    const a=await screen(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u),z=await screen(b.x+(pose.x+cx+.5)*b.u,b.y+(pose.y+cy+.5)*b.u+Math.min(24,b.u*.25));
    const cdp=await context.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...a}]});
    for(let step=1;step<=5;step++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:a.x+(z.x-a.x)*step/5,y:a.y+(z.y-a.y)*step/5}]});
    await page.waitForTimeout(50);assert((await read()).preview?.valid);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(35);
    let openedDock=false;
    if(id===12){
      await page.evaluate(()=>advanceTime(3700));await shot('reward');assert.equal((await read()).mode,'postcard');assert((await read()).postcardCelebration);await tap('journey-next');await page.evaluate(()=>advanceTime(1320));assert.equal((await read()).mode,'chapter');await tap('level-13');
    }else{
      if(realtime)await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='reward'&&JSON.parse(render_game_to_text()).completionReward.elapsed>=140);
      else await page.evaluate(()=>{const s=JSON.parse(render_game_to_text());advanceTime(Math.max(0,1500-s.launchTime)+200);});
      assert.equal((await read()).mode,'reward');assert.equal((await read()).level.id,id);await shot('reveal');
      if(realtime)await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='play'&&s.completionReward?.elapsed>=740;});
      else await page.evaluate(()=>advanceTime(Math.max(0,740-JSON.parse(render_game_to_text()).completionReward.elapsed)));
      assert.equal((await read()).mode,'play');assert.equal((await read()).level.id,id+1);await shot('flight');
      if(profile.name==='web'&&id===6){
        await tap('reward-album');assert.equal((await read()).mode,'album');assert.equal((await read()).buttons.find(b=>b.id==='album-return').label,'返回第 07 关');
        await tap('album-card-1');await tap('scene-back');await tap('album-return');openedDock=true;
      }else{
        if(realtime)await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.completionReward?.elapsed>=1000;});
        else await page.evaluate(()=>advanceTime(Math.max(0,1050-JSON.parse(render_game_to_text()).completionReward.elapsed)));
        await shot('receipt');
        if(realtime)await page.waitForFunction(()=>JSON.parse(render_game_to_text()).completionReward===null);
        else await page.evaluate(()=>advanceTime(300));
      }
      assert.equal((await read()).completionReward,null);await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='hint'),null,{polling:20});
    }
    assert.equal((await read()).journey.chapters[0].fragments.count,id/3);
    assert.equal((await read()).mode,'play');assert.equal((await read()).level.id,id+1);assert(!(await read()).buttons.some(b=>b.id==='next'));
    await page.reload();await ready();assert.equal((await read()).mode,'home');await tap('home-continue');
    assert.equal((await read()).completionReward,null);await page.evaluate(()=>advanceTime(0));
    const settled=await page.evaluate(()=>paints);await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>paints),settled);
    await tap('menu');await tap('modal-home');await tap('home-album');await shot('album');await tap('album-card-1');assert.equal((await read()).mode,'postcard');await shot('postcard');
    assert.deepEqual((await read()).buttons.map(b=>b.id),['menu','scene-back']);
    await tap('scene-back');await tap('album-return');await tap('home-continue');
    assert.equal((await read()).level.id,id+1);assert.equal((await read()).mode,'play');
    results.push({host:profile.name,milestone:id,openedDock,passed:true});const video=page.video();await context.close();if(video)await fs.copyFile(await video.path(),new URL('fragment-flight.webm',out));
  }
  assert.deepEqual(errors,[]);await fs.writeFile(new URL('interaction-report.json',out),JSON.stringify({passed:true,results,errors},null,2));console.log({passed:true,cases:results.length,errors});
}finally{await browser.close();}
