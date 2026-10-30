// Generated from demo/resource-loading.js by build.mjs. Do not edit.
const {JOURNAL_ART_ASSETS}=require('./journal-art.js');
const {roundedRectPath}=require('./canvas-path.js');

// Bootstrap art is in the main package, independent of every UI subpackage.
// Progress counts completed required resources; it is never a pretend timer.
const REQUIRED=[...JOURNAL_ART_ASSETS.map(a=>a.id),'journal-font'];
function resourceState(status){
 const required=[...REQUIRED,...Object.keys(status).filter(id=>!REQUIRED.includes(id))];
 const ready=required.filter(id=>status[id]==='ready').length;
 const failed=required.filter(id=>status[id]==='failed');
 return {phase:failed.length?'failed':ready===required.length?'ready':'loading',ready,total:required.length,progress:ready/required.length,failed};
}
function paintResourceLoading(ctx,canvas,viewport,art,state,font){
 const {width,height,pixelRatio}=viewport;
 ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);ctx.clearRect(0,0,width,height);
 ctx.fillStyle='#173d43';ctx.fillRect(0,0,width,height);
 const plate=art['loading-plate'];
 const safeW=width-viewport.insetLeft-viewport.insetRight;
 const safeH=height-viewport.insetTop-viewport.insetBottom;
 // Keep the ship and borders undistorted. Extend only the background at the edges.
 const k=Math.min(safeW/941,safeH/1480),w=941*k,h=1672*k;
 const x=viewport.insetLeft+(safeW-w)/2,y=(height-h)/2;
 if(plate){
  // Extend only quiet sky/paper strips, with matching seam coordinates.
  const iw=plate.width,ih=plate.height,sy=ih/1672,top=y+180*k,bottom=y+1520*k;
  ctx.drawImage(plate,0,0,iw,180*sy,0,0,width,Math.max(1,top));
  ctx.drawImage(plate,0,180*sy,iw,1340*sy,x,top,w,1340*k);
  ctx.drawImage(plate,0,1520*sy,iw,152*sy,0,bottom,width,Math.max(1,height-bottom));
 }
 function label(value,py,size,color='#65482d'){
  ctx.font=`normal ${Math.max(13,size*k)}px ${font}`;ctx.fillStyle=color;ctx.textAlign='center';
  const m=ctx.measureText(value);ctx.textBaseline='alphabetic';
  const shift=Number.isFinite(m.actualBoundingBoxAscent)?(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2:Math.max(13,size*k)*.35;
  ctx.fillText(value,width/2,y+py*k+shift,w*.73);
 }
 function box(b,fill,stroke){ctx.beginPath();roundedRectPath(ctx,b.x,b.y,b.w,b.h,b.h/2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
 label('星际拼客',345,68);
 if(!plate){
  // Even a corrupt bootstrap image must leave a legible, usable retry surface.
  box({x:x+150*k,y:y+240*k,w:641*k,h:190*k},'#ead8b4','#b79661');
  ctx.beginPath();roundedRectPath(ctx,x+80*k,y+530*k,781*k,960*k,20*k);ctx.fillStyle='#ecdcb9';ctx.fill();ctx.strokeStyle='#9c7347';ctx.stroke();
  label('星际拼客',345,68);
 }
 const failed=state.phase==='failed';
 label(failed?'画面暂未加载成功':'正在准备旅途',1110,48);
 label(failed?'点选下方按钮':'正在装好旅途画面…',1200,32,'#806747');
 if(failed)label('重新加载旅途画面',1250,32,'#806747');
 const buttons=[];
 if(failed){
  const b={x:width/2-240*k,y:y+1285*k,w:480*k,h:Math.max(44,110*k)};
  if(art['loading-button'])ctx.drawImage(art['loading-button'],b.x,b.y,b.w,b.h);
  else {box(b,'#795036','#ccac70');ctx.save();ctx.setLineDash([3,3]);box({x:b.x+6,y:b.y+6,w:b.w-12,h:b.h-12},'#795036','#dfc594');ctx.restore();}
  label('重新加载',(b.y+b.h/2-y)/k,40,'#ffebc9');
  buttons.push({id:'retry-art',label:'重新加载',action:'retry-art',x:(b.x-viewport.offsetX)/viewport.scale,y:(b.y-viewport.offsetY)/viewport.scale,w:b.w/viewport.scale,h:b.h/viewport.scale});
  label('重试不会清空进度',1435,28,'#806747');
 }else{
  const b={x:width/2-270*k,y:y+1285*k,w:540*k,h:17*k};
  box(b,'#cbb991','#aa9062');
  if(state.progress>0){ctx.save();ctx.beginPath();roundedRectPath(ctx,b.x,b.y,b.w,b.h,b.h/2);ctx.clip();box({...b,w:Math.max(b.h,b.w*state.progress)},'#7d9276');ctx.restore();}
  label(`已准备 ${state.ready} / ${state.total}`,1370,28,'#806747');
  label('请稍候',1435,30,'#806747');
 }
 ctx.setTransform(1,0,0,1,0,0);return buttons;
}

module.exports={resourceState,paintResourceLoading};
