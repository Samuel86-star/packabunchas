import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
import {newAttempt,move,rotate,turnCabin,holdCabin,undo,complete,validLayout,validCabinState} from '../core.js';
import {packingTeaching,packingHintLayers,requestPackingStep,PACKING_HINT_SLICE_MS,PACKING_HINT_ACTIVE_MS,PACKING_HINT_WALL_MS} from '../packing-guidance.js';

const levels=PRODUCTION_CAMPAIGN.levels.map(source=>{const {challenge,...level}=source;return level;});
const levelById=id=>levels.find(level=>level.id===id);
const noWait=async()=>{};
// Stop the injected clock for rule correctness tests only. Production callers
// cannot disable the active/wall caps; separate tests exercise real and fake clocks.
const untimed={now:()=>100,yieldTask:noWait};
const apply=(level,a,s)=>s.type==='rotate'?rotate(level,a,s.id):s.type==='place'?move(level,a,s.id,s.pose):s.type==='remove'?move(level,a,s.id,null):s.type==='turn'?turnCabin(level,a,s.index):s.type==='hold'?holdCabin(level,a,s.index):false;

test('key teaching nodes describe the real mechanics and P41 is a review',()=>{
  for(const id of [1,2,31,32,33,34,35,36,37,41])assert.equal(packingTeaching(levelById(id)).auto,true);
  for(const id of [1,2])assert.match(packingTeaching(levelById(id)).text,/撤销.*回.*口袋/);
  assert.match(packingTeaching(levelById(31)).text,/不能单独拖动.*随舱转/);
  assert.match(packingTeaching(levelById(33)).text,/重型.*不能普通旋转/);
  assert.match(packingTeaching(levelById(35)).text,/独立/);
  assert.match(packingTeaching(levelById(36)).text,/反向.*没有锁/);
  assert.match(packingTeaching(levelById(37)).text,/固定侧.*进出/);
  assert.equal(packingTeaching(levelById(41)).mode,'review');
  assert.equal(packingTeaching(levelById(3)).auto,false);
});

test('observation and relation reflect live crew, boundary blockers and held side without targets or assistance',()=>{
  for(const level of levels){
    const a=newAttempt(level),before=structuredClone(a),layers=packingHintLayers(level,a);
    assert.deepEqual(a,before);assert.deepEqual(layers.map(l=>l.layer),['observe','relation']);
    for(const layer of layers){assert.equal(layer.target,undefined);assert.equal(layer.step,undefined);assert(layer.text);}
  }
  const level=levelById(37),a=newAttempt(level);holdCabin(level,a,1);
  assert.match(packingHintLayers(level,a)[0].text,/右舱已固定/);
  assert.match(packingHintLayers(level,a)[1].text,/仍可进出/);
  const plain=levelById(1),p=newAttempt(plain),before=packingHintLayers(plain,p)[0].text;
  move(plain,p,'A',{x:0,y:0,r:0});
  assert.notEqual(packingHintLayers(plain,p)[0].text,before);
});

test('all 60 current initial positions offer an executable action without changing the attempt',async()=>{
  for(const level of levels){
    const a=newAttempt(level),before=structuredClone(a),hint=await requestPackingStep(level,a,untimed);
    assert.deepEqual(a,before);assert.equal(hint.status,'ready',`P${level.id}`);
    if(hint.step.type==='place')assert.equal(hint.step.pose.r,a.rotations[hint.step.id]);
    if(hint.step.id)assert.equal(level.pieces.find(p=>p.id===hint.step.id).locked??false,false);
    assert(apply(level,a,hint.step),`P${level.id}: ${JSON.stringify(hint.step)}`);
    assert(validLayout(level,a.placements));assert(validCabinState(level,a));
  }
});

test('all 60 finish through actual one-click controls; heavy crew never get ordinary rotation',async()=>{
  const level=levelById(2),a=newAttempt(level),hint=await requestPackingStep(level,a,untimed);
  assert.equal(hint.step.type,'rotate');assert.equal(hint.target.type,'rotate');
  const oldRotation=a.rotations[hint.step.id];assert(apply(level,a,hint.step));
  assert.equal(a.rotations[hint.step.id],(oldRotation+1)%4);
  for(const level of levels){
    const id=level.id,a=newAttempt(level);
    for(let n=0;n<45&&!complete(level,a.placements);n++){
      const h=await requestPackingStep(level,a,untimed);assert.equal(h.status,'ready',`P${id}`);
      if(h.step.type==='rotate')assert(!level.pieces.find(p=>p.id===h.step.id).heavy);
      if(h.step.type==='place')assert.equal(h.step.pose.r,a.rotations[h.step.id]);
      assert(apply(level,a,h.step));
    }
    assert(complete(level,a.placements),`P${id} did not complete`);
  }
});

test('user changes, including wrong turn and changing locks, are replanned using live rules',async()=>{
  for(const id of [5,31,35,36,37,39,51,57,60]){
    const level=levelById(id),a=newAttempt(level);
    if(level.cabin){turnCabin(level,a,0);if(level.clutch)holdCabin(level,a,1);}
    const p=level.pieces.find(p=>!p.locked);
    // A legal arbitrary placement may block a border or occupy a goal.
    outer:for(let y=0;y<level.height;y++)for(let x=0;x<level.width;x++)if(move(level,a,p.id,{x,y,r:a.rotations[p.id]}))break outer;
    const before=structuredClone(a),h=await requestPackingStep(level,a,untimed);
    assert.deepEqual(a,before);assert.equal(h.status,'ready',`P${id}`);
    assert(apply(level,a,h.step));assert(validLayout(level,a.placements));assert(validCabinState(level,a));
  }
});

test('one resumable search yields between slices, with independent capped CPU and wall budgets',async()=>{
  const level=structuredClone(levelById(59)),a=newAttempt(level),before=structuredClone(a);let yields=0,calls=0;
  const hint=await requestPackingStep(level,a,{yieldTask:async()=>{yields++;},now:()=>100+calls++,budgetMs:999999});
  assert(yields>1,'long search must give input multiple turns');assert.equal(hint.status,'timeout');assert.equal(hint.step,undefined);
  assert(calls<600,'active work must stop at the capped total');assert.deepEqual(a,before);
  assert.equal(PACKING_HINT_SLICE_MS,4);assert.equal(PACKING_HINT_ACTIVE_MS,400);assert.equal(PACKING_HINT_WALL_MS,2000);
  for(const options of [{budgetMs:0},{sliceMs:0},{wallMs:0},{limit:0}])assert.equal((await requestPackingStep(level,a,{...untimed,...options})).status,'timeout');
  let clock=0;
  const waiting=await requestPackingStep(level,a,{now:()=>clock,yieldTask:async()=>{clock+=2000;},wallMs:999999});
  assert.equal(waiting.status,'timeout','host delay counts toward wall cap even without CPU work');
});

test('slicing resumes nested candidate construction instead of restarting it',async()=>{
  const level=structuredClone(levelById(1)),a=newAttempt(level),width=level.width;let clock=0,yields=0,widthReads=0;
  Object.defineProperty(level,'width',{get(){widthReads++;clock+=1;return width;}});
  const hint=await requestPackingStep(level,a,{budgetMs:150,now:()=>clock,yieldTask:async()=>{yields++;clock+=80;}});
  assert.equal(hint.status,'ready');assert(clock>150,'host waits must not consume the active CPU allowance');assert(yields>2,'candidate setup itself must yield');assert(widthReads<100,'resumption must not re-enumerate the same setup');assert(apply(level,a,hint.step));
});

test('cancelling an in-progress search releases partial work and a fresh request still succeeds',async()=>{
  const level=structuredClone(levelById(59)),a=newAttempt(level),before=structuredClone(a);let current=true,yields=0,clock=0;
  const hint=await requestPackingStep(level,a,{isCurrent:()=>current,now:()=>clock+=.01,yieldTask:async()=>{if(++yields===3)current=false;}});
  assert.equal(hint.status,'stale');assert.equal(yields,3);assert.deepEqual(a,before);
  const retry=await requestPackingStep(level,a,untimed);assert.equal(retry.status,'ready');assert(apply(level,a,retry.step));
});

test('revision cancellation rejects results even after undo restores identical geometry',async()=>{
  const level=levelById(2),a=newAttempt(level),before=structuredClone(a);let revision=10;
  const hint=await requestPackingStep(level,a,{...untimed,isCurrent:()=>revision===10,yieldTask:async()=>{
    rotate(level,a,'A');revision++;undo(a,level);revision++;
  }});
  assert.deepEqual(a.placements,before.placements);assert.deepEqual(a.rotations,before.rotations);
  assert.equal(hint.status,'stale');assert.equal(hint.step,undefined);assert.equal(a.assisted,false);
  let checks=0;
  const late=await requestPackingStep(level,a,{...untimed,isCurrent:()=>++checks<3});
  assert.equal(late.status,'stale','check cancellation again after search');
});

test('history is never copied or inspected, and completed boards have no fake move',async()=>{
  const level=levelById(1),a=newAttempt(level);
  Object.defineProperty(a,'history',{get(){throw Error('history read');}});
  assert.equal((await requestPackingStep(level,a,untimed)).status,'ready');
  const done=newAttempt(level);for(const p of level.pieces)move(level,done,p.id,level.solution[p.id]);
  const hint=await requestPackingStep(level,done,untimed);assert.equal(hint.status,'unavailable');assert.equal(hint.target,undefined);
});
