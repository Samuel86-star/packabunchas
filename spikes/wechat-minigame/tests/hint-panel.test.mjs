import test from 'node:test';
// Legacy source-catalog/UI contract; formal packing uses its own native tests.
const legacyTest=(name,fn)=>test('[legacy source contract] '+name,fn);
import assert from 'node:assert/strict';
import path from 'node:path';
import {createLegacyFixture,click,touchPoint,saveForLevel,SAVE_KEY,root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
function fixture(saved=saveForLevel(LEVELS[1])){
  const seed=new Map([[SAVE_KEY,JSON.stringify(saved)]]),f=createLegacyFixture({seed});click(f.h,f.game,'home-continue');return {...f,seed};
}

legacyTest('dismissing the hint offer never consumes help or changes the ongoing rescue',()=>{
  const {h,game,seed}=fixture(),before=seed.get(SAVE_KEY);
  for(const id of ['modal-dismiss',...['top','bottom','left','right'].map(edge=>'modal-outside-'+edge)]){
    click(h,game,'hint');assert.equal(game.getState().modal,'hint');
    assert(!game.getState().buttons.some(b=>b.id==='modal-close'));
    const panel=game.getState().buttons.find(b=>b.id==='modal-outside-left');
    touchPoint(h,game,'TouchStart',{x:panel.x+panel.w+9,y:panel.y+90});
    touchPoint(h,game,'TouchEnd',{x:panel.x+panel.w+9,y:panel.y+90});h.flushFrame();
    assert.equal(game.getState().modal,'hint','panel blank space is not a dismissal');
    click(h,game,id);assert.equal(game.getState().modal,null);assert(!game.getState().hintUsed);
    assert.equal(seed.get(SAVE_KEY),before);
  }
  click(h,game,'hint');click(h,game,'modal-use-hint');const granted=game.getState().hint;
  assert(game.getState().hintUsed&&game.getState().assisted);assert.equal(granted.type,'place');
  click(h,game,'hint');assert(game.getState().buttons.some(b=>b.id==='modal-show-hint'));
  click(h,game,'modal-show-hint');assert.equal(game.getState().modal,null);
  assert.equal(game.getState().selected,granted.id);assert.deepEqual(game.getState().hint,granted);
  game.advanceTime(4000);assert.equal(h.frames.size,game.getState().ambient.active?1:0);game.destroy();
});

legacyTest('recovery hints explain moving a partner back and stop offering replay after that move',()=>{
  const saved=saveForLevel(LEVELS[7],{placements:{D:{x:0,y:2,r:1}}}),{h,game}=fixture(saved);
  const before=game.getState().pieces;
  click(h,game,'hint');click(h,game,'modal-use-hint');assert.equal(game.getState().hint.type,'remove');
  assert.deepEqual(game.getState().pieces,before,'the hint never moves a partner automatically');
  click(h,game,'hint');click(h,game,'modal-show-hint');assert.equal(game.getState().selected,'D');
  const p=game.getState().pieces.find(p=>p.id==='D'),[cx,cy]=p.cells[0],start={x:p.view.x+(cx+.5)*p.view.u,y:p.view.y+(cy+.5)*p.view.u};
  touchPoint(h,game,'TouchStart',start);touchPoint(h,game,'TouchMove',{x:180,y:641});touchPoint(h,game,'TouchEnd',{x:180,y:641});game.advanceTime(400);
  assert.equal(game.getState().pieces.find(p=>p.id==='D').placed,null);
  click(h,game,'hint');assert(!game.getState().buttons.some(b=>b.id==='modal-show-hint'));
  click(h,game,'modal-dismiss');click(h,game,'undo');click(h,game,'hint');
  assert(game.getState().buttons.some(b=>b.id==='modal-show-hint'),'undo makes the saved recovery instruction actionable again');game.destroy();
});

legacyTest('spent, completed and blocked hints keep the save and only offer actions that can work',()=>{
  for(const state of ['spent','complete','blocked']){
    const level=LEVELS[1],saved=saveForLevel(level,{hintUsed:{'2:1':true}});
    if(state!=='spent'){
      saved.current.hint={status:'ready',type:'place',id:'A',pose:{...level.solution.A}};saved.current.assisted=true;
      const id=state==='complete'?'A':'B';saved.current.placements[id]={...level.solution.A};saved.current.rotations[id]=0;
    }
    const {h,game,seed}=fixture(saved),before=seed.get(SAVE_KEY);click(h,game,'hint');
    assert.equal(game.getState().modal,'hint-used');
    assert(!game.getState().buttons.some(b=>['modal-use-hint','modal-show-hint','modal-close'].includes(b.id)),state);
    click(h,game,'modal-rules');assert.equal(game.getState().modal,'rules');click(h,game,'modal-outside-top');
    assert.equal(game.getState().modal,null);assert.equal(seed.get(SAVE_KEY),before);
    click(h,game,'menu');click(h,game,'modal-restart-confirm');click(h,game,'modal-restart');click(h,game,'hint');
    assert(game.getState().hintUsed);assert(!game.getState().buttons.some(b=>b.id==='modal-use-hint'));
    game.destroy();
  }
});
