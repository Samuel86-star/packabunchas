// Generated from demo/journal-home-view.js by build.mjs. Do not edit.
const {homeLobbyLayout,homeLobbyState}=require('./journal-home.js');

// Source-space rectangles for the approved blank production layers. The game
// consumes exported art only; no design screenshot is used as an interactive UI.
const HOME_ART_RECTS=Object.freeze({
 title:[180,14,730,265],hero:[36,282,950,637],primary:[65,926,890,204],
 teaser:[162,1138,690,204],nav:[42,1354,938,171],menu:[48,26,116,116],
});
const INK='#654329',CREAM='#ffedc9',MUTED='#8a6746';

function createHomeLobbyView({context,art,catalog,viewport,font,displayFont=font}){
 let ctx=context,metrics=null;
 const setContext=next=>{ctx=next;metrics=null;};
 function sprite(rect,b){
  const a=art['journal-home-ui'];if(!a)return;
  const [x,y,w,h]=rect;ctx.drawImage(a,x*a.width/1024,y*a.height/1536,w*a.width/1024,h*a.height/1536,b.x,b.y,b.w,b.h);
 }
 // Only the quiet horizontal material strip expands; rounded caps stay round.
 function strip(rect,b,capRatio=.18){
  const [x,y,w,h]=rect,cap=Math.min(b.h*capRatio*w/h,b.w/3),sourceCap=w*capRatio;
  sprite([x,y,sourceCap,h],{...b,w:cap});
  sprite([x+sourceCap,y,w-2*sourceCap,h],{x:b.x+cap,y:b.y,w:b.w-2*cap,h:b.h});
  sprite([x+w-sourceCap,y,sourceCap,h],{x:b.x+b.w-cap,y:b.y,w:cap,h:b.h});
 }
 function text(copy,b,size,color=INK,display=false){
  ctx.save();ctx.font=`normal ${size}px ${display?displayFont():font()}`;ctx.textAlign='left';ctx.textBaseline='alphabetic';
  let m=ctx.measureText(copy),left=m.actualBoundingBoxLeft??0,right=m.actualBoundingBoxRight??m.width;
  if(left+right>b.w){size*=b.w/(left+right);ctx.font=`normal ${size}px ${display?displayFont():font()}`;m=ctx.measureText(copy);left=m.actualBoundingBoxLeft??0;right=m.actualBoundingBoxRight??m.width;}
  const ascent=m.actualBoundingBoxAscent??size*.8,descent=m.actualBoundingBoxDescent??size*.2;
  const x=b.x+(b.w-left-right)/2+left,y=b.y+(b.h+ascent-descent)/2;
  ctx.fillStyle=color;ctx.fillText(copy,x,y);
  metrics.texts.push({text:copy,font:ctx.font,x:x-left,y:y-ascent,w:left+right,h:ascent+descent,container:{...b}});ctx.restore();
 }
 // Center the visible glyph bounds of both lines as one group. The second line
 // names the destination gameplay; it is not an extra chapter/status caption.
 function primaryText(primary,b,compact,u){
  const w=b.w-68*u,lines=[{copy:primary.label,size:(compact?25:32)*u},{copy:primary.subtitle,size:(compact?17:20)*u}];
  ctx.save();
  for(const line of lines){
   ctx.font=`normal ${line.size}px ${displayFont()}`;let m=ctx.measureText(line.copy);
   const width=(m.actualBoundingBoxLeft??0)+(m.actualBoundingBoxRight??m.width);
   if(width>w){line.size*=w/width;ctx.font=`normal ${line.size}px ${displayFont()}`;m=ctx.measureText(line.copy);}
   line.h=(m.actualBoundingBoxAscent??line.size*.8)+(m.actualBoundingBoxDescent??line.size*.2);
  }
  ctx.restore();
  const gap=3*u,total=lines.reduce((sum,line)=>sum+line.h,0)+gap;
  let y=b.y+(b.h-total)/2;
  for(const line of lines){text(line.copy,{x:b.x+(b.w-w)/2,y,w,h:line.h},line.size,CREAM,true);y+=line.h+gap;}
 }
 function draw(ui,add){
  const v=viewport(),g=homeLobbyLayout(v),state=homeLobbyState(ui,catalog),u=1/v.scale;
  metrics={layout:g,state,texts:[],heroKind:'packing',teaserInteractive:false,teaserDots:[]};
  sprite(HOME_ART_RECTS.menu,g.menu.visual);
  add({id:'menu',label:'设置',action:'menu',kind:'hit-only',...g.menu});
  sprite(HOME_ART_RECTS.title,g.title);
  text('星际拼客',{x:g.title.x+g.title.w*.18,y:g.title.y+g.title.h*.34,w:g.title.w*.64,h:g.title.h*.47},Math.min(34*u,g.title.w*.138),INK,true);
  // The complete island scales uniformly; its scenery never stretches to fill
  // a short phone. Idle movement leaves every control and text rectangle fixed.
  const ratio=HOME_ART_RECTS.hero[2]/HOME_ART_RECTS.hero[3],w=Math.min(g.hero.w,g.hero.h*ratio),h=w/ratio;
  const drift=ui.reduced||ui.modal?0:Math.sin((ui.ambientTime??0)*Math.PI/3500)*.8*u;
  sprite(HOME_ART_RECTS.hero,{x:g.hero.x+(g.hero.w-w)/2,y:g.hero.y+(g.hero.h-h)/2+drift,w,h});
  const b=g.primary,pressed=ui.pressedControl==='home-continue';ctx.save();if(pressed)ctx.globalAlpha=.85;
  strip(HOME_ART_RECTS.primary,b,.20);
  primaryText(state.primary,b,g.compact,u);ctx.restore();
  add({id:'home-continue',label:state.primary.label+' · '+state.primary.subtitle,action:'continue',kind:'hit-only',...b});
  const t=g.teaser;sprite(HOME_ART_RECTS.teaser,t);
  const tx=t.x+t.w*.30,tw=t.w*.65;
  if(state.saveWarning){
   text('进度保护',{x:tx,y:t.y+t.h*.15,w:tw,h:t.h*.23},16*u,'#8f4833');
   // Keep the original warning observable and on the paper, with a bounded
   // character wrap instead of shrinking a long error into illegible type.
   const chars=[...state.saveWarning],count=Math.max(8,Math.floor(tw/(11*u)));
   const lines=[];for(let i=0;i<chars.length;i+=count)lines.push(chars.slice(i,i+count).join(''));
   const visible=lines.slice(0,3);if(lines.length>3)visible[2]=visible[2].slice(0,-1)+'…';
   visible.forEach((line,i)=>text(line,{x:tx,y:t.y+t.h*.40+i*12*u,w:tw,h:12*u},11*u,'#8f4833'));
  }else{
   text(state.teaser.label,{x:tx,y:t.y+t.h*.15,w:tw,h:t.h*.26},(g.compact?15:18)*u,INK,true);
   text(state.teaser.title,{x:tx,y:t.y+t.h*.47,w:tw,h:t.h*.21},12*u,MUTED);
   if(state.teaser.gameplayIndex!==null){
    // Five quiet type markers belong to this paper card, never to navigation.
    const radius=2.7*u,step=12*u,cy=t.y+t.h*.83,cx=t.x+t.w/2;
    ctx.save();ctx.lineWidth=1*u;ctx.strokeStyle=MUTED;
    for(let i=0;i<5;i++){
     const x=cx+(i-2)*step,active=i===state.teaser.gameplayIndex;
     ctx.beginPath();ctx.arc(x,cy,radius,0,Math.PI*2);ctx.fillStyle=active?'#b65f32':'#f8e7c6';ctx.fill();ctx.stroke();
     metrics.teaserDots.push({x,y:cy,radius,active});
    }
    ctx.restore();
   }
  }
  // A teaser is a story, not a second start/route target. No hit rect is added.
  strip(HOME_ART_RECTS.nav,g.nav,.07);
  const icons=art['journal-home-icons'],sources=[[0,0,135,110],[220,0,120,110],[460,0,125,110]];
  g.nav.items.forEach((box,i)=>{
   const nav=state.nav[i],d=Math.min((g.compact?39:49)*u,box.h-24*u),cx=box.x+box.w/2,iy=box.y+Math.max(0,(box.h-d-22*u)/2);
   if(icons){const [sx,sy,sw,sh]=sources[i],iw=d*sw/sh;ctx.drawImage(icons,sx*icons.width/590,sy,sw*icons.width/590,sh*icons.height/110,cx-iw/2,iy,iw,d);}
   text(nav.label,{x:box.x,y:iy+d+1*u,w:box.w,h:21*u},(g.compact?17:20)*u,INK,true);
   if(nav.unread){ctx.save();ctx.fillStyle='#ae633b';ctx.beginPath();ctx.arc(cx+d*.50,iy+3*u,2.5*u,0,Math.PI*2);ctx.fill();ctx.restore();}
   add({...box,id:nav.id,label:nav.label,action:nav.action,kind:'hit-only'});
  });
  return metrics;
 }
 return {draw,setContext,getMetrics:()=>metrics,clear:()=>{metrics=null;}};
}

module.exports={HOME_ART_RECTS,createHomeLobbyView};
