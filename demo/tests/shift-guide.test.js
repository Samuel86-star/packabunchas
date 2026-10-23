import test from 'node:test';
import assert from 'node:assert/strict';
import {TRANSFER_CAMPAIGN_LEVELS as levels} from '../transfer-campaign-data.js';
import {newAttempt,holdCabin,turnCabin,undo,cabinTurnStatus,move} from '../core.js';
import {linkedGuide} from '../linked-guide.js';
import {linkedLayout,linkedMessage,linkedUI} from '../linked-ui.js';
import {paintLinkedHint,hintDragState,activeLinkedHint} from '../linked-hint-ui.js';
import {nextLinkedHint,applyLinkedStep} from '../linked-hint.js';
const level=id=>levels.find(l=>l.id===id);
test('52 points at the opposite latch, then the actual moving side, and follows wrong locks and undo',()=>{
 const l=level(52),a=newAttempt(l);assert.equal(linkedGuide(l,a).button,'hold-1');
 holdCabin(l,a,0);assert.equal(a.heldCabin,null);assert.equal(linkedGuide(l,a).button,'hold-1');
 holdCabin(l,a,1);let g=linkedGuide(l,a);assert.equal(g.button,'turn-cabin');assert.match(g.text,/右舱保持/);
 assert.deepEqual(cabinTurnStatus(l,a,0).groups.map(g=>g.index),[0]);
 assert(turnCabin(l,a,0));assert.equal(linkedGuide(l,a).stage,'done');assert(undo(a,l));assert.equal(linkedGuide(l,a).button,'turn-cabin');
 assert(undo(a,l));assert.equal(linkedGuide(l,a).button,'hold-1');
});
test('53 releases the current latch, identifies the partner and destination, then predicts both moving cabins',()=>{
 const l=level(53),a=newAttempt(l);assert.equal(linkedGuide(l,a).button,'hold-1');
 holdCabin(l,a,0);assert.equal(linkedGuide(l,a).button,'hold-0','wrong lock must not leave the old target');holdCabin(l,a,0);
 let g=linkedGuide(l,a);assert.equal(g.hint.type,'place');assert.equal(g.hint.id,'D');assert.deepEqual(g.hint.pose,{x:3,y:0,r:3});assert.strictEqual(linkedGuide(l,a).hint,g.hint,'reuse one live plan across paints');
 assert.equal(a.hint,null);assert.equal(a.assisted,false);assert.equal(a.moves,2,'teaching must not mutate the attempt');
 assert(applyLinkedStep(l,a,g.hint));g=linkedGuide(l,a);assert.equal(g.button,'turn-cabin');assert.match(g.text,/两舱一起动/);assert.equal(cabinTurnStatus(l,a,0).groups.length,2);
 assert(turnCabin(l,a,0));assert.equal(linkedGuide(l,a).stage,'done');undo(a,l);assert.equal(linkedGuide(l,a).button,'turn-cabin');undo(a,l);assert.equal(linkedGuide(l,a).hint.type,'place');
});
test('automatic loading uses the same source, ghost and finger-safe message as help, while explicit help wins',()=>{
 const l=level(53),a=newAttempt(l);holdCabin(l,a,1);const guide=linkedGuide(l,a),ui={level:l,a,guide,drag:{id:'D'},preview:{id:'D',pose:guide.hint.pose,valid:true}};
 assert.equal(hintDragState(ui),'ready');assert.equal(linkedMessage(ui),'✓ 已对齐，松手放下');assert.equal(linkedMessage({...ui,drag:{id:'F'}}),'这一步要拖动①伙伴');
 for(const width of [320,375,390]){
  const v={scale:width/390,logicalHeight:520},geometry=linkedLayout(l,a,v),labels=[],c=new Proxy({},{get:()=>()=>{},set:()=>true});
  paintLinkedHint({rect(){},text:t=>labels.push(t),context:c},{...ui,geometry,drag:null},v);assert(labels.includes('①'));assert(labels.includes('②'));
  labels.length=0;linkedUI.hints({rect(){},text:t=>labels.push(t),context:c},{...ui,geometry},v);assert(labels.includes('✓ 已对齐，松手放下'));
 }
 a.hint={status:'ready',type:'hold',index:0,button:'hold-0',text:'explicit'};assert.equal(activeLinkedHint(ui),a.hint);assert.equal(linkedMessage({...ui,drag:null}),'explicit');
});
test('small-screen captions describe current mechanics, clear the board and add no hit targets',()=>{
 for(const id of [52,53])for(const after of [false,true]){
  const l=level(id),a=newAttempt(l);if(after)holdCabin(l,a,1);const guide=linkedGuide(l,a);
  for(const width of [320,375,390]){
   const v={scale:width/390,logicalHeight:520},geometry=linkedLayout(l,a,v),labels=[],buttons=[],c=new Proxy({},{get:()=>()=>{},set:()=>true});
   const statuses=[0,1].map(i=>cabinTurnStatus(l,a,i));
   linkedUI.controls({rect(){},text:(text,x,y)=>labels.push({text,x,y}),add:b=>buttons.push(b),context:c},{level:l,a,guide,geometry,mode:'play',cabinStatuses:statuses},v);
   const caps=labels.filter(l=>['保持','单独转','联动转','换这把锁','点此解锁'].includes(l.text));assert.equal(caps.length,2);assert(caps.every(c=>c.y<geometry.board.y-26/v.scale));
   if(after)assert.deepEqual(caps.map(c=>c.text),id===52?['单独转','保持']:['联动转','联动转']);
   assert.equal(buttons.length,4);assert(buttons.filter(b=>b.id.startsWith('hold')).every(b=>b.y+b.h<=geometry.board.y));
  }
 }
});
