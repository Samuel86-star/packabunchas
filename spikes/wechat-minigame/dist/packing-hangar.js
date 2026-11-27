// Generated from demo/packing-hangar.js by build.mjs. Do not edit.
const {roundedRectPath}=require('./canvas-path.js');

const PACKING_HANGAR_ASSETS=Object.freeze([
 {id:'pk-hangar-scene',file:'hangar-scene.jpg'},
 {id:'pk-hangar-hull',file:'hangar-hull.png'}
]);

const compact={width:320,height:568,goal:[11,64,298,44],ship:[5,112,310,216],
 board:[60,151,50],note:[12,332,296,56],feedback:[26,332,268,24],
 pocket:[11,399,298,100],row:[19,508,282,44],unit:26,gap:16};
const tall={width:390,height:844,goal:[14,72,362,67],ship:[4,141,382,317],
 board:[71,228,62],note:[26,471,338,56],feedback:[38,471,314,26],
 pocket:[14,582,362,172],row:[26,776,338,52],unit:39,gap:12};

function packingHangarLayout({width,height,safeTop,safeBottom,navCenterY,capsuleReserved}){
 const small=height/width<2, reference=small?compact:tall;
 const scale=Math.min(width/reference.width,(height-Math.max(0,safeBottom-16))/reference.height);
 const center=(width-reference.width*scale)/2;
 const place=([x,y,w,h])=>({x:center+x*scale,y:y*scale,w:w*scale,h:h*scale});
 const goal=place(reference.goal),ship=place(reference.ship),note=place(reference.note),feedback=place(reference.feedback);
 const nav={x:goal.x,y:safeTop,w:96,h:44,centerY:navCenterY};
 goal.y=Math.max(goal.y,navCenterY+23);
 const shift=Math.max(0,goal.y+goal.h+(small?4:2)*scale-ship.y);
 ship.y+=shift;note.y+=shift;feedback.y+=shift;
 note.h=Math.max(56,note.h);
 const [x,y,cell]=reference.board,unit=cell*scale;
 const board={x:center+x*scale,y:y*scale+shift,w:4*unit,h:3*unit,cell:unit};
 const toolRow=place(reference.row);
 toolRow.h=Math.max(44,toolRow.h);
 toolRow.y=height-safeBottom-toolRow.h;
 const tools={x:toolRow.x-8*scale,y:toolRow.y-4,w:toolRow.w+16*scale,h:toolRow.h+8};
 const pocket=place(reference.pocket);
 pocket.y=toolRow.y-(reference.row[1]-reference.pocket[1])*scale;
 // Nonstandard safe areas may use the otherwise empty space above the tray.
 const minimumTop=note.y+note.h+8+3*scale;
 if(pocket.y<minimumTop){
  const increase=Math.min(minimumTop-pocket.y,Math.max(0,pocket.h-70));
  pocket.y+=increase;pocket.h-=increase;
 }
 const primary={x:note.x+12,y:note.y+6,w:note.w-24,h:44};
 return {small,hangar:true,nav,goal,ship,note,feedback,pocket,tools,toolRow,primary,board,scale,reference,
  capsuleReserved:capsuleReserved??{x:width-112,y:navCenterY-16,w:100,h:32}};
}

function hangarPocketGeometry(layout){
 const {pocket,reference,scale,small}=layout;
 const top=pocket.y+(small?18:25)*scale,bottom=pocket.y+pocket.h-7*scale;
 const pocketUnit=Math.min(reference.unit*scale,(bottom-top+3*scale)/3);
 const gap=reference.gap*scale;
 const slotArea={x:pocket.x+pocket.w/2-4*pocketUnit-gap,y:top,w:8*pocketUnit+2*gap,h:bottom-top};
 let x=slotArea.x;
 const slotRects=[3,3,2].map(extent=>{
  const rect={x,y:top,w:extent*pocketUnit,h:slotArea.h};
  x+=rect.w+gap;return rect;
 });
 return {pages:1,page:1,slotArea,slotW:slotArea.w/3,slotRects,pocketUnit};
}

function paintHangarHull(ctx,image,ship,board){
 if(!image)return;
 const upper=image.height*377/1176,lower=image.height*974/1176;
 const source=[0,upper,lower,image.height];
 const target=[ship.y,board.y,board.y+board.h,ship.y+ship.h];
 for(let i=0;i<3;i++){
  ctx.drawImage(image,0,source[i],image.width,source[i+1]-source[i],ship.x,target[i],ship.w,target[i+1]-target[i]);
 }
}

function paintHangarShadow(ctx,x,y,rx,ry,color){
 ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
 const shade=ctx.createRadialGradient(0,0,0,0,0,1);
 shade.addColorStop(0,color);shade.addColorStop(1,'#21192700');
 ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fillStyle=shade;ctx.fill();ctx.restore();
}

function paintHangarPanel(ctx,rect,leather,texture,radius=10){
 const {x,y,w,h}=rect;
 const shade=ctx.createLinearGradient(x,y,x+w,y+h*.83);
 const colors=leather?['#454849','#54453b','#574438']:['#d9cdb5','#e1d2b8','#e7d2ad'];
 colors.forEach((color,index)=>shade.addColorStop(index/2,color));
 ctx.save();
 ctx.beginPath();roundedRectPath(ctx,x,y,w,h,radius);ctx.fillStyle=shade;ctx.fill();
 if(texture){
  ctx.save();ctx.clip();
  ctx.globalCompositeOperation=leather?'soft-light':'multiply';ctx.globalAlpha=leather?.52:.17;
  const sample=leather?[55,38,400,80]:[45,29,505,66];
  ctx.drawImage(texture,...sample,x,y,w,h);ctx.restore();
 }
 ctx.beginPath();roundedRectPath(ctx,x+.5,y+.5,w-1,h-1,radius);
 ctx.strokeStyle=leather?'#8f7658':'#c9af88';ctx.lineWidth=.75;ctx.stroke();
 ctx.restore();
}

module.exports={PACKING_HANGAR_ASSETS,packingHangarLayout,hangarPocketGeometry,paintHangarHull,paintHangarShadow,paintHangarPanel};
