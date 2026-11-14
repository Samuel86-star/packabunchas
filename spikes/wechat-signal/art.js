const {FINISH_COMPONENTS}=require('./finish-components.js');
const ink='#593c27',paper='#f4e2bd',teal='#315f55';
const glyphColors=['#826a89','#f1b85e','#7a8149','#a44932','#568273','#da8738'];
const symbolAssets=['symbol-0-moon','symbol-1-sun','symbol-2-star','symbol-3-waves','symbol-4-leaf','symbol-5-diamond'];

function rounded(c,x,y,w,h,r=8){
 const radius=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+radius,y);
 c.arcTo(x+w,y,x+w,y+h,radius);c.arcTo(x+w,y+h,x,y+h,radius);
 c.arcTo(x,y+h,x,y,radius);c.arcTo(x,y,x+w,y,radius);c.closePath();
}
function family(assets,kind){
 const value=assets.get(kind==='display'?'displayFont':'bodyFont');if(typeof value!=='string')return 'serif';
 const trimmed=value.trim(),unquoted=trimmed.replace(/^(['"])(.*)\1$/,'$2').trim();return unquoted||'serif';
}
function font(c,size,assets,kind='body',style=''){c.font=`${style} ${size}px "${family(assets,kind)}"`.trim();}
function label(c,value,x,y,{size=14,color=ink,width=280,align='center',assets=new Map(),kind='body',style=''}={}){
 font(c,size,assets,kind,style);c.textAlign=align;c.textBaseline='alphabetic';
 let copy=String(value),short=false;
 while(copy&&c.measureText(copy+(short?'…':'')).width>width){copy=copy.slice(0,-1);short=true;}
 if(short)copy+='…';
 const metrics=c.measureText(copy),offset=metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent;
 c.fillStyle=color;c.fillText(copy,x,y+(Number.isFinite(offset)?offset/2:size*.33));return copy;
}
function lines(c,value,width,size,assets=new Map(),kind='body'){
 font(c,size,assets,kind);let row='';const result=[];
 for(const char of String(value)){
  if(char==='\n'){result.push(row);row='';continue;}
  if(row&&c.measureText(row+char).width>width){result.push(row);row='';}
  row+=char;
 }
 if(row)result.push(row);return result;
}
function pane(c,assets,x,y,w,h,{dark=false,alpha=1,radius=9,stroke=true,shadow=true,texture=true}={}){
 c.save();c.globalAlpha=alpha;
 if(shadow){c.shadowColor='#3b241b45';c.shadowBlur=5;c.shadowOffsetY=2;}
 rounded(c,x,y,w,h,radius);c.fillStyle=dark?'#783d1d':paper;c.fill();c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;
 c.save();rounded(c,x+1,y+1,w-2,h-2,Math.max(1,radius-1));c.clip();
 const image=assets.get(dark?'leather':'paper');
 if(image&&texture){c.globalAlpha=alpha*(dark?.72:.82);c.drawImage(image,x,y,w,h);}
 c.restore();
 if(stroke){rounded(c,x+.5,y+.5,w-1,h-1,radius);c.strokeStyle=dark?'#bd8148':'#987348';c.lineWidth=1;c.stroke();}
 c.restore();
}
function finishSlice(c,id,x,y,w,h,assets){
 const image=assets.get(id),entry=FINISH_COMPONENTS[id];if(!image||!entry?.sliceLTRB)return false;
 const [sw,sh]=entry.pixelSize,[l,t,r,b]=entry.sliceLTRB,k=Math.min(1,w/sw,h/sh);
 const xs=[0,l,sw-r,sw],ys=[0,t,sh-b,sh],dx=[x,x+l*k,x+w-r*k,x+w],dy=[y,y+t*k,y+h-b*k,y+h];
 for(let row=0;row<3;row++)for(let col=0;col<3;col++)c.drawImage(image,xs[col],ys[row],xs[col+1]-xs[col],ys[row+1]-ys[row],dx[col],dy[row],dx[col+1]-dx[col],dy[row+1]-dy[row]);
 return true;
}
function finishIconMetrics(id,size){
 const [w,h]=FINISH_COMPONENTS[id]?.pixelSize??[1,1];return {w:size*w/h,h:size};
}
function finishIcon(c,id,cx,cy,size,assets){
 const image=assets.get(id),entry=FINISH_COMPONENTS[id];if(!image||!entry)return false;
 const [sw,sh]=entry.pixelSize,{w,h}=finishIconMetrics(id,size),bounds=entry.visibleBoundsLTRB??[0,0,sw,sh];
 const vx=(bounds[0]+bounds[2])/2,vy=(bounds[1]+bounds[3])/2;
 c.drawImage(image,cx-vx*w/sw,cy-vy*h/sh,w,h);return true;
}
function glyph(c,value,cx,cy,size){
 const color=glyphColors[value],r=size/2;c.save();c.strokeStyle=color;c.fillStyle=color;c.lineWidth=Math.max(1,size*.09);c.lineCap='round';c.lineJoin='round';
 if(value===0){
  c.beginPath();c.arc(cx,cy,r,0,Math.PI*2);c.arc(cx+r*.48,cy-r*.18,r*.83,0,Math.PI*2,true);c.fill('evenodd');
 }else if(value===1){
  c.beginPath();c.arc(cx,cy,r*.43,0,Math.PI*2);c.fill();
  for(let i=0;i<8;i++){const a=i*Math.PI/4;c.beginPath();c.moveTo(cx+Math.cos(a)*r*.65,cy+Math.sin(a)*r*.65);c.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);c.stroke();}
 }else if(value===2){
  c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.43:r;c[i?'lineTo':'moveTo'](cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);}c.closePath();c.fill();
 }else if(value===3){
  for(let i=-1;i<=1;i++){c.beginPath();c.moveTo(cx-r,cy+i*r*.55);c.bezierCurveTo(cx-r*.45,cy+i*r*.55-r*.3,cx-r*.15,cy+i*r*.55+r*.3,cx+r*.3,cy+i*r*.55);c.bezierCurveTo(cx+r*.6,cy+i*r*.55-r*.25,cx+r*.8,cy+i*r*.55-r*.1,cx+r,cy+i*r*.55);c.stroke();}
 }else if(value===4){
  c.beginPath();c.moveTo(cx-r*.55,cy+r);c.quadraticCurveTo(cx-r*.05,cy,cx+r*.4,cy-r);c.stroke();
  for(const [dx,dy,a]of [[-.35,.35,-.7],[.05,-.1,.65],[.35,-.55,-.7]]){c.save();c.translate(cx+dx*size,cy+dy*size);c.rotate(a);c.beginPath();c.ellipse(0,0,r*.45,r*.22,0,0,Math.PI*2);c.fill();c.restore();}
 }else{
  for(const scale of [1,.52]){c.beginPath();c.moveTo(cx,cy-r*scale);c.lineTo(cx+r*.72*scale,cy);c.lineTo(cx,cy+r*scale);c.lineTo(cx-r*.72*scale,cy);c.closePath();c.stroke();}
 }
 c.restore();
}
function drawSignalCard(c,game,state,id,rect,assets,{selected=false,hinted=false,ghost=false,candidate=false}={}){
 const turn=state.turns[id]??state.poses[id]?.r??0,cells=game.rules.shape(id,turn),u=rect.u;
 const w=(2+turn%2)*u+(candidate?(rect.extraWidth??0):0),extra=candidate?(rect.extraHeight??0):0,h=(3-turn%2)*u+extra,{x,y}=rect,symbolTop=candidate?(extra?3:1):0,labelSpace=candidate?(extra?12:9):0,rowPitch=candidate?(h-symbolTop-labelSpace)/(3-turn%2):u,innerX=x+(candidate?(rect.extraWidth??0)/2:0);
 const radius=candidate?Math.max(4,u*.27):Math.max(2.5,u*.16);
 c.save();if(ghost)c.globalAlpha=.55;
 c.save();rounded(c,x+.5,y+.5,w-1,h-1,radius);c.fillStyle='#f8e8c7';c.shadowColor='#40291c55';c.shadowBlur=Math.max(2,u*.22);c.shadowOffsetY=Math.max(1,u*.12);c.fill();c.restore();
 c.save();rounded(c,x+1,y+1,w-2,h-2,radius-.5);c.clip();
 const image=assets.get('paper');if(image){c.save();c.globalAlpha=ghost?.35:.72;c.drawImage(image,x,y,w,h);c.restore();}
 c.strokeStyle='#a78c6240';c.lineWidth=.55;
 for(let i=1;i<2+turn%2;i++){c.beginPath();c.moveTo(innerX+i*u,y+symbolTop+1);c.lineTo(innerX+i*u,y+symbolTop+(3-turn%2)*rowPitch-1);c.stroke();}
 for(let i=1;i<3-turn%2;i++){c.beginPath();c.moveTo(innerX+1,y+symbolTop+i*rowPitch);c.lineTo(innerX+(2+turn%2)*u-1,y+symbolTop+i*rowPitch);c.stroke();}
 for(const cell of cells){
  const cx=innerX+(cell.x+.5)*u,cy=y+symbolTop+(cell.y+.5)*rowPitch,size=u*.7,symbol=assets.get(symbolAssets[cell.v]);
  if(symbol)c.drawImage(symbol,cx-size/2,cy-size/2,size,size);else glyph(c,cell.v,cx,cy,size);
 }
 c.restore();
 rounded(c,x+1.25,y+1.25,w-2.5,h-2.5,radius-1);c.strokeStyle='#fff4d59a';c.lineWidth=.55;c.stroke();
 rounded(c,x+.7,y+.7,w-1.4,h-1.4,radius);c.strokeStyle=hinted?teal:selected?'#284f49':'#8a6238';c.lineWidth=hinted||selected?1.8:1;
 if(hinted)c.setLineDash([3,2]);c.stroke();c.setLineDash([]);
 if(selected){c.fillStyle=teal;for(const [px,py,sx,sy]of [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){c.beginPath();c.moveTo(px,py+sy*5);c.lineTo(px,py);c.lineTo(px+sx*5,py);c.lineWidth=2;c.strokeStyle=teal;c.stroke();}}
 if(candidate){
  c.save();rounded(c,x+1,y+1,w-2,h-2,radius-.5);c.clip();
  c.fillStyle='#a4683a3d';c.fillRect(x,y+h-2.6,w,2.6);
  c.fillStyle='#fff0d090';c.fillRect(x,y+h-3.2,w,.6);c.restore();
 }
 const cardLabel=candidate?{copy:id,x:x+w/2,y:y+h-(extra?7.5:6),align:'center'}:{copy:id,x:x+2,y:y+2,align:'left'};
 label(c,id,cardLabel.x,cardLabel.y,{size:candidate?(extra?10:7):Math.max(7,u>16?9:7),width:u*.9,align:cardLabel.align,assets,kind:'display',color:'#3f2711',style:'italic bold'});
 c.restore();return {x,y,w,h,u,label:cardLabel};
}
function copperClip(c,x,y,u,vertical,assets=new Map()){
 c.save();c.translate(x,y);if(vertical)c.rotate(Math.PI/2);
 const image=assets.get('copper-clip');
 if(image){c.drawImage(image,-u*.38/2,-u*.506667/2,u*.38,u*.506667);c.restore();return;}
 const w=u*.31,h=u*.33;rounded(c,-w/2,-h/2,w,h,Math.max(1,u*.08));
 const gradient=c.createLinearGradient?.(-w/2,0,w/2,0);
 if(gradient){gradient.addColorStop(0,'#8e5633');gradient.addColorStop(.55,'#dc9c58');gradient.addColorStop(1,'#ffe0a2');c.fillStyle=gradient;}else c.fillStyle='#c88948';
 c.fill();c.strokeStyle='#80502f';c.lineWidth=.65;c.stroke();
 c.beginPath();c.moveTo(-w*.2,-h*.3);c.lineTo(-w*.2,h*.3);c.moveTo(w*.2,-h*.3);c.lineTo(w*.2,h*.3);c.strokeStyle='#ffe0a2';c.lineWidth=.75;c.stroke();c.restore();
}
function icon(c,name,cx,cy,size,color=ink){
 c.save();c.strokeStyle=color;c.fillStyle=color;c.lineWidth=Math.max(1.4,size*.09);c.lineCap='round';c.lineJoin='round';const r=size/2;
 if(name==='back'){c.beginPath();c.moveTo(cx+r*.35,cy-r);c.lineTo(cx-r*.45,cy);c.lineTo(cx+r*.35,cy+r);c.stroke();}
 else if(name==='menu'){for(const dy of [-r*.65,0,r*.65]){c.beginPath();c.moveTo(cx-r,cy+dy);c.lineTo(cx+r,cy+dy);c.stroke();}}
 else if(name==='close'){c.beginPath();c.moveTo(cx-r*.7,cy-r*.7);c.lineTo(cx+r*.7,cy+r*.7);c.moveTo(cx+r*.7,cy-r*.7);c.lineTo(cx-r*.7,cy+r*.7);c.stroke();}
 else if(name==='rotate'||name==='undo'){c.beginPath();c.arc(cx,cy,r*.78,name==='rotate'?-.8:.7,name==='rotate'?4.2:5.5);c.stroke();const a=name==='rotate'?-.8:.7;c.beginPath();c.moveTo(cx+Math.cos(a)*r*.78,cy+Math.sin(a)*r*.78);c.lineTo(cx+Math.cos(a)*r*.78+(name==='rotate'?-2:2),cy+Math.sin(a)*r*.78-5);c.stroke();}
 else if(name==='envelope'){c.strokeRect(cx-r,cy-r*.65,size,r*1.3);c.beginPath();c.moveTo(cx-r,cy-r*.65);c.lineTo(cx,cy+r*.1);c.lineTo(cx+r,cy-r*.65);c.stroke();}
 else if(name==='hint'){c.beginPath();c.moveTo(cx-r*.65,cy-r*.55);c.lineTo(cx+r*.65,cy-r*.55);c.lineTo(cx+r*.45,cy+r*.65);c.lineTo(cx-r*.45,cy+r*.65);c.closePath();c.stroke();c.beginPath();c.moveTo(cx-r*.3,cy-r);c.lineTo(cx+r*.3,cy-r);c.moveTo(cx,cy-r);c.lineTo(cx,cy-r*.55);c.stroke();glyph(c,2,cx,cy,size*.35);}
 else if(name==='locate'){c.beginPath();c.arc(cx,cy,r*.65,0,Math.PI*2);c.stroke();c.beginPath();c.moveTo(cx-r,cy);c.lineTo(cx+r,cy);c.moveTo(cx,cy-r);c.lineTo(cx,cy+r);c.stroke();}
 c.restore();
}
module.exports={ink,paper,teal,rounded,font,label,lines,pane,finishSlice,finishIconMetrics,finishIcon,glyph,drawSignalCard,copperClip,icon};
