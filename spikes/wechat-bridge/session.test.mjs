import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createBridge} from '../../demo/phase-one/bridge.js';
import {getBridgeLevel} from '../../demo/phase-one/bridge-levels.js';

const require=createRequire(import.meta.url);
const {createSessionStore}=require('./session.js');

function memory(seed={}){
 const data=new Map(Object.entries(seed)),writes=[];
 return {data,writes,getItem:key=>data.has(key)?data.get(key):null,setItem(key,value){writes.push([key,value]);data.set(key,String(value));}};
}
function store(id='bridge:04',storage=memory(),options={}){
 const game=createBridge(getBridgeLevel(id));
 return {game,storage,controller:createSessionStore({game,storage,key:`test.${id}`,hintKey:`hint.${id}`,completionKey:`done.${id}`,now:()=>0,...options})};
}
function place(controller,id,x,y,z){return controller.dispatch({type:'place',id,x,y,z});}
function twoOfThree(controller){
 assert.equal(place(controller,'A',1,1,0).ok,true);
 assert.equal(place(controller,'C',0,0,0).ok,true);
}

test('B04 rejected and cancelled previews preserve committed count and history',()=>{
 const {controller}=store();twoOfThree(controller);
 const before=controller.snapshot().session;
 const invalid=controller.candidate('B',{x:0,y:1,z:0});
 assert.equal(invalid.valid,false);assert.equal(invalid.reason,'overlap');
 assert.deepEqual(invalid.conflicts,[{id:'A',cell:[1,1,1]},{id:'A',cell:[2,2,0]},{id:'A',cell:[2,2,1]}]);
 assert.equal(place(controller,'B',0,1,0).ok,false);
 assert.equal(controller.snapshot().session,before);
 assert.equal(controller.snapshot().session.state.poses.B,undefined);
 assert.equal(controller.snapshot().session.history.length,2);
});

test('B04 moving A makes the same B drop legal; only release changes 2/3 to 3/3',()=>{
 const {controller}=store();twoOfThree(controller);
 const preview=controller.candidate('B',{x:0,y:1,z:0});assert.equal(preview.valid,false);
 assert.equal(controller.snapshot().session.state.report,null);
 assert.equal(place(controller,'A',1,0,0).ok,true);
 const legal=controller.candidate('B',{x:0,y:1,z:0});assert.equal(legal.valid,true);
 assert.equal(controller.snapshot().session.state.poses.B,undefined);
 assert.equal(place(controller,'B',0,1,0).ok,true);
 assert.equal(controller.snapshot().session.state.poses.B.x,0);
 assert.equal(controller.snapshot().session.history.length,4);
});

test('trial reports two routes and missing B without adding construction history',()=>{
 const {controller}=store();twoOfThree(controller);
 const before=controller.snapshot().session;
 const result=controller.dispatch({type:'trial'});
 assert.equal(result.ok,true);assert.equal(result.complete,false);
 const after=controller.snapshot().session;
 assert.equal(after.state.report.upper.ok,true);assert.equal(after.state.report.lower.ok,true);
 assert.equal(after.state.report.count,2);assert.equal(after.state.report.ok,false);
 assert.equal(after.history,before.history);assert.equal(after.moves,before.moves);
 const repeated=controller.dispatch({type:'trial'});assert.equal(repeated.unchanged,true);
 assert.equal(controller.snapshot().session,after);
});

test('3/3 is not complete until explicit trial; completion locks edits and registers once',()=>{
 const {controller,storage}=store();twoOfThree(controller);place(controller,'A',1,0,0);place(controller,'B',0,1,0);
 assert.equal(controller.snapshot().session.state.report,null);
 const result=controller.dispatch({type:'trial'});assert.equal(result.complete,true);
 assert.equal(controller.snapshot().completionPending,false);assert.equal(storage.getItem('done.bridge:04'),'1');
 assert.equal(place(controller,'B',1,1,0).ok,false);
 const writes=storage.writes.filter(([key])=>key==='done.bridge:04').length;
 controller.dispatch({type:'trial'});controller.flush();
 assert.equal(storage.writes.filter(([key])=>key==='done.bridge:04').length,writes);
});

test('replay resets B04 to 0/3 and undo restores the exact prior state and history',()=>{
 const {controller}=store();twoOfThree(controller);const before=controller.snapshot().session;
 const result=controller.dispatch({type:'reset'});assert.equal(result.ok,true);
 assert.equal(controller.snapshot().session.state.poses.A,undefined);
 assert.equal(controller.snapshot().notice,'已重开 · 撤销可回上局');
 assert.equal(controller.dispatch({type:'undo'}).ok,true);
 assert.deepEqual(controller.snapshot().session.state,before.state);
 assert.deepEqual(controller.snapshot().session.history,before.history);
});

test('B01 preset starts 1/2 and straighten is one undoable action',()=>{
 const {controller,game}=store('bridge:01');
 assert.equal(Object.keys(controller.snapshot().session.state.poses).length,1);
 controller.dispatch({type:'rotate',id:'B',axis:'X'});assert.notEqual(controller.snapshot().session.state.turns.B,0);
 const turned=controller.snapshot().session;
 assert.equal(controller.dispatch({type:'straighten',id:'B'}).ok,true);
 assert.equal(controller.snapshot().session.state.turns.B,game.level.initial.turns.B);
 assert.equal(controller.snapshot().session.history.length,turned.history.length+1);
 controller.dispatch({type:'undo'});assert.deepEqual(controller.snapshot().session.state,turned.state);
});

test('B01 legal but blocking placement can be tried and recovered',()=>{
 const {controller}=store('bridge:01');
 assert.equal(place(controller,'B',1,0,0).ok,true);
 controller.dispatch({type:'trial'});const report=controller.snapshot().session.state.report;
 assert.equal(report.lower.ok,false);assert.equal(report.count,2);
 assert.equal(controller.dispatch({type:'undo'}).ok,true);
 assert.equal(controller.snapshot().session.state.poses.B,undefined);
 assert.equal(controller.snapshot().session.state.report,null);
 assert.equal(place(controller,'B',2,1,0).ok,true);
});

test('B01 three hint levels do not move the board and only a displayed step records assistance',()=>{
 const {controller,storage}=store('bridge:01');
 const initial=controller.snapshot().session;
 controller.dispatch({type:'hint'});assert.equal(controller.snapshot().hint.level,'observe');
 assert.equal(controller.hintMore().level,'relation');
 assert.equal(controller.snapshot().session,initial);
 const step=controller.hintMore();assert.equal(step.level,'step');
 assert.equal(step.action.type,'place');assert.deepEqual([step.action.x,step.action.y,step.action.z],[2,1,0]);
 assert.equal(controller.snapshot().session.assisted,true);
 assert.equal(controller.snapshot().session.state.poses.B,undefined);
 assert.equal(controller.snapshot().session.state.turns.B,0);
 assert.equal(JSON.parse(storage.getItem('hint.bridge:01')).count,1);
});

test('same displayed hint replays for free; invalid edit falls back without charging',()=>{
 const {controller,storage}=store('bridge:01');
 controller.dispatch({type:'hint'});controller.hintMore();controller.hintMore();
 controller.dispatch({type:'hint-close'});controller.dispatch({type:'reset'});
 controller.dispatch({type:'hint'});controller.hintMore();assert.equal(controller.hintMore().level,'step');
 assert.equal(JSON.parse(storage.getItem('hint.bridge:01')).count,1);
 place(controller,'B',1,0,0);assert.equal(controller.snapshot().hint,null);
 controller.dispatch({type:'hint'});controller.hintMore();
 const fallback=controller.hintMore();assert.equal(fallback.level,'relation');assert.equal(fallback.error,'没有可用提示');
 assert.equal(JSON.parse(storage.getItem('hint.bridge:01')).count,1);
});

test('commercial unlock persists a pending reward until the validated step is actually shown',()=>{
 const {controller,storage}=store('bridge:01');
 controller.dispatch({type:'hint'});controller.hintMore();controller.hintMore();
 place(controller,'B',1,0,0);controller.dispatch({type:'undo'});
 // Force a different, valid board signature while retaining the authored witness path.
 controller.dispatch({type:'hint-close'});
 const ledger=JSON.parse(storage.getItem('hint.bridge:01'));ledger.shown=[];storage.setItem('hint.bridge:01',JSON.stringify(ledger));
 const unlocked=store('bridge:01',storage).controller;
 unlocked.dispatch({type:'hint'});unlocked.hintMore();
 const offer=unlocked.hintMore();assert.equal(offer.level,'relation');assert.equal(offer.offer,'share');
 assert.equal(unlocked.resolveHintOffer(true).pending,true);
 assert.equal(JSON.parse(storage.getItem('hint.bridge:01')).pending.type,'place');
 const restored=store('bridge:01',storage).controller;
 restored.dispatch({type:'hint'});restored.hintMore();assert.equal(restored.hintMore().level,'step');
 assert.equal(JSON.parse(storage.getItem('hint.bridge:01')).count,2);
});

test('face-normal inverse rotation and selection clearing preserve legal history',()=>{
 const {controller}=store('bridge:01');
 controller.dispatch({type:'rotate',id:'B',axis:'X'});const turned=controller.snapshot().session.state.turns.B;
 assert.equal(controller.dispatch({type:'rotate',id:'B',axis:'X',direction:-1}).ok,true);
 assert.notEqual(controller.snapshot().session.state.turns.B,turned);
 assert.equal(controller.snapshot().session.state.turns.B,0);
 controller.dispatch({type:'select',id:'B'});assert.equal(controller.snapshot().selected,'B');
 controller.dispatch({type:'clear-selection'});assert.equal(controller.snapshot().selected,null);
});

test('valid save cold-resumes without a popup and excludes transient hint state',()=>{
 const first=store();twoOfThree(first.controller);first.controller.dispatch({type:'hint'});
 const second=store('bridge:04',first.storage).controller;
 assert.deepEqual(second.snapshot().session.state.poses,first.controller.snapshot().session.state.poses);
 assert.equal(second.snapshot().session.history.length,2);
 assert.equal(second.snapshot().hint,null);assert.equal(second.snapshot().notice,null);
});

test('corrupt save is preserved in a recovery slot before a later valid overwrite',()=>{
 const storage=memory({'test.bridge:04':'{broken'});const {controller}=store('bridge:04',storage);
 assert.equal(controller.snapshot().notice,'本局从开头开始了');assert.equal(storage.getItem('test.bridge:04'),'{broken');
 place(controller,'A',1,1,0);
 assert.equal(storage.getItem('test.bridge:04.recovery'),'{broken');
 assert.notEqual(storage.getItem('test.bridge:04'),'{broken');
});

test('write failure stays silent in UI and retries completion registration on reload',()=>{
 const storage=memory();let fail=true;const original=storage.setItem.bind(storage);
 storage.setItem=(key,value)=>{if(fail)throw Error('full');original(key,value);};
 const first=store('bridge:04',storage);twoOfThree(first.controller);place(first.controller,'A',1,0,0);place(first.controller,'B',0,1,0);
 first.controller.dispatch({type:'trial'});assert.equal(first.controller.snapshot().saveStatus,'failed');
 assert.equal(first.controller.snapshot().completionPending,true);assert.equal(first.controller.snapshot().notice,null);
 fail=false;first.controller.flush();assert.equal(first.controller.snapshot().saveStatus,'ok');
 const second=store('bridge:04',storage).controller;assert.equal(second.snapshot().completionPending,false);
 assert.equal(storage.getItem('done.bridge:04'),'1');
});
