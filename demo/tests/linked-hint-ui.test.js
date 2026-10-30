import test from 'node:test';
import assert from 'node:assert/strict';
import {hintDragState,paintLinkedHint} from '../linked-hint-ui.js';
import {linkedLayout,linkedMessage,linkedUI} from '../linked-ui.js';
import {CABIN_LEVELS as LINKED_LEVELS} from './fixtures/cabin-levels.js';
import {PRODUCTION_CAMPAIGN as LINKED_CATALOG} from '../production-campaign.js';
import {cabinControlGeometry} from '../linked-clutch.js';
import {newAttempt} from '../core.js';
import {TRANSFER_CAMPAIGN_LEVELS} from '../transfer-campaign-data.js';

test('52 source and destination numbers stay on their partner without covering the corner rotation disc',()=>{
 const level=TRANSFER_CAMPAIGN_LEVELS.find(l=>l.id===52),pose={x:5,y:0,r:3};
 for(const scale of [320/390,1])for(const type of ['place','remove']){
  const a=newAttempt(level),v={scale,logicalHeight:520};
  if(type==='remove')a.placements.F=pose;
  a.hint={status:'ready',type,id:'F',pose};
  const geometry=linkedLayout(level,a,v),b=geometry.board,labels=[],context=new Proxy({},{get:()=>()=>{},set:()=>true});
  paintLinkedHint({context,rect(){},text:(text,x,y)=>labels.push({text,x,y})},{level,a,geometry},v);
  const number=labels.find(l=>l.text===(type==='place'?'②':'①'));
  assert(number);assert(number.y-13/scale>=b.y+19/scale,'badge clears the disc');
  assert(number.y+6/scale<=b.y+3*b.u,'badge remains within the tall partner');
  assert(number.x>=b.x+5*b.u&&number.x<=b.x+6*b.u,'badge still identifies the same column');
 }
});

test('release cue requires the indicated partner at the exact promised pose',()=>{
 const hint={status:'ready',type:'place',id:'D',pose:{x:5,y:1,r:3}},ui={a:{hint},drag:{id:'D'},preview:{id:'D',pose:hint.pose,valid:true}};
 assert.equal(hintDragState(ui),'ready');assert.match(linkedMessage(ui),/已对齐/);
 for(const preview of [null,{...ui.preview,valid:false},{...ui.preview,id:'E'},...['x','y','r'].map(k=>({...ui.preview,pose:{...hint.pose,[k]:0}}))]){
  assert.equal(hintDragState({...ui,preview}),'aim');assert(!linkedMessage({...ui,preview}).includes('已对齐'));
 }
 assert.equal(hintDragState({...ui,drag:{id:'E'}}),'other');
 assert.equal(linkedMessage({...ui,drag:{id:'E'}}),'这一步要拖动①伙伴');
 assert.equal(hintDragState({...ui,drag:null}),'idle');
 assert.equal(linkedMessage({...ui,notice:{error:true,text:'放不下'}}),'放不下');
});

test('destination survives dragging, cancellation and effects-off; recovery targets the tray after its artwork',()=>{
 const level=LINKED_LEVELS[5],a=newAttempt(level),v={scale:320/390,logicalHeight:480/(320/390)},geometry=linkedLayout(level,a,v);
 a.hint={status:'ready',type:'place',id:'D',pose:{x:5,y:1,r:3}};
 for(const drag of [null,{id:'D'},{id:'E'}]){
  const labels=[],dashes=[],context=new Proxy({},{get:(_,key)=>(...args)=>{if(key==='setLineDash')dashes.push(args[0]);},set:()=>true});
  const api={context,rect(){},text:t=>labels.push(t)},ui={level,a,geometry,drag,save:{feedback:false},reduced:true};
  paintLinkedHint(api,ui,v);assert(labels.includes('② 放这里'));assert(dashes.some(d=>d.length===2));
  assert.equal(labels.includes('①'),drag?.id!=='D');
  a.hint.type='remove';labels.length=0;paintLinkedHint(api,ui,v);assert(labels.includes('②'));a.hint.type='place';
 }
});

test('an explicit hint marks exactly one cabin icon and suppresses competing tutorial targets',()=>{
 for(const level of LINKED_LEVELS.slice(4))for(const button of ['turn-cabin','turn-cabin-1','hold-0','hold-1']){
  const a=newAttempt(level);a.hint={status:'ready',button};const v={scale:320/390,logicalHeight:585},geometry=linkedLayout(level,a,v),rects=[],buttons=[],arrows=[];
  const context=new Proxy({},{get:(_,key)=>(...args)=>{if(key==='lineTo')arrows.push(args);},set:()=>true});
  linkedUI.controls({add:b=>buttons.push(b),rect:(...r)=>rects.push(r),text(){},context},{level,a,geometry,mode:'play',guide:{buttons:['turn-cabin','hold-1']}},v);
  const rings=rects.filter(r=>r[4]==='#fff0b544'),target=buttons.find(b=>b.id===button),hold=button.startsWith('hold-');
  const geometryForSide=cabinControlGeometry(level,geometry.board,v.scale,button.endsWith('1')?1:0);
  assert.equal(rings.length,1);assert(Math.abs(rings[0][0]-(hold?target.x-2/v.scale:geometryForSide.cornerX-17/v.scale))<.01);assert.equal(target.w*v.scale,hold?52:44);
 }
});
