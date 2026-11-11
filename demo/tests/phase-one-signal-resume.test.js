import test from 'node:test';
import assert from 'node:assert/strict';
import {openJourney,SLICE_SAVE_KEY} from '../phase-one/journey.js';
import {loadGame} from '../phase-one/games.js';
import {freshSlice} from '../phase-one/journey-storage.js';

const id='signal:01';
const place=(card,x,y)=>({type:'place',id:card,x,y});
async function fixture(){
 const bytes=new Map();
 let failing=false;
 const storage={getItem:key=>bytes.get(key),setItem(key,value){
  if(failing)throw Error('quota');
  bytes.set(key,value);
 }};
 const open=()=>openJourney({storage,ids:[id]});
 const journey=await open();
 await journey.enter(id);
 return {journey,open,bytes,storage,fail:value=>{failing=value;}};
}

test('canceled failed exit leaves the board playable and ignores a late retry for the old snapshot',async()=>{
 const {journey,open,fail}=await fixture();
 journey.action(place('E',0,12));
 fail(true);
 assert.equal(journey.exit().saved,false);
 assert.equal(journey.view,'play');
 assert.equal(journey.saveIssue.kind,'exit');
 const oldRequest=journey.saveIssue.id;
 assert.equal(journey.action(place('F',0,15)).ok,false);
 assert.equal(journey.continueAfterFailedExit(oldRequest),true);
 fail(false);
 journey.action(place('F',0,15));
 assert.equal(journey.retrySave(oldRequest),false);
 assert.equal(journey.view,'play');
 assert.deepEqual((await open()).session.state.poses,journey.session.state.poses);
});

test('a canceled exit whose bytes were written before readback failed can still save the next edit',async()=>{
 const bytes=new Map();
 let readsToFail=0,mode='normal';
 const storage={getItem(key){
  if(readsToFail){readsToFail--;throw Error('readback');}
  return bytes.get(key);
 },setItem(key,value){
  if(mode==='quota')throw Error('quota');
  bytes.set(key,value);
  if(mode==='readback')readsToFail=2;
 }};
 const journey=await openJourney({storage,ids:[id]});
 await journey.enter(id);
 journey.action(place('E',0,12));
 mode='readback';
 assert.equal(journey.exit().saved,false);
 assert.equal(journey.saveIssue.status,'unknown');
 const old=journey.saveIssue.id;
 mode='quota';
 assert.equal(journey.continueAfterFailedExit(old),true);
 mode='normal';
 assert.equal(journey.action(place('F',0,15)).saved,true);
 assert.equal(journey.retrySave(old),false);
 assert.equal(journey.blocked,false);
 assert.deepEqual((await openJourney({storage,ids:[id]})).session.state.poses,journey.session.state.poses);
});

test('failed restart can restore the last confirmed board and its tray page',async()=>{
 const {journey,open,fail}=await fixture();
 journey.action({type:'signal-page',page:1});
 journey.action({type:'pan',dx:1,dy:3});
 const before=journey.session;
 assert.equal(before.trayPage,1);
 fail(true);
 assert.equal(journey.action({type:'reset'}).saved,false);
 assert.equal(journey.saveIssue.kind,'reset');
 assert.equal(journey.session.trayPage,undefined);
 assert.equal(journey.restoreBeforeFailedReset(journey.saveIssue.id),true);
 assert.deepEqual(journey.session,before);
 assert.deepEqual((await open()).session,before);
});

test('failed letter save and failed return keep the same result until their own retries succeed',async()=>{
 const {journey,open,bytes,fail}=await fixture();
 const actions=journey.currentGame.level.witness;
 for(const action of actions.slice(0,-1))journey.action(action);
 fail(true);
 assert.equal(journey.action(actions.at(-1)).saved,false);
 assert.equal(journey.view,'result');
 assert.equal(journey.saveIssue.kind,'result');
 assert.equal(journey.acknowledgeResult().ok,false);
 const result=journey.data.pendingResult;
 fail(false);
 assert.equal(journey.retrySave(journey.saveIssue.id),true);
 assert.deepEqual((await open()).data.pendingResult,result);
 const savedLetter=bytes.get(SLICE_SAVE_KEY);
 fail(true);
 assert.equal(journey.acknowledgeResult().saved,false);
 assert.equal(journey.view,'result');
 assert.deepEqual(journey.data.pendingResult,result);
 assert.equal(bytes.get(SLICE_SAVE_KEY),savedLetter);
 fail(false);
 assert.equal(journey.retrySave(journey.saveIssue.id),true);
 const resumed=await open();
 assert.equal(resumed.view,'route');
 assert.equal(resumed.data.pendingResult,null);
 assert.equal(resumed.data.cleared[id],true);
 assert.equal(resumed.acknowledgeResult().ok,false);
});

test('matching confirmation after a failed readback finishes the exit with one write',async()=>{
 const {journey,storage,open}=await fixture();
 const read=storage.getItem, write=storage.setItem;
 let missed=false,writes=0;
 storage.setItem=(key,value)=>{write(key,value);missed=true;writes++;};
 storage.getItem=key=>{if(missed){missed=false;throw Error('readback');}return read(key);};
 assert.equal(journey.exit().saved,true);
 assert.equal(journey.saveIssue,null);
 assert.equal(writes,1);
 assert.equal((await open()).view,'route');
});

test('confirmation that encounters an external save protects those bytes immediately',async()=>{
 const {journey,storage,bytes}=await fixture();
 const external=JSON.stringify({...journey.data,view:'route',current:null});
 storage.setItem=key=>{bytes.set(key,external);throw Error('interference');};
 assert.equal(journey.exit().saved,false);
 assert.equal(journey.saveIssue.status,'protected');
 assert.equal(journey.blocked,true);
 assert.equal(journey.retrySave(journey.saveIssue.id),false);
 assert.equal(journey.continueAfterFailedExit(journey.saveIssue.id),false);
 assert.equal(bytes.get(SLICE_SAVE_KEY),external);
});

test('restoring after unknown reset owns the old board and can retry without writing it twice',async()=>{
 const {journey,storage,open,bytes}=await fixture();
 journey.action(place('E',0,12));
 const previous=journey.session,previousBytes=bytes.get(SLICE_SAVE_KEY);
 const read=storage.getItem, write=storage.setItem;
 let unreadable=false,fault='unknown',writes=0;
 storage.getItem=key=>{if(unreadable)throw Error('readback');return read(key);};
 storage.setItem=(key,value)=>{
  if(fault==='unsaved')throw Error('quota');
  write(key,value);writes++;
  if(fault==='unknown')unreadable=true;
 };
 assert.equal(journey.action({type:'reset'}).saved,false);
 const reset=journey.saveIssue;
 assert.equal(reset.status,'unknown');
 unreadable=false;fault='unsaved';
 assert.equal(journey.restoreBeforeFailedReset(reset.id),false);
 const restore=journey.saveIssue;
 assert.equal(restore.kind,'restore-reset');
 assert.equal(restore.status,'unsaved','the known new initial board is owned by this session');
 assert.notEqual(restore.id,reset.id);
 assert.equal(journey.retrySave(reset.id),false);
 fault='unknown';
 assert.equal(journey.retrySave(restore.id),false);
 assert.equal(journey.saveIssue.status,'unknown');
 assert.equal(bytes.get(SLICE_SAVE_KEY),previousBytes);
 unreadable=false;fault='normal';
 assert.equal(journey.retrySave(restore.id),true);
 assert.equal(writes,2);
 assert.deepEqual(journey.session,previous);
 assert.deepEqual((await open()).session,previous);
});

for(const oldId of ['signal:02','signal:04'])test(`${oldId} keeps an older saved board and accepts a new board on the revised deck`,async()=>{
 const oldGame=await loadGame(oldId,1),current=await loadGame(oldId);
 assert.equal(current.level.levelVersion,2);
 assert.notDeepEqual(oldGame.level.deck,current.level.deck);
 const before=oldGame.applyAction(oldGame.createSession(),oldGame.level.witness[0]).session;
 const data=freshSlice([oldId]);
 data.sessions[oldId]=oldGame.encode(before);
 data.current=oldId;
 const bytes=new Map([[SLICE_SAVE_KEY,JSON.stringify(data)]]);
 const storage={getItem:key=>bytes.get(key),setItem:(key,value)=>bytes.set(key,value)};
 const resumed=await openJourney({storage,ids:[oldId]});
 assert.equal(resumed.blocked,false);
 assert.equal((await resumed.enter(oldId)).ok,true);
 assert.equal(resumed.currentGame.level.levelVersion,1);
 assert.deepEqual(resumed.session,before);
 for(const action of oldGame.level.witness.slice(1))resumed.action(action);
 assert.equal(resumed.view,'result');
 assert.equal((await openJourney({storage,ids:[oldId]})).view,'result');
});
