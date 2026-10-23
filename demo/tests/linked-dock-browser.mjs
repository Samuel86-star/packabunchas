import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const out=process.env.LINKED_OUT??'/tmp/linked-dock',browser=await chromium.launch({headless:true}),checks=[],errors=[];
await fs.mkdir(out,{recursive:true});
try{
 for(const [width,height,touch]of [[320,480,true],[375,548,true],[390,844,true],[430,932,true],[1280,900,false]]){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),page=await context.newPage(),cdp=touch?await context.newCDPSession(page):null;
  page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto('http://127.0.0.1:8766/demo/?sample=linked40');await page.waitForFunction(()=>window.render_game_to_text);
  await page.waitForFunction(()=>Object.values(JSON.parse(render_game_to_text()).art).every(s=>s==='ready'));
  await page.waitForFunction(async()=>(await import('/demo/linked-materials.js')).materialsReady());
  await page.evaluate(async()=>{
   const {LINKED_CAMPAIGN}=await import('/demo/linked-campaign.js'),ui=LINKED_CAMPAIGN.ui,draw=ui.tray,controls=ui.controls;
   ui.tray=(api,state,v)=>{const labels=[];draw({...api,text:(...a)=>{labels.push(a);api.text(...a);}},state,v);window.__dock={labels,geometry:state.geometry};};
   ui.controls=(api,state,v)=>{const labels=[];controls({...api,text:(...a)=>{labels.push(a);api.text(...a);}},state,v);window.__names=labels;};
   advanceTime(0);
  });
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const click=async id=>{await page.locator('#control-'+id)[touch?'tap':'click']();await page.waitForTimeout(40);};
  const screen=async p=>{const v=(await read()).viewport,b=await page.locator('canvas').boundingBox();return {x:b.x+v.offsetX+p.x*v.scale,y:b.y+v.offsetY+p.y*v.scale};};
  const level=async id=>{await click('sample-route');await click('level-'+id);};
  for(const id of [32,37,40]){
   await level(id);
   let s=await read(),dock=await page.evaluate(()=>window.__dock);
   const gap=(dock.geometry.ui.toolsY-dock.geometry.trayBounds.y-dock.geometry.trayBounds.h)*s.viewport.scale;
   assert(gap>=(height<520?20:height<620?24:32)-.01,'tool row clears the boarding deck');
   const stable=dock.geometry.pieces.filter(p=>!p.locked).map(p=>({id:p.id,unit:p.tray.u,slot:p.slot}));
   if(id>=37){const names=await page.evaluate(()=>window.__names);for(const [i,side]of ['左舱','右舱'].entries()){const cb=s.cabins[i],b=s.level.geometry;assert.equal(names.find(a=>a[0]===side)[1],b.x+(cb.x+cb.size/2)*b.u+(i?-5:5)/s.viewport.scale);}}
   for(const p of s.pieces.filter(p=>!p.locked&&!p.heavy&&!p.placed)){
    const [cx,cy]=p.cells[0],pos=await screen({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u});
    await page[touch?'touchscreen':'mouse'][touch?'tap':'click'](pos.x,pos.y);await page.waitForTimeout(30);
    for(let r=0;r<4;r++){
     await click('rotate');dock=await page.evaluate(()=>window.__dock);
     const item=dock.geometry.pieces.find(x=>x.id===p.id),b=dock.geometry.trayBounds,scale=(await read()).viewport.scale;
     for(const before of stable){const now=dock.geometry.pieces.find(x=>x.id===before.id);assert.equal(now.tray.u,before.unit);assert.equal(now.tray.u,stable[0].unit);assert.deepEqual(now.slot,before.slot);}
     if(id===37&&p.id==='E'&&r<2&&width<=375)await page.screenshot({path:`${out}/${width}-${height}-same-E-${r}.png`});
     assert((item.tray.x-b.x)*scale>=31.9);assert((b.x+b.w-item.tray.x-item.tray.w)*scale>=31.9);
     const inner=dock.geometry.trayInterior,above=item.tray.y-inner.y,below=inner.y+inner.h-item.tray.y-item.tray.h;
     assert(Math.abs(above-below)*scale<.01,'crew stays vertically centred in the full material opening after rotating');
     assert(Math.min(above,below)*scale>=7.9,'crew and selection ring remain clear of both edges');
    }
   }
   await page.screenshot({path:`${out}/${width}-${height}-L${id}.png`});
   if(id===32){
    assert.equal(dock.labels.filter(a=>a[0]==='已登船').length,1);
    s=await read();const p=s.pieces.find(p=>p.id==='D'),[cx,cy]=p.cells[0];
    const from=await screen({x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u}),to=await screen({x:p.tray.x+p.tray.w/2,y:p.tray.y+p.tray.h/2});
    if(touch){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...from,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...to,id:1}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    else{await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:5});await page.mouse.up();}
    await page.waitForTimeout(50);assert.equal((await read()).pieces.find(p=>p.id==='D').placed,null);assert.equal(await page.evaluate(()=>window.__dock.labels.filter(a=>a[0]==='已登船').length),0);
    await click('undo');assert((await read()).pieces.find(p=>p.id==='D').placed);assert.equal(await page.evaluate(()=>window.__dock.labels.filter(a=>a[0]==='已登船').length),1);
   }
   if(id===37){await click('hold-0');const before=(await read()).cabin.turns;await click('turn-cabin-1');await page.evaluate(()=>advanceTime(600));const after=(await read()).cabin.turns;assert.equal(after[0],before[0]);assert.notEqual(after[1],before[1]);}
   checks.push({width,height,id,passed:['all ordinary tray rotations fit padded slots','centred cabin names','readable toolbar'],stampReturnUndo:id===32});
  }
  await level(36);const before=(await read()).cabin.turns;await click('turn-cabin');await page.evaluate(()=>advanceTime(600));const after=(await read()).cabin.turns;assert.notEqual(after[0],before[0]);assert.notEqual(after[1],before[1]);
  await context.close();
 }
 assert.deepEqual(errors,[]);await fs.writeFile(`${out}/report.json`,JSON.stringify({passed:true,checks,errors},null,2));console.log(JSON.stringify({passed:true,scenarios:checks.length,errors}));
}finally{await browser.close();}
