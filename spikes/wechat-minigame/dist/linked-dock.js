// Generated from demo/linked-dock.js by build.mjs. Do not edit.
const {roundedRectPath}=require('./canvas-path.js');
// Browser linked-cabin skin: teal boarding deck, warm enamel controls.
// All decoration is drawn around the same layout used for pointer input.
const {buttonMaterial}=require('./linked-materials.js');
const {rotation}=require('./linked-clutch.js');
function gradient(c,y,h,top,bottom){
 const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,top);g.addColorStop(1,bottom);return g;
}
function deckLettering(c,b,s,count,total){
 c.save();c.translate(b.x,b.y);c.scale(1/s,1/s);
 const w=b.w*s,face='"Yuanti SC","Hiragino Maru Gothic ProN","Arial Rounded MT Bold","Microsoft YaHei",sans-serif';
 // Letter directly on the material's two recessed enamel nameplates.
 // Centre the visible glyphs, including numerals, rather than a shared baseline.
 const baseline=(label,size)=>{const m=c.measureText(label);return 20+((m?.actualBoundingBoxAscent??size*.8)-(m?.actualBoundingBoxDescent??size*.2))/2;};
 c.font=`bold 13px ${face}`;c.textAlign='left';c.textBaseline='alphabetic';c.lineJoin='round';
 const nameY=baseline('待命区',13);
 for(const [i,char]of [...'待命区'].entries()){
  const x=43+i*16;c.lineWidth=2;c.strokeStyle='#0a3d48';c.strokeText(char,x,nameY);
  c.fillStyle=gradient(c,14,12,'#fff9df','#e6d3a1');c.fillText(char,x,nameY);
 }
 c.font=`bold 11px ${face}`;c.fillStyle='#d1e4d5';c.fillText('已登船',w-115,baseline('已登船',11));
 c.font='bold 13px "Arial Rounded MT Bold",ui-rounded,system-ui,sans-serif';c.textAlign='center';c.fillStyle='#fff0c8';const capacity=`${count} / ${total}`;c.fillText(capacity,w-57,baseline(capacity,13));
 c.restore();
}
function nearbyRotation(ui,s){
 const p=ui.geometry.pieces.find(p=>p.id===ui.selected);
 if(ui.mode!=='play'||ui.drag||ui.returning||ui.cabinMotion||!p||p.locked||p.heavy||p.placed)return null;
 const cx=p.slot.x+p.slot.w/2,cy=ui.geometry.ui.toolsY-28/s;
 const button={id:'rotate-nearby',label:`旋转伙伴 ${p.id}`,x:cx-22/s,y:cy-22/s,w:44/s,h:44/s,action:'rotate',kind:'hit-only',cx,cy};
 // Centring the crew takes priority. Use the permanent bottom rotate key when
 // this additional target would overlap a body or its selection outline.
 if(ui.geometry.pieces.some(q=>!q.locked&&!q.placed&&button.x<q.view.x+q.view.w+4/s&&button.x+button.w>q.view.x-4/s&&button.y<q.view.y+q.view.h+4/s&&button.y+button.h>q.view.y-4/s))return null;
 return button;
}
function paintDock({rect,text,creature,buttons,context:c},ui,v){
 const b=ui.geometry.trayBounds,inner=ui.geometry.trayInterior,s=v.scale;
 c.save();c.lineWidth=1/s;
 deckLettering(c,b,s,Object.keys(ui.a.placements).length,ui.level.pieces.length);
 c.save();c.beginPath();roundedRectPath(c,inner.x,inner.y,inner.w,inner.h,10/s);c.clip();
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
    const pad=slot.highlightPad;
    rect(slot.x-pad,slot.y-pad,slot.w+2*pad,slot.h+2*pad,'#bff8e914',7/s,'#c9e4b8');
   }
   if(ui.drag?.id!==p.id&&ui.returning?.id!==p.id)creature(p,p.tray.x,p.tray.y,p.tray.u,p.r,{selected:ui.selected===p.id});
   if(p.heavy){
    rect(slot.x+slot.w-15/s,slot.y,16/s,16/s,'#5a4b32',4/s,'#dfc58c');
    text('重',slot.x+slot.w-7/s,slot.y+12/s,10/s,'#fff1c7',750,'center');
   }
  }
  if(ui.mode==='play')buttons.push({id:'piece-'+p.id,label:`选择伙伴 ${p.id}`,x:p.view.x,y:p.view.y,w:p.view.w,h:p.view.h,action:'select:'+p.id,piece:true});
 }
 c.restore();
 const turn=nearbyRotation(ui,s);
 if(turn){
  buttons.push(turn);
  rect(turn.cx-15/s,turn.cy-13/s,30/s,26/s,'#123e49',9/s,'#c6e6d2');
  rotation(c,turn.cx,turn.cy,s,1,'#fff0c5');
  c.fillStyle='#c6e6d2';c.beginPath();c.moveTo(turn.cx-3/s,turn.cy-16/s);c.lineTo(turn.cx+3/s,turn.cy-16/s);c.lineTo(turn.cx,turn.cy-19/s);c.closePath();c.fill();
 }
 c.restore();
}
function paintTools({add,rect,text,context:c},ui,v){
 const s=v?.scale??44/ui.geometry.ui.buttonH,{toolsY:y,buttonH:h}=ui.geometry.ui;
 const frozen=ui.mode==='launch',heavy=ui.level.pieces.find(p=>p.id===ui.selected)?.heavy;
 // The machine background already joins this ledge to the waiting tray.
 for(const [i,id]of ['undo','rotate','hint'].entries()){
  const x=36+i*108,w=102,label=['撤销','旋转','提示'][i],disabled=frozen||(i===0?!ui.a.history.length:i===1?!!ui.cabinMotion||!ui.selected||!!heavy:false);
  add({id,label,x,y,w,h,kind:'hit-only',disabled,action:id});
  c.save();c.lineWidth=1/s;
  const pressed=ui.pressedControl===id&&!disabled,yy=y+(pressed?3:1)/s,faceH=h-2/s;
  if(!buttonMaterial(c,x,yy,w,faceH)){
  rect(x,yy+2/s,w,faceH-2/s,'#173f48',10/s);
  rect(x,yy,w,faceH-3/s,gradient(c,yy,faceH,'#fafbf5','#d9dcd5'),10/s,'#a4b1ab');
  rect(x+2/s,yy+2/s,w-4/s,faceH-7/s,'#00000000',8/s,'#ffffffaa');
  }
  const color=disabled?'#899594':'#164852',cx=x+w*.25,cy=yy+faceH/2-1/s;
  if(id==='hint'){
   c.save();c.translate(cx,cy);c.fillStyle=disabled?color:'#41847e';c.strokeStyle=disabled?color:'#28575c';c.lineWidth=1/s;c.beginPath();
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

module.exports={nearbyRotation,paintDock,paintTools};
