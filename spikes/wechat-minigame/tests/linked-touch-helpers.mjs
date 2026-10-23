import assert from 'node:assert/strict';
import {click,dragPiece,touchPoint} from './runtime-harness.mjs';
const normalized=pose=>pose&&({x:Object.is(pose.x,-0)?0:pose.x,y:Object.is(pose.y,-0)?0:pose.y,r:pose.r});

function tapPiece(h,game,piece){
 const [x,y]=piece.cells[0],point={x:piece.view.x+(x+.5)*piece.view.u,y:piece.view.y+(y+.5)*piece.view.u};
 touchPoint(h,game,'TouchStart',point);touchPoint(h,game,'TouchEnd',point);h.flushFrame();
}

function dragStep(h,game,step){
 let state=game.getState(),piece=state.pieces.find(p=>p.id===step.id);
 if(step.type==='place'&&!piece.heavy&&piece.rotation!==step.pose.r){
  tapPiece(h,game,piece);
  for(let n=0;n<4&&game.getState().pieces.find(p=>p.id===step.id).rotation!==step.pose.r;n++)click(h,game,'rotate');
  state=game.getState();piece=state.pieces.find(p=>p.id===step.id);
 }
 assert.equal(piece.rotation,step.type==='place'?step.pose.r:piece.rotation,`${step.id} rotation`);
 if(step.type==='place'){
  const preview=dragPiece(h,game,step.id,step.pose,{advanceMs:0,cellIndex:piece.cells.length-1,fraction:.7});assert.equal(preview?.valid,true,`L${state.level.id} ${step.id}`);assert.deepEqual(normalized(preview.pose),step.pose);assert.deepEqual(normalized(game.getState().pieces.find(p=>p.id===step.id).placed),step.pose,`L${state.level.id} immediate ${step.id}`);game.advanceTime(400);
  const after=game.getState();if(after.mode==='play')assert.deepEqual(normalized(after.pieces.find(p=>p.id===step.id).placed),step.pose,`L${state.level.id} place ${step.id}`);else assert.equal(after.mode,'launch');return;
 }
 const [cx,cy]=piece.cells.at(-1),start={x:piece.view.x+(cx+.7)*piece.view.u,y:piece.view.y+(cy+.7)*piece.view.u};
 const end={x:state.tray.interior.x+state.tray.interior.w/2,y:state.tray.interior.y+state.tray.interior.h/2};
 touchPoint(h,game,'TouchStart',start);touchPoint(h,game,'TouchMove',{x:(start.x+end.x)/2,y:(start.y+end.y)/2});touchPoint(h,game,'TouchMove',end);
 touchPoint(h,game,'TouchEnd',end);game.advanceTime(400);
 assert.equal(game.getState().pieces.find(p=>p.id===step.id).placed,null,`L${state.level.id} remove ${step.id}`);
}

export function runStep(h,game,step){
 if(step.type==='place'||step.type==='remove')dragStep(h,game,step);
 else{click(h,game,step.button??(step.type==='hold'?`hold-${step.index}`:step.index?'turn-cabin-1':'turn-cabin'));game.advanceTime(600);}
}
