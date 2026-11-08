// Generated from demo/linked-ui.js by build.mjs. Do not edit.
const {journalNavigationLayout}=require('./journal-navigation.js');
const {paintDock,paintTools}=require('./linked-dock.js');
const {paintLinkedHull,loadLinkedMaterials,machineMaterial,glassMaterial,buttonMaterial}=require('./linked-materials.js');
const {paintLinkedCreature}=require('./linked-creature.js');
const {orient,occupied,cabinsFor}=require('./core.js');
const {cabinBadge,clutchBrackets,cabinControlGeometry,controlIcon}=require('./linked-clutch.js');
const {hintDragState,paintLinkedHint,activeLinkedHint}=require('./linked-hint-ui.js');
const {linkedFeel}=require('./linked-feel.js');

// Logical coordinates throughout. Fixed physical control sizes share the same
// viewport transform as the canvas, pointer input and accessible DOM buttons.
function linkedLayout(level,a,v){
 if(v.journal)return journalLayout(level,a,v);
 const s=v.scale,h=v.logicalHeight,compact=h*s<620,tight=h*s<500,classic=!level.cabin,buttonH=44/s,toolsGap=(classic&&compact)||tight?12:h*s<520?20:compact?24:32;
 const trayH=Math.max((classic||tight?128:134)/s,Math.min(176,h*.20)+6/s);
 const targetHeight=Math.min(264*level.height/level.width,classic?44*level.height/s:Infinity);
 // Reuse the instruction lane as the machine's slim glass header. Keeping the
 // gameplay geometry intact preserves crew scale, drag clearance and ship size.
 // Reserve 62px for navigation and 115px for the first cabin corner.
 // Art has 371px above and 332px below its opening.
 const lane=tight?28:32,headClearance=classic&&tight?50:62;
 const footer=12+44+toolsGap+lane;
 const topMinimum=classic?(tight?64:76):tight?90:115;
 const hullScale=Math.max(classic?.035:tight?.045:.10,Math.min(.23,(h-(headClearance+footer)/s-trayH-targetHeight)/703,(h-(topMinimum+footer)/s-trayH-targetHeight)/332));
 const rhythm=332*hullScale/42,top=Math.max(topMinimum/s,headClearance/s+371*hullScale);
 const bottom=h-footer/s-trayH-42*rhythm;
 const u=Math.min(264/level.width,(bottom-top)/level.height);
 const board={x:(390-level.width*u)/2,y:top+Math.max(0,bottom-top-level.height*u)*.25,u,w:level.width*u,h:level.height*u,rhythm,hullScale,hullCrownScale:Math.min(.23,(top-headClearance/s)/371)};
 const tray={x:18,y:board.y+board.h+42*rhythm+lane/s,w:354,h:trayH};
 // Keep the ship and display in place; give any unused footer to the deck.
 // The viewport has already excluded the device's bottom gesture safe area.
 const toolsY=Math.max(tray.y+tray.h+toolsGap/s,h-(12+44)/s);
 tray.h=toolsY-tray.y-toolsGap/s;
 // Match the live tray to the material's inner surface (source y=338..650),
 // including the former toolbar gap now enclosed by the machine's sidewalls.
 const trayInterior={x:tray.x+24/s,y:tray.y+34/s,w:tray.w-48/s,h:toolsY-tray.y-44/s};
 // Centre companions in a stable body area above the local rotation ledge.
 // Its visible plate clears every orientation; touch padding may pass drags
 // through to the body, so it need not shrink companions to fit a 44px gap.
 const trayCrewBounds={...trayInterior,y:trayInterior.y+8/s,h:trayInterior.h-32/s};
 const waiting=level.pieces.filter(p=>!p.locked);
 // Reserve each partner's full rotation envelope before looking at its pose.
 // One shared unit keeps both its own volume and its neighbours stable.
 const extents=waiting.map(p=>Math.max(...p.cells.flat())+1),total=extents.reduce((n,size)=>n+size,0);
 const availableW=tray.w-64/s,innerH=trayCrewBounds.h;
 // On narrow screens spend spare gaps before sacrificing 18px readable cells.
 const gap=Math.max(3,Math.min(10,Math.floor((availableW*s-total*18)/Math.max(1,waiting.length-1))))/s;
 const innerW=availableW-gap*(waiting.length-1);
 const unit=Math.min(44,innerH/Math.max(...extents),innerW/total);
 const extra=Math.max(0,(innerW-total*unit)/waiting.length);
 // A taller deck adds breathing room, not a taller selection frame.
 // Use the full rotation envelope so neither frames nor keys jump on rotation.
 const slotH=Math.max(...extents)*unit,slotY=trayCrewBounds.y+(innerH-slotH)/2;
 let cursor=tray.x+32/s;
 const slots=extents.map(size=>{const slot={x:cursor,y:slotY,w:size*unit+extra,h:slotH,highlightPad:Math.min(4/s,gap/2)};cursor+=slot.w+gap;return slot;});
 const pieces=level.pieces.map(p=>{
  const r=a.rotations[p.id],cells=orient(p.cells,r),cw=Math.max(...cells.map(c=>c[0]))+1,ch=Math.max(...cells.map(c=>c[1]))+1;
  const index=Math.max(0,waiting.indexOf(p)),slotBox=slots[index];
  const x=slotBox.x+(slotBox.w-cw*unit)/2,y=slotBox.y+(slotBox.h-ch*unit)/2;
  const pose=a.placements[p.id],trayPose={x,y,u:unit,w:cw*unit,h:ch*unit};
  return {...p,r,oriented:cells,tray:trayPose,slot:slotBox,view:pose?{x:board.x+pose.x*u,y:board.y+pose.y*u,u,w:cw*u,h:ch*u}:trayPose,placed:!!pose};
 });
 return {board,pieces,boardAreaTop:board.y-16/s,boardAreaBottom:board.y+board.h+20/s,trayBounds:tray,trayInterior,trayCrewBounds,ui:{compact,controlsY:board.y-44/s,toolsY,buttonH,machineTop:tray.y-28/s,noteY:tray.y-6/s,celebrationY:Math.max(board.y+board.h+90/s,h*.65)}};
}
// The journal skin has a bounded fabric pocket and a separate tool row. Work
// in physical pixels here so its proportions survive native safe-area insets.
function journalLayout(level,a,v){
 const s=v.scale,H=v.logicalHeight*s,W=390*s,compact=H<620,tight=H<500,dual=!!level.cabin;
 const waiting=level.pieces.filter(p=>!p.locked),extents=waiting.map(p=>Math.max(...p.cells.flat())+1);
 const maxExtent=Math.max(1,...extents),rows=!compact&&dual&&waiting.length>3?2:1,cols=Math.ceil(waiting.length/rows);
 const buttonPx=compact?44:W>=420?72:64,toolsY=(H-12-buttonPx)/s,gap=compact?12:14;
 const pocketPx=compact?32+maxExtent*18+36:dual?(W>=420?247:221):(W>=420?186:154);
 // Compact by default; dense one-row puzzles retain their readable 18px cells.
 const minimumPocket=extents.reduce((n,e)=>n+e,0)*18+8*Math.max(0,waiting.length-1)+32;
 const pocketW=Math.min(W-28,Math.max(Math.min(366,W-48),rows===1?minimumPocket:0));
 const tray={x:(W-pocketW)/2/s,y:toolsY-(gap+pocketPx)/s,w:pocketW/s,h:pocketPx/s};
 const toolsW=Math.min(pocketW-8,336)/s,toolsX=(390-toolsW)/2,toolGap=10/s;
 const lane=compact?34:dual?76:44,head=journalNavigationLayout(v,3).contentTop*s+(level.challenge&&H>=500?100:68),minTop=dual?(tight?106:110):76;
 const hullTall=level.width/level.height<1.6,crown=hullTall?355.2:208.8,ramp=hullTall?277.6:163.2,sides=hullTall?447.2:460.8;
 const targetQ=compact?.22:W>=420?.39:.35;
 // Allocate readable cells first, then scale the shell to their height. A
 // tiny 2×2 board must not donate all its space to an oversized roof/ramp.
 const sourceHeight=hullTall?443.2:242.4,available=tray.y*s-lane-head,maxBoard=compact?148:W>=420?213:198;
 const naturalCell=Math.min(66,maxBoard/level.height,available/(level.height*(1+(crown+ramp)/sourceHeight)),(W-24)/(level.width+level.height*sides/sourceHeight));
 const q=Math.max(.035,Math.min(targetQ,level.height*naturalCell/sourceHeight,(available-level.height*20.1)/(crown+ramp),(tray.y*s-lane-minTop-level.height*20.1)/ramp,(W-24-level.width*20.1)/sides));
 const top=Math.max(minTop,head+crown*q),bottom=tray.y*s-lane-ramp*q;
 const cell=Math.max(1,Math.min(66,(W-24-sides*q)/level.width,maxBoard/level.height,(bottom-top)/level.height));
 // Bottom anchoring preserves the counter, ramp and instruction separation;
 // surplus height belongs above the ship, never inside the waiting pocket.
 const y=Math.max(top,bottom-level.height*cell),u=cell/s;
 const board={x:(390-level.width*u)/2,y:y/s,u,w:level.width*u,h:level.height*u,hullTall,hullTop:crown*q/s,hullBottom:ramp*q/s,hullSides:sides*q/s,rhythm:ramp*q/(42*s),hullScale:q/s,hullCrownScale:q/s,journal:true};
 const trayInterior={x:tray.x+12/s,y:tray.y+32/s,w:tray.w-24/s,h:tray.h-39/s};
 const trayCrewBounds={...trayInterior,h:tray.h-68/s};
 const rowGap=44,bodyH=(pocketPx-68-rowGap*(rows-1))/rows,availableW=tray.w*s-32;
 const rowExtents=Array.from({length:rows},(_,row)=>extents.slice(row*cols,(row+1)*cols));
 const slotGap=8,unitPx=Math.min(29,...rowExtents.map(es=>(availableW-slotGap*(es.length-1))/Math.max(1,es.reduce((n,x)=>n+x,0))),bodyH/maxExtent),unit=unitPx/s;
 const slots=[];
 for(let row=0;row<rows;row++){
  const es=rowExtents[row],extra=(availableW-slotGap*(es.length-1)-es.reduce((n,x)=>n+x,0)*unitPx)/Math.max(1,es.length);
  let cursor=tray.x+16/s;
  for(const extent of es){
   const slot={x:cursor,y:trayCrewBounds.y+(row*(bodyH+rowGap)+(bodyH-maxExtent*unitPx)/2)/s,w:(extent*unitPx+extra)/s,h:maxExtent*unit,highlightPad:3/s};
   slots.push(slot);cursor+=slot.w+slotGap/s;
  }
 }
 const pieces=level.pieces.map(p=>{
  const r=a.rotations[p.id],cells=orient(p.cells,r),cw=Math.max(...cells.map(c=>c[0]))+1,ch=Math.max(...cells.map(c=>c[1]))+1;
  const slot=slots[Math.max(0,waiting.indexOf(p))]??{x:195,y:trayCrewBounds.y,w:0,h:0,highlightPad:0};
  const trayPose={x:slot.x+(slot.w-cw*unit)/2,y:slot.y+(slot.h-ch*unit)/2,u:unit,w:cw*unit,h:ch*unit},pose=a.placements[p.id];
  return {...p,r,oriented:cells,tray:trayPose,slot,view:pose?{x:board.x+pose.x*u,y:board.y+pose.y*u,u,w:cw*u,h:ch*u}:trayPose,placed:!!pose};
 });
 return {board,pieces,boardAreaTop:board.y-16/s,boardAreaBottom:board.y+board.h+20/s,trayBounds:tray,trayInterior,trayCrewBounds,ui:{compact,scale:s,toolsX,toolsW,toolGap,controlsY:board.y-44/s,toolsY,buttonH:buttonPx/s,machineTop:tray.y-28/s,noteY:tray.y-20/s,celebrationY:Math.max(board.y+board.h+90/s,v.logicalHeight*.65)}};
}
function linkedMessage(ui){
 if(ui.notice?.error)return ui.notice.text;
 if(activeLinkedHint(ui)?.status==='ready'){
  const h=activeLinkedHint(ui),state=hintDragState(ui);
  if(state==='other')return '这一步要拖动①伙伴';
  if(state==='ready')return '✓ 已对齐，松手放下';
  if(h.type==='place')return h.text??(ui.drag?'拖向②虚线处，对齐后松手':'拖动①伙伴 → ②虚线处');
  if(h.type==='remove')return '拖动①伙伴 → ②待命区';
  return ui.a.hint?h.text:ui.guide.text;
 }
 if(ui.level&&!ui.level.cabin&&ui.preview)return ui.preview.valid?'已对齐，松手放下':'这里放不下，松手回原位';
 if(ui.drag||ui.cabinMotion)return '';
 if(ui.level?.seatGoals?.length&&ui.guide?.text)return ui.guide.text;
 if(ui.level&&!ui.level.cabin&&ui.notice?.text)return ui.notice.text;
 if(ui.challenge?.kind==='moves')return '待命区旋转不扣步';
 if(ui.challenge?.kind==='time')return '设置与提示中暂停倒计时';
 if(ui.guide?.stage!=='done'&&ui.guide?.text)return ui.guide.text;
 return linkedFeel.landingCue(ui)??'';
}
function header({text},ui,v){
 if(ui.drag&&activeLinkedHint(ui)?.status==='ready')return;
 text(`第 ${String(ui.level.id).padStart(2,'0')} 关`,195,(v.logicalHeight*v.scale<500?28:ui.challenge?37:48)/v.scale,22/v.scale,'#fff1d3',800,'center');
 if(ui.challenge){
  const r=ui.challenge,timed=r.kind==='time',seconds=Math.ceil(r.remaining/1000);
  const label=timed?`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`:`剩余 ${r.remaining} 步`;
  text(label,195,(v.logicalHeight*v.scale<500?49:59)/v.scale,12/v.scale,r.remaining<=(timed?10000:2)?'#ffc4a4':'#e0edda',700,'center');
 }
}
function note({rect,text,context},ui,v){
 const s=v.scale,g=ui.geometry,b=g.trayBounds,{machineTop,toolsY,buttonH,noteY}=g.ui;
 if(!machineMaterial(context,g,s)){
  rect(b.x,machineTop,b.w,toolsY+buttonH+7/s-machineTop,'#eddfbd',16/s,'#c6af7d');
  rect(b.x+5/s,machineTop+4/s,b.w-10/s,toolsY+buttonH-machineTop,'#146e77',12/s,'#67c6bc');
  rect(b.x+25/s,machineTop+6/s,b.w-50/s,24/s,'#083b48',8/s,'#ccb787');
  rect(b.x+24/s,b.y+34/s,b.w-48/s,toolsY-b.y-44/s,'#116773',10/s,'#7ba69e');
 }
 const message=linkedMessage(ui).replace(/^下一步：/,'');
 const resting=message||'登船准备',w=b.w-64/s;
 // Keep the machine display present without making an inactive tutorial loud.
 // During a hinted drag, mirror the crucial cue above the hand as before.
 const target=ui.a.hint?ui.a.hint.button:ui.guide?.button,turn=!ui.notice?.error&&target?.startsWith('turn-cabin');
 if(turn&&context){
  context.save();context.font=`bold ${13/s}px sans-serif`;
  const width=Math.min(context.measureText(resting)?.width??resting.length*13/s,w-28/s);context.restore();
  controlIcon(context,ui,target.endsWith('1')?1:0,'turn',195+10/s-width/2-16/s,noteY-5/s,s);
 }
 text(resting,195+(turn?10/s:0),noteY,13/s,ui.notice?.error?'#ffcfaa':message?'#fff1d3':'#acd0c9',650,'center',w-(turn?28:0)/s);
}
function hints(api,ui,v){
 paintLinkedHint(api,ui,v);
 // The journal header itself carries the drag cue; do not cover it with a strip.
 if(api.paper)return;
 if(!ui.drag||activeLinkedHint(ui)?.status!=='ready')return;
 // This pass follows the dragged body and target outlines. An upward sweep
 // must not erase the cue; this visual strip never intercepts touch input.
 const s=v.scale,message=linkedMessage(ui).replace(/^下一步：/,'');
 api.rect(195-115/s,33/s,230/s,24/s,'#082f3d',10/s);
 api.text(message,195,49/s,12/s,'#f3f6e8',650,'center',214/s);
}
function controls({add,rect,text,context},ui,v){
 const s=v.scale,{level,a,geometry:g}=ui,cabins=cabinsFor(level);
 const shiftLesson=['shift-switch','shift-release'].includes(level.lessonKind)&&ui.guide?.stage!=='done';
 if(level.gears&&a.heldCabin===null){
  const centers=cabins.map((_,i)=>cabinControlGeometry(level,g.board,s,i).cx),y=g.board.y-6/s;
  rect(centers[0],y,centers[1]-centers[0],2/s,'#ffe4a0',1/s);rect((centers[0]+centers[1])/2-4/s,y-3/s,8/s,8/s,'#ffe4a0',4/s);
 }
 for(const [i]of cabins.entries()){
  const {turnX:x,turnY:y,turnH,turnCenterY,holdX,holdY,holdW,h,cx,cornerX}=cabinControlGeometry(level,g.board,s,i),side=cabins.length===1?'船舱':i?'右舱':'左舱',color=i?'#a4eaff':'#ffe4a0';
  const held=a.heldCabin===i,frozen=ui.mode!=='play'||!!ui.cabinMotion;
  const target=ui.a.hint?.button??(!ui.a.hint&&ui.guide?.button),teachingHold=!ui.a.hint&&ui.guide?.buttons?.includes('hold-'+i);
  const turnTarget=target===(i?'turn-cabin-1':'turn-cabin'),holdTarget=target==='hold-'+i||teachingHold;
  if(!ui.drag&&!frozen&&(turnTarget||holdTarget||shiftLesson)){
   const tx=turnTarget&&!shiftLesson?cornerX:cx,ty=g.board.y-46/s;
   rect(tx-23/s,ty,46/s,16/s,'#123e49',7/s,color);
   const state=held?'保持':ui.cabinStatuses?.[i]?.allowed===false?'先让路':a.heldCabin===null?'联动转':'单独转';
   const label=holdTarget?(shiftLesson?(held?'点此解锁':'换这把锁'):(held?'解锁':'固定这边')):shiftLesson?state:'转这里';
   text(label,tx,ty+12/s,11/s,color,750,'center');
  }
  if(!level.clutch){rect(cx-16/s,g.board.y-10/s,32/s,14/s,'#173f49',5/s,color);text(side,cx,g.board.y+1/s,11/s,color,650,'center');}
  add({id:i?'turn-cabin-1':'turn-cabin',label:'旋转'+side,visualLabel:'',x,y,w:h,h:turnH,kind:'hit-only',disabled:frozen||held,action:'turn-cabin:'+i,dragThrough:true});
  const focus=id=>ui.a.hint?.button===id||!ui.a.hint&&(ui.guide?.button===id||ui.guide?.buttons?.includes(id));
  const ring=(xx,cy,id,active)=>{
   const size=active?30:28;
   if(focus(id)){
    context.save();context.lineWidth=2/s;
    rect(xx+5/s,cy-17/s,34/s,34/s,'#fff0b544',17/s,'#fff0b5');
    // One stationary pointer identifies the exact icon, even with effects off.
    context.fillStyle='#fff0b5';context.beginPath();context.moveTo(xx,cy-4/s);context.lineTo(xx,cy+4/s);context.lineTo(xx+6/s,cy);context.closePath();context.fill();context.restore();
   }
   rect(xx+(44-size)/2/s,cy-size/2/s,size/s,size/s,active?'#d7bd7d':'#173f49',size/2/s,active?'#fff0bd':color);
   context.save();context.beginPath();context.arc(xx+22/s,cy,(size/2-1)/s,0,Math.PI*2);context.clip();
   glassMaterial(context,xx+(44-size+2)/2/s,cy-(size/2-1)/s,(size-2)/s,(size-2)/s);context.restore();
  };
  ring(cornerX-22/s,turnCenterY,i?'turn-cabin-1':'turn-cabin',false);
  controlIcon(context,ui,i,'turn',cornerX,turnCenterY,s);
  if(level.clutch){
   const hx=holdX,top=g.board.y-26/s;
   add({id:'hold-'+i,label:(held?'解锁':'锁定')+side,visualLabel:'',x:hx,y:holdY,w:holdW,h,kind:'hit-only',disabled:frozen,action:'hold:'+i});
   // The cabin name is the lock control: a plate seated on its own frame.
   if(focus('hold-'+i)){
    rect(hx-2/s,top-2/s,56/s,30/s,'#fff0b544',8/s,'#fff0b5');
    context.save();context.fillStyle='#fff0b5';context.beginPath();context.moveTo(hx-6/s,top+9/s);context.lineTo(hx-6/s,top+17/s);context.lineTo(hx,top+13/s);context.closePath();context.fill();context.restore();
   }
   rect(hx,top,holdW,26/s,held?'#d7bd7d':'#173f49',6/s,held?'#fff0bd':color);
   (held?buttonMaterial:glassMaterial)(context,hx+1/s,top+1/s,holdW-2/s,24/s);
   // Inset the name toward its lock: 5px outer padding and 4px icon gap.
   text(side,cx+(i?-5:5)/s,g.board.y-8/s,11/s,held?'#173c47':color,650,'center');
   controlIcon(context,ui,i,'hold',cx+(i?-27:27)/s,g.board.y-10/s,s);
  }
 }
}
function board(c,ui,b){
 clutchBrackets(c,ui,b);
 if(!ui.notice?.error||!ui.notice.blocked?.length||ui.drag)return;
 c.save();c.strokeStyle='#ffb88c';c.lineWidth=4;
 for(const id of ui.notice.blocked){
  const p=ui.level.pieces.find(p=>p.id===id),pose=ui.a.placements[id];if(!pose)continue;
  const cells=occupied(p,pose),keys=new Set(cells.map(([x,y])=>`${x},${y}`));c.beginPath();
  for(const [x,y]of cells)for(const [dx,dy,ax,ay,bx,by]of [[0,-1,0,0,1,0],[1,0,1,0,1,1],[0,1,1,1,0,1],[-1,0,0,1,0,0]]){
   if(keys.has(`${x+dx},${y+dy}`))continue;c.moveTo(b.x+(x+ax)*b.u,b.y+(y+ay)*b.u);c.lineTo(b.x+(x+bx)*b.u,b.y+(y+by)*b.u);
  }c.stroke();
 }c.restore();
}
const linkedUI={message:linkedMessage,minHeight:520,load:loadLinkedMaterials,hull:paintLinkedHull,creature:paintLinkedCreature,layout:linkedLayout,header,note,controls,tray:paintDock,tools:paintTools,board,hints,cabinBadge,controlsOnCabin:true};

module.exports={linkedLayout,linkedMessage,linkedUI};
