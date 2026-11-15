import test from 'node:test';
import assert from 'node:assert/strict';
import {getStarChartLevel} from '../star-chart-puzzle/levels.js';
import {createStarChartSession} from '../star-chart-puzzle/session.js';

function harness(id='J04'){
 const values=new Map(),receipts=[];let mode='confirmed';
 const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};
 const host={write(record){receipts.push(record);storage.setItem(record.key,record.value);return {status:mode,attemptId:record.attemptId,completionId:record.completionId,sequence:record.sequence};}};
 const session=createStarChartSession({level:getStarChartLevel(id),storage,key:`recovery.${id}`,host});
 return {session,storage,values,receipts,setMode:value=>{mode=value;},resume:()=>createStarChartSession({level:getStarChartLevel(id),storage,key:`recovery.${id}`,host})};
}
function place(session,id){const level=session.level,piece=level.pieces.find(item=>item.id===id);session.dispatch({type:'lift',id});return session.dropDrag({x:(piece.col+.5)*70,y:(piece.row+.5)*70},{x:0,y:0,width:level.cols*70,height:level.rows*70});}
function requestSecondStep(session){session.dispatch({type:'hint'});session.dispatch({type:'hint-next'});session.dispatch({type:'hint-next'});return session.dispatch({type:'hint-reveal'});}

test('first unconfirmed main write is not a cold-start recovery point',()=>{
 const h=harness();h.setMode('pending');place(h.session,'J04-r2c1');assert.equal(h.session.snapshot().view.count,7);assert.equal(h.resume().snapshot().view.count,6,'must not restore unconfirmed 7/12');
 h.setMode('confirmed');assert.equal(h.session.receiveReceipt({...h.receipts.at(-1),status:'confirmed'}),true);const resumed=h.resume();assert.equal(resumed.snapshot().view.count,7);assert.equal(resumed.snapshot().state.history.length,1);
});

test('later unconfirmed writes preserve the last confirmed board, selection and history',()=>{
 const h=harness();place(h.session,'J04-r2c1');h.session.dispatch({type:'select',id:'J04-r3c1'});const confirmed=h.resume();assert.equal(confirmed.snapshot().state.selected,'J04-r3c1');
 h.setMode('pending');h.session.dispatch({type:'rotate'});assert.equal(h.session.snapshot().state.turns['J04-r3c1'],1);let resumed=h.resume();assert.equal(resumed.snapshot().view.count,7);assert.equal(resumed.snapshot().state.turns['J04-r3c1'],0);assert.equal(resumed.snapshot().state.history.length,1);
 h.setMode('confirmed');h.session.receiveReceipt({...h.receipts.at(-1),status:'confirmed'});resumed=h.resume();assert.equal(resumed.snapshot().state.turns['J04-r3c1'],1);assert.equal(resumed.snapshot().state.selected,'J04-r3c1');
 const stale=h.values.get('recovery.J04.confirmed');h.values.set('recovery.J04',stale);resumed=h.resume();assert.equal(resumed.snapshot().view.count,7);assert.equal(resumed.snapshot().state.turns['J04-r3c1'],1);
});

test('confirmed 11/12 resumes with five undo entries and accepts the last piece',()=>{
 const h=harness(),last='J04-r3c0';
 for(const id of h.session.level.trayOrder.filter(id=>id!==last))assert.ok(place(h.session,id).ok,id);
 h.session.dispatch({type:'select',id:last});
 const confirmed=h.session.snapshot(),cold=h.resume(),restored=cold.snapshot();
 assert.equal(confirmed.lastConfirmed.state.placed.length,11);
 assert.equal(restored.view.count,11);
 assert.deepEqual(restored.view.pageIds,[last]);
 assert.deepEqual(restored.lastConfirmed,confirmed.lastConfirmed);
 assert.equal(restored.state.history.length,5);
 assert.equal(restored.state.selected,last);
 assert.equal(restored.recoveryRaw,null);
 assert.deepEqual(place(cold,last),{ok:true,complete:true});
 assert.equal(cold.snapshot().state.phase,'completing');
 assert.equal(cold.snapshot().resultStatus,'confirmed');
 cold.dispatch({type:'finish'});
 const completed=h.resume().snapshot();
 assert.equal(completed.view.count,12);
 assert.equal(completed.state.phase,'complete');
 assert.equal(completed.resultStatus,'confirmed');
 assert.deepEqual(completed.registeredCompletions,[cold.snapshot().completionId]);
});

test('confirmed save with a broken middle undo link remains corrupt',()=>{
 const h=harness();
 for(const id of h.session.level.trayOrder.slice(0,5))assert.ok(place(h.session,id).ok,id);
 const bad=JSON.parse(h.values.get('recovery.J04.confirmed'));
 bad.board.history[2].placed=bad.board.history[1].placed;
 const raw=JSON.stringify(bad);
 h.values.set('recovery.J04.confirmed',raw);
 const cold=h.resume();
 assert.equal(cold.snapshot().view.count,6);
 assert.equal(cold.snapshot().recoveryRaw,raw);
 assert.equal(h.values.get('recovery.J04.confirmed'),raw);
});

test('cold start advances write identity so a stale receipt cannot confirm the next write',()=>{
 const h=harness();h.setMode('pending');place(h.session,'J04-r2c1');const first=h.receipts.at(-1);assert.equal(first.sequence,2);const cold=h.resume();assert.equal(cold.snapshot().view.count,6);
 place(cold,'J04-r3c1');const second=h.receipts.at(-1);assert.notEqual(second.sequence,first.sequence,'write identity must not be reused after cold start');assert.equal(cold.snapshot().saveStatus,'pending');
 assert.equal(cold.receiveReceipt({...first,status:'confirmed'}),false,'stale receipt must be rejected');assert.equal(cold.snapshot().saveStatus,'pending');assert.equal(h.resume().snapshot().view.count,6,'stale receipt must not create a recovery point');
 assert.equal(cold.receiveReceipt({...second,status:'confirmed'}),true);assert.equal(cold.receiveReceipt({...second,status:'confirmed'}),false,'duplicate receipt must be ignored');const restored=h.resume();assert.equal(restored.snapshot().view.count,7);assert.ok(restored.snapshot().state.placed.includes('J04-r3c1'));assert.equal(restored.snapshot().state.placed.includes('J04-r2c1'),false);assert.equal(restored.snapshot().state.turns['J04-r3c1'],0);assert.equal(restored.snapshot().state.selected,null);assert.equal(restored.snapshot().state.history.length,1);
});

test('a confirmed recovery point and its later unconfirmed writes use increasing identities',()=>{
 const h=harness();place(h.session,'J04-r2c1');h.setMode('pending');h.session.dispatch({type:'select',id:'J04-r3c1'});const pending=h.receipts.at(-1);const cold=h.resume();assert.equal(cold.snapshot().view.count,7);cold.dispatch({type:'select',id:'J04-r3c1'});cold.dispatch({type:'rotate'});const current=h.receipts.at(-1);assert.ok(current.sequence>pending.sequence);assert.equal(cold.receiveReceipt({...pending,status:'confirmed'}),false);assert.equal(cold.snapshot().saveStatus,'pending');assert.equal(h.resume().snapshot().state.turns['J04-r3c1'],0);
});

test('confirmed 7/12 keeps the highest allocated write identity after cold restart',()=>{
 for(const viewport of [320,390]){
  const h=harness();place(h.session,'J04-r2c1');h.setMode('pending');h.session.dispatch({type:'select',id:'J04-r3c1'});h.session.dispatch({type:'rotate'});const first=h.receipts.at(-1);assert.equal(first.sequence,4,`viewport ${viewport}`);
  const cold=h.resume();assert.equal(cold.snapshot().view.count,7);assert.equal(cold.snapshot().state.turns['J04-r3c1'],0);assert.equal(cold.snapshot().state.selected,null);
  cold.dispatch({type:'select',id:'J04-r2c0'});cold.dispatch({type:'rotate'});const second=h.receipts.at(-1);assert.ok(second.sequence>first.sequence,`viewport ${viewport}: identity reused`);
  assert.equal(cold.receiveReceipt({...first,status:'confirmed'}),false,`viewport ${viewport}: stale receipt accepted`);assert.equal(cold.snapshot().saveStatus,'pending');assert.equal(cold.receiveReceipt({...first,status:'confirmed'}),false,'duplicate stale receipt must be ignored');
  const rejected=h.resume();assert.equal(rejected.snapshot().view.count,7);assert.equal(rejected.snapshot().state.turns['J04-r2c0'],0);assert.equal(rejected.snapshot().state.selected,null);
  assert.equal(cold.receiveReceipt({...second,status:'confirmed'}),true);const restored=h.resume();assert.equal(restored.snapshot().state.turns['J04-r2c0'],1);assert.equal(restored.snapshot().state.selected,'J04-r2c0');assert.equal(restored.snapshot().state.history.length,1);
 }
});

test('late main-record overwrite cannot reset the independently allocated write sequence',()=>{
 for(const viewport of [320,390]){
  const h=harness();place(h.session,'J04-r2c1');h.setMode('pending');h.session.dispatch({type:'select',id:'J04-r3c1'});h.session.dispatch({type:'rotate'});const first=h.receipts.at(-1);assert.equal(first.sequence,4);
  h.values.set('recovery.J04',h.values.get('recovery.J04.confirmed'));const cold=h.resume();assert.equal(JSON.parse(h.values.get('recovery.J04')).sequence,2,'main record must remain the old sequence before any new write');assert.equal(cold.snapshot().view.count,7);
  cold.dispatch({type:'select',id:'J04-r2c0'});cold.dispatch({type:'rotate'});const second=h.receipts.at(-1);assert.ok(second.sequence>first.sequence,`viewport ${viewport}: old main record reset allocated identity`);
  assert.equal(cold.receiveReceipt({...first,status:'confirmed'}),false);assert.equal(cold.receiveReceipt({...first,status:'confirmed'}),false);assert.equal(cold.snapshot().saveStatus,'pending');const rejected=h.resume();assert.equal(rejected.snapshot().state.turns['J04-r2c0'],0);assert.equal(rejected.snapshot().state.selected,null);
  assert.equal(cold.receiveReceipt({...second,status:'confirmed'}),true);const restored=h.resume();assert.equal(restored.snapshot().state.turns['J04-r2c0'],1);assert.equal(restored.snapshot().state.selected,'J04-r2c0');assert.equal(restored.snapshot().state.history.length,1);
 }
});

test('successful reward survives a cleared hint overlay and is counted only on active readable reveal',()=>{
 const h=harness('J01');h.session.dispatch({type:'teaching-hide',skip:true});h.session.dispatch({type:'hint'});h.session.dispatch({type:'hint-next'});h.session.dispatch({type:'hint-next'});h.session.dispatch({type:'hint-reveal'});assert.equal(h.session.snapshot().hintLedger.revealedKeys.length,1);place(h.session,'J01-r0c1');
 const result=requestSecondStep(h.session),key=h.session.snapshot().hintGate.key;assert.equal(result.reason,'share');h.session.suspend();assert.equal(h.session.snapshot().state.hint,null);
 assert.equal(h.session.receiveHintReward({key,gate:'share',confirmed:true}).ok,true);assert.equal(h.session.snapshot().state.assisted,true);assert.equal(h.session.snapshot().hintLedger.revealedKeys.length,1,'reward alone must not count a second reveal');assert.equal(h.session.snapshot().hintLedger.pendingByTarget['J01-r1c1'].gate,'share');
 const resumed=h.resume();resumed.dispatch({type:'hint'});resumed.dispatch({type:'hint-next'});resumed.dispatch({type:'hint-next'});assert.equal(resumed.dispatch({type:'hint-reveal'}).ok,true);assert.equal(resumed.snapshot().view.answerVisible,true);assert.equal(resumed.snapshot().hintLedger.revealedKeys.length,2);
 assert.equal(resumed.receiveHintReward({key,gate:'share',confirmed:true}).ok,false);assert.equal(resumed.snapshot().hintLedger.revealedKeys.length,2);
});

test('cancelled, failed, duplicate and changed-target receipts never create or move entitlements',()=>{
 const h=harness('J01');h.session.dispatch({type:'teaching-hide',skip:true});h.session.dispatch({type:'hint'});h.session.dispatch({type:'hint-next'});h.session.dispatch({type:'hint-next'});h.session.dispatch({type:'hint-reveal'});place(h.session,'J01-r0c1');const key=h.session.snapshot().hintGate?.key??(()=>{requestSecondStep(h.session);return h.session.snapshot().hintGate.key;})();
 assert.equal(h.session.receiveHintReward({key,gate:'share',confirmed:false}).ok,false);assert.equal(Object.keys(h.session.snapshot().hintLedger.pendingByTarget).length,0);
 assert.equal(h.session.receiveHintReward({key,gate:'share',status:'failed'}).ok,false);assert.equal(Object.keys(h.session.snapshot().hintLedger.pendingByTarget).length,0);
 h.session.dispatch({type:'hint-reveal'});assert.equal(h.session.receiveHintReward({key,gate:'share',confirmed:true}).ok,true);h.session.suspend();assert.equal(h.session.receiveHintReward({key,gate:'share',confirmed:true}).ok,false);
 h.session.dispatch({type:'hint'});h.session.dispatch({type:'select',id:'J01-r2c1'});h.session.dispatch({type:'hint'});h.session.dispatch({type:'hint-next'});h.session.dispatch({type:'hint-next'});const other=h.session.dispatch({type:'hint-reveal'});assert.notEqual(other.ok,true);assert.equal(h.session.snapshot().hintLedger.revealedKeys.length,1);assert.equal(h.session.snapshot().hintLedger.pendingByTarget['J01-r2c1'],undefined);
});
