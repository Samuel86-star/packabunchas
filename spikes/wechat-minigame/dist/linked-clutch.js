// Generated from demo/linked-clutch.js by build.mjs. Do not edit.
const {roundedRectPath}=require('./canvas-path.js');
const {cabinsFor,cabinTurnStatus}=require('./core.js');

// Persistent mechanical state is UI, independent of optional celebration effects.
function clutchStates(ui){
 if(!ui.level.clutch)return [];
 const impact=ui.resonance?.impact,previous=ui.a.history[ui.a.history.length-1]?.heldCabin;
 const t=ui.reduced||ui.save?.feedback===false?1:Math.max(0,Math.min(1,(ui.time-(ui.resonance?.at??0))/260));
 return cabinsFor(ui.level).map((_,i)=>{
  const held=ui.a.heldCabin===i,group=ui.cabinMotion?.groups.find(g=>g.index===i);
  const changed=impact?.type==='hold'&&(previous===i)!==held;
  return {held,turns:group?.turns??0,coupled:ui.a.heldCabin===null,
   blocked:!held&&!group&&!(ui.cabinStatuses?.[i]??cabinTurnStatus(ui.level,ui.a,i)).allowed,
   latch:changed?(held?1-t:t):held?0:1,changing:changed&&t<1};
 });
}
function lock(c,x,y,s,color,open=false){
 c.save();c.translate(x,y);c.scale(1/s,1/s);c.strokeStyle=color;c.fillStyle=open?'#173c47':'#ffe4a0';c.lineWidth=2;c.lineCap='round';
 c.beginPath();roundedRectPath(c,-6,0,12,9,2);c.fill();c.stroke();
 c.beginPath();c.moveTo(-4,-1);c.lineTo(-4,-4);c.bezierCurveTo(-4,-10,4,-10,4,-4);if(!open)c.lineTo(4,-1);c.stroke();
 c.beginPath();c.moveTo(0,3);c.lineTo(0,5);c.stroke();c.restore();
}
function rotation(c,x,y,s,turns,color){
 c.save();c.translate(x,y);c.scale(.9/s,.9/s);c.strokeStyle=color;c.lineWidth=2.4;c.lineCap='round';c.lineJoin='round';
 // One square-and-turn symbol is shared by the control and its instruction.
 // Mirror the arrow while the gear train carries this cabin counterclockwise.
 if(turns===3)c.scale(-1,1);
 c.beginPath();c.rect(-7,-1,7,7);c.moveTo(-2,-8);c.arc(-2,1,9,-Math.PI/2,0);c.moveTo(3,-3);c.lineTo(7,1);c.lineTo(10,-3);c.stroke();c.restore();
}
// The disc centre is the cabin corner. Extra hit space goes above/outward;
// the browser forwards a drag on a partner underneath the lower half.
function cabinControlGeometry(level,b,s,index){
 const cb=cabinsFor(level)[index],cx=b.x+(cb.x+cb.size/2)*b.u,h=44/s,cornerX=b.x+(cb.x+(index?cb.size:0))*b.u;
 const turnX=cornerX-h/2+(level.clutch?(index?8:-8)/s:0),holdW=52/s,holdX=level.clutch?cx+(index?-41:-11)/s:null;
 const turnCenterY=b.y+cb.y*b.u,turnY=turnCenterY-h,turnH=h+14/s,holdY=b.y-h;
 return {x:Math.min(turnX,holdX??turnX),y:turnY,w:Math.max(turnX+h,(holdX??turnX)+(level.clutch?holdW:h))-Math.min(turnX,holdX??turnX),h,cx,turnX,turnY,turnH,turnCenterY,holdX,holdY,holdW,cornerX};
}
function cabinBadge(){return true;}
function controlIcon(c,ui,index,kind,x,y,s){
 const state=clutchStates(ui)[index],held=ui.a.heldCabin===index,color=index?'#a4eaff':'#ffe4a0';
 if(kind==='hold')lock(c,x,y-3/s,s,held?'#173c47':color,!held);
 else if(state?.blocked){
  c.save();c.strokeStyle='#ffc79b';c.lineWidth=2/s;c.beginPath();c.arc(x,y,9/s,0,Math.PI*2);c.moveTo(x-6/s,y+6/s);c.lineTo(x+6/s,y-6/s);c.stroke();c.restore();
 }else{
  const turns=ui.cabinMotion?.groups.find(g=>g.index===index)?.turns??1;
  rotation(c,x,y,s,turns,held?'#5c7d86':color);
 }
}
function clutchBrackets(c,ui,b){
 if(ui.mode!=='play'||!ui.level.clutch)return;
 const s=ui.geometry.ui.scale??44/ui.geometry.ui.buttonH;
 for(const [i,state]of clutchStates(ui).entries()){
  if(!state.held&&!state.changing)continue;
  const cb=cabinsFor(ui.level)[i],size=cb.size*b.u,x=b.x+cb.x*b.u,y=b.y+cb.y*b.u,spread=state.latch*5/s,len=10/s;
  c.save();c.strokeStyle=i?'#a4eaff':'#ffe4a0';c.lineWidth=4/s;c.globalAlpha*=1-state.latch;
  for(const [dx,dy,sx,sy]of [[0,0,1,1],[size,0,-1,1],[0,size,1,-1],[size,size,-1,-1]]){
   const xx=x+dx-sx*spread,yy=y+dy-sy*spread;
   c.beginPath();c.moveTo(xx+sx*len,yy);c.lineTo(xx,yy);c.lineTo(xx,yy+sy*len);c.stroke();
  }c.restore();
 }
}

module.exports={clutchStates,rotation,cabinControlGeometry,cabinBadge,controlIcon,clutchBrackets};
