import test from 'node:test';
import assert from 'node:assert/strict';
import {LINKED_CAMPAIGN_LEVELS} from '../linked-campaign-data.js';
import {CABIN_LEVELS as LINKED_LEVELS} from './fixtures/cabin-levels.js';
import {PRODUCTION_CAMPAIGN as LINKED_CATALOG} from '../production-campaign.js';
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
import {linkedLayout,linkedMessage,linkedUI} from '../linked-ui.js';
import {cabinControlGeometry} from '../linked-clutch.js';
import {linkedGuide} from '../linked-guide.js';
import {nearbyRotation} from '../linked-dock.js';
import {newAttempt,turnCabin,holdCabin} from '../core.js';
const context=()=>new Proxy({},{get:(target,key)=>key in target?target[key]:key==='createLinearGradient'?()=>({addColorStop(){}}):(...args)=>{},set:(target,key,value)=>{target[key]=value;return true;}});
const api=buttons=>({add:b=>buttons.push(b),rect(){},text(){},context:context()});

test('six layouts attach controls to their cabins without crowding adjacent controls, tray or toolbar',()=>{
 for(const [width,height]of [[390,844],[375,667],[320,568],[375,548],[320,480]])for(const level of LINKED_LEVELS){
  const v={scale:Math.min(width/390,height/linkedUI.minHeight,1.4)};v.logicalHeight=Math.min(1000,height/v.scale);
  const a=newAttempt(level),g=linkedLayout(level,a,v),ui={level,a,geometry:g,mode:'play',guide:linkedGuide(level,a)},buttons=[];
  linkedUI.controls(api(buttons),ui,v);linkedUI.tools(api(buttons),ui,v);
  for(const b of buttons){
   assert(b.h*v.scale>=43.99);assert(b.w*v.scale>=43.99);assert(b.x>=0&&b.x+b.w<=390);
   assert((b.y+b.h)*v.scale<=height);
   if(b.id.startsWith('turn-')){assert(b.dragThrough);assert(Math.abs((b.y+b.h-g.board.y)*v.scale-14)<1e-9,'only the lower half-disc enters the grid');}
   else if(b.id.startsWith('hold-'))assert(b.y+b.h<=g.board.y+1e-9,'locks remain outside the draggable grid');
   else assert(b.y>g.trayBounds.y+g.trayBounds.h);
  }
  for(const b of buttons)for(const other of buttons)if(b!==other){
   const dx=Math.max(b.x,other.x)-Math.min(b.x+b.w,other.x+other.w),dy=Math.max(b.y,other.y)-Math.min(b.y+b.h,other.y+other.h);
   assert(dx>=0||dy>=0,`${width}: ${b.id} overlaps ${other.id}`);
  }
  assert(g.board.u*v.scale>=30,'preserve usable cells even on the shortest screen');
  const toolGap=(g.ui.toolsY-g.trayBounds.y-g.trayBounds.h)*v.scale;
  assert(Math.abs(toolGap-(height<500?12:height<520?20:height<620?24:32))<.01,'toolbar is visibly separated from the deck');
  assert((v.logicalHeight-g.ui.toolsY-g.ui.buttonH)*v.scale>=11.99,'toolbar retains its bottom safe margin');
  assert(Math.abs((g.trayBounds.y-g.board.y-g.board.h-42*g.board.rhythm)*v.scale-(height<500?28:32))<.01,'ship and tray reserve a full instruction lane');
  assert(g.ui.controlsY*v.scale>=(height<500?45.99:70.99),'cabin controls clear navigation');
  assert((g.ui.noteY-16/v.scale-g.board.y-g.board.h-42*g.board.rhythm)*v.scale>=5.99);
  assert(Math.abs((g.trayBounds.y-g.ui.machineTop)*v.scale-28)<.01,'machine header reuses the instruction lane');
  assert((g.ui.noteY+4/v.scale)<g.trayBounds.y+8/v.scale,'one-line display stays above the crew nameplates');
  assert(g.trayBounds.h*v.scale>=99.99);
  for(const p of g.pieces.filter(p=>!p.locked)){assert(p.tray.y>=g.trayBounds.y);assert(p.tray.y+p.tray.h<=g.trayBounds.y+g.trayBounds.h);}
  assert.deepEqual(buttons.slice(-3).map(b=>b.label),['撤销','旋转','提示']);
 }
});

test('all campaign trays use spare footer space while keeping controls above the safe bottom',()=>{
 for(const [width,height,top,bottom]of [[320,480,62,0],[375,667,62,0],[390,844,82,21],[428,926,91,34]])for(const level of PRODUCTION_CAMPAIGN.levels){
  const available=height-top-bottom,scale=Math.min(width/390,available/linkedUI.minHeight,1.4),v={scale,logicalHeight:Math.min(1000,available/scale)};
  const g=linkedLayout(level,newAttempt(level),v),bottomGap=(v.logicalHeight-g.ui.toolsY-g.ui.buttonH)*scale;
  assert(Math.abs(bottomGap-12)<.01,`L${level.id} ${width}x${height}: spare footer belongs to the tray, got ${bottomGap}px`);
  assert((g.ui.toolsY+g.ui.buttonH)*scale+top<=height-bottom-11.99);
  assert(g.trayBounds.h*scale>=127.99);
 }
});

test('selected waiting crew keep one stationary rotation key in every orientation, with clear artwork and drag-through padding',()=>{
 for(const [width,height]of [[320,418],[320,480],[375,548],[390,844],[460,737]])for(const level of [...LINKED_LEVELS,...PRODUCTION_CAMPAIGN.levels]){
  const v={scale:Math.min(width/390,height/linkedUI.minHeight,1.4)};v.logicalHeight=Math.min(1000,height/v.scale);
  const a=newAttempt(level),initial=linkedLayout(level,a,v);
  for(const p of initial.pieces){
   let anchor;
   for(let r=0;r<4;r++){
    a.rotations[p.id]=r;const geometry=linkedLayout(level,a,v),ui={level,a,geometry,mode:'play',selected:p.id},b=nearbyRotation(ui,v.scale);
    if(p.locked||p.heavy||p.placed){assert.equal(b,null);continue;}
    assert(b,`L${level.id} ${p.id} rotation ${r} must have a local key`);
    assert(b.dragThrough);assert(Math.abs(b.w*v.scale-44)<1e-9);assert(Math.abs(b.h*v.scale-44)<1e-9);
    assert(b.y+b.h<geometry.ui.toolsY);assert.equal(b.action,'rotate');
    if(anchor)assert.deepEqual(b,anchor,'rotation must not relocate the key');else anchor=b;
    // Visible plate clears all crew; transparent touch padding yields to crew.
    for(const q of geometry.pieces.filter(q=>!q.locked&&!q.placed))assert(b.cy-13/v.scale>=q.view.y+q.view.h+3.99/v.scale);
    for(const override of [{drag:{id:p.id}},{returning:{id:p.id}},{cabinMotion:{}},{mode:'launch'}])assert.equal(nearbyRotation({...ui,...override},v.scale),null);
   }
  }
 }
});

test('selection frames follow a compact rotation envelope and local keys clear the deck edge on tall screens',()=>{
 for(const level of PRODUCTION_CAMPAIGN.levels){
  const v={scale:428/390,logicalHeight:(926-91-34)/(428/390)},a=newAttempt(level),g=linkedLayout(level,a,v);
  const waiting=g.pieces.filter(p=>!p.locked),envelope=Math.max(...waiting.map(p=>Math.max(...p.cells.flat())+1))*waiting[0].tray.u;
  for(const p of waiting){
   assert(Math.abs(p.slot.h-envelope)<1e-9,'selection must not stretch to the tray height');
   assert(Math.abs(p.slot.y+p.slot.h/2-p.tray.y-p.tray.h/2)<1e-9,'frame remains centred on the partner');
   if(p.heavy||p.placed)continue;
   const key=nearbyRotation({level,a,geometry:g,mode:'play',selected:p.id},v.scale);
   const spare=(g.trayCrewBounds.h-p.slot.h)*v.scale;
   if(spare>=64){
    assert((g.ui.toolsY-key.y-key.h)*v.scale>=23.99,'roomy decks separate local input from the toolbar');
    assert((g.trayInterior.y+g.trayInterior.h-key.cy)*v.scale-13>=19.99,'visible local plate keeps 20px clearance from the deck edge');
   }
   assert(key.cy<=g.ui.toolsY-17/v.scale,'compact decks never move the key closer to the toolbar');
  }
 }
});

test('nameplate lettering and capacity numerals share the visual centre of their own recessed frames',()=>{
 const level=LINKED_LEVELS[4],a=newAttempt(level),v={scale:1,logicalHeight:844},c=context(),ink=[];
 c.measureText=()=>c.font.includes('11px')?{actualBoundingBoxAscent:8,actualBoundingBoxDescent:2}:{actualBoundingBoxAscent:10,actualBoundingBoxDescent:1};
 c.fillText=(label,x,y)=>{const m=c.measureText(label);ink.push({label,center:y+(m.actualBoundingBoxDescent-m.actualBoundingBoxAscent)/2});};
 linkedUI.tray({...api([]),context:c,buttons:[],creature(){}},{level,a,geometry:linkedLayout(level,a,v),mode:'play'},v);
 assert.equal(ink.length,5);for(const item of ink)assert.equal(item.center,20,item.label);
});

test('resting hints live inside the machine; dragged hints mirror above the finger without moving the layout',()=>{
 const level=LINKED_LEVELS[4],a=newAttempt(level),v={scale:320/390,logicalHeight:585},geometry=linkedLayout(level,a,v);
 a.hint={status:'ready',type:'place',id:'C',pose:{x:0,y:0,r:0}};
 for(const drag of [null,{id:'C'}]){
  const labels=[],boxes=[],ui={level,a,geometry,drag,guide:{button:'turn-cabin'}},api={context:context(),rect:(...x)=>boxes.push(x),text:(...x)=>labels.push(x)};
  linkedUI.note(api,ui,v);assert.equal(labels[0][2],geometry.ui.noteY);
  assert.equal(labels[0][1],195,'a placement hint suppresses the tutorial rotation symbol');
  assert.equal(labels.length,1,'machine display remains in place during the drag');
  labels.length=0;linkedUI.hints(api,ui,v);
  if(drag){assert.equal(labels.at(-1)[2],49/v.scale,'primary cue paints in the final overlay pass');assert.equal(boxes.at(-1)[4],'#082f3d','opaque backdrop prevents crew textures showing through');}
  else assert(!labels.some(label=>label[2]===49/v.scale));
  labels.length=0;linkedUI.header(api,ui,v);assert.equal(labels.length,drag?0:1);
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
   assert.equal(turn.y,group.turnY);assert.equal(hold.y,group.holdY);assert((i?turn.x-hold.x-hold.w:hold.x-turn.x-turn.w)*v.scale>=5.9);
   assert.equal(turn.x+turn.w/2,group.cornerX+(i?8:-8)/v.scale);assert.equal(hold.x,group.holdX);assert.equal(Math.sign(hold.x-turn.x),i?-1:1);
   assert.equal(labels[i][0],side);assert.equal(labels[i][2],geometry.board.y-8/v.scale);
   const nameX=labels[i][1],outerPadding=(i?hold.x+hold.w-nameX:nameX-hold.x)*v.scale-11;
   assert(Math.abs(outerPadding-5)<1e-9,'cabin names have equal outer padding instead of touching the plate');
   assert(Math.abs(nameX-(group.cx+(i?-27:27)/v.scale))*v.scale-11-7>=3.99,'name remains clear of the lock outline');
  }
 }
});

test('quiet header has only the level; ordinary success and selection never restart an instruction strip',()=>{
 const level=LINKED_LEVELS[4],a=newAttempt(level);holdCabin(level,a,0);turnCabin(level,a,1);
 const ui={level,a,guide:linkedGuide(level,a),save:{}},labels=[];
 linkedUI.header({text:s=>labels.push(s)},ui,{scale:1});assert.deepEqual(labels,['第 37 关']);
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


test('turn disc centres coincide with cabin corners and the entire visible disc accepts input',()=>{
 const level=LINKED_LEVELS[5],a=newAttempt(level);holdCabin(level,a,0);
 const v={scale:320/390,logicalHeight:480/(320/390)},geometry=linkedLayout(level,a,v),buttons=[],rects=[];
 linkedUI.controls({...api(buttons),rect:(...r)=>rects.push(r)},{level,a,geometry,mode:'play'},v);
 assert(buttons.every(b=>b.kind==='hit-only'&&Math.abs(b.h*v.scale-(b.dragThrough?58:44))<1e-9));
 const discs=rects.filter(r=>r[3]*v.scale>=27.99&&r[3]*v.scale<=30.01);
 assert.equal(discs.length,2);assert(discs.every(r=>r[2]*v.scale<=30.01));
 for(const button of buttons.filter(b=>b.id.startsWith('turn-'))){
  const group=cabinControlGeometry(level,geometry.board,v.scale,button.id==='turn-cabin-1'?1:0);
  const disc=discs.find(r=>Math.abs(r[0]+r[2]/2-group.cornerX)<1e-9);
  assert(disc);assert(Math.abs(disc[1]+disc[3]/2-geometry.board.y)<1e-9,'disc centre is exactly the top corner');
  assert(disc[0]>=button.x-1e-9&&disc[0]+disc[2]<=button.x+button.w+1e-9);
  assert(disc[1]>=button.y&&disc[1]+disc[3]<=button.y+button.h+1e-9,'every visible part of the button is clickable');
 }
 for(const button of buttons.filter(b=>b.id.startsWith('hold-'))){
  const plate=rects.find(r=>Math.abs(r[0]-button.x)<1e-9&&Math.abs(r[3]*v.scale-26)<.01);
  assert(plate);assert.equal(plate[2],button.w);assert(Math.abs(plate[1]+plate[3]-geometry.board.y)<1e-9);
  assert(plate[1]>=button.y);assert(Math.abs(button.y+button.h-geometry.board.y)<1e-9);
 }
});


test('every tray orientation stays inside its padded deck slot on mobile and desktop',()=>{
 for(const [width,height]of [[320,480],[320,568],[375,548],[390,844],[430,932],[460,1000]])for(const level of [...LINKED_LEVELS,...LINKED_CAMPAIGN_LEVELS])for(let r=0;r<4;r++){
  const v={scale:Math.min(width/390,height/linkedUI.minHeight,1.4)};v.logicalHeight=Math.min(1000,height/v.scale);
  const a=newAttempt(level);for(const p of level.pieces.filter(p=>!p.locked))a.rotations[p.id]=r;
  const g=linkedLayout(level,a,v),b=g.trayBounds;
  for(const p of g.pieces.filter(p=>!p.locked)){
   assert(p.tray.x>=p.slot.x-1e-9);assert(p.tray.x+p.tray.w<=p.slot.x+p.slot.w+1e-9);
   assert(p.tray.y>=p.slot.y-1e-9);assert(p.tray.y+p.tray.h<=p.slot.y+p.slot.h+1e-9);
   assert((p.tray.x-b.x)*v.scale>=31.9);assert((b.x+b.w-p.tray.x-p.tray.w)*v.scale>=31.9);
   const inner=g.trayCrewBounds,above=p.tray.y-inner.y,below=inner.y+inner.h-p.tray.y-p.tray.h;
   assert(Math.abs(above-below)*v.scale<.01,'every orientation is centred in the body area above the rotation ledge');
   assert((p.tray.y-g.trayInterior.y)*v.scale>=7.9,'retain the deck top margin');
   assert((p.tray.x-b.x)*v.scale-24-4>=3.9);
   assert(p.tray.u*v.scale>=18,'long companions keep readable cells');
  }
 }
});

test('boarding stamps belong to slots and disappear when a companion returns',()=>{
 const level=LINKED_CAMPAIGN_LEVELS[1],a=newAttempt(level),v={scale:320/390,logicalHeight:480/(320/390)};
 const render=()=>{const labels=[],ui={level,a,geometry:linkedLayout(level,a,v),mode:'play'};
  linkedUI.tray({...api([]),text:(...args)=>labels.push(args),buttons:[],creature(){}},ui,v);return labels.filter(x=>x[0]==='已登船');};
 assert.equal(render().length,1);delete a.placements.D;assert.equal(render().length,0);
});

test('tray rotation preserves one shared cell size and stationary slots for all partners',()=>{
 for(const [width,height]of [[320,480],[375,548],[390,844],[1280,900]])for(const level of [...LINKED_LEVELS,...LINKED_CAMPAIGN_LEVELS]){
  const v={scale:Math.min(width/390,height/linkedUI.minHeight,1.4)};v.logicalHeight=Math.min(1000,height/v.scale);
  const a=newAttempt(level),initial=linkedLayout(level,a,v).pieces.filter(p=>!p.locked);
  for(const p of initial)assert.equal(p.tray.u,initial[0].tray.u,'same grid scale across the waiting crew');
  for(const rotating of initial)for(let r=0;r<4;r++){
   a.rotations[rotating.id]=r;
   const current=linkedLayout(level,a,v).pieces.filter(p=>!p.locked);
   for(const p of current){const before=initial.find(q=>q.id===p.id);
    assert.equal(p.tray.u,before.tray.u,`L${level.id} ${p.id} must not grow when rotating ${rotating.id}`);
    assert.deepEqual(p.slot,before.slot,'rotation must not shift neighbouring slots');
   }
  }
 }
});
