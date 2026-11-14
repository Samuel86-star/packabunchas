// Sample the actual pointer segment; never invent an L-shaped route for a
// diagonal jump. The model still rejects non-adjacent/obstructed strokes.
export function strokeSegment(grid,from,to){
 const cell=p=>{const x=Math.floor((p.x-grid.x)/grid.u),y=Math.floor((p.y-grid.y)/grid.u);return Number.isFinite(p.x)&&Number.isFinite(p.y)&&x>=0&&x<grid.cols&&y>=0&&y<grid.rows?[x,y]:null;};
 if(!cell(from)||!cell(to))return {ok:false,cells:[]};
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(to.x-from.x),Math.abs(to.y-from.y))/grid.u*8)),cells=[];
 for(let i=0;i<=steps;i++){const c=cell({x:from.x+(to.x-from.x)*i/steps,y:from.y+(to.y-from.y)*i/steps}),last=cells.at(-1);if(!last||last[0]!==c[0]||last[1]!==c[1])cells.push(c);}
 return {ok:true,cells};
}

export function cabinPreview(game,session,index){
 if(game.kind!=='packing'||!Number.isInteger(index))return null;
 const status=game.rules.cabinTurnStatus(game.level,session.state,index);
 if(!status.allowed)return {index,state:null,reason:status.blocked.length?`伙伴${status.blocked.join('、')}跨在舱边，请先移回完整一侧。`:'这座船舱暂时不能转动。'};
 const result=game.applyAction(session,{type:'turnCabin',index});
 return result.session===session?{index,state:null,reason:'转动后的落点不可用，原局面保留。'}:{index,state:result.session.state,reason:''};
}

export function paperPan(grid,from,to){
 if(!Number.isFinite(grid.u)||grid.u<=0||![from.x,from.y,to.x,to.y].every(Number.isFinite))return null;
 const dx=-Math.round((to.x-from.x)/grid.u),dy=-Math.round((to.y-from.y)/grid.u);
 return Number.isSafeInteger(dx)&&Number.isSafeInteger(dy)?{dx:dx||0,dy:dy||0}:null;
}

const inside=(p,rect)=>p.x>=rect.x&&p.x<rect.x+rect.w&&p.y>=rect.y&&p.y<rect.y+rect.h;

export function signalHitAt(diagram,point){
 return diagram.hits.findLast(hit=>inside(point,hit));
}

export function beginSignalGesture(hit,from,paper,state,threshold){
 if(hit?.type==='grid')return {mode:'pan',from,threshold,drag:false,camera:{...paper.camera}};
 if(hit?.type!=='piece')return null;
 const pose=state.poses[hit.id];
 const clamp=(offset,length)=>Math.min(length,Math.max(0,offset));
 const grab=pose
  ?{x:(from.x-paper.x)/paper.u+paper.camera.x-pose.x,y:(from.y-paper.y)/paper.u+paper.camera.y-pose.y}
  :{x:clamp(from.x-hit.card.x,hit.card.w)/hit.card.u,y:clamp(from.y-hit.card.y,hit.card.h)/hit.card.u};
 return {mode:'card',from,threshold,drag:false,id:hit.id,origin:pose,grab,r:state.turns[hit.id],preview:null};
}

function moved(gesture,to){
 return Math.hypot(to.x-gesture.from.x,to.y-gesture.from.y)>=gesture.threshold;
}

function snapAxis(value,previous){
 const snapped=previous!==undefined&&Math.abs(value-previous)<=.5+.12?previous:Math.round(value);
 return snapped===0?0:snapped;
}

export function updateSignalGesture(gesture,to,paper,fits){
 gesture.drag ||= moved(gesture,to);
 if(!gesture.drag||gesture.mode!=='card')return;
 if(!inside(to,paper)){gesture.preview=null;return;}
 const {id,grab,r,preview}=gesture;
 const x=snapAxis((to.x-paper.x)/paper.u+paper.camera.x-grab.x,preview?.x);
 const y=snapAxis((to.y-paper.y)/paper.u+paper.camera.y-grab.y,preview?.y);
 const w=2+r%2,h=3-r%2;
 if(x+w<=paper.camera.x||x>=paper.camera.x+paper.cols||y+h<=paper.camera.y||y>=paper.camera.y+paper.rows){
  gesture.preview=null;
  return;
 }
 gesture.preview={id,x,y,r,valid:fits(id,{x,y,r})};
}

export function finishSignalGesture(gesture,to,{paper,tray,hit,elapsed,fits}){
 if(gesture.mode==='pan'){
  if(gesture.drag){
   const delta=paperPan(paper,gesture.from,to);
   return delta&&(delta.dx||delta.dy)?{action:{type:'pan',...delta}}:{};
  }
  return !moved(gesture,to)&&elapsed<=300&&hit?.type==='grid'?{blankTap:true}:{};
 }
 const {id,origin,preview}=gesture;
 if(!gesture.drag)return moved(gesture,to)?{}:{selected:id};
 if(origin&&inside(to,tray))return {selected:id,action:{type:'return',id}};
 if(!inside(to,paper)||!preview)return {selected:id,reason:'outside-paper'};
 if(!preview.valid||!fits(id,{x:preview.x,y:preview.y,r:preview.r}))return {selected:id,reason:'overlap'};
 if(origin?.x===preview.x&&origin?.y===preview.y)return {selected:id};
 return {selected:id,action:{type:'place',id,x:preview.x,y:preview.y}};
}
