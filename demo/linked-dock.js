// Browser linked-cabin skin: teal boarding deck, warm enamel controls.
// All decoration is drawn around the same layout used for pointer input.
import {deckMaterial,buttonMaterial} from './linked-materials.js';
function gradient(c,y,h,top,bottom){
 const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,top);g.addColorStop(1,bottom);return g;
}
export function paintDock({rect,text,creature,buttons,context:c},ui,v){
 const b=ui.geometry.trayBounds,s=v.scale;
 c.save();c.lineWidth=1/s;
 if(!deckMaterial(c,b,s)){
 rect(b.x,b.y+5/s,b.w,b.h,'#082f3ce0',20/s);
 rect(b.x,b.y+3/s,b.w,b.h-3/s,gradient(c,b.y,b.h,'#fff0d1','#8b9c95'),18/s,'#b4d3c5');
 rect(b.x+3/s,b.y,b.w-6/s,b.h-5/s,gradient(c,b.y,b.h,'#429d9e','#125e6d'),17/s,'#8de0d6');
 rect(b.x+7/s,b.y+4/s,b.w-14/s,b.h-13/s,'#1e7d83',14/s,'#5cbab0');
 rect(b.x+11/s,b.y+29/s,b.w-22/s,b.h-41/s,gradient(c,b.y,b.h,'#246e78','#145160'),10/s,'#103f4d');
 // Small lamps and metal fasteners echo the concept deck, leaving the crew quiet.
 for(const x of [b.x+16/s,b.x+b.w-46/s]){
  rect(x,b.y-1/s,30/s,5/s,'#775d37',2/s);
  rect(x+2/s,b.y,26/s,2/s,'#ffe8a7',1/s);
 }
 for(const x of [b.x+7/s,b.x+b.w-7/s])for(const y of [b.y+20/s,b.y+b.h-19/s]){
  c.fillStyle='#133d4a';c.beginPath();c.arc(x,y,2/s,0,Math.PI*2);c.fill();
  c.fillStyle='#9ccac1';c.beginPath();c.arc(x-.4/s,y-.5/s,.8/s,0,Math.PI*2);c.fill();
 }
 }
 text('待命区',b.x+28/s,b.y+28/s,11/s,'#fff1d3',750);
 text(`已登船 ${Object.keys(ui.a.placements).length} / ${ui.level.pieces.length}`,b.x+b.w-28/s,b.y+28/s,11/s,'#e7fff2',650,'right');
 c.save();c.beginPath();c.roundRect(b.x+10/s,b.y+28/s,b.w-20/s,b.h-39/s,10/s);c.clip();
 for(const p of ui.geometry.pieces.filter(p=>!p.locked)){
  const slot=p.slot;
  if(p.placed){
   creature(p,p.tray.x,p.tray.y,p.tray.u,p.r,{alpha:.10});
   // Stamp is centred in the reserved slot, independent of the partner's shape.
   const width=Math.min(59/s,slot.w),height=27/s,x=slot.x+slot.w/2,y=slot.y+slot.h/2;
   c.save();c.translate(x,y);c.rotate(-.08);c.lineWidth=1.4/s;
   rect(-width/2,-height/2,width,height,'#164c58e8',4/s,'#bbe2c8');
   rect(-width/2+3/s,-height/2+3/s,width-6/s,height-6/s,'#00000000',2/s,'#86baa7');
   text('已登船',0,4/s,11/s,'#e2ffe9',800,'center',width-8/s);c.restore();
  }else{
   if(ui.selected===p.id||ui.guide?.piece===p.id){
    rect(slot.x-4/s,slot.y-4/s,slot.w+8/s,slot.h+8/s,'#bff8e914',7/s,'#c9e4b8');
   }
   if(ui.drag?.id!==p.id&&ui.returning?.id!==p.id)creature(p,p.tray.x,p.tray.y,p.tray.u,p.r,{selected:ui.selected===p.id});
   if(p.heavy){
    rect(slot.x+slot.w-15/s,slot.y,16/s,16/s,'#5a4b32',4/s,'#dfc58c');
    text('重',slot.x+slot.w-7/s,slot.y+12/s,10/s,'#fff1c7',750,'center');
   }
  }
  if(ui.mode==='play')buttons.push({id:'piece-'+p.id,label:`选择伙伴 ${p.id}`,x:p.view.x,y:p.view.y,w:p.view.w,h:p.view.h,action:'select:'+p.id,piece:true});
 }
 c.restore();c.restore();
}
export function paintTools({add,rect,text,context:c,icon},ui,v){
 const s=v?.scale??44/ui.geometry.ui.buttonH,{toolsY:y,buttonH:h}=ui.geometry.ui;
 const frozen=ui.mode==='launch'||!!ui.cabinMotion,heavy=ui.level.pieces.find(p=>p.id===ui.selected)?.heavy;
 for(const [i,id]of ['undo','rotate','hint'].entries()){
  const x=18+i*122,w=110,label=['撤销','旋转','提示'][i],disabled=frozen||(i===0?!ui.a.history.length:i===1?!ui.selected||!!heavy:false);
  add({id,label,x,y,w,h,kind:'hit-only',disabled,action:id});
  c.save();c.lineWidth=1/s;
  const pressed=ui.pressedControl===id&&!disabled,yy=y+(pressed?2/s:0),main=i===1;
  if(!buttonMaterial(c,main?'gold':'cream',x,yy,w,h,disabled)){
  rect(x,y+4/s,w,h,disabled?'#173f4b':main?'#8b622e':'#516e70',h/2);
  rect(x,yy,w,h,gradient(c,yy,h,disabled?'#56808a':main?'#fff1ad':'#fff9e9',disabled?'#365765':main?'#edb44e':'#dfd8bd'),h/2,disabled?'#719e9f':main?'#ffe0a0':'#c5dfd3');
  rect(x+3/s,yy+3/s,w-6/s,h-7/s,'#00000000',(h-7/s)/2,disabled?'#8aaba955':'#ffffffa0');
  c.strokeStyle=disabled?'#b8d8ce44':'#fffdf0';c.lineWidth=1.5/s;c.lineCap='round';
  c.beginPath();c.moveTo(x+18/s,yy+6/s);c.lineTo(x+w-18/s,yy+6/s);c.stroke();
  }
  const color=disabled?'#ccdfdc':'#174650',cx=x+w*.25,cy=yy+h/2;
  if(id==='hint'){
   c.save();c.translate(cx,cy);c.fillStyle=disabled?color:'#f2ba49';c.strokeStyle=disabled?color:'#a77e2b';c.lineWidth=1/s;c.beginPath();
   for(let j=0;j<10;j++){const a=-Math.PI/2+j*Math.PI/5,r=(j%2?4.8:11)/s;const xx=Math.cos(a)*r,zz=Math.sin(a)*r;if(j)c.lineTo(xx,zz);else c.moveTo(xx,zz);}c.closePath();c.shadowColor='#81541e80';c.shadowOffsetY=1/s;c.fill();c.shadowOffsetY=0;c.stroke();c.restore();
  }else{
   c.save();c.translate(cx,cy);c.scale(id==='undo'?-1:1,1);c.lineCap='round';c.lineJoin='round';
   // Familiar curved arrows; a pale upper edge gives the inlaid icon depth.
   for(const [offset,ink]of [[-1/s,disabled?'#ffffff33':'#fff9df'],[0,color]]){
    c.strokeStyle=ink;c.lineWidth=3.1/s;c.beginPath();c.arc(0,offset,8/s,.45*Math.PI,1.9*Math.PI);c.stroke();
    c.beginPath();c.moveTo(3/s,-6/s+offset);c.lineTo(8/s,-2/s+offset);c.lineTo(10/s,-8/s+offset);c.stroke();
   }c.restore();
  }
  text(label,x+w*.64,cy+5/s,15/s,color,750,'center',w*.5);
  c.restore();
 }
}
