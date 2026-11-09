import {waitForResources} from './resource-ready.mjs';
// Actual browser touch input; the WeChat host exercises the built adapter, not a phone SDK.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
const out=new URL(process.env.DISCOVERY_ARTIFACTS_URL??'../validation/level-discovery/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),errors=[],results=[];
try{
  for(const profile of [{name:'web',native:false,width:390,height:844},{name:'wechat',native:true,width:390,height:844},{name:'wechat-short',native:true,width:320,height:568}]){
    const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},hasTouch:true,isMobile:true});
    const page=await context.newPage(),save=freshSave(),key=profile.native?'packabunchas.rescue.wechat.v1':SAVE_KEY;
    for(let id=1;id<=6;id++)save.cleared[id]=save.independent[id]=true;
    save.current=newAttempt(LEVELS[6]);save.sound=false;
    await page.addInitScript(({save,key})=>{if(!sessionStorage.getItem('discovery-seeded')){localStorage.setItem(key,JSON.stringify(save));sessionStorage.setItem('discovery-seeded','1');}},{save,key});
    page.on('pageerror',e=>errors.push(`${profile.name}: ${e}`));
    page.on('console',m=>{if(m.type()==='error')errors.push(`${profile.name}: ${m.text()}`);});
    await page.goto('http://127.0.0.1:8765/'+(profile.native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
    const ready=async()=>{await waitForResources(page);};
    await ready();
    const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const screen=async(x,y)=>page.evaluate(({x,y,native})=>{
      if(native){const v=wechatViewport();return {x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};}
      const c=document.querySelector('canvas').getBoundingClientRect();return {x:c.x+x*c.width/390,y:c.y+y*c.height/844};
    },{x,y,native:profile.native});
    const click=async id=>{await waitForResources(page);
      await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id&&!b.disabled),id);
      const b=(await read()).buttons.find(b=>b.id===id),p=await screen(b.x+b.w/2,b.y+b.h/2);
      await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.waitForTimeout(35);
    };
    const shot=async name=>{await page.evaluate(()=>advanceTime(400));await waitForResources(page);await page.screenshot({path:new URL(`${profile.name}-${name}.png`,out).pathname});};
    const cdp=await context.newCDPSession(page);
    async function place(id,pose){
      let s=await read(),p=s.pieces.find(p=>p.id===id),[cx,cy]=p.cells[0];
      const tap=await screen(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u);
      await page.touchscreen.tap(tap.x,tap.y);await waitForResources(page);await page.waitForTimeout(35);
      for(let turns=0;(await read()).pieces.find(p=>p.id===id).rotation!==pose.r;turns++){assert(turns<4);await click('rotate');}
      s=await read();p=s.pieces.find(p=>p.id===id);[cx,cy]=p.cells[0];const b=s.level.geometry;
      const start=await screen(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u);
      const end=await screen(b.x+(pose.x+cx+.5)*b.u,b.y+(pose.y+cy+.5)*b.u+Math.min(24,b.u*.25));
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...start}]});
      for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:start.x+(end.x-start.x)*i/5,y:start.y+(end.y-start.y)*i/5}]});
      await page.waitForTimeout(50);assert((await read()).preview?.valid,`${profile.name} ${s.level.id}/${id} preview`);
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await waitForResources(page);await page.waitForTimeout(35);
      assert.deepEqual((await read()).pieces.find(p=>p.id===id).placed,pose);
    }
    await click('home-continue');let hull9,hullPixels9;
    for(const level of LEVELS.slice(6,12)){
      assert.equal((await read()).level.id,level.id);await shot(`level-${level.id}`);
      if(level.id===8){
        await place('D',{x:0,y:2,r:1});await click('hint');await click('modal-use-hint');
        assert.equal((await read()).hint.type,'remove');assert.equal((await read()).hint.id,'D');
        await shot('level-8-dead-end');await click('undo');assert.equal((await read()).pieces.find(p=>p.id==='D').placed,null);
      }
      if(level.id===9||level.id===10){
        const b=(await read()).level.geometry,top=await screen(b.x,b.y),bottom=await screen(b.x+b.w,b.y+b.h);
        const pixels=await page.screenshot({clip:{x:top.x,y:top.y,width:bottom.x-top.x,height:bottom.y-top.y}});
        if(level.id===9){hull9=b;hullPixels9=pixels;}
        else{assert.deepEqual(b,hull9);assert(pixels.equals(hullPixels9),'9/10 fixed cargo and empty hull must look identical');}
      }
      for(const p of level.pieces){
        await place(p.id,level.solution[p.id]);
        if(level.id===9&&p.id==='A'){
          const before=await read();await page.reload();await ready();await click('home-continue');
          assert.deepEqual((await read()).pieces.find(p=>p.id==='A').placed,level.solution.A);
          assert.equal((await read()).undoCount,before.undoCount);
          const persisted=JSON.parse(await page.evaluate(key=>localStorage.getItem(key),key));assert.equal(persisted.current.version,2);
        }
      }
      assert.equal((await read()).mode,'launch');
      if(level.id===9)await shot('launch-9');
      await page.evaluate(()=>advanceTime(3000));assert(!(await read()).buttons.some(b=>b.id==='next'));
      if(level.id===8){assert.equal((await read()).completionReward.friendLevel,level.id);await shot(`reward-${level.id}`);}
      if(level.id!==12){assert.equal((await read()).mode,'play');assert.equal((await read()).level.id,level.id+1);}
      if(level.id===12){assert.equal((await read()).mode,'postcard');assert((await read()).journey.friends.find(f=>f.level===12).unread);await shot('postcard');await click('journey-next');await page.evaluate(()=>advanceTime(1320));assert.equal((await read()).mode,'chapter');await click('level-13');}
    }
    assert.equal((await read()).level.id,13);assert.equal((await read()).mode,'play');
    await shot('level-13');
    assert((await read()).journey.friends.some(f=>f.level===8));assert((await read()).journey.friends.some(f=>f.level===12));
    assert.equal((await read()).progress.cleared.length,12);
    results.push({host:profile.name,levels:[7,8,9,10,11,12],passed:true});await context.close();
  }
  assert.deepEqual(errors,[]);
  await fs.writeFile(new URL('interaction-report.json',out),JSON.stringify({passed:true,results,errors},null,2));console.log({passed:true,results,errors});
}finally{await browser.close();}
