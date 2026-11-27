import assert from 'node:assert/strict';
import path from 'node:path';
import {validPlacement} from '../../demo/core.js';
import {PACKING_CAMPAIGN} from '../../demo/packing-campaign.js';
import {waitForResources} from '../../demo/tests/resource-ready.mjs';

export function driver(page,out,record=false){
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  async function flush(){await page.evaluate(()=>advanceTime(1100));await waitForResources(page);}
  async function tap(x,y){await page.touchscreen.tap(x,y);await flush();}
  async function control(id){
    const state=await read(),b=state.buttons.find(b=>b.id===id),v=await page.evaluate(()=>wechatViewport());
    assert(b&&!b.disabled,id+' in '+state.mode+': '+state.buttons.map(b=>b.id));
    await tap(v.offsetX+(b.x+b.w/2)*v.scale,v.offsetY+(b.y+b.h/2)*v.scale);
  }
  async function sign(x,y){
    const m=(await read()).homeLobby.scene;
    await tap(m.left+x*m.scale,m.top+y*m.scale);
  }
  async function map(){await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='convoy-start-1'),null,{timeout:5000});}
  async function swipe(cells){
    const {grid}= (await read()).dockRoute,v=await page.evaluate(()=>wechatViewport());
    const cdp=await page.context().newCDPSession(page);
    try{
      for(const [i,[x,y]] of cells.entries()){
        await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{
          x:v.offsetX+(grid.x+(x+.5)*grid.cell)*v.scale,y:v.offsetY+(grid.y+(y+.5)*grid.cell)*v.scale,id:1}]});
        if(record)await page.waitForTimeout(100);
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }finally{await cdp.detach();}
    await flush();
  }
  async function shot(name){
    if(record){await page.screenshot({path:path.join(out,name+'.png')});await page.waitForTimeout(850);}
  }
  async function completeFirst(){
    await sign(719,1323);await map();
    assert((await read()).buttons.find(b=>b.id==='convoy-start-2').disabled);
    await control('convoy-start-1');assert.equal((await read()).dockRoute.level,1);
    if(!record){await control('convoy-run');assert.equal((await read()).dockRoute.report.status,'failure');assert.deepEqual((await read()).dockRoute.finished,[]);}
    await shot('01-c01');await swipe([[0,2],[1,2],[1,3],[2,3],[3,3],[4,3],[4,2]]);
    await shot('02-laid');await control('convoy-run');
    const s=(await read()).dockRoute;
    assert.deepEqual(s.report,{status:'success',ticks:6,arrivals:['a']});assert.deepEqual(s.finished,['convoy:01']);
    await shot('03-cleared');await control('dock-home');
    const h=(await read()).homeLobby;assert.equal(h.focus,'convoy');assert.equal(h.level,2);
    assert((await read()).buttons.find(b=>b.id==='dock-convoy').label.includes('续玩第 2 关'));await shot('04-continue');
  }
  return {read,tap,control,sign,map,swipe,shot,flush,completeFirst};
}

export async function verifySwitch(page,out){
  const d=driver(page,out,true),{read,control,sign,map,shot}=d;
  await d.completeFirst();
  await sign(719,1447);await map();await control('convoy-start-2');await shot('05-c02');
  assert.equal((await read()).dockRoute.level,2);
  await d.swipe([[4,0],[5,0],[6,0]]);
  const board=(await read()).dockRoute;assert.equal(board.history.length,1);
  await shot('06-c02-draft');
  const returnDock=async()=>{await control('convoy-map');await control('dock-home');};
  await returnDock();
  const enterPacking=async()=>{
    await sign(275,1168);await control('level-24');await d.flush();
    const s=await read();assert.equal(s.mode,'play');assert.equal(s.level.id,24);return s;
  };
  const s=await enterPacking(),p=s.pieces.find(q=>q.visible&&!q.locked),v=await page.evaluate(()=>wechatViewport());
  await d.tap(v.offsetX+(p.view.x+(p.cells[0][0]+.5)*p.view.u)*v.scale,v.offsetY+(p.view.y+(p.cells[0][1]+.5)*p.view.u)*v.scale);
  await control('rotate');const edited=await read();assert(edited.undoCount>0);assert.notEqual(edited.pieces.find(q=>q.id===p.id).rotation,p.rotation);
  const packingSnapshot=s=>({undo:s.undoCount,pieces:s.pieces.map(q=>[q.id,q.rotation,q.placed])});
  const piece=edited.pieces.find(q=>q.visible&&q.cells.length===1&&!q.locked)??edited.pieces.find(q=>q.id===p.id);
  const level=PACKING_CAMPAIGN.levels[23],g=edited.level.geometry;
  const pose=level.board.map(([x,y])=>({x,y,r:piece.rotation})).find(candidate=>validPlacement(level,{},piece.id,candidate));
  assert(pose,'P24 must have a legal drop');
  const [cx,cy]=piece.cells[0],origin={x:piece.view.x+(cx+.5)*piece.view.u,y:piece.view.y+(cy+.5)*piece.view.u};
  const end={x:g.x+(pose.x+cx+.5)*g.u,y:g.y+(pose.y+cy+.75)*g.u};
  const client=await page.context().newCDPSession(page);
  try{
    for(let i=0;i<=10;i++){
      const x=v.offsetX+(origin.x+(end.x-origin.x)*i/10)*v.scale,y=v.offsetY+(origin.y+(end.y-origin.y)*i/10)*v.scale;
      await client.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y,id:2}]});
      await page.waitForTimeout(35);
    }
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }finally{await client.detach();}
  await d.flush();
  const placed=await read();assert.deepEqual(placed.pieces.find(q=>q.id===piece.id).placed,pose);
  const expected=packingSnapshot(placed);await shot('07-p24-edited');
  await control('back');if((await read()).mode==='chapter')await control('page-home');
  assert.equal((await read()).homeLobby.level,24);
  const reboot=async()=>{await page.reload();await waitForResources(page);assert.equal((await read()).mode,'home');};
  await reboot();assert.equal((await read()).homeLobby.focus,'packing');assert.equal((await read()).homeLobby.level,24);
  await shot('08-restart-p24');assert.deepEqual(packingSnapshot(await enterPacking()),expected);
  await control('back');if((await read()).mode==='chapter')await control('page-home');
  await sign(719,1323);await map();await control('convoy-start-2');
  const verifyBoard=async()=>{const x=(await read()).dockRoute;assert.equal(x.level,2);assert.deepEqual(x.tracks,board.tracks);assert.deepEqual(x.history,board.history);};
  await verifyBoard();await reboot();assert.equal((await read()).homeLobby.level,2);
  await shot('09-restart-c02');await sign(719,1447);await map();await control('convoy-start-2');await verifyBoard();await shot('10-c02-restored');
  await returnDock();assert.deepEqual(packingSnapshot(await enterPacking()),expected);await shot('11-p24-restored');
  await control('undo');assert.deepEqual(packingSnapshot(await read()),packingSnapshot(edited));
  await control('back');if((await read()).mode==='chapter')await control('page-home');
  await sign(719,1323);await map();await control('convoy-start-1');
  assert((await read()).dockRoute.replay);await d.swipe([[0,2],[1,2],[1,3],[2,3],[3,3],[4,3],[4,2]]);
  await control('convoy-run');await control('dock-home');assert.equal((await read()).homeLobby.level,24);
  await sign(719,1323);await map();await control('convoy-start-2');await verifyBoard();
  await control('convoy-undo');assert.equal((await read()).dockRoute.history.length,0);
  await d.swipe([[0,2],[1,2],[2,2],[3,2],[4,2],[5,2],[6,2]]);
  await d.swipe([[4,0],[5,0],[6,0],[6,1],[5,1],[4,1],[4,2],[5,2],[6,2]]);
  await control('convoy-run');assert.deepEqual((await read()).dockRoute.report.arrivals,['a','b']);
  assert.equal((await read()).dockRoute.target,null);
  await control('dock-home');assert.equal((await read()).homeLobby.level,24);
  return {c01:{ticks:6,arrivals:['a']},c02:{tracks:board.tracks,undo:board.history.length},p24:expected,restarts:2};
}
