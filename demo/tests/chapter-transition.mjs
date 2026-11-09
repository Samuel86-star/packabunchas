import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {newAttempt} from '../core.js';
const out=new URL('file:///tmp/xingji-chapter-browser/');await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
  for(const profile of [{name:'web',native:false,width:390,height:844},{name:'wechat',native:true,width:428,height:926},{name:'short',native:true,width:320,height:568}]){
    const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},deviceScaleFactor:2,hasTouch:true,isMobile:true}),page=await context.newPage();
    const key=profile.native?'packabunchas.rescue.wechat.v1':SAVE_KEY,save=freshSave(),l=LEVELS[11],last=l.pieces.at(-1);
    for(let n=1;n<12;n++)save.cleared[n]=true;save.current=newAttempt(l);save.sound=false;
    for(const p of l.pieces){save.current.rotations[p.id]=0;if(p.id!==last.id)save.current.placements[p.id]={...l.solution[p.id]};}
    await page.addInitScript(({key,save})=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(key,JSON.stringify(save));sessionStorage.setItem('seeded','1');}}, {key,save});
    page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await page.goto((process.env.GAME_URL??'http://127.0.0.1:8769')+'/'+(profile.native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
    const ready=()=>waitForResources(page);await ready();
    const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const screen=(x,y)=>page.evaluate(({x,y,native})=>{if(native){const v=wechatViewport();return {x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};}const b=document.querySelector('canvas').getBoundingClientRect();return {x:b.x+x*b.width/390,y:b.y+y*b.width/390};},{x,y,native:profile.native});
    const tap=async name=>{await waitForResources(page);await page.waitForFunction(name=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===name&&!b.disabled),name);const b=(await read()).buttons.find(b=>b.id===name),p=await screen(b.x+b.w/2,b.y+b.h/2);await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.waitForTimeout(35);};
    const shot=async name=>{await page.screenshot({path:new URL(`${profile.name}-${name}.png`,out).pathname});await fs.writeFile(new URL(`${profile.name}-${name}.json`,out),JSON.stringify(await read(),null,2));};
    const cdp=await context.newCDPSession(page);
    await tap('home-continue');const s=await read(),p=s.pieces.find(p=>p.id===last.id),[cx,cy]=p.cells[0],b=s.level.geometry,pose=l.solution[last.id];
    const from=await screen(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u),to=await screen(b.x+(pose.x+cx+.5)*b.u,b.y+(pose.y+cy+.5)*b.u+Math.min(24,b.u*.25));
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...from}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,...to}]});
    assert((await read()).preview.valid);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await waitForResources(page);
    await page.evaluate(()=>{const s=JSON.parse(render_game_to_text());advanceTime(Math.max(0,2400-s.launchTime)+200);});await shot('fragment');assert.equal((await read()).mode,'reward');
    await page.evaluate(()=>advanceTime(Math.max(0,740-JSON.parse(render_game_to_text()).completionReward.elapsed)));await shot('flight');
    await page.evaluate(()=>advanceTime(Math.max(0,1100-JSON.parse(render_game_to_text()).completionReward.elapsed)));await shot('receipt');
    await page.evaluate(()=>advanceTime(Math.max(0,1360-JSON.parse(render_game_to_text()).completionReward.elapsed)+220));await shot('unfold');
    await page.evaluate(()=>advanceTime(800));await shot('postcard');assert.equal((await read()).buttons.find(b=>b.id==='journey-next').label,'前往回声星');
    assert.equal((await read()).completionReward,null);assert((await read()).journey.friends.find(f=>f.level===12).unread);
    await tap('journey-next');assert.equal((await read()).mode,'travel');await page.evaluate(()=>advanceTime(330));await shot('travel');
    await page.evaluate(()=>advanceTime(450));await shot('destination');await page.evaluate(()=>advanceTime(1320));assert.equal((await read()).mode,'chapter');
    await page.evaluate(()=>advanceTime(Math.max(0,1150-JSON.parse(render_game_to_text()).chapterTransition.elapsed)));await shot('guide');
    assert.equal((await read()).journey.chapterId,2);assert.equal((await read()).buttons.find(b=>b.id==='level-13').label,'第 13 关 · 出发');
    await page.reload();await ready();assert.equal((await read()).mode,'chapter');assert.equal((await read()).chapterTransition,null);
    await tap('friends');assert.equal((await read()).journey.selectedFriendLevel,12);assert(!(await read()).journey.friends.find(f=>f.level===12).unread);await shot('friend');await tap('return');assert.equal((await read()).journey.chapterId,2);
    await tap('level-13');
    // A current destination commits after the route focus and cabin fade.
    // Wait on the observable result, never advance the game clock to hide a stalled RAF.
    await page.waitForFunction(()=>{const s=JSON.parse(render_game_to_text());return s.mode==='play'&&s.level.id===13&&!s.routeDeparture&&!s.pageTransition;},null,{timeout:3000});
    assert.equal((await read()).mode,'play');assert.equal((await read()).level.id,13);await shot('level13');
    await page.reload();await ready();await tap('home-continue');assert.equal((await read()).level.id,13);
    results.push({profile:profile.name,passed:true});await context.close();
  }
  assert.deepEqual(errors,[]);await fs.writeFile(new URL('interaction-report.json',out),JSON.stringify({passed:true,results,errors},null,2));console.log({passed:true,results,errors});
}finally{await browser.close();}
