// Generated from demo/seat-ui.js by build.mjs. Do not edit.
const {occupied,seatGoalsSatisfied,validSeatGoals}=require('./core.js');

// Seat symbols live in board coordinates; cabin rotation only moves fabric.
function seatGoalView(ui){
 const level=ui.level;
 if(!level?.seatGoals?.length||!validSeatGoals(level))return null;
 const goal=level.seatGoals[0],placements={...ui.a.placements};
 if(ui.drag)delete placements[ui.drag.id];
 if(ui.returning)delete placements[ui.returning.id];
 const occupiedBy=level.pieces.find(p=>placements[p.id]&&occupied(p,placements[p.id]).some(([x,y])=>x===goal.cell[0]&&y===goal.cell[1]))?.id??null;
 return {...goal,occupiedBy,selected:ui.selected===goal.pieceId||!!ui.cabinMotion,satisfied:!ui.cabinMotion&&seatGoalsSatisfied(level,placements)};
}

function envelope(ctx,x,y,w,h){
 ctx.beginPath();ctx.rect(x,y,w,h);ctx.moveTo(x,y);ctx.lineTo(x+w/2,y+h*.53);ctx.lineTo(x+w,y);ctx.moveTo(x,y+h);ctx.lineTo(x+w*.32,y+h*.48);ctx.moveTo(x+w,y+h);ctx.lineTo(x+w*.68,y+h*.48);ctx.stroke();
}
function check(ctx,x,y,size){ctx.beginPath();ctx.moveTo(x-size*.4,y);ctx.lineTo(x-size*.1,y+size*.3);ctx.lineTo(x+size*.45,y-size*.35);ctx.stroke();}

function paintSeatStamp(ctx,b,seat){
 if(!seat||seat.occupiedBy)return;
 const u=b.u,x=b.x+(seat.cell[0]+.5)*u,y=b.y+(seat.cell[1]+.5)*u;
 ctx.save();ctx.strokeStyle='#edd4a5';ctx.lineWidth=Math.max(1.4,u*.032);ctx.lineJoin='round';ctx.globalAlpha*=.85;
 envelope(ctx,x-u*.25,y-u*.17,u*.5,u*.34);
 // The small irregular outer frame reads as a rubber stamp on the berth.
 ctx.setLineDash([u*.07,u*.035]);ctx.strokeRect(x-u*.32,y-u*.25,u*.64,u*.5);ctx.restore();
}

function paintSeatCorners(ctx,b,seat){
 if(!seat||!seat.satisfied&&!seat.selected&&!seat.occupiedBy)return;
 const u=b.u,x=b.x+seat.cell[0]*u,y=b.y+seat.cell[1]*u,pad=u*.06,len=u*.21;
 const emphasized=seat.satisfied||seat.selected;
 ctx.save();ctx.globalAlpha*=emphasized?1:.65;ctx.strokeStyle=emphasized?'#f7dfae':'#795c3c';ctx.lineWidth=Math.max(emphasized?2:1.3,u*(emphasized?.045:.025));ctx.lineCap='round';
 for(const [dx,dy,sx,sy]of [[pad,pad,1,1],[u-pad,pad,-1,1],[pad,u-pad,1,-1],[u-pad,u-pad,-1,-1]]){
  ctx.beginPath();ctx.moveTo(x+dx+sx*len,y+dy);ctx.lineTo(x+dx,y+dy);ctx.lineTo(x+dx,y+dy+sy*len);ctx.stroke();
 }
 if(seat.satisfied){ctx.fillStyle='#f2dfb9';ctx.beginPath();ctx.arc(x+u*.82,y+u*.18,u*.12,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#665237';ctx.lineWidth=Math.max(1,u*.028);check(ctx,x+u*.82,y+u*.18,u*.16);}
 ctx.restore();
}

function seatTagAnchor(cells){
 // Top outside corner stays away from the face, including concave shapes.
 const [x,y]=cells.reduce((a,b)=>b[1]<a[1]||b[1]===a[1]&&b[0]>a[0]?b:a);
 return {x:x+.8,y:y+.14};
}
function seatTagGeometry(cells,u,scale=1){
 const anchor=seatTagAnchor(cells),w=Math.max(u*.34,14/scale),h=Math.max(u*.25,10/scale);
 // Keep the bottom above the face's visible upper edge. The extra size
 // grows out from the top corner instead of down into eyes and cheeks.
 return {x:(Math.floor(anchor.x)+1)*u-w*.78,y:(Math.floor(anchor.y)+.25)*u-h,w,h};
}
function paintSeatTag(ctx,cells,u,satisfied=false,scale=1){
 const {x,y,w,h}=seatTagGeometry(cells,u,scale);
 ctx.save();ctx.fillStyle='#f5e3bc';ctx.strokeStyle='#8a6443';ctx.lineWidth=Math.max(.7,u*.017);ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(x-1,y-1);ctx.lineTo(x+w+1,y);ctx.lineTo(x+w,y+h+1);ctx.lineTo(x,y+h);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.setLineDash([u*.025,u*.025]);ctx.strokeRect(x+u*.025,y+u*.025,w-u*.05,h-u*.05);ctx.setLineDash([]);
 envelope(ctx,x+w*.17,y+h*.22,w*.66,h*.56);
 if(satisfied){ctx.fillStyle='#f5e3bc';ctx.beginPath();ctx.arc(x+w,y+h,u*.085,0,Math.PI*2);ctx.fill();check(ctx,x+w,y+h,u*.12);}
 ctx.restore();
}

module.exports={seatGoalView,paintSeatStamp,paintSeatCorners,seatTagAnchor,seatTagGeometry,paintSeatTag};
