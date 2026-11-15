import test from 'node:test';
import assert from 'node:assert/strict';
import {puzzles} from '../../assets/art/journal-source/play/star-chart-puzzle/design-data.mjs';
import {getStarChartLevel} from '../star-chart-puzzle/levels.js';
import {createStarChartSession} from '../star-chart-puzzle/session.js';

const clone=value=>structuredClone(value);
function harness(id='J04',options={}){
 const values=new Map(),faults={read:false,write:false},receipts=[];
 const storage={getItem:key=>{if(faults.read)throw Error('read');return values.get(key)??null;},setItem:(key,value)=>{if(faults.write)throw Error('write');values.set(key,String(value));}};
 let mode='confirmed';
 const host=options.host??{write(record){receipts.push(record);if(mode==='failed')throw Error('injected write');if(mode!=='pending')storage.setItem(record.key,record.value);else storage.setItem(record.key,record.value);return {status:mode,attemptId:record.attemptId,completionId:record.completionId,sequence:record.sequence};}};
 const session=createStarChartSession({level:getStarChartLevel(id),storage,key:`test.${id}`,host,now:()=>1000});
 return {session,storage,values,faults,receipts,setMode:value=>{mode=value;}};
}
function point(level,id){const piece=level.pieces.find(item=>item.id===id);return {x:(piece.col+.5)*70,y:(piece.row+.5)*70};}
function frame(level){return {x:0,y:0,width:level.cols*70,height:level.rows*70};}
function drop(session,level,id){assert.equal(session.dispatch({type:'lift',id}).ok,true);return session.dropDrag(point(level,id),frame(level));}
function place(session,id){const level=session.level;return drop(session,level,id);}

test('representative levels use real identities, tray order and three fixed slots',()=>{
 const j04=getStarChartLevel('J04'),j21=getStarChartLevel('J21');
 assert.equal(j04.globalNo,23);assert.equal(j04.pieces.length,12);assert.equal(j04.preset.length,6);
 assert.deepEqual(j04.trayOrder.slice(0,3),['J04-r2c1','J04-r3c1','J04-r2c0']);
 assert.equal(j21.trayOrder.length,20);assert.deepEqual(j21.trayOrder.slice(0,3),['J21-r1c2','J21-r0c0','J21-r3c3']);
 assert.deepEqual(j21.trayOrder.slice(3,6),['J21-r0c3','J21-r2c1','J21-r4c2']);
 assert.deepEqual(j21.trayOrder.slice(18),['J21-r3c1','J21-r3c2']);
 assert.equal(getStarChartLevel('J04'),j04);assert.throws(()=>getStarChartLevel('J22'));
});

test('J04 drag uses nearest slot, neutral preview and full snapshot undo',()=>{
 const {session}=harness(),level=session.level;
 let s=session.snapshot();assert.equal(s.view.count,6);assert.equal(s.view.pageIds[0],'J04-r2c1');
 session.dispatch({type:'lift',id:'J04-r2c1'});
 let preview=session.previewDrag(point(level,'J04-r2c1'),frame(level));
 assert.equal(preview.tone,'neutral');assert.equal(session.snapshot().view.count,6);assert.equal(session.snapshot().state.drag.id,'J04-r2c1');
 assert.equal(session.dropDrag(point(level,'J04-r2c1'),frame(level)).ok,true);
 s=session.snapshot();assert.equal(s.view.count,7);assert.equal(s.state.history.length,1);assert.equal(s.state.selected,null);assert.equal(s.state.placed.includes('J04-r2c1'),true);
 assert.equal(session.dispatch({type:'undo'}).ok,true);s=session.snapshot();assert.equal(s.view.count,6);assert.equal(s.state.selected,'J04-r2c1');assert.equal(s.state.history.length,0);assert.deepEqual(s.view.pageIds.slice(0,3),['J04-r2c1','J04-r3c1','J04-r2c0']);
});

test('wrong slot, occupied, outside and ambiguous releases never commit',()=>{
 for(const [id,target]of [['J04-r2c1','J04-r3c1'],['J04-r2c1','J04-r0c0']]){
  const {session}=harness(),level=session.level,before=clone(session.snapshot().state);
  session.dispatch({type:'lift',id});const result=session.dropDrag(point(level,target),frame(level));assert.equal(result.ok,false);assert.equal(session.snapshot().view.count,6);assert.equal(session.snapshot().state.selected,id);assert.equal(session.snapshot().state.history.length,0);assert.equal(session.snapshot().state.drag,null);assert.equal(session.snapshot().state.placed.length,before.placed.length);
 }
 const {session}=harness(),level=session.level;session.dispatch({type:'lift',id:'J04-r2c1'});assert.equal(session.dropDrag({x:999,y:999},frame(level)).ok,false);
 const j01=harness('J01').session,j01Frame={x:0,y:0,width:200,height:300};j01.dispatch({type:'lift',id:'J01-r0c1'});assert.equal(j01.dropDrag({x:100,y:50},j01Frame).reason,'outside-tolerance');
});

test('J21 pagination clears selection, preserves turns and clamps after placement',()=>{
 const {session}=harness('J21'),level=session.level;
 const ids=()=>session.snapshot().view.pageIds;
 assert.deepEqual(ids(),level.trayOrder.slice(0,3));
 session.dispatch({type:'select',id:'J21-r1c2'});session.dispatch({type:'rotate'});
 session.dispatch({type:'page',page:2});assert.deepEqual(ids(),level.trayOrder.slice(3,6));assert.equal(session.snapshot().state.selected,null);assert.equal(session.snapshot().state.turns['J21-r1c2'],2);
 session.dispatch({type:'page',page:7});assert.deepEqual(ids(),level.trayOrder.slice(18));assert.equal(session.snapshot().view.pageCount,7);
 session.dispatch({type:'page',page:8});assert.equal(session.snapshot().state.page,7);
 while(session.snapshot().state.turns['J21-r3c1']!==0)session.dispatch({type:'select',id:'J21-r3c1'}),session.dispatch({type:'rotate'});
 place(session,'J21-r3c1');assert.equal(session.snapshot().state.page,7);assert.deepEqual(ids(),['J21-r3c2']);
 place(session,'J21-r3c2');assert.equal(session.snapshot().state.page,6);assert.equal(session.snapshot().view.pageIds.length,3);
 session.dispatch({type:'undo'});assert.equal(session.snapshot().state.page,7);assert.deepEqual(ids(),['J21-r3c2']);assert.equal(session.snapshot().state.selected,'J21-r3c2');
});

test('J07 wrong orientation rebounds, then clockwise rotation places the same real piece',()=>{
 const {session}=harness('J07'),level=session.level,id='J07-r1c2';
 session.dispatch({type:'select',id});assert.equal(session.snapshot().state.turns[id],3);
 session.dispatch({type:'lift',id});let preview=session.previewDrag(point(level,id),frame(level));assert.equal(preview.tone,'neutral');assert.equal(session.snapshot().view.count,1);
 assert.equal(session.dropDrag(point(level,id),frame(level)).reason,'wrong-turn');assert.equal(session.snapshot().state.turns[id],3);assert.equal(session.snapshot().state.selected,id);assert.equal(session.snapshot().view.count,1);
 session.dispatch({type:'rotate'});assert.equal(session.snapshot().state.turns[id],0);
 session.dispatch({type:'lift',id});preview=session.previewDrag(point(level,id),frame(level));assert.equal(preview.tone,'neutral');assert.equal(session.snapshot().view.count,1);
 assert.equal(session.dropDrag(point(level,id),frame(level)).ok,true);assert.equal(session.snapshot().view.count,2);assert.equal(session.snapshot().state.history.length,1);
});

test('J01 requires active reveal and records assistance only when answer is readable',()=>{
 const {session}=harness('J01');let s=session.snapshot();assert.equal(s.state.teaching,'J01');assert.equal(s.state.teachingMode,'open');
 session.dispatch({type:'teaching-hide',skip:true});session.dispatch({type:'hint'});assert.equal(session.snapshot().state.hint.layer,1);assert.equal(session.snapshot().view.answerVisible,false);
 session.dispatch({type:'hint-next'});assert.equal(session.snapshot().state.hint.layer,2);assert.equal(session.snapshot().view.answerVisible,false);
 session.dispatch({type:'hint-next'});assert.equal(session.snapshot().state.hint.layer,3);assert.equal(session.snapshot().view.answerVisible,false);assert.equal(session.snapshot().hintLedger.revealedKeys.length,0);
 assert.equal(session.dispatch({type:'hint-reveal'}).ok,true);s=session.snapshot();assert.equal(s.view.answerVisible,true);assert.equal(s.state.selected,'J01-r0c1');assert.deepEqual(s.view.answerSlot,{row:0,col:1});assert.equal(s.view.answerTurn,0);assert.equal(s.view.hintText,'朝向已正确');assert.equal(s.view.count,3);assert.equal(s.hintLedger.revealedKeys.length,1);assert.equal(s.state.assisted,true);
 session.dispatch({type:'hint-hide'});session.dispatch({type:'hint'});assert.equal(session.snapshot().state.hint.layer,3);assert.equal(session.snapshot().hintLedger.revealedKeys.length,1);
});

test('hint rotation aliases one target but selection and placement invalidate the session',()=>{
 const {session}=harness('J07');session.dispatch({type:'select',id:'J07-r1c2'});session.dispatch({type:'hint'});session.dispatch({type:'hint-next'});session.dispatch({type:'hint-next'});session.dispatch({type:'hint-reveal'});
 assert.equal(session.snapshot().view.answerVisible,true);assert.equal(session.snapshot().hintLedger.revealedKeys.length,1);
 session.dispatch({type:'rotate'});let s=session.snapshot();assert.equal(s.view.answerVisible,true);assert.equal(s.view.hintText,'朝向已正确');assert.equal(Object.keys(s.hintLedger.revealedAliases).length,1);assert.equal(s.hintLedger.revealedKeys.length,1);
 session.dispatch({type:'page',page:2});assert.equal(session.snapshot().view.answerVisible,false);assert.equal(session.snapshot().state.hint.target,'J07-r1c2');
 session.dispatch({type:'page',page:1});assert.equal(session.snapshot().state.selected,null);assert.equal(session.snapshot().view.answerVisible,true);
 session.dispatch({type:'select',id:'J07-r0c0'});assert.equal(session.snapshot().state.hint,null);
});

test('second and third concrete hints use injectable share and ad gates without false reveal',()=>{
 const {session}=harness('J01');session.dispatch({type:'teaching-hide',skip:true});
 const reveal=()=>{session.dispatch({type:'hint'});session.dispatch({type:'hint-next'});session.dispatch({type:'hint-next'});return session.dispatch({type:'hint-reveal'});};
 assert.equal(reveal().ok,true);place(session,'J01-r0c1');
 let result=reveal();assert.equal(result.ok,false);assert.equal(result.reason,'share');assert.equal(session.snapshot().view.answerVisible,false);assert.equal(session.snapshot().hintLedger.revealedKeys.length,1);
 session.dispatch({type:'hint-reward',gate:'ad',confirmed:true});assert.equal(session.snapshot().hintLedger.pendingByTarget['J01-r1c1'],undefined);
 session.dispatch({type:'hint-reward',gate:'share',confirmed:true});assert.equal(session.snapshot().hintLedger.pendingByTarget['J01-r1c1'].gate,'share');assert.equal(session.dispatch({type:'hint-reveal'}).ok,true);assert.equal(session.snapshot().hintLedger.revealedKeys.length,2);
 place(session,'J01-r1c1');result=reveal();assert.equal(result.reason,'ad');session.dispatch({type:'hint-reward',gate:'ad',confirmed:false});assert.equal(session.snapshot().view.answerVisible,false);assert.equal(session.snapshot().hintLedger.revealedKeys.length,2);
 session.dispatch({type:'hint-reveal'});session.dispatch({type:'hint-reward',gate:'ad',confirmed:true});assert.equal(session.dispatch({type:'hint-reveal'}).ok,true);assert.equal(session.snapshot().hintLedger.revealedKeys.length,3);
});

test('foreign persisted hint keys never consume the current level free step',()=>{
 const values=new Map(),foreign='star-chart-design-2026-11-07:J04|placed:|turns:|step:J04-r2c1';values.set('test.J01.hints',JSON.stringify({levelId:'J01',revealedKeys:[foreign],revealedTargets:['J04-r2c1'],revealedAliases:{},pending:null,pendingByTarget:{}}));const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value))};const session=createStarChartSession({level:getStarChartLevel('J01'),storage,key:'test.J01'});assert.equal(session.snapshot().hintLedger.revealedKeys.length,0);session.dispatch({type:'teaching-hide',skip:true});session.dispatch({type:'hint'});session.dispatch({type:'hint-next'});session.dispatch({type:'hint-next'});assert.equal(session.dispatch({type:'hint-reveal'}).ok,true);assert.equal(session.snapshot().hintLedger.revealedKeys.length,1);
});

test('reference and guide overlays preserve page, selection, orientation and history',()=>{
 const {session}=harness('J04');session.dispatch({type:'page',page:2});session.dispatch({type:'select',id:'J04-r3c2'});session.dispatch({type:'rotate'});const before=clone(session.snapshot().state);
 session.dispatch({type:'open',overlay:'reference'});assert.equal(session.snapshot().state.overlay,'reference');session.dispatch({type:'close'});assert.equal(session.snapshot().state.overlay,null);assert.equal(session.snapshot().state.page,before.page);assert.equal(session.snapshot().state.selected,before.selected);assert.equal(session.snapshot().state.turns['J04-r3c2'],1);
 session.dispatch({type:'open',overlay:'menu'});session.dispatch({type:'open',overlay:'guide'});for(const page of [2,5,3])session.dispatch({type:'guide-page',page});session.dispatch({type:'close'});assert.equal(session.snapshot().state.page,before.page);assert.equal(session.snapshot().state.history.length,0);assert.equal(session.snapshot().state.selected,before.selected);
});

test('direct restart restores memory once and new placements undo before restart',()=>{
 const {session}=harness();place(session,'J04-r2c1');session.dispatch({type:'page',page:2});session.dispatch({type:'select',id:'J04-r2c2'});session.dispatch({type:'rotate'});const before=clone(session.snapshot().state);
 assert.equal(session.dispatch({type:'restart'}).ok,true);let s=session.snapshot();assert.equal(s.view.count,6);assert.equal(s.state.history.length,0);assert.equal(s.restartAvailable,true);assert.equal(s.notice,'已重开');assert.equal(s.attemptId,1);
 place(session,'J04-r2c1');assert.equal(session.snapshot().view.count,7);session.dispatch({type:'undo'});assert.equal(session.snapshot().view.count,6);assert.equal(session.snapshot().restartAvailable,true);
 session.dispatch({type:'undo'});s=session.snapshot();assert.equal(s.view.count,7);assert.equal(s.state.page,before.page);assert.equal(s.state.selected,before.selected);assert.equal(s.state.turns['J04-r2c2'],1);assert.equal(s.state.history.length,before.history.length);assert.equal(s.restartAvailable,false);assert.equal(session.dispatch({type:'undo'}).ok,true);assert.equal(session.snapshot().view.count,6);
});

test('write failure keeps memory; undo and restore-old use different snapshots',()=>{
 const h=harness();place(h.session,'J04-r2c1');const confirmed=clone(h.session.snapshot().state);
 h.setMode('failed');h.session.dispatch({type:'select',id:'J04-r3c1'});h.session.dispatch({type:'rotate'});const memory=clone(h.session.snapshot().state);assert.notDeepEqual(memory.turns,confirmed.turns);
 h.session.dispatch({type:'restart'});assert.equal(h.session.snapshot().saveStatus,'failed');assert.equal(h.session.snapshot().view.count,6);
 h.session.dispatch({type:'undo'});assert.equal(h.session.snapshot().state.turns['J04-r3c1'],memory.turns['J04-r3c1']);assert.equal(h.session.snapshot().state.selected,memory.selected);
 h.session.dispatch({type:'restart'});h.session.dispatch({type:'restore-old'});const restored=h.session.snapshot();assert.equal(restored.view.count,7);assert.equal(restored.state.turns['J04-r3c1'],confirmed.turns['J04-r3c1']);assert.equal(restored.state.selected,confirmed.selected);assert.equal(restored.restartAvailable,false);
 h.setMode('confirmed');assert.equal(h.session.dispatch({type:'retry'}).ok,true);assert.equal(h.session.snapshot().saveStatus,'saved');
});

test('cold resume restores confirmed board and valid selection but clears transient input and overlays',()=>{
 const h=harness();place(h.session,'J04-r2c1');h.session.dispatch({type:'select',id:'J04-r3c1'});h.session.dispatch({type:'lift',id:'J04-r3c1'});h.session.dispatch({type:'open',overlay:'reference'});h.session.dispatch({type:'close'});
 const resumed=createStarChartSession({level:getStarChartLevel('J04'),storage:h.storage,key:'test.J04'});const s=resumed.snapshot();assert.equal(s.view.count,7);assert.equal(s.state.history.length,1);assert.equal(s.state.selected,'J04-r3c1');assert.equal(s.state.drag,null);assert.equal(s.state.overlay,null);assert.equal(s.state.error,null);assert.equal(s.saveStatus,'saved');
 const stale={status:'confirmed',attemptId:0,completionId:null,sequence:1};resumed.dispatch({type:'restart'});const current=h.values.get('test.J04');assert.equal(resumed.receiveReceipt(stale),false);assert.equal(h.values.get('test.J04'),current);
});

test('a replaced attempt late write cannot overwrite the confirmed recovery record',()=>{
 const h=harness();place(h.session,'J04-r2c1');const staleValue=h.values.get('test.J04');h.session.dispatch({type:'restart'});assert.equal(h.session.snapshot().view.count,6);h.values.set('test.J04',staleValue);
 const resumed=createStarChartSession({level:getStarChartLevel('J04'),storage:h.storage,key:'test.J04'});assert.equal(resumed.snapshot().view.count,6);assert.equal(resumed.snapshot().attemptId,1);assert.equal(resumed.snapshot().restartAvailable,true);
});

test('corrupt saves remain available in a recovery slot and never become confirmed state',()=>{
 const h=harness();h.values.set('test.J04','{broken');const session=createStarChartSession({level:getStarChartLevel('J04'),storage:h.storage,key:'test.J04'});assert.equal(session.snapshot().view.count,6);assert.equal(session.snapshot().recoveryRaw,'{broken');assert.equal(h.values.get('test.J04'),'{broken');session.dispatch({type:'select',id:'J04-r2c1'});assert.equal(h.values.get('test.J04.recovery'),'{broken');
});

test('last piece shows completion before receipt and registers one matching completion only',()=>{
 const h=harness();for(const id of puzzles.J04.trayOrder.filter(id=>id!=='J04-r3c0'))place(h.session,id);assert.equal(h.session.snapshot().view.count,11);
 h.setMode('pending');place(h.session,'J04-r3c0');let s=h.session.snapshot();assert.equal(s.view.count,12);assert.equal(s.state.phase,'completing');assert.equal(s.resultStatus,'pending');assert.equal(s.saveStatus,'pending');assert.ok(s.completionId);
 const record=h.receipts.at(-1),wrong={status:'confirmed',attemptId:record.attemptId+1,completionId:record.completionId,sequence:record.sequence};assert.equal(h.session.receiveReceipt(wrong),false);assert.equal(h.session.snapshot().resultStatus,'pending');
 assert.equal(h.session.receiveReceipt({status:'confirmed',attemptId:record.attemptId,completionId:record.completionId,sequence:record.sequence}),true);s=h.session.snapshot();assert.equal(s.resultStatus,'confirmed');assert.equal(s.saveStatus,'saved');assert.equal(s.registeredCompletions.filter(id=>id===s.completionId).length,1);
 assert.equal(h.session.receiveReceipt({status:'confirmed',attemptId:record.attemptId,completionId:record.completionId,sequence:record.sequence}),false);assert.equal(h.session.snapshot().registeredCompletions.length,1);
 h.session.dispatch({type:'skip-animation'});assert.equal(h.session.snapshot().state.phase,'complete');h.session.dispatch({type:'leave'});assert.equal(h.session.snapshot().exit.destination,'route');assert.equal(h.session.snapshot().exit.recoveryPoint.count,12);
});

test('failed completion and late foreign receipts never claim confirmed results',()=>{
 const h=harness();for(const id of puzzles.J04.trayOrder)place(h.session,id);assert.equal(h.session.snapshot().resultStatus,'confirmed');const confirmed=h.session.snapshot().completionId;
 h.session.dispatch({type:'restart'});for(const id of puzzles.J04.trayOrder)place(h.session,id);const current=h.session.snapshot();assert.equal(current.resultStatus,'confirmed');assert.notEqual(current.completionId,confirmed);assert.equal(h.session.snapshot().registeredCompletions.length,2);
 assert.equal(h.session.receiveReceipt({status:'confirmed',attemptId:0,completionId:confirmed,sequence:999}),false);assert.equal(h.session.snapshot().resultStatus,'confirmed');assert.equal(h.session.snapshot().registeredCompletions.length,2);
});
