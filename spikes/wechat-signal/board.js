const {ink,teal,paper:paperColor,rounded,font,label,pane,finishSlice,drawSignalCard,copperClip}=require('./art.js');
const {cameraOffset}=require('./framing.js');

const intersect=(a,b)=>{const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),right=Math.min(a.x+a.w,b.x+b.w),bottom=Math.min(a.y+a.h,b.y+b.h);return right>x&&bottom>y?{x,y,w:right-x,h:bottom-y}:null;};
const cellKey=(x,y)=>`${x},${y}`;
function drawGestureCaption(c,copy,x,y,size,assets,length){
 label(c,copy,x,y,{size,assets,color:'#9a8569'});
 const halfWidth=c.measureText(copy).width/2,gap=7;
 c.save();c.strokeStyle='#9b806080';c.lineWidth=.7;c.beginPath();
 c.moveTo(x-halfWidth-gap-length,y);c.lineTo(x-halfWidth-gap,y);
 c.moveTo(x+halfWidth+gap,y);c.lineTo(x+halfWidth+gap+length,y);
 c.stroke();c.restore();
 return {copy,x,y,size};
}

function drawPlacementNote(c,{note,cards,paper,caption,compact,assets,blockers}){
 const card=cards.find(hit=>hit.id===note.id);if(!card)return null;
 const size=compact?10:12,h=compact?20:23,gap=8;
 font(c,size,assets);
 const w=Math.ceil(c.measureText(note.copy).width)+16;
 const left=paper.x+5,right=paper.x+paper.w-5,top=paper.y+5,bottom=caption.y-caption.size/2-4;
 const x=Math.max(left,Math.min(right-w,card.cx-w/2));
 const y=Math.max(top,Math.min(bottom-h,card.cy-h/2));
 const choices=[
  {side:'right',x:card.x+card.w+gap,y},
  {side:'left',x:card.x-gap-w,y},
  {side:'above',x,y:card.y-gap-h},
  {side:'below',x,y:card.y+card.h+gap},
 ];
 const choice=choices.find(({x,y})=>x>=left&&x+w<=right&&y>=top&&y+h<=bottom&&
  !blockers.some(block=>intersect({x:x-3,y:y-3,w:w+6,h:h+6},block)));
 if(!choice)return null;
 const rect={x:choice.x,y:choice.y,w,h};
 pane(c,assets,rect.x,rect.y,w,h,{radius:5,shadow:false});
 label(c,note.copy,rect.x+w/2,rect.y+h/2,{size,width:w-12,assets});
 return {id:note.id,copy:note.copy,side:choice.side,rect,size};
}

function drawReadMarker(c,{contact,contactIndex,first,kind,message,point,paper,u,assets,compact,blockers}){
 const cells=[contact.a,contact.b].map(cell=>({...point(cell.x,cell.y),w:u,h:u,gridX:cell.x,gridY:cell.y})),p=point((contact.a.x+contact.b.x)/2+.5,(contact.a.y+contact.b.y)/2+.5),red='#a4513f';
 c.save();c.strokeStyle=red;c.fillStyle='#ac604e12';c.lineWidth=compact?1.5:1.8;if(kind==='length')c.setLineDash([2,2]);
 for(const cell of cells){rounded(c,cell.x+1,cell.y+1,cell.w-2,cell.h-2,Math.max(1.5,u*.12));c.fill();c.stroke();}
 c.restore();
 let cross=null;
 if(kind==='mismatch'){
  const r=compact?4.5:5.5;cross={x:p.x,y:p.y,r};c.save();c.beginPath();c.arc(p.x,p.y,r,0,Math.PI*2);c.fillStyle='#f7e8c9';c.fill();c.strokeStyle=red;c.lineWidth=1.2;c.stroke();
  c.beginPath();c.moveTo(p.x-r*.45,p.y-r*.45);c.lineTo(p.x+r*.45,p.y+r*.45);c.moveTo(p.x+r*.45,p.y-r*.45);c.lineTo(p.x-r*.45,p.y+r*.45);c.stroke();c.restore();
 }else{c.save();c.beginPath();c.arc(p.x,p.y,compact?3:4,0,Math.PI*2);c.fillStyle='#ac604e';c.fill();c.restore();}
 let callout=null;
 if(first){
  const copy=kind==='mismatch'?(contactIndex===1?'第二格不同':contactIndex===0?'第一格不同':'这一格图案不同'):message;
  const w=compact?(kind==='mismatch'?56:124):(kind==='mismatch'?86:150),h=compact?20:26,gap=12;
  const candidates=[
   {side:'right',rect:{x:p.x+gap,y:p.y-h/2,w,h}},
   {side:'left',rect:{x:p.x-gap-w,y:p.y-h/2,w,h}},
   {side:'above',rect:{x:p.x-w/2,y:p.y-gap-h,w,h}},
   {side:'below',rect:{x:p.x-w/2,y:p.y+gap,w,h}},
  ];
  const choice=candidates.find(({rect})=>rect.x>=paper.x+4&&rect.y>=paper.y+4&&rect.x+rect.w<=paper.x+paper.w-4&&rect.y+rect.h<=paper.y+paper.h-4&&!blockers.some(block=>intersect(rect,{x:block.x-3,y:block.y-3,w:block.w+6,h:block.h+6})));
  if(choice){
   const {rect,side}=choice,start=side==='left'?{x:rect.x+rect.w,y:p.y}:side==='right'?{x:rect.x,y:p.y}:side==='above'?{x:p.x,y:rect.y+rect.h}:{x:p.x,y:rect.y};
   const end=side==='left'?{x:p.x-6,y:p.y}:side==='right'?{x:p.x+6,y:p.y}:side==='above'?{x:p.x,y:p.y-6}:{x:p.x,y:p.y+6};
   c.save();c.strokeStyle=red;c.lineWidth=1.1;c.beginPath();c.moveTo(start.x,start.y);c.lineTo(end.x,end.y);c.stroke();
   c.beginPath();c.moveTo(end.x,end.y);c.lineTo(end.x+(side==='left'?-4:side==='right'?4:0)+(side==='above'||side==='below'?3:0),end.y+(side==='above'?-4:side==='below'?4:0)+(side==='left'||side==='right'?-3:0));c.moveTo(end.x,end.y);c.lineTo(end.x+(side==='left'?-4:side==='right'?4:0)+(side==='above'||side==='below'?-3:0),end.y+(side==='above'?-4:side==='below'?4:0)+(side==='left'||side==='right'?3:0));c.stroke();
   pane(c,assets,rect.x,rect.y,rect.w,rect.h,{radius:5,shadow:false});rounded(c,rect.x+.5,rect.y+.5,rect.w-1,rect.h-1,5);c.strokeStyle=red;c.stroke();label(c,copy,rect.x+rect.w/2,rect.y+rect.h/2,{size:compact?9:12,width:rect.w-10,assets,color:red});c.restore();
   callout={rect,copy,leader:[start,end]};
  }
 }
 return {kind,cells,cross,callout,contactIndex};
}

// Approved drop callout: a light tag with an arrow pointing back at the target.
function drawDropCallout(c,p,w,h,paper,assets){
 const boxW=58,boxH=20,gap=12,left=p.x+w+gap,cy=p.y+h/2;
 if(left+boxW>paper.x+paper.w-4)return;
 c.save();
 c.strokeStyle=teal;c.lineWidth=1.4;
 c.beginPath();c.moveTo(left+3,cy);c.lineTo(p.x+w+4,cy);c.stroke();
 c.beginPath();c.moveTo(p.x+w+3,cy);c.lineTo(p.x+w+8,cy-3.6);c.moveTo(p.x+w+3,cy);c.lineTo(p.x+w+8,cy+3.6);c.stroke();
 pane(c,assets,left+3,cy-boxH/2,boxW-3,boxH,{radius:6,shadow:false});
 rounded(c,left+3.5,cy-boxH/2+.5,boxW-4,boxH-1,6);c.strokeStyle=teal;c.lineWidth=1;c.stroke();
 label(c,'放这里',left+3+(boxW-3)/2,cy,{size:11,width:boxW-9,assets,color:teal});
 c.restore();
 return {x:left,y:cy-boxH/2,w:boxW,h:boxH};
}

function drawSignalBoard(c,{game,session,assets,layout,ui}){
 const state=session.state,paper=layout.paper,u=layout.compact?16:24;
 // The approved framing is sub-cell, so the saved integer camera carries a render offset.
 const offset=cameraOffset({levelId:game.id,paper,u,noteOpen:!!ui.noteOpen});
 const camera={x:state.camera.x+offset.x,y:state.camera.y+offset.y};
 const grid={...paper,u,cols:paper.w/u,rows:paper.h/u,camera};
 const diagram={hits:[{type:'grid',...paper}],cells:[],copper:[],groupOutlines:[],groupLabels:[],offscreen:[],readMarkers:[],previewConflicts:[],cardSlots:[],grid};
 const radius=layout.compact?12:16;
 c.save();c.shadowColor='#52331f75';c.shadowBlur=5;c.shadowOffsetY=2;
 rounded(c,paper.x,paper.y,paper.w,paper.h,radius);c.fillStyle=paperColor;c.fill();c.restore();
 c.save();rounded(c,paper.x,paper.y,paper.w,paper.h,radius);c.clip();
 const texture=assets.get('paper');if(texture){c.globalAlpha=.62;c.drawImage(texture,paper.x,paper.y,paper.w,paper.h);c.globalAlpha=1;}
 const bevel=c.createRadialGradient?.(paper.x+paper.w*.48,paper.y+paper.h*.42,Math.min(paper.w,paper.h)*.22,paper.x+paper.w*.48,paper.y+paper.h*.42,Math.hypot(paper.w,paper.h)*.68);
 if(bevel){bevel.addColorStop(0,'#fff3d380');bevel.addColorStop(.7,'#ffdea221');bevel.addColorStop(1,'#a7622b54');c.fillStyle=bevel;c.fillRect(paper.x,paper.y,paper.w,paper.h);}
 rounded(c,paper.x+.7,paper.y+.7,paper.w-1.4,paper.h-1.4,radius-.7);c.strokeStyle='#9f6738';c.lineWidth=1.4;c.stroke();
 rounded(c,paper.x+2.3,paper.y+2.3,paper.w-4.6,paper.h-4.6,radius-2.3);c.strokeStyle='#ffeac0';c.lineWidth=1.4;c.stroke();
 rounded(c,paper.x+3.7,paper.y+3.7,paper.w-7.4,paper.h-7.4,radius-3.7);c.strokeStyle='#ad774a75';c.lineWidth=.9;c.stroke();
 c.fillStyle='#a88c604d';for(let x=0;x<=grid.cols;x++)for(let y=0;y<=grid.rows;y++){c.beginPath();c.arc(paper.x+x*u,paper.y+y*u,layout.compact?.55:.7,0,Math.PI*2);c.fill();}
 diagram.paperInstruction=drawGestureCaption(c,'拖空白处，移动纸面',paper.x+paper.w/2,paper.y+paper.h-(layout.compact?9:12),layout.compact?9:10,assets,layout.compact?14:18);
 const point=(x,y)=>({x:paper.x+(x-grid.camera.x)*u,y:paper.y+(y-grid.camera.y)*u});
 for(const id of Object.keys(game.level.deck)){
  const pose=state.poses[id];if(!pose||id===ui.draggedId)continue;
  const p=point(pose.x,pose.y),rect={...p,u},card=drawSignalCard(c,game,state,id,rect,assets,{selected:ui.selected===id,hinted:ui.signalStep?.id===id||ui.guide?.id===id||ui.placementNote?.id===id});
  const visible=intersect(card,paper);
  if(visible)diagram.hits.push({type:'piece',id,placed:true,...visible,cx:visible.x+visible.w/2,cy:visible.y+visible.h/2,card});
  else diagram.offscreen.push({id,x:pose.x,y:pose.y});
 }
 const report=game.rules.inspect(state);
 for(const edge of report.edges.filter(edge=>edge.ok&&edge.a!==ui.draggedId&&edge.b!==ui.draggedId))for(const contact of edge.contacts){
  const x=(contact.a.x+contact.b.x)/2+.5,y=(contact.a.y+contact.b.y)/2+.5,p=point(x,y),vertical=contact.a.x!==contact.b.x;
  copperClip(c,p.x,p.y,u,vertical,assets);diagram.copper.push({a:edge.a,b:edge.b,x,y,vertical});
 }
 if(ui.groups){
  const colors=['#526d5d','#9a5b3c','#3e6f77','#76547d'];
  ui.groups.forEach((ids,index)=>{
   const occupied=new Set(ids.flatMap(id=>game.rules.cells(state,id).map(cell=>cellKey(cell.x,cell.y)))),segments=[];
   for(const id of ids)for(const cell of game.rules.cells(state,id)){
    for(const [dx,dy,x1,y1,x2,y2]of [[0,-1,0,0,1,0],[1,0,1,0,1,1],[0,1,1,1,0,1],[-1,0,0,1,0,0]]){
     if(occupied.has(cellKey(cell.x+dx,cell.y+dy)))continue;
     const a=point(cell.x+x1,cell.y+y1),b=point(cell.x+x2,cell.y+y2);segments.push([a.x,a.y,b.x,b.y]);
    }
   }
   c.save();c.strokeStyle=colors[index%colors.length];c.lineWidth=index===ui.focusGroup?2.4:1.5;c.setLineDash(index===0?[]:index===1?[4,2]:[2,2]);
   for(const [x1,y1,x2,y2]of segments){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();}c.restore();
   const pose=state.poses[ids[0]],p=point(pose.x,pose.y);
   if(pose){
    const text=`第 ${index+1} 组 · ${ids.length} 张`,w=layout.compact?76:100,h=17,rect={x:Math.max(paper.x+4,Math.min(paper.x+paper.w-w-4,p.x-2)),y:Math.max(paper.y+4,Math.min(paper.y+paper.h-h-4,p.y-17)),w,h};
    pane(c,assets,rect.x,rect.y,rect.w,rect.h,{radius:5,shadow:false,alpha:.94});label(c,text,rect.x+rect.w/2,rect.y+8.5,{size:layout.compact?8:11,width:rect.w-4,assets,color:colors[index%colors.length]});diagram.groupLabels.push({ids:[...ids],rect});
   }
   diagram.groupOutlines.push({ids:[...ids],segments});
  });
 }
 const readFeedback=state.report&&!state.report.ok?game.rules.readFeedback(state.report):null;
 if(readFeedback?.contacts.length){
  const wrongLength=state.report.bad.find(edge=>edge.contacts.length!==2),sourceEdge=wrongLength??state.report.bad[0],kind=wrongLength?'length':'mismatch',blockers=diagram.hits.filter(hit=>hit.type==='piece'&&hit.placed);
  readFeedback.contacts.forEach((contact,index)=>diagram.readMarkers.push(drawReadMarker(c,{contact,contactIndex:Math.max(0,sourceEdge?.contacts.indexOf(contact)??index),first:index===0,kind,message:readFeedback.message,point,paper,u,assets,compact:layout.compact,blockers})));
 }
 for(const {a,b,match}of ui.guideContacts??[]){const p=point((a.x+b.x)/2+.5,(a.y+b.y)/2+.5);c.save();c.shadowColor=match===false?'#ac604e':'#f5d77d';c.shadowBlur=8;c.beginPath();c.arc(p.x,p.y,layout.compact?4:5,0,Math.PI*2);c.fillStyle=match===false?'#ac604e':teal;c.fill();c.restore();}
 const target=ui.signalStep?.preview??ui.guide?.preview,targetBlockers=[];
 if(target){
  const p=point(target.x,target.y),w=(2+target.r%2)*u,h=(3-target.r%2)*u;
  diagram.hintDirection=p.x+w<=paper.x?'左':p.x>=paper.x+paper.w?'右':p.y+h<=paper.y?'上':p.y>=paper.y+paper.h?'下':null;
  c.save();c.setLineDash([4,3]);c.strokeStyle=teal;c.lineWidth=1.6;c.strokeRect(p.x+1,p.y+1,w-2,h-2);c.setLineDash([]);
  // The drop target keeps its own rows and columns so both seam contacts read.
  c.strokeStyle=teal+'70';c.lineWidth=.9;
  for(let i=1;i<2+target.r%2;i++){c.beginPath();c.moveTo(p.x+i*u,p.y+2);c.lineTo(p.x+i*u,p.y+h-2);c.stroke();}
  for(let i=1;i<3-target.r%2;i++){c.beginPath();c.moveTo(p.x+2,p.y+i*u);c.lineTo(p.x+w-2,p.y+i*u);c.stroke();}
  c.restore();
  targetBlockers.push({...p,w,h});
  if(ui.guide?.preview&&!ui.signalStep?.preview){const callout=drawDropCallout(c,p,w,h,paper,assets);if(callout)targetBlockers.push(callout);}
 }
 const preview=ui.signalPreview;
 if(preview){
  diagram.preview=preview;const p=point(preview.x,preview.y),card=drawSignalCard(c,game,state,preview.id,{...p,u},assets,{ghost:true});
  c.save();c.strokeStyle=preview.valid?'#71665a':'#ac604e';c.lineWidth=1.4;if(preview.valid)c.setLineDash([4,3]);c.strokeRect(card.x+1,card.y+1,card.w-2,card.h-2);c.setLineDash([]);
  if(!preview.valid){
   const occupied=new Set(Object.keys(state.poses).filter(id=>id!==preview.id).flatMap(id=>game.rules.cells(state,id).map(cell=>cellKey(cell.x,cell.y))));
   for(const cell of game.rules.shape(preview.id,preview.r)){
    if(!occupied.has(cellKey(cell.x+preview.x,cell.y+preview.y)))continue;
    const q=point(cell.x+preview.x,cell.y+preview.y);diagram.previewConflicts.push({x:cell.x+preview.x,y:cell.y+preview.y});c.beginPath();c.moveTo(q.x+2,q.y+2);c.lineTo(q.x+u-2,q.y+u-2);c.moveTo(q.x+u-2,q.y+2);c.lineTo(q.x+2,q.y+u-2);c.stroke();
   }
  }
  c.restore();
 }
 if(ui.seamLabel&&ui.guideContacts?.length){
  const contacts=ui.guideContacts,p=point(contacts.reduce((n,q)=>n+(q.a.x+q.b.x)/2+.5,0)/contacts.length,contacts.reduce((n,q)=>n+(q.a.y+q.b.y)/2+.5,0)/contacts.length);
  const x=Math.max(paper.x+4,Math.min(paper.x+paper.w-68,p.x+12)),y=Math.max(paper.y+16,Math.min(paper.y+paper.h-16,p.y));
  pane(c,assets,x,y,64,20,{radius:5,shadow:false});label(c,ui.seamLabel,x+32,y+10,{size:9,width:58,assets,color:teal});
 }
 if(ui.placementNote&&!preview&&!ui.draggedId){
  const cards=diagram.hits.filter(hit=>hit.type==='piece'&&hit.placed);
  diagram.placementNote=drawPlacementNote(c,{note:ui.placementNote,cards,paper,caption:diagram.paperInstruction,compact:layout.compact,assets,
   blockers:[...cards,...targetBlockers,...diagram.groupLabels.map(item=>item.rect),...diagram.readMarkers.flatMap(item=>item.callout?[item.callout.rect]:[])]});
 }
 c.restore();

 const tray=layout.tray;diagram.tray=tray;
 // The leather slice keeps a transparent margin, so draw it wider to land its dark rim on the frame.
 if(!finishSlice(c,'leather-base',tray.x-2,tray.y-2,tray.w+4,tray.h+4,assets))pane(c,assets,tray.x,tray.y,tray.w,tray.h,{dark:true,radius:10});
 // Thin leather binding, four corner rivets and continuous inner stitching.
 const bind=4;
 pane(c,assets,tray.x+bind,tray.y+bind,tray.w-bind*2,tray.h-bind*2,{radius:6,shadow:false});
 c.save();c.setLineDash([2,2.5]);c.strokeStyle='#f6e3bb';c.lineWidth=1;
 rounded(c,tray.x+bind-1,tray.y+bind-1,tray.w-(bind-1)*2,tray.h-(bind-1)*2,8);c.stroke();c.restore();
 const trayRivets=[[tray.x+8,tray.y+8],[tray.x+tray.w-8,tray.y+8],[tray.x+8,tray.y+tray.h-8],[tray.x+tray.w-8,tray.y+tray.h-8]].map(([x,y])=>({x,y}));
 for(const rivet of trayRivets){c.beginPath();c.arc(rivet.x,rivet.y,2.1,0,Math.PI*2);c.fillStyle='#9a6b3d';c.fill();c.beginPath();c.arc(rivet.x-.6,rivet.y-.6,1,0,Math.PI*2);c.fillStyle='#efd49e';c.fill();}
 diagram.trayRivets=trayRivets;diagram.hits.push({type:'tray',...tray});
 const loose=Object.keys(game.level.deck).filter(id=>!state.poses[id]),compact=layout.compact;
 const tab={x:tray.x+tray.w/2-(compact?58.5:66),y:tray.y-4,w:compact?117:132,h:compact?16:22},rivets=[tab.x+11,tab.x+tab.w-11].map(x=>({x,y:tab.y+tab.h/2}));
 pane(c,assets,tab.x,tab.y,tab.w,tab.h,{radius:7});
 for(const rivet of rivets){c.beginPath();c.arc(rivet.x,rivet.y,2.2,0,Math.PI*2);c.fillStyle='#8a5a33';c.fill();c.beginPath();c.arc(rivet.x-.6,rivet.y-.6,1.1,0,Math.PI*2);c.fillStyle='#e6c58f';c.fill();}
 const textCenter={x:tab.x+tab.w/2,y:tab.y+tab.h/2};
 label(c,`待选纸卡 · ${loose.length} 张`,textCenter.x,textCenter.y,{size:compact?10:13,width:tab.w-30,assets,kind:'display'});
 diagram.trayTab={...tab,textCenter,rivets};
 const size=layout.pageSize,pageCount=Math.max(1,Math.ceil(loose.length/size)),page=Math.max(0,Math.min(session.trayPage??0,pageCount-1));
 diagram.page={page,pageCount,pageSize:size,ids:loose.slice(page*size,(page+1)*size)};
 diagram.dots={active:page,count:pageCount};
 if(pageCount>1){
  const pitch=10,right=tray.x+tray.w-18;
  for(let i=0;i<pageCount;i++){
   const x=right-(pageCount-1-i)*pitch;
   c.beginPath();c.arc(x,tray.y+11.5,2.2,0,Math.PI*2);c.fillStyle=i===page?teal:'#a38768';c.fill();
  }
 }
 diagram.trayStitchY=tray.y+tray.h-(bind-1);
 const pitch=compact?65:67,unit=compact?15:24,cardTop=tray.y+(compact?15:27);
 const first=page*size,peek=compact?15:12;
 const cardWidth=id=>(2+(state.turns[id]??0)%2)*unit+(compact?4:10);
 const leftHalf=cardWidth(loose[0])/2,rightHalf=cardWidth(loose.at(-1))/2,intervals=Math.max(0,loose.length-1);
 const spacing=pageCount===1&&intervals?Math.min(pitch,(tray.w-20-leftHalf-rightHalf)/intervals):pitch;
 const previous=loose[first-1],next=loose[first+size];
 const leadingPeekBase=previous?10+spacing+peek-cardWidth(previous)/2:0;
 const base=pageCount===1?textCenter.x+(leftHalf-rightHalf-intervals*spacing)/2:tray.x+(compact?Math.max(52,leadingPeekBase):49);
 // Reveal the adjacent card at the same pitch as the fully visible cards.
 const clipLeft=compact&&previous?Math.max(tray.x+10,base-spacing+cardWidth(previous)/2-peek):tray.x+10;
 const clipRight=compact&&next?Math.min(tray.x+tray.w-10,base+size*spacing-cardWidth(next)/2+peek):tray.x+tray.w-10;
 const clipY=tray.y+(compact?13:25),clipBottom=diagram.trayStitchY-(compact?12:18),clip={x:clipLeft,y:clipY,w:clipRight-clipLeft,h:clipBottom-clipY};
 c.save();c.beginPath();c.rect(clip.x,clip.y,clip.w,clip.h);c.clip();
 loose.forEach((id,index)=>{
  const turn=state.turns[id],extraWidth=compact?4:10,w=cardWidth(id),h=(3-turn%2)*unit+(compact?0:14),local=index-first,offset=ui.trayOffset??0,natural=base+local*spacing+offset;
  if(local<-1||local>size)return;
  const cx=compact?natural:local===-1?clipLeft-w/2+peek+offset:local===size?clipRight+w/2-peek+offset:natural;
  const rect={x:cx-w/2,y:cardTop,u:unit,extraWidth,extraHeight:compact?0:14},bounds={x:rect.x,y:rect.y,w,h},visible=intersect(bounds,clip);if(!visible)return;
  const padding=compact?1:2,slot={x:rect.x-padding,y:rect.y-padding,w:w+padding*2,h:h+padding*2};diagram.cardSlots.push({id,...slot,visible:intersect(slot,clip)});
  c.save();rounded(c,slot.x,slot.y,slot.w,slot.h,4);c.fillStyle='#fdf3de';c.globalAlpha=.3;c.fill();c.globalAlpha=1;c.strokeStyle='#edd9b2';c.globalAlpha=.65;c.lineWidth=.6;c.stroke();c.restore();
  const card=drawSignalCard(c,game,state,id,rect,assets,{selected:ui.selected===id,hinted:ui.signalStep?.id===id||ui.guide?.id===id,candidate:true});
  diagram.hits.push({type:'piece',id,placed:false,...visible,cx:visible.x+visible.w/2,cy:visible.y+visible.h/2,card});
 });
 c.restore();
 if(loose.length){
  const copy=pageCount>1?'向上拖卡，横滑切换':'向上拖卡';
  diagram.trayInstruction=drawGestureCaption(c,copy,tray.x+tray.w/2,diagram.trayStitchY-(compact?7:8),compact?9:10,assets,compact?14:18);
 }
 return diagram;
}

module.exports={drawSignalBoard};
