// Build unrelated route drafts through actual touch input for handoff checks.
import assert from 'node:assert/strict';
import {validPlacement} from '../../demo/core.js';
import {PACKING_CAMPAIGN} from '../../demo/packing-campaign.js';

export const packingSnapshot=s=>({undo:s.undoCount,pieces:s.pieces.map(q=>[q.id,q.rotation,q.placed])});

export async function prepareDrafts(page,d){
  const {read,control,sign}=d;
  await d.completeFirst();
  await sign(719,1447);await d.map();await control('convoy-start-2');
  await d.swipe([[4,0],[5,0],[6,0]]);
  const convoy=(await read()).dockRoute;assert.equal(convoy.history.length,1);
  await control('convoy-map');await control('dock-home');
  await sign(275,1168);await control('level-24');
  const s=await read(),p=s.pieces.find(q=>q.visible&&!q.locked),v=await page.evaluate(()=>wechatViewport());
  await d.tap(v.offsetX+(p.view.x+(p.cells[0][0]+.5)*p.view.u)*v.scale,v.offsetY+(p.view.y+(p.cells[0][1]+.5)*p.view.u)*v.scale);
  await control('rotate');const edited=await read();assert(edited.undoCount>0);
  assert.notEqual(edited.pieces.find(q=>q.id===p.id).rotation,p.rotation);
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
  await d.flush();const placed=await read();assert.deepEqual(placed.pieces.find(q=>q.id===piece.id).placed,pose);
  await control('back');if((await read()).mode==='chapter')await control('page-home');
  return {convoy:{tracks:convoy.tracks,history:convoy.history},packing:packingSnapshot(placed),packingUndo:packingSnapshot(edited)};
}

