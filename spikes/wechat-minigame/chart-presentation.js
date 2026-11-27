const {createStarChartLayout,rectContains}=require('./chart-layout.js');
const {drawPiece,tracePiece}=require('./chart-pieces.js');
const {STAR_CHART_ART,STAR_CHART_FINISH_MARKS}=require('./chart-art.js');

const INK='#543821',MUTED='#806343',CREAM='#fff0cf',COPPER='#a37239',TEAL='#376f69';
const clone=value=>JSON.parse(JSON.stringify(value));
function rounded(c,r,radius=7){const x=r.x,y=r.y,w=r.w,h=r.h,k=Math.max(0,Math.min(radius,w/2,h/2));c.beginPath();c.moveTo(x+k,y);c.arcTo(x+w,y,x+w,y+h,k);c.arcTo(x+w,y+h,x,y+h,k);c.arcTo(x,y+h,x,y,k);c.arcTo(x,y,x+w,y,k);c.closePath();}
function imageSize(image){return {width:image?.naturalWidth??image?.width??1,height:image?.naturalHeight??image?.height??1};}
function cover(c,image,r,focusX=.5,focusY=.5){if(!image)return;const {width,height}=imageSize(image),scale=Math.max(r.w/width,r.h/height),w=width*scale,h=height*scale;c.drawImage(image,r.x+(r.w-w)*focusX,r.y+(r.h-h)*focusY,w,h);}
function contain(c,image,r){if(!image)return null;const {width,height}=imageSize(image),scale=Math.min(r.w/width,r.h/height),w=width*scale,h=height*scale,target={x:r.x+(r.w-w)/2,y:r.y+(r.h-h)/2,w,h};c.drawImage(image,target.x,target.y,w,h);return target;}
function nine(c,id,r,assets,sliceScale=null){const image=assets.get(id),spec=STAR_CHART_ART[id];if(!image||!spec?.sliceLTRB)return false;const [l,t,right,bottom]=spec.sliceLTRB,sw=spec.width,sh=spec.height,k=Math.min(sliceScale??spec.sliceScale??1,r.w/(l+right+1),r.h/(t+bottom+1)),xs=[0,l,sw-right,sw],ys=[0,t,sh-bottom,sh],dx=[r.x,r.x+l*k,r.x+r.w-right*k,r.x+r.w],dy=[r.y,r.y+t*k,r.y+r.h-bottom*k,r.y+r.h];for(let row=0;row<3;row++)for(let col=0;col<3;col++)c.drawImage(image,xs[col],ys[row],xs[col+1]-xs[col],ys[row+1]-ys[row],dx[col],dy[row],dx[col+1]-dx[col]+.05,dy[row+1]-dy[row]+.05);return true;}
function paper(c,r,assets,sliceScale=null){if(!nine(c,'warm-paper-panel',r,assets,sliceScale)){c.save();c.shadowColor='#38231744';c.shadowBlur=5;c.shadowOffsetY=2;rounded(c,r,7);c.fillStyle='#efdbb5';c.fill();c.restore();}}
function icon(c,name,r,color=CREAM){c.save();c.strokeStyle=color;c.lineWidth=1.7;c.lineCap='round';c.lineJoin='round';c.beginPath();if(name==='back'){c.moveTo(r.x+r.w*.62,r.y+r.h*.25);c.lineTo(r.x+r.w*.36,r.y+r.h*.5);c.lineTo(r.x+r.w*.62,r.y+r.h*.75);}else{for(const f of [.3,.5,.7]){c.moveTo(r.x+r.w*.3,r.y+r.h*f);c.lineTo(r.x+r.w*.7,r.y+r.h*f);}}c.stroke();c.restore();}

function glow(c,x,y,radius,opacity){
 if(opacity<=0)return;
 const light=c.createRadialGradient?.(x,y,0,x,y,radius);if(!light)return;
 light.addColorStop(0,'#fff5ca');light.addColorStop(.25,'#ffe0a1be');light.addColorStop(1,'#ffbc6500');
 c.save();c.globalAlpha=opacity;c.fillStyle=light;c.fillRect(x-radius,y-radius,radius*2,radius*2);c.restore();
}
function gleam(c,x,y,size,opacity){
 if(opacity<=0)return;
 glow(c,x,y,size*2.2,opacity*.75);
 c.save();c.globalAlpha=opacity;c.fillStyle='#fff3c8';c.beginPath();
 c.moveTo(x,y-size);c.quadraticCurveTo(x+size*.08,y-size*.10,x+size*.74,y);
 c.quadraticCurveTo(x+size*.08,y+size*.10,x,y+size);
 c.quadraticCurveTo(x-size*.08,y+size*.10,x-size*.74,y);
 c.quadraticCurveTo(x-size*.08,y-size*.10,x,y-size);
 c.fill();c.restore();
}
function lightPulse(time,start,duration){
 const progress=(time-start)/duration;
 return progress>0&&progress<1?Math.sin(Math.PI*progress)**2:0;
}

function render(c,frame,level,snapshot,ui,assets){
 const layout=createStarChartLayout({...frame,level}),state=snapshot.state,view=snapshot.view,compact=layout.compact,picture=assets.get(`net-${level.id.toLowerCase()}`),hits=[],drawnPieces=[],textMetrics=[],textIssues=[];
 const finishMarks=STAR_CHART_FINISH_MARKS[level.id],frameGlowStart=finishMarks?900:520,frameGlowDuration=finishMarks?520:650;
 const parts={boardLayers:['board-shadow','board-warm-paper','board-copper-rim'],trayLayers:['leather-base','tray-paper-inlay'],copperAperture:!!STAR_CHART_ART['board-copper-rim'].apertureInsets,boardRimScale:.3,boardRimOuterInset:6,toolbarBaseSliceScale:.23,toolVisualPadding:{x:1,y:2},primaryButtonSliceScale:.28,completionButtonSliceScale:.34,completionButtonSoftEdge:true,completionButtonAsset:null,completionPrimaryEdge:{outer:.45,inner:.25},completionPrimaryEdgeColors:{outer:'#5b372266',inner:'#a8794930'},completionPanelSliceScale:.36,primaryEdgeSoftness:true,paperButtonSliceScale:.23,leatherEdgeContinuous:true,countAxis:null,trayRivets:[],tools:[],pageDots:[],switches:[],guideDots:[],hintSample:null,answerSlot:null,dragTone:null,receipt:false,referenceFree:false};
 const family=()=>typeof assets.get('fontFamily')==='string'?assets.get('fontFamily'):'serif';
 const countFamily=typeof assets.get('countFontFamily')==='string'?assets.get('countFontFamily'):family();
 function label(value,r,size=compact?11:13,{color=INK,align='center',minSize=size,kind='body',fontFamily=family()}={}){
  value=String(value);let actual=size,m;
  do{c.font=`${actual}px "${fontFamily}"`;m=c.measureText(value);if(m.width<=r.w+.01||actual<=minSize)break;actual-=.5;}while(true);
  const left=-(m.actualBoundingBoxLeft??0),right=m.actualBoundingBoxRight??m.width,ascent=m.actualBoundingBoxAscent??actual*.8,descent=m.actualBoundingBoxDescent??actual*.2;
  const start=align==='left'?r.x-left:align==='right'?r.x+r.w-right:r.x+r.w/2-(left+right)/2;
  const baseline=r.y+r.h/2+(ascent-descent)/2,bounds={left:start+left,right:start+right,top:baseline-ascent,bottom:baseline+descent};
  c.save();c.font=`${actual}px "${fontFamily}"`;c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=color;c.fillText(value,start,baseline);c.restore();
  const metric={text:value,rect:clone(r),bounds,size:actual,kind,family:fontFamily,weight:400,color,baseline,visibleWidth:right-left,visibleHeight:ascent+descent};textMetrics.push(metric);if(bounds.left<r.x-1||bounds.right>r.x+r.w+1||bounds.top<r.y-1||bounds.bottom>r.y+r.h+1)textIssues.push(metric);return metric;
 }
 function hit(id,r,extra={}){const value={id,...r,...extra};hits.push(value);return value;}
 function imageIcon(id,cx,cy,size){const image=assets.get(id),spec=STAR_CHART_ART[id];if(!image)return;const bounds=spec.visibleBounds??[0,0,spec.width,spec.height],sw=bounds[2]-bounds[0],sh=bounds[3]-bounds[1],scale=Math.min(size/sw,size/sh),w=sw*scale,h=sh*scale;c.drawImage(image,bounds[0],bounds[1],sw,sh,cx-w/2,cy-h/2,w,h);}
 function button(id,r,text,{style='paper',disabled=false,iconId=null,tool=false,sliceScale=null,softEdge=false}={}){
  const pressed=ui.pressed===id&&!disabled,asset=style==='tool'?`leather-tool${disabled?'-disabled':pressed?'-pressed':''}`:style==='receipt'?`leather-receipt${pressed?'-pressed':''}`:style==='primary'?`leather-primary${disabled?'-disabled':pressed?'-pressed':''}`:null,visual=style==='tool'?{x:r.x+1,y:r.y+2,w:r.w-2,h:r.h-4}:r;
  c.save();if(asset){nine(c,asset,visual,assets,sliceScale);if(disabled)c.globalAlpha=.58;rounded(c,visual,softEdge?9:style==='primary'?7:6);c.strokeStyle=softEdge?'#5b372266':pressed?'#d6a56a':'#5b3722';c.lineWidth=softEdge?.45:style==='primary'?.6:.75;c.stroke();rounded(c,{x:visual.x+.75,y:visual.y+.75,w:visual.w-1.5,h:visual.h-1.5},softEdge?8:style==='primary'?6:5);c.strokeStyle=softEdge?'#a8794930':pressed?'#f0c88a':'#c28e55';c.lineWidth=softEdge?.25:style==='primary'?.35:.45;c.stroke();}else paper(c,r,assets,.23);if(disabled)c.globalAlpha=.58;
  const color=style==='paper'?INK:disabled?'#c7b799':CREAM;
  if(tool){const iconSize=compact?17:20,labelSize=compact?11:13,groupH=iconSize+3+labelSize+2,top=r.y+(r.h-groupH)/2;imageIcon(iconId,r.x+r.w/2,top+iconSize/2,iconSize);label(text,{x:r.x+2,y:top+iconSize+3,w:r.w-4,h:labelSize+2},labelSize,{color});}
  else label(text,{x:r.x+4,y:r.y+2,w:r.w-8,h:r.h-4},style==='receipt'?13:compact?11:13,{color,minSize:9,kind:'button'});
  c.restore();hit(id,r,{disabled});return {id,state:disabled?'disabled':pressed?'pressed':'normal',icon:iconId,asset,visualPadding:style==='tool'?{x:1,y:2}:{x:0,y:0},continuousEdge:!!asset};
 }
 function drawTarget(){
  const r=layout.target;paper(c,r,assets);
  const countR=compact?{x:244,y:48,w:54,h:44}:{x:301,y:75,w:65,h:50};
  parts.countAxis=countR.x+countR.w/2;
  function drawCount(){
   label('已拼合',{x:countR.x,y:countR.y+5,w:countR.w,h:compact?13:16},compact?9:10,{kind:'count-label',fontFamily:countFamily,color:MUTED});
   label(`${view.count}/${view.total}`,{x:countR.x,y:countR.y+(compact?17:19),w:countR.w,h:compact?28:31},compact?20:24,{kind:'count',fontFamily:countFamily});
  }
  if(snapshot.saveStatus==='failed'){
   const x=compact?20:30,restoreOld=snapshot.restoreOldAvailable===true,w=(restoreOld?layout.saveFailure.retry.x:layout.width-20)-x-8;label('保存失败',{x,y:r.y+4,w,h:19},compact?12:14,{align:'left'});label('新局仍可继续',{x,y:r.y+24,w,h:20},compact?10:12,{align:'left',color:MUTED});button('retry',layout.saveFailure.retry,'重试');if(restoreOld)button('restore-old',layout.saveFailure.old,'回旧局');parts.restoreOldAvailable=restoreOld;parts.topKind='save-failed';return;
  }
  if(snapshot.notice==='已重开'){
   const x=compact?22:30,w=countR.x-x-8;label('已重开',{x,y:r.y+5,w,h:20},compact?14:17,{align:'left'});label('撤销可回上局',{x,y:r.y+26,w,h:18},compact?10:12,{align:'left',color:MUTED});drawCount();parts.topKind='restart';return;
  }
  const teaching=state.teachingMode==='open'&&state.teaching,hint=view.hintPaperVisible&&state.hint;
  if(teaching||hint){
   const revealed=!!hint&&view.answerVisible,title=teaching?view.teachingCopy.title:state.hint.layer===1?'观察':state.hint.layer===2?'关系':'具体一步';
   let textX=compact?22:30;
   if(revealed){const piece=level.pieces.find(item=>item.id===state.hint.target),sample={x:layout.target.x+7,y:layout.target.y+5,w:compact?36:42,h:compact?42:50};c.save();rounded(c,sample,4);c.clip();drawPiece(c,picture,level,piece,sample.x+sample.w/2,sample.y+sample.h/2,compact?30:36,0,{lineWidth:.7});c.restore();parts.hintSample={id:piece.id,turn:0};textX=sample.x+sample.w+7;}
   const action=!teaching&&!revealed,rightStart=teaching||action?layout.hint.action.x:layout.hint.close.x,textW=rightStart-textX-8;
   label(`${title} | ${view.count}/${view.total}`,{x:textX,y:r.y+5,w:textW,h:compact?18:22},compact?12:15,{align:'left',minSize:compact?10:12});
   const body=teaching?view.teachingCopy.text:view.hintText??'';
   label(body,{x:textX,y:r.y+(compact?24:31),w:textW,h:compact?21:24},compact?10:12,{align:'left',minSize:compact?8.5:10,color:MUTED});
   if(teaching)button('teaching-skip',layout.hint.action,'跳过',{style:'primary'});
   else if(action){const gate=snapshot.hintGate?.gate,labelText=gate==='share'?'分享':gate==='ad'?'看广告':state.hint.layer<3?'下一层':'显示一步';button(state.hint.layer<3?'hint-next':'hint-reveal',layout.hint.action,labelText,{style:'primary'});}
   button(teaching?'teaching-hide':'hint-hide',layout.hint.close,'收起');parts.topKind=teaching?'teaching':'hint';return;
  }
  parts.topKind='target';const thumb=layout.thumbnail;c.save();rounded(c,thumb,4);c.clip();cover(c,picture,thumb,.5,.42);c.restore();rounded(c,thumb,4);c.strokeStyle=COPPER;c.lineWidth=1;c.stroke();
  const badge={x:thumb.x+3,y:thumb.y+thumb.h-15,w:thumb.w-6,h:14};c.save();rounded(c,badge,3);c.fillStyle='#315c58';c.fill();c.strokeStyle='#c49a59';c.lineWidth=.7;c.stroke();c.restore();label('查看',badge,compact?8:9,{color:CREAM});hit('reference',thumb);
  const titleX=thumb.x+thumb.w+9,titleW=countR.x-titleX-8;
  label(ui.levelTitle??`第${level.globalNo}关 · ${level.title}`,{x:titleX,y:r.y+5,w:titleW,h:compact?22:27},compact?14:17,{align:'left',minSize:compact?11.5:14,kind:'level-title'});
  label('拼合星图 · 拼完这幅航图',{x:titleX,y:r.y+(compact?27:35),w:titleW,h:compact?18:20},compact?9.5:11.5,{align:'left',color:MUTED,minSize:compact?8.5:10,kind:'level-subtitle'});
  c.save();c.strokeStyle='#a77a4488';c.lineWidth=.8;c.beginPath();c.moveTo(countR.x-5,r.y+7);c.lineTo(countR.x-5,r.y+r.h-7);c.stroke();c.restore();
  drawCount();
 }
 function drawBoard(){
  const b=layout.board,u=layout.cell,complete=state.phase!=='playing';
  nine(c,'board-shadow',{x:b.x-10,y:b.y-9,w:b.w+20,h:b.h+22},assets);c.save();rounded(c,b,3);c.clip();c.drawImage(assets.get('board-warm-paper'),b.x,b.y,b.w,b.h);
  if(complete){c.drawImage(picture,b.x,b.y,b.w,b.h);parts.completeImage=`net-${level.id.toLowerCase()}`;if(state.phase==='completing'&&ui.finishVisual)drawFinish(b,u,ui.finishVisual);}
  else{
   for(const piece of level.pieces){c.save();c.translate(b.x+piece.col*u,b.y+piece.row*u);tracePiece(c,piece,u);c.fillStyle='#e7cda266';c.fill();c.strokeStyle='#a88a5e';c.lineWidth=.85;c.stroke();c.restore();}
   for(const piece of level.pieces)if(state.placed.includes(piece.id)){drawPiece(c,picture,level,piece,b.x+(piece.col+.5)*u,b.y+(piece.row+.5)*u,u,0,{stroke:'#6e573e',lineWidth:.55});drawnPieces.push({id:piece.id,zone:'board',row:piece.row,col:piece.col,turn:0});hit(`fixed-${piece.id}`,{x:b.x+piece.col*u,y:b.y+piece.row*u,w:u,h:u});}
   if(view.answerVisible&&view.answerSlot){const piece=level.pieces.find(item=>item.id===state.hint.target);c.save();c.translate(b.x+view.answerSlot.col*u,b.y+view.answerSlot.row*u);tracePiece(c,piece,u);c.strokeStyle=TEAL;c.lineWidth=1.7;c.stroke();c.restore();parts.answerSlot=clone(view.answerSlot);}
  }
  c.restore();nine(c,'board-copper-rim',{x:b.x-6,y:b.y-6,w:b.w+12,h:b.h+12},assets);
  if(parts.finishBeat==='crescendo'){
   const {elapsed}=ui.finishVisual,intensity=lightPulse(elapsed,frameGlowStart,frameGlowDuration),frame={x:b.x-3,y:b.y-3,w:b.w+6,h:b.h+6};
   c.save();c.globalAlpha=intensity*.75;c.shadowColor='#ffc16c';c.shadowBlur=b.w*.055;c.strokeStyle='#ffe5a1';c.lineWidth=2;rounded(c,frame,5);c.stroke();c.restore();
   if(!finishMarks){
    const corners=[[frame.x+6,frame.y+6],[frame.x+frame.w-6,frame.y+6],[frame.x+frame.w-6,frame.y+frame.h-6],[frame.x+6,frame.y+frame.h-6]];
    for(const [index,[x,y]] of corners.entries())gleam(c,x,y,b.w*.045,lightPulse(elapsed,frameGlowStart+70+index*38,370)*.94);
   }
  }
 }
 function drawFinish(b,u,{id,from,elapsed}){
  parts.finishBeat=elapsed<150?'seat':elapsed<frameGlowStart?'illuminate':elapsed<frameGlowStart+frameGlowDuration?'crescendo':'hold';
  parts.finishMarksApplied=!!finishMarks;
  const piece=level.pieces.find(piece=>piece.id===id),x=b.x+(piece.col+.5)*u,y=b.y+(piece.row+.5)*u;
  if(elapsed<330){
   c.save();c.globalAlpha=.64*Math.max(0,1-elapsed/330);c.strokeStyle='#7e6047';c.lineWidth=.65;
   for(const piece of level.pieces){
    c.save();c.translate(b.x+piece.col*u,b.y+piece.row*u);tracePiece(c,piece,u);c.stroke();c.restore();
   }
   c.restore();
  }
  if(elapsed<150){
   const ease=1-(1-elapsed/150)**3;
   drawPiece(c,picture,level,piece,x,y,u,0,{fill:'#e6cea6',stroke:'#99805f',lineWidth:.6});
   drawPiece(c,picture,level,piece,from.x+(x-from.x)*ease,from.y+(y-from.y)*ease,u,0,{stroke:'#997049',lineWidth:.7,shadow:true});
  }
  if(finishMarks)drawFinishMarks(b,elapsed,finishMarks);
  else drawLastPieceLight(b,x,y,elapsed);
 }
 function drawLastPieceLight(b,x,y,elapsed){
  const progress=(elapsed-170)/850;
  if(progress<=0||progress>=1)return;
  const farthest=Math.hypot(Math.max(x-b.x,b.x+b.w-x),Math.max(y-b.y,b.y+b.h-y));
  const radius=farthest*(.08+1.08*progress),fade=Math.min(1,progress*9,(1-progress)*8);
  const light=c.createRadialGradient?.(x,y,0,x,y,radius);
  if(light){
   light.addColorStop(0,'#ffbb5e00');light.addColorStop(.52,'#ffbb5e00');
   light.addColorStop(.72,'#ffcf762b');light.addColorStop(.91,'#ffe3a3b5');
   light.addColorStop(1,'#fff0c600');
   c.save();c.globalAlpha=fade*.86;c.globalCompositeOperation='screen';c.fillStyle=light;c.fillRect(b.x,b.y,b.w,b.h);c.restore();
  }
  gleam(c,x,y,b.w*(.065+progress*.05),lightPulse(elapsed,145,385)*.9);
  for(let index=0;index<12;index++){
   const angle=index*Math.PI/6,distance=radius*(.58+index%3*.115);
   const sx=x+Math.cos(angle)*distance,sy=y+Math.sin(angle)*distance;
   if(sx>b.x+6&&sx<b.x+b.w-6&&sy>b.y+6&&sy<b.y+b.h-6){
    gleam(c,sx,sy,b.w*(index%3===0?.024:.014),fade*lightPulse(elapsed,195+index%4*55,675)*.82);
   }
  }
 }
 function drawFinishMarks(b,elapsed,{route,lights=[],stars=[]}){
  if(route?.length>=2&&elapsed>=150&&elapsed<1430){
   const distance=Math.min(1,(elapsed-150)/730)*(route.length-1),fade=Math.min(1,(1430-elapsed)/270);
   const pointAt=index=>{
    const start=Math.max(0,Math.min(route.length-2,Math.floor(index))),step=Math.max(0,Math.min(1,index-start));
    return route[start].map((coord,i)=>coord+(route[start+1][i]-coord)*step);
   };
   const strength=Math.min(1,(elapsed-150)/95),headFade=Math.min(1,Math.max(0,(1050-elapsed)/190));
   c.save();c.globalAlpha=strength*fade*.68;c.shadowColor='#ffbd6b';c.shadowBlur=b.w*.03;c.strokeStyle='#ffe6ad';c.lineWidth=b.w*.009;c.lineCap='round';c.lineJoin='round';c.beginPath();
   const [originX,originY]=route[0];c.moveTo(b.x+b.w*originX,b.y+b.h*originY);
   for(let index=1;index<distance;index++){
    const [x,y]=route[index],[nextX,nextY]=pointAt(Math.min(distance,index+.5));
    c.quadraticCurveTo(b.x+b.w*x,b.y+b.h*y,b.x+b.w*nextX,b.y+b.h*nextY);
   }
   const [headX,headY]=pointAt(distance);c.lineTo(b.x+b.w*headX,b.y+b.h*headY);c.stroke();c.restore();
   for(let tail=6;tail>=0;tail--){
    const [x,y]=pointAt(distance-tail*.68);
    glow(c,b.x+b.w*x,b.y+b.h*y,b.w*(.082-tail*.008),strength*headFade*(.85-tail*.105));
   }
   gleam(c,b.x+b.w*headX,b.y+b.h*headY,b.w*.033,strength*headFade);
  }
  for(const {x,y,size,strength,start,duration} of lights)glow(c,b.x+b.w*x,b.y+b.h*y,b.w*size,lightPulse(elapsed,start,duration)*strength);
  for(const {x,y,size,strength,start,duration} of stars)gleam(c,b.x+b.w*x,b.y+b.h*y,b.w*size,lightPulse(elapsed,start,duration)*strength);
 }
 function drawTray(){
  const r=layout.tray;nine(c,'leather-base',r,assets);nine(c,'tray-paper-inlay',{x:r.x+4,y:r.y+4,w:r.w-8,h:r.h-8},assets);
  hit('tray-swipe',layout.traySwipe,{kind:'swipe'});
  for(const [x,y]of [[r.x+8,r.y+8],[r.x+r.w-8,r.y+8],[r.x+8,r.y+r.h-8],[r.x+r.w-8,r.y+r.h-8]]){c.drawImage(assets.get('tray-rivet'),x-8,y-8,16,16);parts.trayRivets.push({x,y,kind:'corner'});}
  const offset=ui.trayOffset??0,neighbor=state.page+(offset<0?1:-1),stride=layout.trayPageStride;
  const clip={x:r.x+(r.w-stride)/2,y:r.y+2,w:stride,h:layout.trayHint.center.y-7-r.y-2};
  c.save();c.beginPath();c.rect(clip.x,clip.y,clip.w,clip.h);c.clip();
  if(offset&&neighbor>=1&&neighbor<=view.pageCount) drawTrayPage(view.candidateIds.slice((neighbor-1)*layout.slots.length,neighbor*layout.slots.length),neighbor,offset+(neighbor-state.page)*stride);
  drawTrayPage(view.pageIds,state.page,offset);
  c.restore();
  function drawTrayPage(ids,page,shift){
   ids.forEach((id,index)=>{
    const piece=level.pieces.find(item=>item.id===id),slot=layout.slots[index],turn=state.turns[id],dragged=state.drag?.id===id,selected=state.selected===id,x=slot.center.x+shift;
    drawPiece(c,picture,level,piece,x,slot.center.y,slot.unit,turn,{shadow:!dragged,fill:dragged?'#dbc49b':null,stroke:'#765332',lineWidth:.75,dash:dragged?[3,3]:[],selected,hint:view.hintMarkerId===id});
    if(page===state.page){
     drawnPieces.push({id,zone:dragged?'placeholder':'tray',slot:index,page,turn,selected,center:{x,y:slot.center.y}});
     hit(`piece-${id}`,slot.touch,{pieceId:id,kind:'piece'});
    }
   });
  }
  nine(c,'tray-plaque-blank',layout.plaque,assets);for(const x of [layout.plaque.x+10,layout.plaque.x+layout.plaque.w-10]){const y=layout.plaque.y+layout.plaque.h/2;c.drawImage(assets.get('tray-rivet'),x-6,y-6,12,12);parts.trayRivets.push({x,y,kind:'plaque'});}
  parts.plaqueCopy=`待拼${view.candidateIds.length}片`;label(parts.plaqueCopy,{x:layout.plaque.x+17,y:layout.plaque.y,w:layout.plaque.w-34,h:layout.plaque.h},compact?11:13);
  const dots=layout.pageDots(view.pageCount);dots.forEach((dot,index)=>{c.save();c.beginPath();c.arc(dot.x,dot.y,dot.r,0,Math.PI*2);c.fillStyle=index===state.page-1?TEAL:'#b69b72';c.fill();c.restore();parts.pageDots.push({...dot,active:index===state.page-1});});
  const feedback=state.error??(state.drag?'中性预览 · 松手后才判定':state.selected?'选中一片 · 可旋转或拖放':null);
  const note=feedback??(view.pageCount>1?'看图案与边缘 · 横滑切换':'看图案与边缘。'),y=layout.trayHint.center.y;
  const metric=label(note,{x:r.x+32,y:y-(compact?8:9),w:r.w-64,h:compact?16:18},layout.trayHint.size,{color:state.error?'#914d35':feedback?MUTED:'#9a8569',minSize:compact?8.5:10});
  if(!feedback){
   const gap=7,length=compact?14:18,left=metric.bounds.left-gap,right=metric.bounds.right+gap;
   c.save();c.strokeStyle='#9b8060a6';c.lineWidth=.8;c.beginPath();c.moveTo(left-length,y+.5);c.lineTo(left,y+.5);c.moveTo(right,y+.5);c.lineTo(right+length,y+.5);c.stroke();c.restore();
  }
 }
 function drawTools(){nine(c,'leather-base',layout.toolbar.bounds,assets,.23);for(const buttonLayout of layout.toolbar.buttons){const id=buttonLayout.id,disabled=!view.tools[id];parts.tools.push(button(id,buttonLayout.face,{rotate:'旋转',undo:'撤销',hint:'提示'}[id],{style:'tool',tool:true,disabled,iconId:`tool-${id==='hint'?'hint':id==='undo'?'undo':'rotate'}`}));}}
 function drawCompletion(){
  if(state.phase==='completing'){label('航图已拼完整',{x:60,y:compact?424:638,w:layout.width-120,h:32},compact?15:19);button('skip-animation',layout.completion.skip,'跳过');return;}
  parts.receipt=true;paper(c,layout.completion.receipt,assets,.36);const confirmed=snapshot.resultStatus==='confirmed',failed=snapshot.resultStatus==='failed',unknown=snapshot.resultStatus==='unknown';
  parts.receiptTitle=confirmed?'成果已确认':failed?'尚未保存':unknown?'结果待确认':'保存确认中';parts.receiptCopy=confirmed?`${level.title} · 已拼合 ${view.count}/${view.total}`:failed?'完整航图已拼好 · 可以离开':'完整航图已拼好';
  label(parts.receiptTitle,{x:layout.completion.receipt.x+10,y:layout.completion.receipt.y+(compact?6:8),w:layout.completion.receipt.w-20,h:compact?26:34},compact?16:21,{color:'#4b301d',kind:'receipt-title'});label(parts.receiptCopy,{x:layout.completion.receipt.x+10,y:layout.completion.receipt.y+(compact?33:41),w:layout.completion.receipt.w-20,h:compact?22:28},compact?12:14,{color:MUTED,kind:'receipt-copy'});const exit=button('leave',layout.completion.primary,confirmed?(ui.completionExitLabel??'返回航线'):'离开',{style:'receipt',sliceScale:.34,softEdge:true});parts.completionButtonAsset=exit.asset;
 }
 function drawMenu(){
  if(typeof ui.drawMenu==='function'){ui.drawMenu({layout,compact,paper:r=>paper(c,r,assets),label,button});return;}
  const m=layout.menu;paper(c,m.bounds,assets);label('菜单',{x:m.bounds.x+20,y:m.bounds.y+8,w:m.bounds.w-40,h:36},compact?17:20);
  ['music','sound','reducedMotion'].forEach((key,index)=>{const row=m.rows[index],copy={music:'音乐',sound:'音效',reducedMotion:'减少动态效果'}[key],value=snapshot.preferences[key];label(copy,{x:row.x+12,y:row.y,w:row.w-78,h:row.h},compact?12:14,{align:'left'});const switchR={x:row.x+row.w-57,y:row.y+(row.h-22)/2,w:50,h:22};c.drawImage(assets.get(value?'menu-switch-on':'menu-switch-off'),switchR.x,switchR.y,switchR.w,switchR.h);parts.switches.push({key,value});hit(`preference-${key}`,row);if(index<2){c.save();c.strokeStyle='#b99b7055';c.beginPath();c.moveTo(row.x+8,row.y+row.h);c.lineTo(row.x+row.w-8,row.y+row.h);c.stroke();c.restore();}});
  for(const action of m.actions){const text={guide:'玩法说明',restart:'重玩本关',continue:'继续游戏'}[action.id];button(action.id,action,text,{style:action.id==='continue'?'primary':'paper'});}
 }
 function drawGuide(){
  const g=layout.guide,page=state.guidePage??1,image=`guide-0${page}-${compact?320:390}`;hit('guide-swipe',g.swipe,{kind:'guide-swipe'});paper(c,g.bounds,assets);label('玩法',{x:g.bounds.x+20,y:g.bounds.y+6,w:g.bounds.w-40,h:38},compact?16:19);button('close',g.close,'收起');
  const titles=['看全图','选片与翻页','选中后旋转','拖放与撤销','按需使用提示'],copy=['免费查看完整航图，关闭回到原局。','点选拼片；横滑找片，朝向会保留。','选中待拼片，顺时针转90°。','拖到原槽；放错回原位，可撤销。','先看观察与关系，再请求具体一步。'];
  label(titles[page-1],{x:g.bounds.x+20,y:compact?83:144,w:g.bounds.w-40,h:compact?32:40},compact?15:18);c.save();rounded(c,g.illustration,5);c.clip();c.drawImage(assets.get(image),g.illustration.x,g.illustration.y,g.illustration.w,g.illustration.h);c.restore();parts.guideImage=image;
  label(copy[page-1],{x:g.bounds.x+16,y:compact?379:574,w:g.bounds.w-32,h:compact?28:34},compact?11:13,{minSize:compact?9.5:11});parts.pageLabel=`${page}/5`;label(parts.pageLabel,{x:g.pageText.x-30,y:g.pageText.y-10,w:60,h:20},compact?10:12,{color:MUTED});
  g.dots.forEach((dot,index)=>{c.save();c.beginPath();c.arc(dot.x,dot.y,compact?2.2:2.7,0,Math.PI*2);c.fillStyle=index===page-1?TEAL:'#bca57e';c.fill();c.restore();parts.guideDots.push({x:dot.x,y:dot.y,active:index===page-1});hit(`guide-page-${index+1}`,dot.touch);});label('左右滑动',{x:g.footer.x-50,y:g.footer.y-9,w:100,h:18},compact?9:11,{color:MUTED});
 }
 function drawReference(){
  const r=layout.reference;paper(c,r.bounds,assets);label('查看全图',{x:r.bounds.x+20,y:r.bounds.y+5,w:r.bounds.w-40,h:44},compact?17:20);button('close',r.close,'收起');c.save();rounded(c,r.image,4);c.clip();contain(c,picture,r.image);c.restore();rounded(c,r.image,4);c.strokeStyle=COPPER;c.lineWidth=1;c.stroke();parts.referenceImage=`net-${level.id.toLowerCase()}`;parts.referenceFree=true;label('免费 · 不限次数',{x:r.bounds.x+20,y:r.bounds.y+r.bounds.h-45,w:r.bounds.w-40,h:26},compact?11:13,{color:MUTED});
 }
 cover(c,assets.get('background'),{x:0,y:0,w:layout.width,h:layout.height},.52,.18);
 for(const id of ['back','menu']){
  const touch=layout.nav[id];if(!touch)continue;const w=id==='back'?26:34,h=26;
  const face=compact?{x:touch.x+(touch.w-w)/2,y:touch.y+(touch.h-h)/2,w,h}:touch;
  icon(c,id,face);hit(id,touch);
 }
 drawTarget();drawBoard();
 if(state.phase==='playing'){drawTray();drawTools();}else drawCompletion();
 if(ui.drag&&state.phase==='playing'){
  const piece=level.pieces.find(item=>item.id===ui.drag.id);if(piece){drawPiece(c,picture,level,piece,ui.drag.center.x,ui.drag.center.y,layout.cell,state.turns[piece.id],{alpha:.94,shadow:true,stroke:'#8b683e',lineWidth:1.4});drawnPieces.push({id:piece.id,zone:'drag',turn:state.turns[piece.id],center:clone(ui.drag.center)});parts.dragTone='neutral';}
 }
 if(state.overlay){hits.length=0;c.save();c.fillStyle='#17353288';c.fillRect(0,layout.target.y,layout.width,layout.height-layout.target.y);c.restore();if(state.overlay==='menu')drawMenu();else if(state.overlay==='guide')drawGuide();else if(state.overlay==='reference')drawReference();}
 return {layout,hits,pieces:drawnPieces,drawnPieces,textMetrics,textIssues,view,state,parts};
}
function renderRoute(c,frame,levels,currentId,assets){
 const compact=frame.width<350||frame.height<700,hits=[],family=typeof assets.get('fontFamily')==='string'?assets.get('fontFamily'):'serif';
 cover(c,assets.get('background'),{x:0,y:0,w:frame.width,h:frame.height},.52,.18);
 const panel={x:compact?18:28,y:compact?72:128,w:frame.width-(compact?36:56),h:compact?424:570};nine(c,'warm-paper-panel',panel,assets);
 function text(value,r,size,color=INK){c.save();c.font=`${size}px "${family}"`;c.textAlign='center';c.textBaseline='alphabetic';const m=c.measureText(value);c.fillStyle=color;c.fillText(value,r.x+r.w/2,r.y+r.h/2+((m.actualBoundingBoxAscent??size*.8)-(m.actualBoundingBoxDescent??size*.2))/2);c.restore();}
 text('试玩航线',{x:panel.x+20,y:panel.y+20,w:panel.w-40,h:40},compact?20:25);text('J01 · J04 · J07 · J21',{x:panel.x+20,y:panel.y+64,w:panel.w-40,h:24},compact?11:14,MUTED);
 levels.forEach((level,index)=>{const r={x:panel.x+28,y:panel.y+(compact?108:126)+index*(compact?66:86),w:panel.w-56,h:compact?44:48};nine(c,'leather-primary',r,assets);text(`${level.id} · ${level.title}`,r,compact?13:16,CREAM);hits.push({id:`enter-${level.id}`,...r,levelId:level.id});});
 const note={x:panel.x+20,y:panel.y+panel.h-42,w:panel.w-40,h:24};text(`${currentId} 已退出到试玩航线`,note,compact?10:12,MUTED);
 return {route:true,hits,layout:{panel},textMetrics:[],textIssues:[]};
}


module.exports={render,renderRoute,rectContains};
