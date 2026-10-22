import test from 'node:test';
import assert from 'node:assert/strict';
import {LINKED_LEVELS} from '../linked-level.js';
import {linkedLayout,linkedMessage,linkedUI} from '../linked-ui.js';
import {linkedGuide} from '../linked-guide.js';
import {newAttempt,move,turnCabin,holdCabin} from '../core.js';

test('six linked layouts keep controls 44 physical px, separated from the board and waiting crew',()=>{
 for(const [width,height]of [[390,844],[375,667],[320,568],[375,548],[320,480]])for(const level of LINKED_LEVELS){
  const v={scale:Math.min(width/390,height/linkedUI.minHeight,1.4)};v.logicalHeight=Math.min(1000,height/v.scale);
  const a=newAttempt(level),g=linkedLayout(level,a,v),ui={level,a,geometry:g,mode:'play',guide:linkedGuide(level,a)},buttons=[];
  const api={add:b=>buttons.push(b),rect(){},text(){}};linkedUI.controls(api,ui,v);linkedUI.tools(api,ui,v);
  for(const b of buttons){assert(b.h*v.scale>=43.99);assert(b.y>=g.board.y+g.board.h);assert((b.y+b.h)*v.scale<=height);}
  for(const b of buttons)for(const other of buttons)if(b!==other){
   const dx=Math.max(b.x,other.x)-Math.min(b.x+b.w,other.x+other.w),dy=Math.max(b.y,other.y)-Math.min(b.y+b.h,other.y+other.h);
   assert(dx>=0||dy>=0,`${width}: ${b.id} overlaps ${other.id}`);
   if(dx<0)assert(dy*v.scale>=7.99);
  }
  assert(g.board.u*v.scale>=26,'the playable grid must not collapse to preserve buttons');
  assert((g.ui.controlsY-g.board.y-g.board.h-42*g.board.rhythm)*v.scale>=9.99,'ship decoration clears buttons');
  assert((g.board.y-64*g.board.rhythm)*v.scale>=118-.01,'ship clears the hint');
  assert(g.trayBounds.y>g.ui.controlsY+g.ui.buttonH);
  assert(g.trayBounds.h*v.scale>=99.99,'keep waiting crew space');
  for(const p of g.pieces.filter(p=>!p.locked)){assert(p.tray.y>=g.trayBounds.y);assert(p.tray.y+p.tray.h<=g.trayBounds.y+g.trayBounds.h);}
  assert(!buttons.some(b=>b.id==='restart'));
 }
});

test('short screens pair each turn with its own lock without shrinking touch targets',()=>{
 const level=LINKED_LEVELS[5],a=newAttempt(level),v={scale:320/390,logicalHeight:480/(320/390)},geometry=linkedLayout(level,a,v),buttons=[];
 linkedUI.controls({add:b=>buttons.push(b),rect(){},text(){}},{level,a,geometry},v);
 for(const i of [0,1]){
  const turn=buttons.find(b=>b.id===(i?'turn-cabin-1':'turn-cabin')),hold=buttons.find(b=>b.id==='hold-'+i);
  assert.equal(turn.y,hold.y);assert(hold.w*v.scale>=48);assert(Math.abs((hold.x-turn.x-turn.w)*v.scale-6)<.01);
  assert((geometry.trayBounds.y-hold.y-hold.h)*v.scale>=11.99);
 }
});

test('compact locks name their cabin visually and accessibly in both lock states',()=>{
 for(const level of LINKED_LEVELS.slice(4))for(const held of [null,0,1]){
  const a=newAttempt(level);if(held!==null)holdCabin(level,a,held);
  const v={scale:320/390,logicalHeight:480/(320/390)},geometry=linkedLayout(level,a,v),buttons=[],labels=[];
  linkedUI.controls({add:b=>buttons.push(b),rect(){},text:(s)=>labels.push(s)},{level,a,geometry,guide:linkedGuide(level,a)},v);
  for(const [i,side]of ['左舱','右舱'].entries()){
   const button=buttons.find(b=>b.id==='hold-'+i),action=i===held?'解锁':'锁定';
   assert.equal(button.label,action+side);assert.equal(button.visualLabel,'');
   assert.deepEqual(labels.slice(i*2,i*2+2),[side,action]);
  }
 }
});

test('level 5 mapping points to each lock, then only the free cabin turn; retires after learning',()=>{
 const level=LINKED_LEVELS[4],a=newAttempt(level),v={scale:320/390,logicalHeight:480/(320/390)},geometry=linkedLayout(level,a,v);
 const drawn=[];let lineWidth;const c=new Proxy({},{get:(_,key)=>(...args)=>{if(key==='moveTo'&&lineWidth===1.5/v.scale)drawn.push(args);},set:(_,key,value)=>{if(key==='lineWidth')lineWidth=value;return true;}});
 const ui={mode:'play',level,a,geometry,guide:linkedGuide(level,a)};
 linkedUI.board(c,ui,geometry.board);assert.equal(drawn.length,4,'one connector and arrow per cabin');
 for(const held of [0,1]){
  if(a.heldCabin!==held)holdCabin(level,a,held);ui.guide=linkedGuide(level,a);drawn.length=0;
  linkedUI.board(c,ui,geometry.board);assert.equal(drawn.length,2);
  const cb=level.cabins[1-held];assert.equal(drawn[0][0],geometry.board.x+(cb.x+cb.size/2)*geometry.board.u);
  assert(drawn[0][1]>geometry.board.y+geometry.board.h,'connector starts below playable cells');
 }
 for(const extra of [{guide:{stage:'done'}},{drag:{id:'C'}},{cabinMotion:{groups:[]}}]){
  drawn.length=0;linkedUI.board(c,{...ui,...extra},geometry.board);assert.equal(drawn.length,0);
 }
});

test('completed hold tutorial retires its message after unlock; notices reflect current state',()=>{
 const level=LINKED_LEVELS[4],a=newAttempt(level);holdCabin(level,a,0);turnCabin(level,a,1);holdCabin(level,a,0);
 const guide=linkedGuide(level,a),ui={level,a,guide,save:{}};
 assert.equal(guide.stage,'done');assert.equal(guide.text,undefined);assert.equal(a.heldCabin,null);
 assert.equal(linkedMessage(ui),'拖动伙伴，填满船舱');
 assert.equal(linkedMessage({...ui,notice:{text:'锁扣松开，两舱重新联动'}}),'锁扣松开，两舱重新联动');
});

test('heavy tutorial yields to drag and errors, then retires without permanently replacing feedback',()=>{
 const level=LINKED_LEVELS[1],a=newAttempt(level),guide=linkedGuide(level,a),ui={level,a,guide};
 assert.equal(linkedMessage(ui),guide.text);
 assert.equal(linkedMessage({...ui,preview:{valid:true}}),'松手，让伙伴坐好');
 assert.equal(linkedMessage({...ui,notice:{error:true,text:'移开描边伙伴'}}),'移开描边伙伴');
 move(level,a,guide.piece,guide.pose);turnCabin(level,a);
 assert.equal(linkedGuide(level,a).text,undefined);
});

test('cabin buttons keep action labels when blocked and de-emphasize premature turns',()=>{
 const level=LINKED_LEVELS[1],a=newAttempt(level),v={scale:1,logicalHeight:844},buttons=[];
 const ui={level,a,geometry:linkedLayout(level,a,v),guide:linkedGuide(level,a),cabinStatuses:[{blocked:['C']}]};
 linkedUI.controls({add:b=>buttons.push(b),rect(){},text(){}},ui,v);
 assert.equal(buttons[0].label,'转船舱 ↻');assert.equal(buttons[0].kind,'setting-link');assert(!buttons[0].disabled);
 ui.selected=level.pieces.find(p=>p.heavy).id;linkedUI.tools({add:b=>buttons.push(b)},ui);
 assert.equal(buttons.at(-1).label,'旋转伙伴 ↻');assert(buttons.at(-1).disabled);
});
