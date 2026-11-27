import test from 'node:test';
import assert from 'node:assert/strict';
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
import {newAttempt,rotate,occupied,cabinsFor,cabinTurnStatus} from '../core.js';
import {packingLayout,createPackingView} from '../packing-view.js';
import {PACKING_DRAWING_SPECS} from '../packing-art.js';
import {createSettingsPanel} from '../settings-panel.js';
import {SETTINGS_ART_ASSETS,settingsPanelArt} from '../settings-art.js';
const art=Object.fromEntries(PACKING_DRAWING_SPECS.resources.map(r=>[r.id,{width:r.width,height:r.height}]));
function canvas(){const text=[];return {text,ctx:new Proxy({measureText:s=>({width:s.length*7,actualBoundingBoxAscent:10,actualBoundingBoxDescent:2}),fillText:s=>text.push(s),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),createPattern:()=>({})},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)})};}
function viewport(width,height,native=false){const scale=Math.min(width/390,height/660,1.4),logicalHeight=Math.min(1000,height/scale);return {width,height,scale,offsetX:(width-390*scale)/2,offsetY:(height-logicalHeight*scale)/2,...(native?{insetTop:84,insetBottom:34,navigation:{top:28,center:50,right:width-106}}:{})};}
function rotationActions(level,a){return Object.fromEntries(level.pieces.map(p=>{const allowed=rotate(level,structuredClone(a),p.id);return [p.id,{allowed,reason:allowed?null:p.locked?'fixed':p.heavy?'heavy':'occupied'}];}));}
function uiFor(level,a){return {level,a,mode:'play',selected:null,save:{music:false,sound:true,reducedMotion:false},packing:{page:0,revision:1,context:{sourceNo:level.id,title:`P${String(level.id).padStart(2,'0')} · 船舱拼装`},rotationActions:rotationActions(level,a)},cabinStatuses:cabinsFor(level).map((_,i)=>cabinTurnStatus(level,a,i))};}
for(const [width,height]of [[320,568],[390,844],[430,932]])test(`all 60 real source levels share draw / hit geometry at ${width}×${height}`,()=>{
 const v=viewport(width,height),{ctx}=canvas(),view=createPackingView({context:ctx,art,viewport:()=>v});
 for(const level of PRODUCTION_CAMPAIGN.levels){const a=newAttempt(level),ui=uiFor(level,a),before=JSON.stringify(a),buttons=view.draw(ui),m=view.getMetrics(),g=packingLayout(level,a,v);
  assert(Math.abs(g.board.u*v.scale-m.board.cell)<1e-8);assert(Math.abs(g.board.x*v.scale+v.offsetX-m.board.x)<1e-8);assert(Math.abs(g.board.y*v.scale+v.offsetY-m.board.y)<1e-8);
  assert(g.board.w>0&&g.board.h>0);assert(m.board.x>=m.aperture.x-.001&&m.board.y>=m.aperture.y-.001);
  assert.equal(m.slots.length,3);assert.equal(m.missingAssets.length,0);assert.equal(JSON.stringify(a),before);
  assert.equal(buttons.filter(b=>b.action.startsWith('hold:')).length,level.clutch?cabinsFor(level).length:0);
  assert.equal(buttons.filter(b=>b.action.startsWith('turn-cabin:')).length,cabinsFor(level).length);
  assert.deepEqual(buttons.filter(b=>['undo','rotate','hint'].includes(b.id)).map(b=>b.id),['undo','rotate','hint']);
  for(const p of g.pieces.filter(p=>!p.placed&&p.visible)){const slot=m.slots.find(s=>s.id===p.id);assert(slot);assert(p.view.x*v.scale+v.offsetX>=slot.x-.001);}
  for(const selected of g.pieces.filter(p=>!p.locked&&p.visible)){ui.selected=selected.id;view.draw(ui);const m=view.getMetrics();assert.equal(m.rotation.nearVisible,!selected.heavy);if(!selected.heavy){assert(m.rotation.near,`${level.id} ${selected.id} near control missing`);const near=m.controls.find(c=>c.id==='rotate-near'),bottom=m.controls.find(c=>c.id==='rotate');assert.equal(near.enabled,bottom.enabled);assert.equal(near.targetId,bottom.targetId);}}
 }
});
test('stable slots include boarded movable partners and do not compact with page changes',()=>{
 const level=PRODUCTION_CAMPAIGN.levels.find(l=>l.id===35),a=newAttempt(level),v=viewport(390,844),initial=packingLayout(level,a,v,0),slots=initial.pieces.filter(p=>!p.locked).map(p=>[p.id,p.originalPage,p.originalSlot]);
 const second=packingLayout(level,a,v,1);assert.deepEqual(second.pieces.filter(p=>!p.locked).map(p=>[p.id,p.originalPage,p.originalSlot]),slots);
 assert(second.pieces.some(p=>!p.placed&&!p.visible));assert(second.pieces.some(p=>!p.placed&&p.visible));
});
test('real drag position, masking, guidance revision, menu isolation and saved warning remain independent',()=>{
 const level=PRODUCTION_CAMPAIGN.levels.find(l=>l.id===4),a=newAttempt(level),v=viewport(320,568),{ctx,text}=canvas(),view=createPackingView({context:ctx,art,viewport:()=>v}),ui=uiFor(level,a),g=packingLayout(level,a,v);
 const id=level.pieces.find(p=>!p.locked).id;ui.selected=id;ui.drag={id,r:0,x:91,y:222};ui.preview={id,pose:{x:0,y:0,r:0},valid:false};ui.saveWarning='Storage unavailable';ui.notice={text:'位置不合适'};view.draw(ui);let m=view.getMetrics();
 const lift=m.drag.find(d=>d.lifted);assert.equal(lift.lifted.x,91*v.scale+v.offsetX);assert.equal(lift.lifted.y,222*v.scale+v.offsetY);assert.equal(m.rotation.nearVisible,false);assert(text.includes('位置不合适'));assert(text.includes('进度未保存 · 请勿关闭'));
 ui.drag=null;ui.preview=null;ui.notice=null;ui.packing.guidance={kind:'hint',layer:'observe',expanded:true,revision:1,text:'看看伙伴的形状',target:{type:'partner',id}};let buttons=view.draw(ui);assert(buttons.some(b=>b.action==='hint-next'));
 ui.packing.revision=2;buttons=view.draw(ui);assert(!buttons.some(b=>b.action==='hint-next'));assert.equal(view.getMetrics().guidance.target,null);
 ui.modal='menu';buttons=view.draw(ui);assert(!buttons.some(b=>b.id.startsWith('modal-')),'shared host owns the settings overlay and replaces these underlying hit targets');
 assert.equal(view.getMetrics().guidance.target,null,'opening the common overlay does not revive stale guidance');
 ui.modal='restart-confirm';buttons=view.draw(ui);assert(buttons.some(b=>b.action==='restart'));assert(!buttons.some(b=>b.action==='rotate'));
});
test('native navigation and game-space input share physical safe-area coordinates',()=>{
 const level=PRODUCTION_CAMPAIGN.levels[0],a=newAttempt(level),v=viewport(390,844,true),{ctx}=canvas(),view=createPackingView({context:ctx,art,viewport:()=>v}),buttons=view.draw(uiFor(level,a));
 assert.equal(buttons.find(b=>b.id==='back').y*v.scale+v.offsetY,28);assert.equal(view.getMetrics().layout.tools.y+view.getMetrics().layout.tools.h,844-34);
});

test('P04 keeps the approved 100 px pocket and 50 px cells without a native capsule',()=>{
 const level=PRODUCTION_CAMPAIGN.levels[3],a=newAttempt(level),v=viewport(320,568);
 const {ctx}=canvas(),view=createPackingView({context:ctx,art,viewport:()=>v}),ui=uiFor(level,a);
 ui.packing.hangar=true;
 view.draw(ui);
 const {board,layout}=view.getMetrics(),hit=packingLayout(level,a,v,0,true);
 assert.deepEqual(board,{x:60,y:151,w:200,h:150,cell:50});
 assert.deepEqual(layout.pocket,{x:11,y:399,w:298,h:100});
 assert.equal(hit.trayBounds.h*v.scale,100);
 assert.equal(layout.pocket.y-3-layout.note.y-layout.note.h,8);
});

test('back control names its actual entry context while preserving the navigation action',()=>{
 const level=PRODUCTION_CAMPAIGN.levels[0],a=newAttempt(level),{ctx}=canvas(),view=createPackingView({context:ctx,art,viewport:()=>viewport(390,844)}),ui=uiFor(level,a);
 for(const [returnMode,label] of [['home','返回大厅'],['chapter','返回航线']]){
  ui.packing.context.returnMode=returnMode;
  const back=view.draw(ui).find(button=>button.id==='back');
  assert.equal(back.label,label);assert.equal(back.action,'chapter');assert.equal(back.disabled,false);
 }
});

test('save retry has a visible 44px target and pending completion freezes gameplay controls',()=>{
 for(const [width,height]of [[320,568],[390,844],[430,932]]){
  const level=PRODUCTION_CAMPAIGN.levels.find(l=>l.id===37),a=newAttempt(level),v=viewport(width,height),{ctx,text}=canvas(),view=createPackingView({context:ctx,art,viewport:()=>v}),ui=uiFor(level,a);
  ui.saveWarning='failed';ui.notice={text:'位置不合适'};ui.packing.savingCompletion=true;ui.selected=level.pieces.find(p=>!p.locked&&!p.heavy).id;
  const buttons=view.draw(ui),retry=buttons.find(b=>b.action==='retry-save');assert(retry&&!retry.disabled);assert.equal(retry.h*v.scale,44);
  assert.equal(view.getMetrics().phase,'playing');assert(!buttons.some(b=>b.id==='skip'));
  for(const b of buttons.filter(b=>['undo','rotate','hint'].includes(b.action)||/^(?:hold:|turn-cabin:|packing-page-)/.test(b.action)))assert(b.disabled,b.action);
  assert(text.includes('位置不合适'));assert(text.includes('进度未保存 · 请勿关闭'));
 }
});

test('native returned font families remain isolated between Canvas contexts',()=>{
 const level=PRODUCTION_CAMPAIGN.levels[0],a=newAttempt(level),v=viewport(390,844),first=canvas(),second=canvas(),fonts=[[],[]];
 first.ctx.fillText=()=>fonts[0].push(first.ctx.font);second.ctx.fillText=()=>fonts[1].push(second.ctx.font);
 const one=createPackingView({context:first.ctx,art,viewport:()=>v,font:()=> '"native-packing-a"'}),two=createPackingView({context:second.ctx,art,viewport:()=>v,font:()=> '"native-packing-b"'});
 one.draw(uiFor(level,a));two.draw(uiFor(level,a));one.draw(uiFor(level,a));
 assert(fonts[0].every(f=>f.includes('native-packing-a')));assert(fonts[1].every(f=>f.includes('native-packing-b')));
});

test('master parity keeps all twelve P04 cells, the full hull, and both action rows without reducing the prior grid',()=>{
 const level=PRODUCTION_CAMPAIGN.levels.find(l=>l.id===4),a=newAttempt(level);
 for(const [width,height,minimumCell] of [[320,568,34.1595],[390,844,53.4162],[430,932,60.7246]]){
  const v=viewport(width,height);v.insetTop=height<740?20:44;v.insetBottom=height<740?0:21;v.navigation={top:height<740?20:44,center:height<740?40:60,right:width-108,height:32};
  const {ctx}=canvas(),view=createPackingView({context:ctx,art,viewport:()=>v}),ui=uiFor(level,a),buttons=view.draw(ui),m=view.getMetrics();
  assert.equal(level.width,4);assert.equal(level.height,3);assert.equal(level.board.length,12);
  assert(m.board.cell>=minimumCell,`${width}: core grid must not shrink to accommodate the restored CTA`);
  if(width===320){assert(m.ship.w/width>=.72,'small-screen hull keeps its visual prominence');assert(m.pocketUnit>=21,'single-page partners remain readable without reducing turn clearance');}
  assert(Math.abs(m.ship.w/m.ship.h-768/676)<1e-8,'entire detailed hull remains uniformly scaled');
  assert(m.layout.primary.y>=m.layout.toolRow.y+m.layout.toolRow.h+6);
  assert(m.layout.primary.y+m.layout.primary.h<=height-Math.max(v.insetBottom,16));
  for(const id of ['back','menu'])assert.equal(m.controls.find(c=>c.id===id).visualCenterY,v.navigation.center);
  assert.equal(buttons.find(b=>b.id==='packing-inspect').label,'查看船舱');
  ui.modal='packing-inspect';const before=JSON.stringify(a),inspection=view.draw(ui);
  assert.deepEqual(inspection.map(b=>b.action),['packing-inspect-close']);assert.equal(JSON.stringify(a),before);
  ui.modal=null;view.draw(ui);assert.deepEqual(view.getMetrics().board,m.board);
 }
});


test('compact paged pockets keep readable fabric bodies and side arrows clear of all three original slots',()=>{
 const v=viewport(320,568),{ctx}=canvas(),view=createPackingView({context:ctx,art,viewport:()=>v});
 for(const id of [16,36,51]){
  const level=PRODUCTION_CAMPAIGN.levels.find(l=>l.id===id),a=newAttempt(level),ui=uiFor(level,a);ui.packing.page=1;
  view.draw(ui);const m=view.getMetrics();assert(m.pocketUnit>=13,`P${id}: paged bodies are too small`);
  for(const slot of m.slots)for(const arrow of m.controls.filter(c=>c.id==='page-prev'||c.id==='page-next'))assert(slot.x>=arrow.x+arrow.w||slot.x+slot.w<=arrow.x,'page arrow overlaps a partner slot');
 }
});

test('P39 fits 33 px cells inside the complete 320 hull without taking touch space',()=>{
 const level=PRODUCTION_CAMPAIGN.levels[38],a=newAttempt(level),v=viewport(320,568),{ctx}=canvas();
 v.insetTop=20;v.navigation={top:24,center:40,right:224,height:32};
 const view=createPackingView({context:ctx,art,viewport:()=>v}),ui=uiFor(level,a);
 view.draw(ui);const m=view.getMetrics(),g=packingLayout(level,a,v);
 assert.equal(m.board.cell,33);
 assert.equal(m.board.w,231);assert.equal(m.board.h,99);
 assert(Math.abs(g.board.u*v.scale-33)<1e-8);
 assert(m.ship.x>0&&m.ship.x+m.ship.w<320);
 assert(m.ship.y>=m.layout.goal.y+m.layout.goal.h&&m.ship.y+m.ship.h<=m.layout.note.y);
 assert(m.board.x>=m.aperture.x&&m.board.y+m.board.h<=m.aperture.y+m.aperture.h+1e-8);
 const controls=m.controls.filter(c=>/^(turn-|hold-|page-|undo|rotate$|hint$|packing-inspect)/.test(c.id));
 for(const [i,c] of controls.entries()){
  assert(c.w>=44&&c.h>=44,c.id);
  for(const other of controls.slice(i+1))assert(
   Math.max(c.x-other.x-other.w,other.x-c.x-c.w,c.y-other.y-other.h,other.y-c.y-c.h)>=8-1e-8,
   `${c.id} overlaps ${other.id}`);
 }
 for(const control of controls.filter(c=>/^(turn-|hold-)/.test(c.id)))assert(control.y+control.h<=m.board.y-8+1e-8);
});

test('paper-label glyph ink, including asymmetric brush bearings, is centered on both axes',()=>{
 const {ctx}=canvas(),draws=[];ctx.getTransform=()=>({a:1});
 ctx.measureText=s=>({width:s.length*7,actualBoundingBoxLeft:2,actualBoundingBoxRight:s.length*7-5,actualBoundingBoxAscent:12,actualBoundingBoxDescent:3});
 ctx.fillText=(s,x,y)=>draws.push({s,x,y,align:ctx.textAlign,m:ctx.measureText(s)});
 for(const [w,h] of [[390,844],[320,568]]){
  const view=createPackingView({context:ctx,art,viewport:()=>viewport(w,h)}),level=PRODUCTION_CAMPAIGN.levels[3];
  view.draw(uiFor(level,newAttempt(level)));const m=view.getMetrics(),label=draws.findLast(d=>d.s.startsWith('候船口袋'));
  assert.equal(label.align,'left');
  assert(Math.abs(label.x+(label.m.actualBoundingBoxRight-label.m.actualBoundingBoxLeft)/2-w/2)<1e-8);
  const anchor=PACKING_DRAWING_SPECS.resources.find(r=>r.id==='pk-pocket-panel').spec.titleAnchor[1];
  assert(Math.abs(label.y+(label.m.actualBoundingBoxDescent-label.m.actualBoundingBoxAscent)/2-(m.layout.pocket.y+m.layout.pocket.h*anchor))<1e-8);
  const panel=createSettingsPanel(w,{mode:'play',preferences:{read:()=>({})},onAction(){}});
  const materials=settingsPanelArt(Object.fromEntries(SETTINGS_ART_ASSETS.map(a=>[a.id,{width:a.sourceWidth,height:a.sourceHeight}])));
  panel.paint(ctx,materials,{title:'test-title',body:'test-body'});
  const heading=draws.findLast(d=>d.s==='菜单'),titleY=panel.layout.header.y-10+136*materials.plaque.height/materials.plaque.width*.734;
  assert(Math.abs(heading.x+(heading.m.actualBoundingBoxRight-heading.m.actualBoundingBoxLeft)/2-panel.layout.w/2)<1e-8,'shared menu title ink is centered on its plaque');
  assert(Math.abs(heading.y+(heading.m.actualBoundingBoxDescent-heading.m.actualBoundingBoxAscent)/2-titleY)<1e-8,'shared menu title ink is vertically centered in its writing field');
 }
});
