import {waitForResources} from './resource-ready.mjs';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {newAttempt,orient} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';
const out=new URL('../validation/hint-panel/',import.meta.url);await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch(),results=[],errors=[];
try{
  for(const profile of [{name:'web',native:false,width:390,height:844},{name:'wechat',native:true,width:390,height:844},{name:'short',native:true,width:320,height:568}])for(const recovery of [false,true]){
    const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},hasTouch:true,isMobile:true}),page=await context.newPage();
    const level=LEVELS[recovery?7:1],save=freshSave(),key=profile.native?'packabunchas.rescue.wechat.v1':SAVE_KEY,name=profile.name+(recovery?'-remove':'-place');
    for(let id=1;id<level.id;id++)save.cleared[id]=true;
    save.current=newAttempt(level);save.sound=false;save.reducedMotion=true;
    if(recovery){save.current.placements.D={x:0,y:2,r:1};save.current.rotations.D=1;}
    await page.addInitScript(({key,save})=>{if(!sessionStorage.getItem('hint-panel-seed')){localStorage.setItem(key,JSON.stringify(save));sessionStorage.setItem('hint-panel-seed','1');}},{key,save});
    page.on('pageerror',e=>errors.push(name+': '+e));page.on('console',m=>{if(m.type()==='error')errors.push(name+': '+m.text());});
    await page.goto('http://127.0.0.1:8765/'+(profile.native?'spikes/wechat-minigame/tests/browser-harness.html':'demo/'));
    const ready=()=>waitForResources(page);
    await ready();
    const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
    const pos=(x,y)=>page.evaluate(({x,y,native})=>{
      if(native){const v=wechatViewport();return {x:v.offsetX+x*v.scale,y:v.offsetY+y*v.scale};}
      const b=document.querySelector('canvas').getBoundingClientRect();return {x:b.x+x*b.width/390,y:b.y+y*b.height/844};
    },{x,y,native:profile.native});
    const tap=async id=>{await waitForResources(page);
      await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id&&!b.disabled),id);
      const b=(await read()).buttons.find(b=>b.id===id),p=await pos(b.x+b.w/2,b.y+b.h/2);
      await page.touchscreen.tap(p.x,p.y);await waitForResources(page);await page.evaluate(()=>advanceTime(0));
    };
    const shot=async suffix=>{await waitForResources(page);return page.screenshot({path:new URL(`${name}-${suffix}.png`,out).pathname});};
    await tap('home-continue');const before=await read();await tap('hint');await shot('offer');
    assert.deepEqual((await read()).buttons.filter(b=>!b.id.startsWith('modal-outside')).map(b=>b.id),['modal-dismiss','modal-use-hint']);
    await tap('modal-outside-bottom');assert.equal((await read()).modal,null);assert(!(await read()).hintUsed);
    await tap('hint');await tap('modal-dismiss');assert.deepEqual((await read()).pieces,before.pieces);
    await tap('hint');await tap('modal-use-hint');let s=await read();const hint=s.hint;
    assert.equal(hint.type,recovery?'remove':'place');assert(s.assisted&&s.hintUsed);assert.deepEqual(s.pieces,before.pieces);
    await shot('revealed');await tap('hint');await shot('replay');await tap('modal-show-hint');assert.equal((await read()).selected,hint.id);
    s=await read();const p=s.pieces.find(p=>p.id===hint.id),[cx,cy]=p.cells[0],b=s.level.geometry;
    const a=await pos(p.view.x+(cx+.5)*p.view.u,p.view.y+(cy+.5)*p.view.u);
    let target;
    if(recovery){const height=profile.native?await page.evaluate(()=>wechatViewport().logicalHeight):844;target={x:195,y:641*height/844};}
    else{const cells=orient(level.pieces.find(p=>p.id===hint.id).cells,hint.pose.r),w=Math.max(...cells.map(p=>p[0]))+1,h=Math.max(...cells.map(p=>p[1]))+1;target={x:b.x+(hint.pose.x+w/2)*b.u,y:b.y+(hint.pose.y+h/2)*b.u+Math.min(24,b.u*.25)};}
    const z=await pos(target.x,target.y),cdp=await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,...a}]});
    for(let step=1;step<=6;step++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:a.x+(z.x-a.x)*step/6,y:a.y+(z.y-a.y)*step/6}]});
    await page.evaluate(()=>advanceTime(0));
    if(!recovery)assert.equal((await read()).preview?.hint,true);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.evaluate(()=>advanceTime(400));
    assert.deepEqual((await read()).pieces.find(p=>p.id===hint.id).placed,recovery?null:hint.pose);
    await tap('hint');assert(!(await read()).buttons.some(b=>b.id==='modal-show-hint'));await shot('resolved');
    await tap('modal-dismiss');await tap('undo');await tap('hint');assert((await read()).buttons.some(b=>b.id==='modal-show-hint'));await tap('modal-dismiss');
    await tap('menu');await tap('modal-restart-confirm');await tap('modal-restart');await tap('hint');await shot('spent');
    assert(!(await read()).buttons.some(b=>['modal-use-hint','modal-show-hint'].includes(b.id)));
    await tap('modal-rules');assert.equal((await read()).modal,'rules');await tap('modal-outside-top');assert.equal((await read()).mode,'play');
    await page.reload();await ready();await tap('home-continue');await tap('hint');assert((await read()).hintUsed);assert(!(await read()).buttons.some(b=>b.id==='modal-use-hint'));
    results.push({host:profile.name,recovery,passed:true});await context.close();
  }
  assert.deepEqual(errors,[]);await fs.writeFile(new URL('interaction-report.json',out),JSON.stringify({passed:true,results,errors},null,2));console.log({passed:true,cases:results.length,errors});
}finally{await browser.close();}
