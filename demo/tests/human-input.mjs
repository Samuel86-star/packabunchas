import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {LEVELS} from '../levels.js';
import {newAttempt,orient} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';
const out='/tmp/packabunchas-demo/human-input';await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true}),failures=[],errors=[],counts={mouse:0,touch:0,hints:0,chains:0};
function fixture(level){const save=freshSave();for(let i=1;i<level.id;i++)save.cleared[i]=true;save.current=newAttempt(level);return save;}
async function open(context,save){
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(({key,save})=>{if(!sessionStorage.getItem('fixture')){localStorage.setItem(key,JSON.stringify(save));sessionStorage.setItem('fixture','1');}},{key:SAVE_KEY,save});
  await page.goto(process.env.DEMO_URL??'http://127.0.0.1:8765/demo/');await page.locator('#control-home-continue').click();
  const read=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
  const bounds=await page.locator('canvas').boundingBox(),at=([x,y])=>({x:bounds.x+x*bounds.width/390,y:bounds.y+y*bounds.height/844});
  return {page,read,at};
}
async function gesture(page,at,from,points,touch){
  const start=at(from),cdp=touch?await page.context().newCDPSession(page):null;
  if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...start,id:1}]});
  else{await page.mouse.move(start.x,start.y);await page.mouse.down();}
  for(const p of points){const end=at(p);if(touch)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...end,id:1}]});else await page.mouse.move(end.x,end.y);}
  return async()=>{if(touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();}else await page.mouse.up();};
}
async function check(name,fn){try{await fn();}catch(e){failures.push({name,error:e.message});}}
try{
  const desktop=await browser.newContext({viewport:{width:800,height:844}});
  // Isolate transaction and hysteresis boundaries before the larger gesture matrix.
  for(const scenario of ['adjacent-jitter','capture-lost-withdraw','tray-noop','reposition','hint-undo-redrag'])await check(scenario,async()=>{
    const save=fixture(LEVELS[0]),{page,read,at}=await open(desktop,save);
    try{
      if(scenario==='hint-undo-redrag'){await page.locator('#control-hint').click();await page.locator('#control-modal-use-hint').click();}
      const initial=await read(),a=initial.pieces[0],b=initial.level.geometry,from=[a.view.x+a.view.u/2,a.view.y+a.view.u/2];
      let end=[b.x+b.u/2,b.y+b.u/2];
      if(scenario==='adjacent-jitter')end[1]=b.y+.99*b.u;
      const release=await gesture(page,at,from,[end],false);
      if(scenario==='adjacent-jitter'){
        assert.equal((await read()).preview.pose.y,0);const p=at([end[0],end[1]+b.u*.02]);await page.mouse.move(p.x,p.y);
        assert.equal((await read()).preview.pose.y,0,'tiny motion must not switch to adjacent legal row');
        const q=at([end[0],b.y+b.u*1.5]);await page.mouse.move(q.x,q.y);assert.equal((await read()).preview.pose.y,1,'deliberate movement must switch rows');
      }
      if(scenario==='capture-lost-withdraw'){
        await page.evaluate(()=>document.querySelector('canvas').releasePointerCapture(1));await page.mouse.move(15,300);
        assert.equal((await read()).preview?.valid??false,false,'moving outside canvas must withdraw the old snap');
      }
      if(scenario==='tray-noop'){const p=at(from);await page.mouse.move(p.x,p.y);}
      await release();
      if(scenario==='capture-lost-withdraw')assert.equal((await read()).pieces[0].placed,null);
      if(scenario==='tray-noop'){assert.equal((await read()).undoCount,0);assert(!((await read()).notice??'').includes('放不下'),'returning to the tray is not a failed placement');}
      if(scenario==='reposition'||scenario==='hint-undo-redrag'){
        if(scenario==='hint-undo-redrag'){
          await page.locator('#control-undo').click();assert((await read()).hintUsed);assert.equal((await read()).pieces[0].placed,null);
          const finish=await gesture(page,at,from,[[b.x+b.u,b.y+b.u/2]],false);await finish();assert((await read()).pieces[0].placed);
        }else{
          const s=await read(),v=s.pieces[0].view,finish=await gesture(page,at,[v.x+v.u/2,v.y+v.u/2],[[b.x+b.u/2,b.y+b.u*1.5]],false);await finish();
          assert.equal((await read()).landing?.boarded,false,'reposition must not report another boarding');
          await page.locator('#control-undo').click();assert.deepEqual((await read()).pieces[0].placed,{x:0,y:0,r:0});
          const next=await read(),v2=next.pieces[0].view,returnToTray=await gesture(page,at,[v2.x+v2.u/2,v2.y+v2.u/2],[from],false);await returnToTray();assert.equal((await read()).pieces[0].placed,null);
        }
      }
      counts.chains++;
    }finally{await page.close();}
  });
  await desktop.close();
  if(!process.env.FOCUSED_ONLY)for(const touch of [false,true]){
    const context=await browser.newContext({viewport:touch?{width:320,height:568}:{width:800,height:844},hasTouch:touch,isMobile:touch});
    for(const l of LEVELS.filter(l=>!process.env.AUDIT_LEVEL||l.id===Number(process.env.AUDIT_LEVEL))){
      for(const piece of l.pieces)for(const sample of [0,1,2])await check(`${touch?'touch':'mouse'} L${l.id} ${piece.id} grip${sample}`,async()=>{
        const save=fixture(l);save.current.placements=structuredClone(l.solution);delete save.current.placements[piece.id];
        for(const p of l.pieces)save.current.rotations[p.id]=0;
        const {page,read,at}=await open(context,save);
        try{
          const s=await read(),p=s.pieces.find(p=>p.id===piece.id),b=s.level.geometry,cells=p.cells,[cx,cy]=cells[sample===0?0:sample===1?Math.floor(cells.length/2):cells.length-1];
          const frac=[.08,.5,.92][sample],pose=l.solution[piece.id],jx=[-.18,.15,.18][sample],jy=[-.18,.15,-.18][sample];
          const from=[p.view.x+(cx+frac)*p.view.u,p.view.y+(cy+frac)*p.view.u];
          const end=[b.x+(pose.x+cx+frac+jx)*b.u,b.y+(pose.y+cy+frac+jy)*b.u];
          const points=[[from[0]+3,from[1]-12],[(from[0]+end[0])/2+7,(from[1]+end[1])/2],end,[end[0]+1,end[1]-1]];
          const release=await gesture(page,at,from,points,touch),before=await read();
          assert(before.preview?.valid,'imprecise intended landing should snap');assert.deepEqual(before.preview.pose,pose);
          assert.deepEqual(before.drag.display,{x:b.x+pose.x*b.u,y:b.y+pose.y*b.u,r:pose.r,snapped:true});
          await release();const after=await read();assert.deepEqual(after.pieces.find(p=>p.id===piece.id).placed,pose);assert.equal(after.undoCount,1);assert.equal(after.drag,null);
          counts[touch?'touch':'mouse']++;
        }finally{await page.close();}
      });
      await check(`${touch?'touch':'mouse'} L${l.id} hint`,async()=>{
        const {page,read,at}=await open(context,fixture(l));
        try{
          await page.locator('#control-hint').click();await page.locator('#control-modal-use-hint').click();
          const s=await read(),p=s.pieces.find(p=>p.id===s.hint.id),b=s.level.geometry,[cx,cy]=p.cells.at(-1),cells=orient(l.pieces.find(piece=>piece.id===p.id).cells,s.hint.pose.r);
          const w=Math.max(...cells.map(c=>c[0]))+1,h=Math.max(...cells.map(c=>c[1]))+1;
          const release=await gesture(page,at,[p.view.x+(cx+.85)*p.view.u,p.view.y+(cy+.85)*p.view.u],[[b.x+(s.hint.pose.x+w/2)*b.u+5,b.y+(s.hint.pose.y+h/2)*b.u-5]],touch);
          assert.deepEqual((await read()).preview?.pose,s.hint.pose);await release();assert.deepEqual((await read()).pieces.find(p=>p.id===s.hint.id).placed,s.hint.pose);assert((await read()).hintUsed);counts.hints++;
        }finally{await page.close();}
      });
      console.log(JSON.stringify({progress:`${touch?'touch':'mouse'} level ${l.id}`,counts,failures:failures.length}));
    }
    await context.close();
  }
  const report={passed:!failures.length&&!errors.length,counts,failures,errors};await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));assert.equal(failures.length,0);assert.deepEqual(errors,[]);
}finally{await browser.close();}
