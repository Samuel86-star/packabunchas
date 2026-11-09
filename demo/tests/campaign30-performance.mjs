import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';

const out=new URL('file:///tmp/xingji-campaign30-performance/');
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),runs=[],errors=[];
const stats=values=>{const a=[...values].sort((a,b)=>a-b);return {count:a.length,p50:a[Math.floor(a.length*.5)]??0,p95:a[Math.min(a.length-1,Math.floor(a.length*.95))]??0,max:a.at(-1)??0};};
try{
  for(let run=0;run<3;run++){
    const context=await browser.newContext({viewport:{width:428,height:926},deviceScaleFactor:2,hasTouch:true,isMobile:true,...(run===1?{recordVideo:{dir:new URL('video/',out).pathname,size:{width:428,height:926}}}:{})}),page=await context.newPage();
    const end=[12,24,30][run],l=LEVELS[end-1],last=l.pieces.at(-1),save=freshSave();save.sound=false;
    for(let id=1;id<end;id++)save.cleared[id]=true;
    save.current=newAttempt(l);save.current.placements=structuredClone(l.solution);delete save.current.placements[last.id];save.current.rotations[last.id]=0;
    for(const [id,pose] of Object.entries(save.current.placements))save.current.rotations[id]=pose.r;
    await page.addInitScript(save=>{
      localStorage.setItem('packabunchas.rescue.wechat.v1',JSON.stringify(save));
      const raf=requestAnimationFrame,cancel=cancelAnimationFrame,pending=new Set(),clear=CanvasRenderingContext2D.prototype.clearRect;
      window.frameProfile={samples:[],maxPending:0,painted:0,record:false,storage:[]};
      CanvasRenderingContext2D.prototype.clearRect=function(...args){frameProfile.painted++;return clear.apply(this,args);};
      window.requestAnimationFrame=fn=>{
        const id=raf(at=>{
          pending.delete(id);const p=frameProfile,painted=p.painted,start=performance.now();fn(at);const cost=performance.now()-start;
          if(p.record){const s=JSON.parse(render_game_to_text());p.samples.push({at,cost,painted:p.painted>painted,mode:s.mode,level:s.level.id,reward:s.completionReward?.elapsed??null,transition:s.chapterTransition?.kind??null,pending:pending.size});}
        });pending.add(id);if(frameProfile.record)frameProfile.maxPending=Math.max(frameProfile.maxPending,pending.size);return id;
      };
      window.cancelAnimationFrame=id=>{pending.delete(id);cancel(id);};
      const set=Storage.prototype.setItem;
      Storage.prototype.setItem=function(...args){const start=performance.now();try{return set.apply(this,args);}finally{if(frameProfile.record)frameProfile.storage.push(performance.now()-start);}};
    },save);
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto('http://127.0.0.1:8765/spikes/wechat-minigame/tests/browser-harness.html');
    await waitForResources(page,{flush:false});
    const point=async id=>page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id),v=wechatViewport();return {x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);
    let pt=await point('home-continue');await page.touchscreen.tap(pt.x,pt.y);await waitForResources(page,{flush:false});await page.waitForFunction(()=>JSON.parse(render_game_to_text()).mode==='play');
    const coords=await page.evaluate(({id,pose})=>{const s=JSON.parse(render_game_to_text()),p=s.pieces.find(p=>p.id===id),b=s.level.geometry,v=wechatViewport(),[cx,cy]=p.cells[0],screen=(x,y)=>({x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale});return {from:screen(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u),to:screen(b.x+(pose.x+cx+.5)*b.u,b.y+(pose.y+cy+.5)*b.u+Math.min(24,b.u*.25))};},{id:last.id,pose:l.solution[last.id]});
    const cdp=await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...coords.from}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,...coords.to}]});
    await page.waitForFunction(()=>JSON.parse(render_game_to_text()).preview?.valid);
    await page.evaluate(()=>{frameProfile.record=true;});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    // Poll on a timer: Playwright's default RAF polling would itself be counted
    // as a second animation chain by the instrumentation above.
    await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='postcard'&&!s.chapterTransition;},null,{polling:20});
    await page.waitForTimeout(300);pt=await point('journey-next');await page.touchscreen.tap(pt.x,pt.y);await waitForResources(page,{flush:false});
    await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='chapter'&&!s.chapterTransition;},null,{polling:20});await page.waitForTimeout(100);
    const data=await page.evaluate(()=>{frameProfile.record=false;return frameProfile;});
    const flight=data.samples.filter(s=>s.painted),painted=flight;
    const phases=Object.fromEntries(['launch','reward','postcard','travel','chapter'].map(mode=>{const rows=data.samples.filter(s=>s.mode===mode&&s.painted);return [mode,{frames:rows.length,cpuMs:stats(rows.map(s=>s.cost)),intervalMs:stats(rows.slice(1).map((s,i)=>s.at-rows[i].at))}];}));
    runs.push({run,level:end,phases,maxPending:data.maxPending,paintCallbacks:flight.length,paintedFrames:painted.length,callbackMs:stats(flight.map(s=>s.cost)),intervalMsIncludingPostcardPause:stats(painted.slice(1).map((s,i)=>s.at-painted[i].at)),storageMs:stats(data.storage),samples:data.samples});
    assert.equal(data.maxPending,1,'one frame chain through reward and next-level entry');
    const n=await page.evaluate(()=>frameProfile.painted);await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>frameProfile.painted),n,'no rendering after delivery');
    const video=page.video();await context.close();if(video)await fs.copyFile(await video.path(),new URL('chapter-journey.webm',out));
  }
  assert.deepEqual(errors,[]);
  const report={passed:true,host:'Chromium WeChat adapter, 428x926 DPR2; callback CPU excludes deferred GPU work',runs,errors};
  await fs.writeFile(new URL('performance.json',out),JSON.stringify(report,null,2));
  console.log(JSON.stringify({...report,runs:runs.map(({samples,...rest})=>rest)},null,2));
}finally{await browser.close();}
