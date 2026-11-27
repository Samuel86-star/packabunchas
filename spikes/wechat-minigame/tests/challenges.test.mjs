import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import path from 'node:path';
import {returnHome,createLegacyFixture,click,dragPiece,touchPoint,saveForLevel,SAVE_KEY,requireFromTest,root} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
const {newAttempt,move,rotate,undo,challengeStatus}=requireFromTest(path.join(root,'dist/core.js'));
const {decodeSave,settle,freshSave}=requireFromTest(path.join(root,'dist/storage.js'));
function boot(id,edit=()=>{}){
  const level=LEVELS[id-1],save=saveForLevel(level);save.current=newAttempt(level);edit(save);
  const f=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(save)]])});click(f.h,f.game,'home-continue');return f;
}
function select(f,id='A'){
  const p=f.game.getState().pieces.find(p=>p.id===id),[x,y]=p.cells[0],point={x:p.view.x+(x+.5)*p.view.u,y:p.view.y+(y+.5)*p.view.u};
  touchPoint(f.h,f.game,'TouchStart',point);touchPoint(f.h,f.game,'TouchEnd',point);f.h.flushFrame();
}
legacyTest('six nonadjacent challenge levels leave arrivals, discovery pair and finales unrestricted',()=>{
  assert.deepEqual(LEVELS.filter(l=>l.challenge).map(l=>[l.id,l.challenge.kind,l.challenge.limit]),[[7,'time',120],[11,'moves',6],[17,'time',150],[22,'moves',7],[26,'time',150],[29,'moves',7]]);
  for(const id of [1,2,9,10,12,13,24,25,30])assert(!LEVELS[id-1].challenge);
  for(const l of LEVELS.filter(l=>l.challenge?.kind==='moves'))assert(l.challenge.limit>=l.pieces.length+2);
});
legacyTest('only changed occupied cells cost steps; tray preparation, invalid drops and symmetric turns are free',()=>{
  const l=LEVELS[10],a=newAttempt(l);
  rotate(l,a,'A');undo(a,l);assert.equal(a.challenge.used,0);
  assert.equal(move(l,a,'A',{x:99,y:0,r:0}),false);assert.equal(a.challenge.used,0);
  move(l,a,'B',l.solution.B);assert.equal(a.challenge.used,1);
  rotate(l,a,'B');assert.equal(a.challenge.used,1,'square rotation occupies identical cells');
  move(l,a,'B',null);assert.equal(a.challenge.used,2);undo(a,l);assert.equal(a.challenge.used,3);
  move(l,a,'B',{...a.placements.B});assert.equal(a.challenge.used,3);
});
legacyTest('last available step can complete; an incomplete exhausted attempt cannot move, undo or settle',()=>{
  const l=LEVELS[10],a=newAttempt(l);
  for(const p of l.pieces.slice(0,-1))move(l,a,p.id,l.solution[p.id]);
  a.challenge.used=l.challenge.limit-1;
  const last=l.pieces.at(-1);assert(move(l,a,last.id,l.solution[last.id]));assert.equal(challengeStatus(l,a).remaining,0);assert(!challengeStatus(l,a).failed);assert(settle(freshSave(),l,a));
  const b=newAttempt(l);b.challenge.used=l.challenge.limit-1;move(l,b,'A',l.solution.A);
  const before=JSON.stringify(b);assert(challengeStatus(l,b).failed);assert.equal(move(l,b,'B',l.solution.B),false);assert.equal(undo(b,l),false);assert.equal(JSON.stringify(b),before);assert.equal(settle(freshSave(),l,b),null);
});
legacyTest('old saves keep placements and records without converting historical rotations to spent steps',()=>{
  const l=LEVELS[10],s=saveForLevel(l,{placements:{A:l.solution.A}});s.current.moves=95;s.hintUsed['11:2']=true;
  const restored=decodeSave(JSON.stringify(s)).save;
  assert.deepEqual(restored.current.placements,s.current.placements);assert.equal(restored.current.challenge.used,0);assert.deepEqual(restored.cleared,s.cleared);assert.deepEqual(restored.hintUsed,s.hintUsed);
  restored.current.challenge.used=4;assert.equal(decodeSave(JSON.stringify(restored)).save.current.challenge.used,4);
});
legacyTest('timer starts after the first presented puzzle frame without partner input',()=>{
  for(const id of [7,17,26]){
    const f=boot(id),{h,game}=f,limit=LEVELS[id-1].challenge.limit*1000;
    assert(game.getState().challenge.started);assert.equal(game.getState().challenge.remaining,limit);
    game.advanceTime(1500);assert.equal(game.getState().challenge.remaining,limit-1500);
    assert.equal(game.getState().selected,null);assert.equal(h.frames.size,0);
    h.advanceTimers(0);assert.equal(h.timers.size,1,'only the next challenge wake remains after storage runs');
    h.advanceTimers(4100);h.flushFrame();assert(game.getState().challenge.remaining<limit-5500,'a delayed timer charges actual elapsed time');
    game.destroy();assert.equal(h.timers.size,0);
  }
});
legacyTest('route camera and fade never spend time, including resumed attempts',()=>{
  for(const resumed of [false,true]){
    const level=LEVELS[16],save=saveForLevel(level);save.reducedMotion=false;save.current=newAttempt(level);
    save.current.challenge.started=resumed;save.current.challenge.elapsedMs=resumed?7000:0;
    const {h,game}=createLegacyFixture({seed:new Map([[SAVE_KEY,JSON.stringify(save)]])}),limit=resumed?143000:150000;
    try{
      click(h,game,'home-route');game.advanceTime(1200);click(h,game,'level-17',1,{settleRoute:false});
      game.advanceTime(550-game.getState().routeDeparture.elapsed);
      assert.equal(game.getState().mode,'play');assert.equal(game.getState().challenge.remaining,limit);
      game.advanceTime(179);assert.equal(game.getState().challenge.remaining,limit);
      game.advanceTime(1);assert.equal(game.getState().pageTransition,null);assert(game.getState().challenge.started);
      assert.equal(game.getState().challenge.remaining,limit);game.advanceTime(1100);assert.equal(game.getState().challenge.remaining,limit-1100);
    }finally{game.destroy();}
  }
});
legacyTest('settings, hints, background and home pause time and reload preserves the remaining allowance',()=>{
  const f=boot(17),{h,game}=f;select(f);game.advanceTime(1200);
  for(const panel of ['menu','hint']){
    click(h,game,panel);const remaining=game.getState().challenge.remaining;game.advanceTime(60000);assert.equal(game.getState().challenge.remaining,remaining);click(h,game,panel==='menu'?'modal-resume':'modal-dismiss');
  }
  h.trigger('Hide');const left=game.getState().challenge.remaining;h.advanceTimers(60000);game.advanceTime(60000);assert.equal(game.getState().challenge.remaining,left);assert.equal(h.frames.size,game.getState().ambient.active?1:0);h.trigger('Show');h.flushFrame();
  click(h,game,'menu');returnHome(h,game);const homeLeft=game.getState().challenge.remaining;game.advanceTime(60000);assert.equal(game.getState().challenge.remaining,homeLeft);
  game.destroy();const reload=createLegacyFixture({seed:h.storage});click(reload.h,reload.game,'home-continue');assert(Math.abs(reload.game.getState().challenge.remaining-homeLeft)<50);reload.game.destroy();
});
legacyTest('expiry cancels an in-flight placement; failure survives reload and retry keeps earned progress and hint usage',()=>{
  const f=boot(7,s=>{s.current.challenge.started=true;s.current.challenge.elapsedMs=119900;s.hintUsed['7:2']=true;}),{h,game}=f;
  const p=game.getState().pieces[0],[cx,cy]=p.cells[0],start={x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u};
  touchPoint(h,game,'TouchStart',start);touchPoint(h,game,'TouchMove',{x:190,y:350});game.advanceTime(200);
  assert.equal(game.getState().modal,'challenge-failed');assert.equal(game.getState().drag,null);assert.equal(game.getState().progress.unlocked,7);
  touchPoint(h,game,'TouchEnd',{x:190,y:350});assert(!game.getState().pieces.some(p=>p.placed));assert(!game.getState().buttons.some(b=>b.id.startsWith('modal-outside')));
  game.destroy();const r=createLegacyFixture({seed:h.storage});click(r.h,r.game,'home-continue');assert.equal(r.game.getState().modal,'challenge-failed');
  click(r.h,r.game,'modal-restart');assert.equal(r.game.getState().challenge.remaining,120000);assert.equal(r.game.getState().challenge.started,true);assert(r.game.getState().hintUsed);assert.equal(r.game.getState().progress.cleared.length,6);r.game.destroy();
});
legacyTest('limit-ending move opens one retry panel and cannot be dismissed into extra moves',()=>{
  const f=boot(11,s=>{s.current.challenge.used=5;s.current.rotations.A=0;}),{h,game}=f;
  dragPiece(h,game,'A',LEVELS[10].solution.A);assert.equal(game.getState().modal,'challenge-failed');assert.equal(game.getState().challenge.remaining,0);
  assert.deepEqual(game.getState().buttons.map(b=>b.id),['modal-restart','modal-chapter']);
  click(h,game,'modal-restart');assert.equal(game.getState().challenge.remaining,6);assert.equal(game.getState().modal,null);game.destroy();
});
legacyTest('completing at the final step uses the existing departure and grants the ordinary reward once',()=>{
  const l=LEVELS[28],last=l.pieces.at(-1),f=boot(29,s=>{
    s.current.placements=structuredClone(l.solution);delete s.current.placements[last.id];for(const p of l.pieces)s.current.rotations[p.id]=0;s.current.challenge.used=6;
  }),{h,game}=f;
  dragPiece(h,game,last.id,l.solution[last.id],{advanceMs:0});assert.equal(game.getState().mode,'launch');assert.equal(game.getState().challenge.remaining,0);assert.equal(game.getState().journey.chapters[2].fragments.count,3);
  game.advanceTime(100);assert.equal(game.getState().mode,'launch');game.advanceTime(4300);assert.equal(game.getState().level.id,30);assert.equal(game.getState().mode,'chapter');assert.equal(game.getState().challenge,null);game.destroy();
});
legacyTest('a stalled final release past the time limit cannot turn into a win',()=>{
  const l=LEVELS[6],last=l.pieces.at(-1),f=boot(7,s=>{s.current.placements=structuredClone(l.solution);delete s.current.placements[last.id];for(const p of l.pieces)s.current.rotations[p.id]=0;s.current.challenge.started=true;s.current.challenge.elapsedMs=119950;}),{h,game}=f;
  h.advanceTimers(100);dragPiece(h,game,last.id,l.solution[last.id],{advanceMs:0});assert.equal(game.getState().modal,'challenge-failed');assert.equal(game.getState().progress.unlocked,7);game.destroy();
});


legacyTest('direct rules and route return pause a timed puzzle; replay remains confirmed in settings',()=>{
 const {h,game}=boot(17);try{
  game.advanceTime(1100);click(h,game,'rules');
  const remaining=game.getState().challenge.remaining;game.advanceTime(10000);
  assert.equal(game.getState().modal,'rules');assert.equal(game.getState().challenge.remaining,remaining);
  click(h,game,'modal-close');click(h,game,'back');assert.equal(game.getState().mode,'chapter');
  const routeLeft=game.getState().challenge.remaining;game.advanceTime(10000);
  assert.equal(game.getState().challenge.remaining,routeLeft);
  click(h,game,'page-home');click(h,game,'home-continue');
  assert(Math.abs(game.getState().challenge.remaining-routeLeft)<50);
  click(h,game,'menu');click(h,game,'modal-restart-confirm');
  const before=game.getState().challenge.remaining;game.advanceTime(10000);
  assert.equal(game.getState().challenge.remaining,before);click(h,game,'modal-close');
  assert.equal(game.getState().challenge.remaining,before-16,'closing confirmation resumes one fixture frame');
  click(h,game,'menu');click(h,game,'modal-restart-confirm');click(h,game,'modal-restart');
  assert.equal(game.getState().challenge.remaining,150000);
 }finally{game.destroy();}
});
