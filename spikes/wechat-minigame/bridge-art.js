const {FINISH_COMPONENTS}=require('./bridge-finish-components.js');
const ink='#593c27',paper='#f4e2bd',teal='#315f55';
function rounded(c,x,y,w,h,r=8){const radius=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+radius,y);c.arcTo(x+w,y,x+w,y+h,radius);c.arcTo(x+w,y+h,x,y+h,radius);c.arcTo(x,y+h,x,y,radius);c.arcTo(x,y,x+w,y,radius);c.closePath();}
function family(assets,kind){const value=assets.get(kind==='display'?'displayFont':'bodyFont');if(typeof value!=='string')return 'serif';return value.trim().replace(/^(['"])(.*)\1$/,'$2').trim()||'serif';}
function font(c,size,assets,kind='body',style=''){c.font=`${style} ${size}px "${family(assets,kind)}"`.trim();}
function label(c,value,x,y,{size=14,color=ink,width=280,align='center',assets=new Map(),kind='body',style='',issues=null}={}){
 font(c,size,assets,kind,style);c.textAlign=align;c.textBaseline='alphabetic';let copy=String(value),short=false;
 while(copy&&c.measureText(copy+(short?'…':'')).width>width){copy=copy.slice(0,-1);short=true;}
 if(short){copy+='…';issues?.push(String(value));}
 const metrics=c.measureText(copy),offset=(metrics.actualBoundingBoxAscent??size*.8)-(metrics.actualBoundingBoxDescent??size*.2);
 c.fillStyle=color;c.fillText(copy,x,y+(Number.isFinite(offset)?offset/2:size*.33));return copy;
}
function lines(c,value,width,size,assets=new Map(),kind='body'){font(c,size,assets,kind);let row='';const result=[];for(const char of String(value)){if(char==='\n'){result.push(row);row='';continue;}if(row&&c.measureText(row+char).width>width){result.push(row);row='';}row+=char;}if(row)result.push(row);return result;}
function pane(c,assets,x,y,w,h,{alpha=1,radius=9,stroke=true,shadow=true,texture=true,fill=paper,textureAlpha=.82}={}){
 c.save();c.globalAlpha=alpha;if(shadow){c.shadowColor='#3b241b45';c.shadowBlur=5;c.shadowOffsetY=2;}rounded(c,x,y,w,h,radius);c.fillStyle=fill;c.fill();c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;
 c.save();rounded(c,x+1,y+1,w-2,h-2,Math.max(1,radius-1));c.clip();const image=assets.get('paper');if(image&&texture){c.globalAlpha=alpha*textureAlpha;c.drawImage(image,x,y,w,h);}c.restore();
 if(stroke){rounded(c,x+.5,y+.5,w-1,h-1,radius);c.strokeStyle='#987348';c.lineWidth=1;c.stroke();}c.restore();
}
function finishSlice(c,id,x,y,w,h,assets){
 const image=assets.get(id),entry=FINISH_COMPONENTS[id];if(!image||!entry?.sliceLTRB)return false;
 const [sw,sh]=entry.pixelSize,[l,t,r,b]=entry.sliceLTRB,k=Math.min(1,w/sw,h/sh),xs=[0,l,sw-r,sw],ys=[0,t,sh-b,sh],dx=[x,x+l*k,x+w-r*k,x+w],dy=[y,y+t*k,y+h-b*k,y+h];
 for(let row=0;row<3;row++)for(let col=0;col<3;col++)c.drawImage(image,xs[col],ys[row],xs[col+1]-xs[col],ys[row+1]-ys[row],dx[col],dy[row],dx[col+1]-dx[col],dy[row+1]-dy[row]);return true;
}
function finishIcon(c,id,cx,cy,size,assets){
 const image=assets.get(id),entry=FINISH_COMPONENTS[id];if(!image||!entry)return false;const [sw,sh]=entry.pixelSize,w=size*sw/sh,h=size,bounds=entry.visibleBoundsLTRB??[0,0,sw,sh],vx=(bounds[0]+bounds[2])/2,vy=(bounds[1]+bounds[3])/2;
 c.drawImage(image,cx-vx*w/sw,cy-vy*h/sh,w,h);return true;
}
function leatherPane(c,assets,x,y,w,h,{inner=true}={}){
 if(!finishSlice(c,'leather-base',x,y,w,h,assets))pane(c,assets,x,y,w,h,{fill:'#83471f',texture:false});
 rounded(c,x+.5,y+.5,w-1,h-1,8);c.strokeStyle='#64391f';c.lineWidth=1.2;c.stroke();rounded(c,x+2,y+2,w-4,h-4,7);c.strokeStyle='#d09a61';c.lineWidth=.8;c.stroke();
 if(inner)pane(c,assets,x+5,y+5,w-10,h-10,{radius:6,shadow:false,stroke:false});
 c.save();rounded(c,x+3.5,y+3.5,w-7,h-7,6);c.strokeStyle='#efc58caa';c.lineWidth=.75;c.setLineDash([2,2]);c.stroke();c.setLineDash([]);c.restore();
 if(inner){rounded(c,x+5.5,y+5.5,w-11,h-11,6);c.strokeStyle='#6b4126';c.lineWidth=.7;c.stroke();}
}
function icon(c,name,cx,cy,size,color=ink){c.save();c.strokeStyle=color;c.fillStyle=color;c.lineWidth=Math.max(1.4,size*.09);c.lineCap='round';c.lineJoin='round';const r=size/2;
 if(name==='back'){c.beginPath();c.moveTo(cx+r*.35,cy-r);c.lineTo(cx-r*.45,cy);c.lineTo(cx+r*.35,cy+r);c.stroke();}
 else if(name==='menu'){for(const dy of [-r*.65,0,r*.65]){c.beginPath();c.moveTo(cx-r,cy+dy);c.lineTo(cx+r,cy+dy);c.stroke();}}
 else if(name==='close'){c.beginPath();c.moveTo(cx-r*.7,cy-r*.7);c.lineTo(cx+r*.7,cy+r*.7);c.moveTo(cx+r*.7,cy-r*.7);c.lineTo(cx-r*.7,cy+r*.7);c.stroke();}
 else if(name==='play'){c.beginPath();c.moveTo(cx-r*.55,cy-r*.8);c.lineTo(cx+r*.75,cy);c.lineTo(cx-r*.55,cy+r*.8);c.closePath();c.fill();}
 c.restore();}
function toolButton(c,assets,hit,text,{pressed=false,disabled=false,iconId=null,play=false,size=14}={}){
 const {x,y,w,h}=hit.face,id=disabled?'leather-tool-disabled':pressed?'leather-tool-pressed':'leather-tool';c.save();if(disabled)c.globalAlpha=.62;
 if(!finishSlice(c,id,x,y,w,h,assets)){rounded(c,x,y,w,h,7);c.fillStyle=disabled?'#76614c':'#8c4c22';c.fill();c.strokeStyle='#d3a065';c.stroke();}
 let textX=x+w/2;if(iconId||play){font(c,size,assets,'display');const iconSize=Math.min(18,h*.42),groupWidth=iconSize+5+c.measureText(text).width;let start=x+(w-groupWidth)/2;const cy=y+h/2;if(iconId)finishIcon(c,iconId,start+iconSize/2,cy,iconSize,assets);else icon(c,'play',start+iconSize/2,cy,iconSize,'#f8e5bd');textX=start+iconSize+5+c.measureText(text).width/2;}
 label(c,text,textX,y+h/2,{size,color:disabled?'#c5b59a':'#fff0d2',width:w-12,assets,kind:'display'});c.restore();
}
module.exports={ink,paper,teal,rounded,font,label,lines,pane,leatherPane,finishSlice,finishIcon,icon,toolButton};
