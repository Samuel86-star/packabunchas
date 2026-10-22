import test from 'node:test';
import assert from 'node:assert/strict';
import {LINKED_LEVELS} from '../linked-level.js';
import {linkedLayout,linkedMessage,linkedUI} from '../linked-ui.js';
import {cabinControlGeometry} from '../linked-clutch.js';
import {linkedGuide} from '../linked-guide.js';
import {newAttempt,turnCabin,holdCabin} from '../core.js';
const context=()=>new Proxy({},{get:(_,key)=>(...args)=>{},set:()=>true});
const api=buttons=>({add:b=>buttons.push(b),rect(){},text(){},context:context()});

test('six layouts attach 44px controls above the matching cabin without crowding the grid, tray or toolbar',()=>{
 for(const [width,height]of [[390,844],[375,667],[320,568],[375,548],[320,480]])for(const level of LINKED_LEVELS){
  const v={scale:Math.min(width/390,height/linkedUI.minHeight,1.4)};v.logicalHeight=Math.min(1000,height/v.scale);
  const a=newAttempt(level),g=linkedLayout(level,a,v),ui={level,a,geometry:g,mode:'play',guide:linkedGuide(level,a)},buttons=[];
  linkedUI.controls(api(buttons),ui,v);linkedUI.tools(api(buttons),ui,v);
  for(const b of buttons){
   assert(b.h*v.scale>=43.99);assert(b.w*v.scale>=43.99);assert(b.x>=0&&b.x+b.w<=390);
   assert((b.y+b.h)*v.scale<=height);
   if(b.id.startsWith('turn-')||b.id.startsWith('hold-'))assert(b.y+b.h<=g.board.y+1e-9,'controls never enter the draggable grid');
   else assert(b.y>g.trayBounds.y+g.trayBounds.h);
  }
  for(const b of buttons)for(const other of buttons)if(b!==other){
   const dx=Math.max(b.x,other.x)-Math.min(b.x+b.w,other.x+other.w),dy=Math.max(b.y,other.y)-Math.min(b.y+b.h,other.y+other.h);
   assert(dx>=0||dy>=0,`${width}: ${b.id} overlaps ${other.id}`);
  }
  assert(g.board.u*v.scale>=30,'preserve usable cells even on the shortest screen');
  assert(Math.abs((g.trayBounds.y-g.board.y-g.board.h-42*g.board.rhythm)*v.scale-16)<.01,'ship and tray keep a tight 16px gap');
  assert((g.ui.controlsY-23/v.scale)*v.scale>=72,'controls clear transient help and navigation');
  assert(g.trayBounds.h*v.scale>=99.99);
  for(const p of g.pieces.filter(p=>!p.locked)){assert(p.tray.y>=g.trayBounds.y);assert(p.tray.y+p.tray.h<=g.trayBounds.y+g.trayBounds.h);}
  assert.deepEqual(buttons.slice(-3).map(b=>b.label),['撤销','旋转','提示']);
 }
});

test('turn controls anchor to outer cabin corners, with locks inward and names on the frame',()=>{
 for(const level of LINKED_LEVELS.slice(4))for(const held of [null,0,1]){
  const a=newAttempt(level);if(held!==null)holdCabin(level,a,held);
  const v={scale:320/390,logicalHeight:480/(320/390)},geometry=linkedLayout(level,a,v),buttons=[],labels=[];
  linkedUI.controls({...api(buttons),text:(...args)=>labels.push(args)},{level,a,geometry,mode:'play'},v);
  for(const [i,side]of ['左舱','右舱'].entries()){
   const turn=buttons.find(b=>b.id===(i?'turn-cabin-1':'turn-cabin')),hold=buttons.find(b=>b.id==='hold-'+i),group=cabinControlGeometry(level,geometry.board,v.scale,i);
   assert.equal(turn.label,'旋转'+side);assert.equal(turn.visualLabel,'');assert.equal(!!turn.disabled,i===held);
   assert.equal(hold.label,(i===held?'解锁':'锁定')+side);assert.equal(hold.visualLabel,'');assert(!hold.disabled);
   assert.equal(turn.y,group.turnY);assert.equal(hold.y,group.holdY);assert(Math.abs((i?turn.x-hold.x-hold.w:hold.x-turn.x-turn.w)*v.scale-6)<.01);
   assert.equal(turn.x+turn.w/2,group.cornerX);assert.equal(hold.x,group.holdX);assert.equal(Math.sign(hold.x-turn.x),i?-1:1);
   assert.equal(labels[i][0],side);assert.equal(labels[i][1],hold.x+17/v.scale);assert.equal(labels[i][2],geometry.board.y-8/v.scale);
  }
 }
});

test('quiet header has only the level; ordinary success and selection never restart an instruction strip',()=>{
 const level=LINKED_LEVELS[4],a=newAttempt(level);holdCabin(level,a,0);turnCabin(level,a,1);
 const ui={level,a,guide:linkedGuide(level,a),save:{}},labels=[];
 linkedUI.header({text:s=>labels.push(s)},ui,{scale:1});assert.deepEqual(labels,['第 05 关']);
 assert.equal(linkedMessage(ui),'');assert.equal(linkedMessage({...ui,selected:'C',notice:{text:'已撤回一步'}}),'');
 assert.equal(linkedMessage({...ui,notice:{text:'先移开跨舱伙伴',error:true}}),'先移开跨舱伙伴');
 assert.equal(linkedMessage({...ui,a:{...a,hint:{status:'ready',text:'点舱旁旋转'}}}),'点舱旁旋转');
});

test('first lesson uses a short cue, disappears during dragging, and yields to errors or requested help',()=>{
 const level=LINKED_LEVELS[1],a=newAttempt(level),guide=linkedGuide(level,a),ui={level,a,guide};
 assert.equal(linkedMessage(ui),guide.text);assert.equal(linkedMessage({...ui,drag:{id:'D'},preview:{valid:true}}),'');
 assert.equal(linkedMessage({...ui,notice:{error:true,text:'移开描边伙伴'}}),'移开描边伙伴');
 assert.equal(linkedMessage({...ui,a:{...a,hint:{status:'ready',text:'当前帮助'}}}),'当前帮助');
});

test('restored toolbar has undo, partner rotation and a usable hint; heavy rotation stays disabled',()=>{
 const level=LINKED_LEVELS[1],a=newAttempt(level),v={scale:1,logicalHeight:844},buttons=[];
 const ui={level,a,geometry:linkedLayout(level,a,v),mode:'play',selected:level.pieces.find(p=>p.heavy).id};
 linkedUI.tools(api(buttons),ui);assert.deepEqual(buttons.map(b=>b.action),['undo','rotate','hint']);
 assert(buttons[0].disabled);assert(buttons[1].disabled);assert(!buttons[2].disabled);
});


test('turn discs and named lock plates touch their frames with hit areas entirely above the grid',()=>{
 const level=LINKED_LEVELS[5],a=newAttempt(level);holdCabin(level,a,0);
 const v={scale:320/390,logicalHeight:480/(320/390)},geometry=linkedLayout(level,a,v),buttons=[],rects=[];
 linkedUI.controls({...api(buttons),rect:(...r)=>rects.push(r)},{level,a,geometry,mode:'play'},v);
 assert(buttons.every(b=>b.kind==='hit-only'&&b.h*v.scale===44));
 const discs=rects.filter(r=>r[3]*v.scale>=27.99&&r[3]*v.scale<=30.01);
 assert.equal(discs.length,2);assert(discs.every(r=>r[2]*v.scale<=30.01));
 for(const button of buttons.filter(b=>b.id.startsWith('turn-'))){
  const disc=discs.find(r=>Math.abs(r[0]+r[2]/2-button.x-button.w/2)<1e-9);
  assert(disc);assert(Math.abs(disc[1]+disc[3]-geometry.board.y)<1e-9,'turn disc directly touches the frame');
  assert(disc[0]>=button.x&&disc[0]+disc[2]<=button.x+button.w);
  assert(disc[1]>=button.y&&disc[1]+disc[3]<=button.y+button.h+1e-9,'every visible part of the button is clickable');
 }
 for(const button of buttons.filter(b=>b.id.startsWith('hold-'))){
  const plate=rects.find(r=>Math.abs(r[0]-button.x)<1e-9&&Math.abs(r[3]*v.scale-26)<.01);
  assert(plate);assert.equal(plate[2],button.w);assert(Math.abs(plate[1]+plate[3]-geometry.board.y)<1e-9);
  assert(plate[1]>=button.y);assert(Math.abs(button.y+button.h-geometry.board.y)<1e-9);
 }
});
