import test from 'node:test';
import assert from 'node:assert/strict';
import {loadGame} from '../phase-one/games.js';
import {openJourney} from '../phase-one/journey.js';

const place=(id,x,y)=>({type:'place',id,x,y});
const read={type:'read'};
const reduce=(game,state,actions)=>actions.reduce((board,action)=>game.reduce(board,action).state,state);
const alternative=[place('H',-2,-1),place('E',0,12)];

async function fixture(id='signal:01'){
 const memory=new Map();
 let now=0,failWrites=false;
 const storage={getItem:key=>memory.get(key),setItem:(key,value)=>{
  if(failWrites)throw Error('write unavailable');
  memory.set(key,value);
 }};
 const open=()=>openJourney({storage,key:'signal-hint-test',ids:[id],clock:()=>now});
 const journey=await open();
 await journey.enter(id);
 return {journey,open,storage,advance:ms=>{now+=ms;},failWrites:value=>{failWrites=value;}};
}

test('a concrete hint follows a non-author branch and preserves the player’s existing seams',async()=>{
 const {rules}=await loadGame('signal:01');
 const state=reduce(rules,rules.create(),alternative);
 const result=await rules.findHint(state);
 assert.equal(result.status,'available');
 assert.deepEqual(result.receipt.action,place('F',0,15));
 const end=reduce(rules,state,[result.receipt.action,read]);
 assert.ok(rules.complete(end));
 assert.deepEqual(end.poses.H,state.poses.H);
 const timeout=await rules.findHint(state,{budgetMs:0});
 assert.equal(timeout.status,'timeout');
});

test('a hint verified for an edited-away layout cannot be revealed or charged',async()=>{
 const {journey}=await fixture();
 for(const action of alternative)journey.action(action);
 const pending=journey.prepareSignalHint();
 journey.action(place('F',12,12));
 journey.undo();
 assert.equal((await pending).status,'stale');
 assert.equal(journey.revealSignalHint().status,'relation');
 assert.equal(journey.session.assisted,false);
 assert.equal(journey.session.signalHint?.receipt,undefined);
 assert.equal((await journey.prepareSignalHint()).status,'available');
 journey.action({type:'pan',dx:1,dy:0});
 assert.equal(journey.revealSignalHint().status,'step');
 assert.equal(journey.session.assisted,true);
});

test('a split repair keeps the original F–G alignment and offers one action at a time',async()=>{
 const {rules}=await loadGame('signal:03');
 const state=reduce(rules,rules.create(),rules.level.counterexamples[0].actions);
 const result=await rules.findHint(state);
 assert.equal(result.status,'available');
 assert.deepEqual(result.receipt.action,place('F',8,7));
 const end=reduce(rules,state,[result.receipt.action,place('G',8,10),read]);
 assert.ok(rules.complete(end));
 assert.equal(end.poses.G.y-end.poses.F.y,state.poses.G.y-state.poses.F.y);
});

test('no verifiable continuation and a failed save do not use the concrete-step allowance',async()=>{
 const {journey,failWrites}=await fixture();
 for(const action of [...alternative,place('F',0,15),place('G',0,18)])journey.action(action);
 assert.equal((await journey.prepareSignalHint()).status,'relation','eight connected cards cannot all be retained in seven');
 assert.equal(journey.revealSignalHint().status,'relation');
 assert.equal(journey.session.signalHint.receipt,undefined);
 journey.undo();
 assert.equal((await journey.prepareSignalHint()).status,'read');
 journey.undo();
 assert.equal((await journey.prepareSignalHint()).status,'available');
 failWrites(true);
 assert.equal(journey.revealSignalHint().status,'save-failed');
 assert.equal(journey.saveIssue.status,'unsaved');
 assert.equal(journey.session.signalHint.receipt,undefined);
 assert.equal(journey.session.assisted,false);
 failWrites(false);
 assert.equal(journey.retrySave(journey.saveIssue.id),true);
 const issued=journey.revealSignalHint();
 assert.equal(issued.status,'step');
 assert.equal(issued.id,'F');
 assert.equal(journey.session.assisted,true);
});

test('pity time caps each active interval, pauses between segments and notifies once',async()=>{
 const {journey,advance}=await fixture();
 journey.action(alternative[0]);
 journey.pauseSignalHint();
 advance(90_000);
 journey.action(alternative[1]);
 assert.equal(journey.session.signalHint.activeMs,0);
 for(let i=0;i<16;i++){
  advance(40_000);
  journey.action(place('I',12+i%2,12));
 }
 assert.equal(journey.session.signalHint.activeMs,480_000);
 assert.equal(journey.session.signalHint.notified,false);
 assert.deepEqual(await journey.prepareSignalHint(),{status:'available',notify:true});
 assert.deepEqual(await journey.prepareSignalHint(),{status:'available',notify:false});
 assert.equal(journey.session.signalHint.receipt,undefined);
});

test('an unknown hint write survives ordinary actions and confirms the same receipt once',async()=>{
 const {journey,open,storage}=await fixture();
 for(const action of alternative)journey.action(action);
 assert.equal((await journey.prepareSignalHint()).status,'available');
 const readSave=storage.getItem,writeSave=storage.setItem;
 let unreadable=false,writes=0;
 storage.getItem=key=>{if(unreadable)throw Error('readback');return readSave(key);};
 storage.setItem=(key,value)=>{writeSave(key,value);unreadable=true;writes++;};
 assert.equal(journey.revealSignalHint().status,'save-failed');
 const issue=journey.saveIssue;
 assert.equal(issue.kind,'hint');
 assert.equal(issue.status,'unknown');
 assert.equal(journey.session.assisted,false);
 assert.equal(journey.continueAfterFailedHint(issue.id),false);
 for(const action of [{type:'pan',dx:1,dy:0},{type:'reset'},read])assert.equal(journey.action(action).ok,false);
 assert.equal(journey.exit().ok,false);
 assert.equal(journey.suspend(),false);
 unreadable=false;
 const receipt=(await open()).session.signalHint.receipt;
 assert.ok(receipt);
 assert.equal(journey.retrySave(issue.id),true);
 assert.equal(journey.retrySave(issue.id),false);
 assert.equal(writes,1);
 assert.equal(journey.session.assisted,true);
 assert.deepEqual(journey.session.signalHint.receipt,receipt);
 assert.equal(journey.revealSignalHint().id,receipt.action.id);
});

test('canceling a confirmed unsaved hint leaves no assistance and invalidates its retry',async()=>{
 const {journey,open,failWrites}=await fixture();
 for(const action of alternative)journey.action(action);
 assert.equal((await journey.prepareSignalHint()).status,'available');
 failWrites(true);
 assert.equal(journey.revealSignalHint().status,'save-failed');
 const id=journey.saveIssue.id;
 assert.equal(journey.continueAfterFailedHint(id),true);
 assert.equal(journey.retrySave(id),false);
 assert.equal(journey.revealSignalHint().status,'relation');
 const resumed=await open();
 assert.equal(resumed.session.assisted,false);
 assert.equal(resumed.session.signalHint.receipt,undefined);
});

test('pity signatures, active time and the revealed step survive reload and reset',async()=>{
 const {journey,open,advance}=await fixture();
 for(const action of alternative)journey.action(action);
 journey.action(place('F',12,12));journey.action(read);journey.action(read);
 for(let n=0;n<4;n++){
  advance(45_000);
  journey.action(place('F',12+n,13));
  journey.action(read);
 }
 assert.equal(journey.session.signalHint.failures.length,5);
 assert.equal(journey.session.signalHint.activeMs,120_000);
 journey.exit();
 advance(500_000);
 const resumed=await open();
 await resumed.enter('signal:01');
 assert.deepEqual(resumed.session.signalHint,journey.session.signalHint);
 resumed.undo();
 assert.equal(resumed.session.signalHint.activeMs,120_000);
 resumed.action(place('F',12,12));
 assert.equal((await resumed.prepareSignalHint()).status,'available');
 assert.equal(resumed.revealSignalHint().status,'step');
 const receipt=resumed.session.signalHint.receipt;
 resumed.exit();
 const replay=await open();
 await replay.enter('signal:01');
 assert.equal((await replay.prepareSignalHint()).status,'replay');
 assert.equal(replay.revealSignalHint().status,'step');
 assert.deepEqual(replay.session.signalHint.receipt,receipt);
 replay.action({type:'reset'});
 assert.deepEqual(replay.session.signalHint.receipt,receipt);
 assert.equal(replay.session.signalHint.failures.length,5);
 assert.equal((await replay.prepareSignalHint()).status,'replay','an applicable saved step can be reviewed after reset');
 assert.deepEqual(replay.session.signalHint.receipt,receipt);
});
