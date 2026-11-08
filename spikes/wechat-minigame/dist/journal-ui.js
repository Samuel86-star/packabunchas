// Generated from demo/journal-ui.js by build.mjs. Do not edit.
const {journalPlayFrame,journalBuddyBlink,journalBuddyFloat,journalHomeFrame,journalRouteCamera,journalRouteNodeFrame,journalRouteDepth,journalRouteFlow,journalDepartureFrame,journalPaperBreath,journalSkyActive}=require('./journal-atmosphere.js');
const {journalNavigationLayout,journalNavigationSecondary}=require('./journal-navigation.js');
const {journalPostcardCrop}=require('./journal-art.js');
const {roundedRectPath,replayPath}=require('./canvas-path.js');
const {continuationLevel,unlocked}=require('./storage.js');
const {validPlacement,cabinsFor}=require('./core.js');
const {cabinControlGeometry,controlIcon}=require('./linked-clutch.js');
const {nearbyRotation}=require('./linked-dock.js');
const {paintJournalCollection}=require('./journal-collections.js');
const {paintSeatTag}=require('./seat-ui.js');

const INK='#5b402c',MUTED='#806448',CREAM='#f9e5bf';
const ISLANDS=[[20,40,514,472,286,365],[540,40,480,472,769,365],[1024,60,512,452,1279,365],[20,520,514,484,286,839],[540,540,490,464,769,839],[1040,530,490,474,1280,834]];

// Center the face on occupied fabric, avoiding concave notches and holes.
function journalBuddyFace(cells){
 const occupied=new Set(cells.map(([x,y])=>`${x},${y}`));
 const center={x:cells.reduce((n,c)=>n+c[0]+.5,0)/cells.length,y:cells.reduce((n,c)=>n+c[1]+.5,0)/cells.length};
 const fits=([x,y])=>[[0,0],[-.32,-.16],[.32,-.16],[-.32,.2],[.32,.2]].every(([dx,dy])=>occupied.has(`${Math.floor(x+dx)},${Math.floor(y+dy)}`));
 if(fits([center.x,center.y]))return center;
 const nearest=cells.reduce((a,b)=>Math.hypot(a[0]+.5-center.x,a[1]+.5-center.y)<=Math.hypot(b[0]+.5-center.x,b[1]+.5-center.y)?a:b);
 return {x:nearest[0]+.5,y:nearest[1]+.5};
}

// Width follows the visible screen, including short viewports with a narrower
// logical canvas. Reflow panel interiors before reducing the decorative hero.
function journalHomeLayout(v,contentTop=0){
 const u=1/v.scale,H=v.logicalHeight,screenW=(v.width??390*v.scale)-(v.insetLeft??0)-(v.insetRight??0);
 const width=Math.min(354,screenW*354/390)*u,top=contentTop+12*u,bottom=12*u;
 let titleW=width*270/354,shipW=width*326/354;
 let titleH=titleW*270/680,shipH=shipW*650/814;
 let buttonH=width*265/825,navH=width*430/890;
 const gap=4*u,chapterH=18*u,infoH=24*u,navGap=8*u;
 let excess=Math.max(0,top+titleH+gap+shipH+chapterH+buttonH+infoH+navGap+navH+bottom-H);
 const minNavH=Math.min(132*u,Math.max(112*u,width*.30)),minButtonH=Math.max(56*u,width*.19);
 const navReduction=Math.min(excess,Math.max(0,navH-minNavH));navH-=navReduction;excess-=navReduction;
 const buttonReduction=Math.min(excess,Math.max(0,buttonH-minButtonH));buttonH-=buttonReduction;excess-=buttonReduction;
 // Very short phones retain full-width controls. Only the title/ship pair
 // uses the remaining illustration space, preserving both authored ratios.
 const heroScale=Math.min(1,Math.max(0,(titleH+shipH-excess)/(titleH+shipH)));
 titleW*=heroScale;titleH*=heroScale;shipW*=heroScale;shipH*=heroScale;
 const shipY=top+titleH+gap,buttonY=shipY+shipH+chapterH,navY=buttonY+buttonH+infoH+navGap;
 return {top,titleW,titleH,shipW,shipH,shipY,buttonY,buttonH,width,navY,navH};
}

// Material coordinates stay in authored space. Only quiet strips stretch;
// lettering, live counters, character footprints and hit areas never do.
function createJournalUI({context:ctx,art,catalog,viewport,font,icon,contour,timing,createSurface}){
 const p={ctx,art,catalog,icon};
 let paperBreath=0,homeMotion=journalHomeFrame(0,false),fabricCacheReady=true;
 // Cache only costly static pigments/frost. Labels and acquired-state stamps
 // remain live. LRU pixel accounting bounds this cache to 2 MiB RGBA.
 const artworkCache=new Map(),artworkLimit=2*1024*1024;let artworkBytes=0;
 function clearArtwork(){for(const item of artworkCache.values()){item.surface.width=1;item.surface.height=1;}artworkCache.clear();artworkBytes=0;}
 function cachedArtwork(key,x,y,w,h,paint,allowFill=true){
  if(!createSurface){paint(ctx);return;}
  const v=viewport(),scale=v.scale*v.pixelRatio,pw=Math.ceil(w*scale),ph=Math.ceil(h*scale),bytes=pw*ph*4;
  if(bytes>artworkLimit){paint(ctx);return;}
  const cacheKey=JSON.stringify([key,x,y,w,h,pw,ph]);let item=artworkCache.get(cacheKey);
  if(item){artworkCache.delete(cacheKey);artworkCache.set(cacheKey,item);}
  else{
   if(!allowFill){paint(ctx);return;}
   while(artworkBytes+bytes>artworkLimit&&artworkCache.size){const oldest=artworkCache.keys().next().value,old=artworkCache.get(oldest);old.surface.width=1;old.surface.height=1;artworkBytes-=old.bytes;artworkCache.delete(oldest);}
   const surface=createSurface();surface.width=pw;surface.height=ph;
   const target=surface.getContext('2d'),original=ctx;target.setTransform(pw/w,0,0,ph/h,-x*pw/w,-y*ph/h);
   try{ctx=target;paint(target);}finally{ctx=original;}
   item={surface,bytes};artworkCache.set(cacheKey,item);artworkBytes+=bytes;
  }
  ctx.drawImage(item.surface,x,y,w,h);
 }
 p.cachedArtwork=cachedArtwork;
 const ready=()=>!!art['journal-home-ui']&&!!art['journal-play-single']&&!!art['journal-settings-panel'];
 function image(id,source,x,y,w,h,fit='stretch',size=[941,1672]){
  const a=art[id];if(!a||w<=0||h<=0)return false;
  const [sx,sy,sw,sh]=source??[0,0,a.width,a.height],kx=source?a.width/size[0]:1,ky=source?a.height/size[1]:1;
  if(fit==='stretch'){ctx.drawImage(a,sx*kx,sy*ky,sw*kx,sh*ky,x,y,w,h);return true;}
  const q=fit==='cover'?Math.max(w/(sw*kx),h/(sh*ky)):Math.min(w/(sw*kx),h/(sh*ky));
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(a,sx*kx,sy*ky,sw*kx,sh*ky,x+(w-sw*kx*q)/2,y+(h-sh*ky*q)/2,sw*kx*q,sh*ky*q);ctx.restore();return true;
 }
 function oval(x,y,rx,ry){ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();}
 function clippedImage(id,source,x,y,w,h,points){ctx.save();ctx.beginPath();points.forEach(([a,b],i)=>i?ctx.lineTo(x+a*w/100,y+b*h/100):ctx.moveTo(x+a*w/100,y+b*h/100));ctx.closePath();ctx.clip();image(id,source,x,y,w,h);ctx.restore();}
 function label(s,x,y,size=16,color=INK,align='center',maxWidth=Infinity,tracking=0){
  if(s==null)return;ctx.save();const chars=[...String(s)];ctx.font=`normal ${size}px ${font()}`;
  const natural=ctx.measureText(String(s)).width+Math.max(0,chars.length-1)*tracking;
  if(natural>maxWidth){const ratio=maxWidth/natural;size*=ratio;tracking*=ratio;ctx.font=`normal ${size}px ${font()}`;}
  const m=ctx.measureText(String(s)),baseline=y+((m.actualBoundingBoxAscent??size*.8)-(m.actualBoundingBoxDescent??size*.2))/2;
  ctx.textBaseline='alphabetic';ctx.fillStyle=color;
  if(tracking){
   const widths=chars.map(ch=>ctx.measureText(ch).width),width=widths.reduce((a,b)=>a+b,0)+Math.max(0,chars.length-1)*tracking;
   let left=x-(align==='center'?width/2:align==='right'?width:0);ctx.textAlign='left';
   chars.forEach((ch,i)=>{ctx.fillText(ch,left,baseline);left+=widths[i]+tracking;});
  }else{ctx.textAlign=align;ctx.fillText(String(s),x,baseline);}ctx.restore();
 }
 function rect(x,y,w,h,fill,r=8,stroke){ctx.beginPath();roundedRectPath(ctx,x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
 function slice(id,xs,ys,dx,dy,size){for(let r=0;r<ys.length-1;r++)for(let k=0;k<xs.length-1;k++)image(id,[xs[k],ys[r],xs[k+1]-xs[k],ys[r+1]-ys[r]],dx[k],dy[r],dx[k+1]-dx[k]+.2,dy[r+1]-dy[r]+.2,'stretch',size);}
 function panel(x,y,w,h,kind='paper'){
  if(kind==='photo'){
   const u=1/viewport().scale;ctx.save();ctx.shadowColor='#513c2838';ctx.shadowBlur=6*u;ctx.shadowOffsetY=3*u;rect(x,y,w,h,'#f6eedc',2*u,'#bda98666');ctx.restore();
  }else if(kind==='leather'){
   const cap=Math.min(h*.76,w/3);
   slice('journal-friends-ui',[234,330,611,707],[1499,1625],[x,x+cap,x+w-cap,x+w],[y,y+h]);
  }else{
   const e=Math.min(23,w/5,h/4);
   slice('journal-settings-panel',[28,138,800,912],[199,309,1457,1567],[x,x+e,x+w-e,x+w],[y,y+e,y+h-e,y+h],[941,1671]);
  }
 }
 function notePaper(x,y,w,h){
  const cap=Math.min(12/viewport().scale,w/4);
  slice('journal-play-single',[300,340,600,640],[65,155],[x,x+cap,x+w-cap,x+w],[y,y+h]);
 }
 // A loose paper card: use only the quiet fiber crop, never binding or covers.
 function leaf(x,y,w,h,style='plain'){
  const u=1/viewport().scale,r=7*u;
  if(style==='scrapbook'){
   // One paper silhouette and one contact shadow; no backing sheets or ghost rims.
   const points=[[0,4],[.16,2],[.34,3],[.5,1],[.66,3],[.84,2],[1,4]];
   const edge=()=>{
    ctx.beginPath();ctx.moveTo(x+3*u,y+7*u);
    for(const [t,d] of points)ctx.lineTo(x+3*u+t*(w-6*u),y+d*u);
    ctx.lineTo(x+w-2*u,y+h*.32);ctx.lineTo(x+w-3*u,y+h*.68);ctx.lineTo(x+w-3*u,y+h-8*u);
    for(const [t,d] of [...points].reverse())ctx.lineTo(x+3*u+t*(w-6*u),y+h-(7+d*.5)*u);
    ctx.lineTo(x+3*u,y+h*.68);ctx.lineTo(x+2*u,y+h*.32);ctx.closePath();
   };
   ctx.save();ctx.shadowColor='#49382055';ctx.shadowBlur=(9+paperBreath)*u;ctx.shadowOffsetY=(4+paperBreath*.6)*u;
   edge();ctx.fillStyle='#efdbb5';ctx.fill();ctx.shadowColor='transparent';ctx.clip();
   image('journal-crumpled-paper',null,x,y,w,h,'cover');
   const shade=ctx.createLinearGradient(x,y,x,y+h);shade.addColorStop(0,'#fff6dc44');shade.addColorStop(.4,'#fff6dc00');shade.addColorStop(1,'#be915022');
   ctx.fillStyle=shade;ctx.fillRect(x,y,w,h);
   ctx.restore();
   ctx.save();edge();ctx.strokeStyle='#a8834c80';ctx.lineWidth=.8*u;ctx.stroke();
   // Short stitched corners leave the central paper quiet for the live copy.
   ctx.strokeStyle='#b2956b88';ctx.lineWidth=.8*u;ctx.setLineDash([2*u,3*u]);
   for(const side of [-1,1]){
    const xx=x+w/2+side*(w/2-12*u);
    ctx.beginPath();ctx.moveTo(xx-side*24*u,y+13*u);ctx.lineTo(xx,y+13*u);ctx.lineTo(xx,y+40*u);ctx.stroke();
    ctx.beginPath();ctx.moveTo(xx,y+h-45*u);ctx.lineTo(xx,y+h-18*u);ctx.lineTo(xx-side*24*u,y+h-18*u);ctx.stroke();
   }ctx.restore();return;
  }
  ctx.save();ctx.shadowColor='#142d3280';ctx.shadowBlur=(12+paperBreath)*u;ctx.shadowOffsetY=(6+paperBreath*.6)*u;
  rect(x,y,w,h,'#eedcba',r);ctx.shadowColor='transparent';
  ctx.beginPath();roundedRectPath(ctx,x,y,w,h,r);ctx.clip();
  image('journal-album-paper',[130,70,710,1370],x,y,w,h,'cover');
  const wash=ctx.createLinearGradient(x,y,x+w,y+h);
  wash.addColorStop(0,'#fff6dc22');wash.addColorStop(.55,'#fff6dc00');wash.addColorStop(1,'#c69e6030');
  ctx.fillStyle=wash;ctx.fillRect(x,y,w,h);ctx.restore();
  ctx.save();ctx.beginPath();roundedRectPath(ctx,x+.7*u,y+.7*u,w-1.4*u,h-1.4*u,r);
  ctx.strokeStyle='#a2834b66';ctx.lineWidth=.8*u;ctx.stroke();
  ctx.beginPath();roundedRectPath(ctx,x+3*u,y+3*u,w-6*u,h-6*u,5*u);
  ctx.strokeStyle='#fff6df88';ctx.lineWidth=u;ctx.stroke();ctx.restore();
 }
 function round(x,y,w,h,glyph,disabled=false){
  ctx.save();if(disabled)ctx.globalAlpha*=.4;
  const d=Math.min(w,h);image('journal-friends-ui',[232,1374,112,112],x+(w-d)/2,y+(h-d)/2,d,d);
  // The leather face is centered at (285,1426) in the source atlas.
  // Transparent padding and the lower-right shadow shift the crop center;
  // anchor glyphs to the visible inner rim, not the 112px image rectangle.
  icon(glyph,x+(w-d)/2+d*53/112,y+(h-d)/2+d*52/112,d*.48,CREAM);ctx.restore();
 }
 function fittedLabel(copy,size,maxWidth){
  ctx.save();ctx.font=`normal ${size}px ${font()}`;
  const natural=ctx.measureText(String(copy)).width;
  if(natural>maxWidth)size*=maxWidth/natural;
  ctx.font=`normal ${size}px ${font()}`;const width=ctx.measureText(String(copy)).width;ctx.restore();
  return {size,width};
 }
 // Icon and label are one centered content group, independent of button width.
 function iconLabel(copy,glyph,cx,cy,size,ink,maxWidth){
  const u=1/viewport().scale,d=20*u,gap=8*u,text=fittedLabel(copy,size,maxWidth-d-gap);
  const left=cx-(d+gap+text.width)/2;
  icon(glyph,left+d/2,cy,d,ink);
  label(copy,left+d+gap,cy,text.size,ink,'left');
 }
 function button(b){
  if(!ready())return false;
  const {x,y,w,h=50,label:copy,kind='main',disabled}=b,u=1/viewport().scale;
  if(kind==='hit-only')return true;
  if(kind==='top-nav'){const d=b.visualSize??38*u;round(x+(w-d)/2,y+(h-d)/2,d,d,b.navIcon,disabled);return true;}
  ctx.save();if(disabled)ctx.globalAlpha*=.46;if(b.pressed&&!disabled)ctx.translate(0,2*u);
  if(kind==='route-scroll'){
   // Quiet ink arrows keep the 44px target without competing with chapter keys.
   ctx.translate(x+w/2,y+h/2);ctx.rotate(Math.PI/2);icon(b.direction>0?'forward':'back',0,0,19*u,MUTED);ctx.restore();return true;
  }
  if(['capsule','home-shortcut','journal-arrow','route-arrow','route-scroll','setting-close','dismiss'].includes(kind)||b.icon==='back'&&w<80){
   const glyph=kind==='capsule'?'gear':kind==='home-shortcut'?'home':kind==='setting-close'||kind==='dismiss'?'close':b.direction>0?'forward':'back';
   const d=Math.min(w,h,48*u);if(kind==='route-scroll'){ctx.translate(x+w/2,y+h/2);ctx.rotate(Math.PI/2);round(-d/2,-d/2,d,d,glyph);}else round(x+(w-d)/2,y+(h-d)/2,d,d,glyph);ctx.restore();return true;
  }
  if(kind==='setting-toggle'){
   const compact=viewport().width<360,tw=(compact?78:88)*u,th=(compact?38:44)*u,copyX=x+(compact?35:42)*u;
   icon(['sound','music'].includes(b.action)?'sound':'spark',x+16*u,y+h/2,(compact?24:30)*u,'#8b7659');
   label(copy,copyX,y+h*.35,(compact?18:20)*u,INK,'left',w-(compact?124:145)*u);
   label(b.action==='music'?'轻柔的旅途音乐':b.action==='sound'?'操作与伙伴的声音':'减少翻页与飞行动画',copyX,y+h*.72,(compact?10:11)*u,MUTED,'left',w-(compact?121:140)*u);
   image('journal-settings-ui',b.on?[620,422,315,155]:[620,627,315,155],x+w-tw,y+(h-th)/2,tw,th);
   label(b.on?'开':'关',x+w-tw*(b.on?.72:.30),y+h/2,12*u,b.on?CREAM:MUTED);ctx.restore();return true;
  }
  const secondary=['light','setting-link','journal-link','setting-nav'].includes(kind)&&b.action!=='restart';
  if(kind==='home-primary'){
   const f=homeMotion;
   if(f&&!b.pressed){ctx.translate(x+w/2,y+h/2);ctx.scale(f.scale,f.scale);ctx.translate(-x-w/2,-y-h/2);}
   // Stretch only the quiet leather center; rounded ends and rivets stay round.
   const cap=h*165/265;
   slice('journal-home-ui',[60,225,720,885],[950,1215],[x,x+cap,x+w-cap,x+w],[y,y+h]);
   if(f?.gleam>0){
    ctx.save();ctx.beginPath();roundedRectPath(ctx,x+5*u,y+5*u,w-10*u,h-10*u,(h-10*u)/2);ctx.clip();
    const cx=x-w*.3+f.sweep*w*1.6,band=w*.18,shine=ctx.createLinearGradient(cx-band,y,cx+band,y+h);
    shine.addColorStop(0,'#ffe9aa00');shine.addColorStop(.5,'#ffe9aa');shine.addColorStop(1,'#ffe9aa00');
    ctx.globalAlpha*=f.gleam;ctx.fillStyle=shine;ctx.fillRect(x,y,w,h);ctx.restore();
   }
  }
  else if(kind==='tool'||kind==='tool-main')slice('journal-play-single',[25,80,263,318],[1456,1602],[x,x+18*u,x+w-18*u,x+w],[y,y+h]);
  else if(kind==='setting-link'||kind==='setting-primary'){
   const sy=kind==='setting-primary'?1403:1016,sh=kind==='setting-primary'?207:190,cap=Math.min(24*u,w/4);
   image('journal-settings-ui',[10,sy,100,sh],x,y,cap,h);
   image('journal-settings-ui',[370,sy,390,sh],x+cap,y,w-2*cap,h);
   image('journal-settings-ui',[835,sy,95,sh],x+w-cap,y,cap,h);
  }else {panel(x,y,w,h,secondary?'paper':'leather');if(b.albumStyle){ctx.save();ctx.globalAlpha=.12;rect(x+2*u,y+2*u,w-4*u,h-4*u,'#d8a46b',h/2);ctx.restore();}}
  const ink=secondary?INK:CREAM,glyph=b.navIcon??b.icon;
  if(kind==='tool'||kind==='tool-main'){
   const tall=h/u>=55;
   if(tall){
    icon(glyph==='bulb'?'spark':glyph,x+w/2,y+h*.32,20*u,ink);
    label(copy,x+w/2,y+h*.73,16*u,ink,'center',w-12*u);
   }else iconLabel(copy,glyph==='bulb'?'spark':glyph,x+w/2,y+h/2,16*u,ink,w-24*u);
  }else{
   const size=(b.fontSize??(w<180?16:20))*u;
   if(glyph)iconLabel(copy,glyph==='next'?'forward':glyph,x+w/2,y+h/2,size,ink,w-32*u);
   else label(copy,x+w/2,y+h/2,size,ink,'center',w-32*u);
  }
  ctx.restore();return true;
 }
 // Fixed settings, then play-only help and the scene exit; system capsule stays native.
 function nav(ui,add){
  const g=journalNavigationLayout(viewport(),ui.mode==='play'?3:2),secondary=journalNavigationSecondary(ui);
  const common={y:g.y,w:g.d,h:g.d,kind:'top-nav',visualSize:g.visualSize};
  add({...common,id:'menu',label:'设置',x:g.x,navIcon:'gear',action:'menu'});
  if(secondary)add({...common,...secondary,x:g.x+g.d+g.gap});
  if(ui.mode==='play')add({...common,id:'back',label:'返回航线',x:g.x+2*(g.d+g.gap),navIcon:'back',action:'chapter'});
  return g.contentTop;
 }
 function background(mode,w,h){
  if(!ready())return false;
  const id='journal-play-sky';
  image(id,null,0,0,w,h,'cover');return true;
 }
 function stamp(s,x,y,w,size=15,paper=false){ctx.save();ctx.translate(x,y);ctx.rotate(-.045);if(paper)rect(-w/2-3,-size*.9-3,w+6,size*1.8+6,'#f3dfb8',1);ctx.strokeStyle='#a16c50';ctx.lineWidth=1;ctx.strokeRect(-w/2,-size*.9,w,size*1.8);label(s,0,0,size,'#a16c50','center',w-12);ctx.restore();}
 function home(ui,add){
  const v=viewport(),u=1/v.scale,g=journalHomeLayout(v,nav(ui,add));
  const {top,titleW:tw,titleH:th,shipY:sy,shipW:sw,shipH:sh,width:bw,buttonY:by,buttonH:bh,navY:ny,navH:nh}=g;
  const compact=bw/u<260,titleSize=Math.min(38*u,tw*.14),entrySize=Math.min(18*u,bw*.059);
  clippedImage('journal-home-ui',[130,35,680,270],195-tw/2,top,tw,th,[[0,35],[5,23],[35,15],[42,0],[55,0],[63,17],[96,27],[99,41],[97,90],[93,99],[73,91],[52,86],[32,90],[6,99],[2,87]]);
  label('星际拼客',195,top+th*.56,titleSize,INK,'center',tw*.74);
  const motion=homeMotion=journalHomeFrame(ui.ambientTime??ui.time,journalSkyActive(ui.mode,ui.reduced,ui.modal));
  ctx.save();ctx.translate(0,motion.shipY*u);
  clippedImage('journal-home-ui',[66,286,814,650],195-sw/2,sy,sw,sh,[[0,4],[39,4],[41,0],[59,0],[61,4],[100,4],[100,100],[0,100]]);
  if(motion.glow){
   const hx=195+sw*.17,hy=sy+sh*.46,rx=sw*.075,ry=sh*.15;
   ctx.save();ctx.save();ctx.translate(hx,hy);ctx.scale(rx,ry);ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.restore();ctx.clip();
   const light=ctx.createRadialGradient(hx,hy,0,hx,hy,ry);
   light.addColorStop(0,'#ffd384');light.addColorStop(1,'#ffd38400');
   ctx.globalAlpha=motion.glow;ctx.fillStyle=light;ctx.fillRect(hx-rx,hy-ry,rx*2,ry*2);
   ctx.fillStyle='#ffe6a3';for(const d of motion.dust){ctx.globalAlpha=d.alpha;ctx.beginPath();ctx.arc(hx+d.x*rx,hy+d.y*ry,.8*u,0,Math.PI*2);ctx.fill();}ctx.restore();
  }
  const target=continuationLevel(ui.save,catalog),ch=catalog.chapterFor(target??unlocked(ui.save,catalog)),levels=catalog.chapterLevels(ch),done=levels.filter(l=>ui.save.cleared[l.id]).length;
  // Completed progress belongs to the save, not the next action (which may be a replay).
  let completedLevel=0;
  for(const level of catalog.levels){if(!ui.save.cleared[level.id])break;completedLevel=level.id;}
  const status=completedLevel?`已完成第 ${String(completedLevel).padStart(2,'0')} 关`:'旅途即将启程';
  const plaqueCenter=sy+sh*.888,lineGap=Math.max(9*u,sh*.06);
  label(status,195,plaqueCenter-lineGap/2,Math.max(10*u,Math.min(14*u,sw*.045)),INK,'center',sw*.60);
  label(`当前航站 · ${ch.name}`,195,plaqueCenter+lineGap/2,Math.max(8*u,Math.min(10*u,sw*.033)),MUTED,'center',sw*.60);
  if(done===levels.length)stamp(target===null?'满载而归':'本站完成',195+sw*.23,sy+sh*.20,sw*.31,Math.min(13*u,sw*.045),true);
  ctx.restore();
  add({id:'home-continue',label:target===null?'回看救援旅途':ui.hasStarted?`继续第 ${String(target).padStart(2,'0')} 关`:'开始救援',x:195-bw/2,y:by,w:bw,h:bh,kind:'home-primary',action:'continue',fontSize:Math.min(25,bw/u*.076)});
  const next=catalog.levels.find(l=>l.id===target),challenge=next?.challenge;
  const note=next?`${challenge?`${challenge.limit}${challenge.kind==='time'?'秒':'步'}挑战 · `:''}${next.pieces.length} 位伙伴 · 填满 ${next.board.length} 格`:'六站回忆，满载而归';
  if(ui.saveWarning)notePaper(195-bw/2,by+bh,bw,24*u);
  label(ui.saveWarning||note,195,by+bh+11*u,10*u,ui.saveWarning?'#944e39':MUTED,'center',bw-16*u);
  // Rebuild the paper panel around independent square icon crops. Compressing
  // the whole atlas would squash the circular badges on wide, short screens.
  const nx=195-bw/2,edge=30*u;
  slice('journal-home-ui',[26,126,816,916],[1225,1325,1515,1615],[nx,nx+edge,nx+bw-edge,nx+bw],[ny,ny+edge,ny+nh-edge,ny+nh]);
  // Cover the atlas's baked icons before laying out circular badges separately.
  ctx.save();ctx.beginPath();roundedRectPath(ctx,nx+11*u,ny+11*u,bw-22*u,nh-22*u,12*u);ctx.clip();
  image('journal-home-ui',[280,155,360,90],nx,ny,bw,nh,'cover');ctx.restore();
  for(const px of [nx+16*u,nx+bw-16*u])for(const py of [ny+15*u,ny+nh-18*u]){
   ctx.save();ctx.beginPath();ctx.arc(px,py,5*u,0,Math.PI*2);ctx.clip();image('journal-home-ui',[60,1255,40,40],px-6*u,py-6*u,12*u,12*u);ctx.restore();
  }
  const iconSize=Math.min(bw*.27,nh-50*u),iconY=ny+(nh-iconSize-38*u)/2;
  const met=catalog.friends.filter(f=>ui.save.cleared[f.level]).length,fragments=catalog.chapters.reduce((n,ch)=>n+(catalog.postcardProgress(ui.save,ch.id)?.count??0),0);
  for(const [i,[name,id,action,note]]of [['航线','home-route','chapter',compact?`${catalog.chapters.length}章·${catalog.levels.length}关`:`${catalog.chapters.length} 章 · ${catalog.levels.length} 关`],['伙伴','home-friends','friends',compact?`${met}/${catalog.friends.length}位`:`已相遇 ${met} / ${catalog.friends.length} 位`],['相册','home-album','album',compact?`${fragments}/24块`:`已收集 ${fragments} / 24 块`]].entries()){
   const x=195-bw/2+bw*(.05+i*.315),w=bw*.27;
   const cx=x+w/2;
   ctx.save();ctx.translate(0,motion.icons[i]*u);ctx.beginPath();ctx.arc(cx,iconY+iconSize/2,iconSize*.49,0,Math.PI*2);ctx.clip();
   image('journal-home-ui',[[83,1273,232,232],[356,1273,232,232],[632,1273,232,232]][i],cx-iconSize/2,iconY,iconSize,iconSize);ctx.restore();
   if(i<2){ctx.save();ctx.strokeStyle='#aa825845';ctx.lineWidth=u;ctx.beginPath();ctx.moveTo(x+w+bw*.0225,ny+20*u);ctx.lineTo(x+w+bw*.0225,ny+nh-20*u);ctx.stroke();ctx.restore();}
   add({id,label:name,x,y:ny+4*u,w,h:nh-8*u,kind:'hit-only',action});
   label(name,cx,iconY+iconSize+11*u,Math.max(13*u,entrySize),INK,'center',w);
   label(note,cx,iconY+iconSize+27*u,10*u,MUTED,'center',w-4*u);
   if(i===1&&catalog.friends.some(f=>ui.save.unreadFriends?.[f.level])){ctx.save();ctx.fillStyle='#bd7251';ctx.beginPath();ctx.arc(cx+iconSize*.45,iconY+3*u,3*u,0,Math.PI*2);ctx.fill();ctx.restore();}
  }
 }
 // Scrolling is session-only. The same bounds drive painting and pointer input.
 function routeGeometry(ui){
  const v=viewport(),u=1/v.scale,H=v.logicalHeight,ch=catalog.chapters.find(ch=>ch.id===ui.chapterId),ls=catalog.chapterLevels(ch),ring=ls.length===6;
  const top=Math.max(journalNavigationLayout(v).contentTop+(v.width<360?139:163)*u,((v.width<360?184:232)-v.offsetY)*u),bottom=H-(v.width<360?146:158)*u,step=(v.width<360?110:ring?85:116)*u,endSpace=(ring?190:100)*u;
  const max=Math.max(0,endSpace+(ls.length-1)*step+100*u-(bottom-top));
  const current=continuationLevel(ui.save,catalog),target=Math.min(ls.length-1,Math.max(0,(current??unlocked(ui.save,catalog))-ch.start));
  const targetY=Math.min((bottom-top)*.82,bottom-top-50*u);
  const complete=ls.every(l=>ui.save.cleared[l.id]),initial=complete?0:Math.min(max,Math.max(0,endSpace+(ls.length-1-target)*step-targetY));
  const offset=Math.min(max,Math.max(0,ui.routeScroll?.chapterId===ch.id?ui.routeScroll.offset:initial));
  // Alternate banks so tall islands and completion tabs never stack on one side.
  const xs=ring?[.70,.30,.70,.30,.70,.30]:[.69,.30,.68,.31,.69,.32,.70,.31,.68,.30,.69,.32];
  return {top,bottom,max,offset,initial,step,endSpace,points:ls.map((l,i)=>({l,x:Math.min(310,Math.max(94,390*xs[i%xs.length])),y:top+endSpace+(ls.length-1-i)*step-offset}))};
 }
 // Small ink stamps share the muted green linework of the approved route dock.
 function routeCollectionIcon(kind,x,y,d){
  ctx.save();ctx.translate(x,y);ctx.scale(d/32,d/32);ctx.strokeStyle='#758368';ctx.lineWidth=1.1;ctx.setLineDash([1,2]);ctx.beginPath();ctx.arc(0,0,16,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.lineWidth=1.6;
  if(kind==='friends'){
   ctx.strokeRect(-9,-6,7,13);ctx.strokeRect(3,-8,7,9);ctx.beginPath();ctx.moveTo(-7,4);ctx.lineTo(0,4);ctx.moveTo(5,-5);ctx.lineTo(8,-5);ctx.stroke();
  }else{
   ctx.strokeRect(-10,-7,20,14);ctx.beginPath();ctx.moveTo(3,-5);ctx.lineTo(3,5);ctx.moveTo(-8,4);ctx.lineTo(-5,-2);ctx.lineTo(0,4);ctx.moveTo(6,-3);ctx.lineTo(8,-3);ctx.moveTo(6,1);ctx.lineTo(8,1);ctx.stroke();
  }ctx.restore();
 }
 // The leather ribbon is already part of the atlas. Overlay pigment and a
 // contact shadow only: never resample, cut out or move the baked paper edges.
 function departureAccent(x,y,q,u,time,enabled){
  if(!enabled)return;
  const f=journalDepartureFrame(time,true),w=194*q,h=49*q;
  ctx.save();ctx.fillStyle=`rgba(60,36,19,${.10+.09*f.depth})`;
  oval(x,y+34*q,82*q,(3+3*f.depth)*q);
  ctx.save();ctx.globalAlpha*=.035+.045*f.depth;ctx.fillStyle='#f5d597';
  ctx.beginPath();roundedRectPath(ctx,x-w/2,y-h/2,w,h,h/2);ctx.fill();ctx.restore();
  if(f.gleam>0){
   ctx.save();ctx.beginPath();roundedRectPath(ctx,x-w/2,y-h/2,w,h,h/2);ctx.clip();
   const cx=x-w*.8+f.sweep*w*1.6,band=w*.30;
   const shine=ctx.createLinearGradient(cx-band,y-h,cx+band,y+h);
   shine.addColorStop(0,'#f8d89100');shine.addColorStop(.42,'#f8d89120');
   shine.addColorStop(.5,'#ffedb77a');shine.addColorStop(.58,'#f8d89120');shine.addColorStop(1,'#f8d89100');
   ctx.globalAlpha*=f.gleam;ctx.fillStyle=shine;ctx.fillRect(x-w/2,y-h/2,w,h);ctx.restore();
  }
  for(const d of f.dust){
   ctx.globalAlpha=d.alpha;ctx.fillStyle='#f8d891';ctx.beginPath();
   ctx.arc(x+d.x*w,y+d.y*h,Math.min(1.1*u,d.r*u),0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
 }
 // Small pendant padlock: open arch, shaped brass body and engraved keyhole.
 // Vector strokes stay crisp on both hosts; no square backing plate or glow.
 function routePadlock(x,y,u){
  ctx.save();ctx.translate(x,y);ctx.scale(u,u);ctx.globalAlpha*=.86;
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle='#8d7653';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(-3.5,-1);ctx.lineTo(-3.5,-5);
  ctx.bezierCurveTo(-3.5,-10,3.5,-10,3.5,-5);ctx.lineTo(3.5,-1);ctx.stroke();
  ctx.strokeStyle='#e8d4ab';ctx.lineWidth=.55;
  ctx.beginPath();ctx.moveTo(-2.8,-4);ctx.lineTo(-2.8,-5);
  ctx.bezierCurveTo(-2.8,-8.5,2.7,-8.5,2.7,-5);ctx.stroke();
  const brass=ctx.createLinearGradient(-5,-2,5,9);
  brass.addColorStop(0,'#d7bf8b');brass.addColorStop(.5,'#baa071');brass.addColorStop(1,'#967d55');
  ctx.beginPath();ctx.moveTo(-4.5,-2);ctx.quadraticCurveTo(-6,-2,-6,0);
  ctx.lineTo(-5.5,6);ctx.quadraticCurveTo(0,10,5.5,6);ctx.lineTo(6,0);
  ctx.quadraticCurveTo(6,-2,4.5,-2);ctx.closePath();
  ctx.fillStyle=brass;ctx.fill();ctx.strokeStyle='#8b7351';ctx.lineWidth=.8;ctx.stroke();
  ctx.strokeStyle='#ead6ae';ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(-4.5,-.5);ctx.lineTo(4.5,-.5);ctx.stroke();
  ctx.fillStyle='#705b3f';ctx.beginPath();ctx.arc(0,2,1.15,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='#705b3f';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,2.8);ctx.lineTo(0,5);ctx.stroke();
  ctx.restore();
 }
 // A dry sage-ink completion stamp sits on the island, not on an action button.
 function routeCompletedStamp(x,y,u){
  ctx.save();ctx.translate(x,y);ctx.rotate(-.045);
  notePaper(-34*u,-12*u,68*u,24*u);
  ctx.strokeStyle='#68745a';ctx.lineWidth=.85*u;ctx.globalAlpha*=.90;
  ctx.strokeRect(-31*u,-9*u,62*u,18*u);
  ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=1.5*u;
  ctx.beginPath();ctx.moveTo(-25*u,0);ctx.lineTo(-22*u,3*u);ctx.lineTo(-17*u,-3*u);ctx.stroke();
  label('已通关',6*u,0,10*u,'#59694e','center',39*u);
  ctx.restore();
 }
 function route(ui,add){
  const v=viewport(),u=1/v.scale,H=v.logicalHeight,preview=ui.mode==='preview-route',start=nav(ui,add);
  const ch=catalog.chapters.find(ch=>ch.id===ui.chapterId),ls=catalog.chapterLevels(ch),current=continuationLevel(ui.save,catalog),frontier=unlocked(ui.save,catalog),done=ls.filter(l=>ui.save.cleared[l.id]).length;
  const small=v.width<360,hy=Math.max(start+12*u,((small?69:89)-v.offsetY)*u),tw=Math.min((small?280:314)*u,390-40*u),th=(small?88:108)*u;
  const tx=195-tw/2,cap=75*th/260,titleWidth=tw-140*u;
  // Extend only the quiet paper between the ends and the central star.
  // Rivets, leaf decorations and the star keep their original proportions.
  slice('journal-route-ui',[275,350,440,515,605,680],[26,286],[tx,tx+cap,195-cap/2,195+cap/2,tx+tw-cap,tx+tw],[hy,hy+th],[941,1671]);
  label(ch.name,195,hy+th*.50,(small?24:29)*u,INK,'center',titleWidth);
  label(['Mint Star','Echo Star','Ring Star','Turntable Star','Twin Star','Dawn Star'][ch.id-1],195,hy+th*.71,(small?10:12)*u,MUTED,'center',titleWidth);
  const progress=preview?'开发试玩 · 不保存进度':frontier<ch.start?`完成第 ${ch.start-1} 关后解锁`:done===ls.length?`本章完成 · ${done} / ${ls.length}`:`已完成 ${done} / ${ls.length}`;
  const progressSize=(small?10:12)*u,progressWidth=fittedLabel(progress,progressSize,184*u).width+20*u;
  stamp(progress,195,hy+th+11*u,progressWidth,progressSize,true);
  for(const d of [-1,1]){const neighbor=catalog.chapters.find(ch2=>ch2.id===ch.id+d);add({id:neighbor?'chapter-'+neighbor.id:'chapter-edge-'+d,label:neighbor?`浏览${neighbor.name}`:'没有更多航线',x:d<0?tx+14*u:tx+tw-58*u,y:hy+th*.62-22*u,w:44*u,h:44*u,kind:'route-arrow',direction:d,disabled:!neighbor,action:neighbor?(preview?'preview-chapter:':'chapter:')+neighbor.id:''});}
  const g=routeGeometry(ui),alive=journalSkyActive(ui.mode,ui.reduced,ui.modal),elapsed=ui.routeElapsed??1200;
  // Rank against the entry viewport, not the changing scroll window. Hit boxes
  // stay generous and stationary while the paper artwork rises by at most 8px.
  const firstVisible=g.points.findIndex(p=>p.y+g.offset-g.initial<=g.bottom+60*u);
  const pts=g.points.map((p,i)=>{
   const f=journalRouteNodeFrame(elapsed,i-Math.max(0,firstVisible),p.l.id===current,alive);
   return {...p,hitY:p.y,y:p.y+f.y*u,alpha:f.alpha};
  });
  const depth=journalRouteDepth((g.offset-g.initial)*v.scale,!ui.reduced).trail*u;
  ctx.save();ctx.beginPath();ctx.rect(8,g.top,374,g.bottom-g.top);ctx.clip();
  const camera=journalRouteCamera(ui.routeDeparture);ctx.translate(camera.dx,camera.dy);ctx.scale(camera.scale,camera.scale);
  ctx.lineWidth=2*u;ctx.setLineDash([2*u,7*u]);
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i];
   if(Math.max(a.y,b.y)<g.top||Math.min(a.y,b.y)>g.bottom)continue;
   ctx.globalAlpha=Math.min(a.alpha,b.alpha);ctx.strokeStyle=ui.save.cleared[a.l.id]?'#a98a53':'#bba880';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.bezierCurveTo(a.x,a.y-g.step*.5+depth,b.x,b.y+g.step*.5+depth,b.x,b.y);ctx.stroke();
   // Only already traveled, unlocked edges lead into the continue destination.
   if(alive&&ui.save.cleared[a.l.id]&&b.l.id<=frontier&&b.l.id<=current){
    ctx.save();
    for(const dot of journalRouteFlow(ui.ambientTime??ui.time,a,b,g.step,depth)){
     ctx.globalAlpha=dot.alpha*.20*Math.min(a.alpha,b.alpha);ctx.fillStyle='#dfb96c';ctx.beginPath();ctx.arc(dot.x,dot.y,3.5*u,0,Math.PI*2);ctx.fill();
     ctx.globalAlpha=dot.alpha*Math.min(a.alpha,b.alpha);ctx.fillStyle='#ffe8af';ctx.beginPath();ctx.arc(dot.x,dot.y,1.2*u,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
   }
  }ctx.globalAlpha=1;ctx.setLineDash([]);
  if(ls.length===6){
   const ey=g.top+52*u-g.offset;image('journal-route-ring',null,195-48*u,ey-34*u,96*u,72*u,'contain');label('旅途终点',195,ey+42*u,12*u,CREAM);
  }
  for(const {l,x,y,hitY:anchorY,alpha}of pts){
   if(y<g.top-130*u||y>g.bottom+130*u)continue;
   const active=l.id===current,completed=!!ui.save.cleared[l.id],locked=!preview&&l.id>frontier,a=ISLANDS[active?5:[0,1,4,3,2][(l.id-1)%5]],size=(small?132:ls.length===6?144:156)*u,q=size/a[2],left=x-(a[4]-a[0])*q,ty=y-(a[5]-a[1])*q;
   // The departure ribbon is part of the same hit target as its number badge.
   const hitW=(active?76:44)*u,hitH=(active?64:44)*u,hitY=anchorY-22*u;
   if(hitY>=g.top&&hitY+hitH<=g.bottom)add({id:'level-'+l.id,label:`第 ${String(l.id).padStart(2,'0')} 关 · ${locked?'未解锁':completed?'已完成，可重玩':preview?'试玩':'出发'}`,number:String(l.id).padStart(2,'0'),x:x-hitW/2,y:hitY,w:hitW,h:hitH,kind:'hit-only',dragThrough:true,routeNode:true,disabled:locked,action:(preview?'preview-level:':'level:')+l.id});
   ctx.save();ctx.globalAlpha=alpha;
   ctx.save();if(locked)ctx.globalAlpha*=.62;else if(completed&&!active)ctx.globalAlpha*=.80;image('journal-route-islands',a.slice(0,4),left,ty,size,a[3]*q,'stretch',[1536,1024]);ctx.restore();
   ctx.save();if(locked)ctx.globalAlpha*=.82;
   const badgeScale=size/(156*u);
   label(String(l.id).padStart(2,'0'),x,y-(locked?7*badgeScale:2)*u,(locked?16*badgeScale:completed&&!active?18:19)*u,locked?'#7a6248':completed&&!active?'#68705a':INK);ctx.restore();
   if(active){
    departureAccent(x,y+67*q,q,u,elapsed+350,!locked&&journalSkyActive(ui.mode,ui.reduced,ui.modal));
    // Text is painted after the gleam so its cream ink stays readable.
    label(preview?'试玩':'出发',x,y+67*q,11*u,CREAM);
   }
   else if(completed)routeCompletedStamp(x,y+24*u,u);
   // Number and lock share the badge axis and stay inside its paper circle.
   if(locked)routePadlock(x,y+9*badgeScale*u,.72*badgeScale*u);
   if(l.challenge){ctx.save();if(locked)ctx.globalAlpha*=.70;else if(completed&&!active)ctx.globalAlpha*=.80;const cy=ty+a[3]*q+9*u;rect(x-32*u,cy-8*u,64*u,16*u,'#f1e4bf',2*u,'#b89c70');label(`${l.challenge.limit} ${l.challenge.kind==='time'?'秒':'步'}`,x,cy,10*u,MUTED);ctx.restore();}
   ctx.restore();
  }ctx.restore();
  if(g.max>0){const track=g.bottom-g.top,thumb=Math.max(26*u,track*track/(track+g.max));rect(378,g.top,2*u,track,'#ad956c33',u);rect(378,g.top+(track-thumb)*g.offset/g.max,2*u,thumb,'#aa8c58aa',u);}
  // Keep explicit controls for keyboard/assistive navigation as well as swiping.
  for(const d of [-1,1])add({id:d<0?'route-up':'route-down',label:d<0?'向上浏览航线':'向下浏览航线',x:d<0?28:318,y:H-(small?141:153)*u,w:44*u,h:44*u,kind:'route-scroll',direction:d,disabled:d<0?g.offset<=0:g.offset>=g.max,action:d<0?'route-up':'route-down'});
  label('上下滑动，继续探索',195,H-(small?119:131)*u,11*u,MUTED);
  const dh=(small?76:88)*u,dy=H-dh-13*u;
  ctx.save();ctx.shadowColor='#49382038';ctx.shadowBlur=(7+paperBreath)*u;ctx.shadowOffsetY=(3+paperBreath*.6)*u;rect(17,dy+3*u,356,dh-6*u,'#e6d0a9',10*u);ctx.restore();
  slice('journal-route-ui',[32,120,823,911],[1416,1642],[14,14+24*u,376-24*u,376],[dy,dy+dh],[941,1671]);
  if(preview){add({id:'preview-exit',label:'退出试玩选关',x:35,y:dy+8*u,w:320,h:dh-16*u,kind:'hit-only',action:'preview-exit'});icon('back',65,dy+dh/2,24*u,'#758368');label('退出试玩选关',102,dy+dh*.36,18*u,INK,'left');label('正式进度不变',102,dy+dh*.68,11*u,MUTED,'left');return;}
  ctx.save();ctx.strokeStyle='#b69a6e66';ctx.lineWidth=u;ctx.beginPath();ctx.moveTo(195,dy+16*u);ctx.lineTo(195,dy+dh-16*u);ctx.stroke();ctx.restore();
  const localFriends=catalog.friends.filter(f=>f.chapterId===ch.id),friends=localFriends.length?localFriends:catalog.friends,card=catalog.postcardProgress(ui.save,ch.id);
  for(const [i,[id,title,caption,action]]of [['friends',localFriends.length?'伙伴':'全部伙伴',`已相遇 ${friends.filter(f=>ui.save.cleared[f.level]).length} / ${friends.length}`,'friends'],['postcard','明信片',`碎片 ${card?.count??0} / 4`,'postcard:'+ch.id]].entries()){
   const x=20+i*180,d=(small?29:34)*u,gap=8*u,textMax=170-32*u-d-gap;
   const heading=fittedLabel(title,(small?15:18)*u,textMax),detail=fittedLabel(caption,(small?10:11)*u,textMax);
   const left=x+(158-d-gap-Math.max(heading.width,detail.width))/2,tx=left+d+gap;
   add({id,label:title,x,y:dy+8*u,w:170,h:dh-16*u,kind:'hit-only',action});
   routeCollectionIcon(id,left+d/2,dy+dh/2,d);icon('forward',x+158,dy+dh/2,11*u,INK);
   label(title,tx,dy+dh*.36,heading.size,INK,'left');label(caption,tx,dy+dh*.66,detail.size,MUTED,'left');
  }
 }
 function travel(ui,add){
  const v=viewport(),u=1/v.scale,H=v.logicalHeight,ch=catalog.chapters.find(ch=>ch.id===ui.chapterId+1)??catalog.chapters[catalog.chapters.length-1];
  const t=Math.min(1,(ui.chapterTransition?.elapsed??0)/1320);panel(40,H*.12,310,110*u);label('正在驶向下一站',195,H*.12+32*u,18*u);label(ch.name,195,H*.12+76*u,31*u);
  ctx.save();ctx.setLineDash([4*u,8*u]);ctx.strokeStyle='#e5c58b';ctx.lineWidth=2*u;ctx.beginPath();ctx.moveTo(45,H*.81);ctx.bezierCurveTo(270,H*.75,110,H*.5,345,H*.36);ctx.stroke();ctx.restore();
  const y=H*(.53-.08*t),w=294;image('journal-home-ui',[66,286,814,650],195-w/2,y-w*.4,w,w*.798,'contain');
  label(catalog.chapters.find(ch=>ch.id===ui.chapterId)?.name??'',65,H*.84,15*u,CREAM);
  add({id:'skip-travel',label:'跳过动画',x:115,y:H-75*u,w:160,h:44*u,action:'skip-travel',kind:'postcard-link'});
 }
 function arrival(ui,add){
  const v=viewport(),u=1/v.scale,H=v.logicalHeight,f=catalog.friends.find(f=>f.level===ui.arrivalLevel),ch=catalog.chapterFor(f.level),start=nav(ui,add);
  const y=Math.max(start,((v.height<650?78:110)-v.offsetY)*u),bottom=H-24*u;panel(18,y,354,bottom-y);label('伙伴归队！',195,y+42*u,32*u);
  const ph=Math.min(300,bottom-y-(ui.sceneBack==='result'?340:284)*u),py=y+83*u;
  image('journal-buddy-'+String(f.level).padStart(2,'0'),null,40,py,310,ph,'cover');label(f.name,195,py+ph+32*u,28*u);
  const quote=f.quote??f.description;label(quote,195,py+ph+70*u,15*u,MUTED,'center',302);
  stamp(`相遇于 ${ch.name} · 第 ${String(f.level).padStart(2,'0')} 关`,195,py+ph+111*u,270,12*u);
  add({id:'journey-next',label:ui.sceneBack==='result'?'继续航行':'收好，返回伙伴',x:55,y:bottom-66*u,w:280,h:46*u,action:ui.sceneBack==='result'?'journey-next':'scene-back'});
  if(ui.sceneBack==='result')add({id:'scene-back',label:'返回救援成果',x:120,y:bottom-116*u,w:150,h:44*u,kind:'light',action:'scene-back'});
 }
 function reward(ui,add){
  const r=ui.completionReward;if(!ready()||r?.kind!=='fragment-transfer')return false;
  const v=viewport(),u=1/v.scale,H=v.logicalHeight,ch=catalog.chapterFor(r.levelId),index=ch.milestones.indexOf(r.levelId);
  const fly=Math.max(0,Math.min(1,(r.elapsed-timing.fragmentReveal)/timing.fragmentFlight)),t=fly*fly*(3-2*fly),target={x:ui.mode==='chapter'?285:322,y:ui.mode==='chapter'?H-(v.width<360?51:57)*u:H-52*u};
  if(ui.mode==='reward')add({id:'reward-album',label:r.chapterEnd?'收下明信片':'查看相册',x:target.x-46*u,y:target.y-22*u,w:92*u,h:44*u,kind:'light',action:r.chapterEnd?'reveal-postcard':'album',fontSize:13});
  if(ui.mode==='reward'){panel(35,H*.19,320,H*.53);label('明信片碎片 +1',195,H*.19+36*u,25*u);label(`${ch.name} · ${r.count} / ${r.total}`,195,H*.72-25*u,16*u,MUTED);}
  if(fly<1){
   const side=150*u*(1-t*.83),x=195+(target.x-195)*t,y=H*.45+(target.y-H*.45)*t;
   ctx.save();ctx.translate(x,y);ctx.rotate(-.06+t*.16);panel(-side/2-7*u,-side/2-7*u,side+14*u,side+25*u,'photo');
   const crop=journalPostcardCrop(ch.id,index);image('journal-postcard-'+ch.id,crop.source,-side/2,-side/2,side,side,'stretch',crop.size);ctx.restore();
  }return true;
 }
 function result(ui,add){
  const v=viewport(),u=1/v.scale,H=v.logicalHeight,r=ui.save.pendingResult??{levelId:ui.level.id},ch=catalog.chapterFor(r.levelId),f=catalog.friends.find(f=>f.level===r.levelId),progress=catalog.postcardProgress(ui.save,ch.id);
  const start=nav(ui,add),y=Math.max(start+12*u,72*u),h=H-y-26*u;panel(22,y,346,h);
  label(`第 ${String(r.levelId).padStart(2,'0')} 关完成`,195,y+35*u,17*u,MUTED);label('满载出发',195,y+82*u,36*u);
  const ph=Math.min(190*u,h-255*u),py=y+114*u;
  if(f&&r.first)image('journal-buddy-'+String(f.level).padStart(2,'0'),null,48,py,294,ph,'contain');
  else image('journal-postcard-'+ch.id,null,82,py,226,ph,'contain');
  stamp(r.independent?'独立完成':'温柔相助',195,py+ph+27*u,160,14*u);
  let by=y+h-64*u;
  add({id:'next',label:r.levelId===ch.end?'收下旅途明信片':r.levelId===60?'回看救援旅途':f?.level===16&&r.first?'迎接桥桥归队':'继续下一关',x:52,y:by,w:286,h:48*u,action:'next'});
  by-=52*u;
  if(f&&r.first){add({id:'result-friends',label:`认识新伙伴 · ${f.name}`,x:52,y:by,w:286,h:44*u,kind:'light',action:'friends'});by-=50*u;}
  if(r.first&&progress?.collected.includes(r.levelId))add({id:'result-fragment',label:`明信片碎片 ${progress.count} / ${progress.total} · 查看`,x:52,y:by,w:286,h:44*u,kind:'light',action:'album'});
 }
 function screen(ui,add){
  if(!ready())return false;p.v=viewport();
  // Preserve the allocation-free scene handoff. Existing textures may be
  // reused during fades; new fabric surfaces are filled after the fade ends.
  fabricCacheReady=!ui.pageTransition;
  paperBreath=journalSkyActive(ui.mode,ui.reduced,ui.modal)?journalPaperBreath(ui.ambientTime??ui.time):0;
  if(paintJournalCollection(ui,add,p)){}
  else if(ui.mode==='home')home(ui,add);
  else if(['chapter','preview-route'].includes(ui.mode))route(ui,add);
  else if(ui.mode==='travel')travel(ui,add);
  else if(ui.mode==='arrival')arrival(ui,add);
  else if(ui.mode==='result')result(ui,add);
  else return false;
  // Storage errors must remain visible after replacing the legacy scene layer.
  if(ui.saveWarning&&ui.mode!=='home'){const u=1/p.v.scale,lines=ui.saveWarning.match(/.{1,14}/g)??[];panel(156,8*u,218,44*u);lines.slice(0,2).forEach((line,i)=>label(line,265,(lines.length>1?21+i*17:30)*u,11*u,'#944e39','center',200));}
  return true;
 }
 function hull(b){
  if(!ready())return false;
  if(!art['journal-cabin-complete'])return false;
  if(b.hullTall&&art['journal-cabin-tall']){
   const q=b.hullScale*.8,left=b.x-280*q,right=b.x+b.w+279*q;
   const strip=(xs,sy,sh,y,h)=>{
    let x=left;const widths=xs.slice(1).map((n,i)=>n-xs[i]),spare=right-left-(widths[0]+widths[2]+widths[4])*q;
    widths.forEach((sw,i)=>{const w=i%2?spare/2:sw*q;image('journal-cabin-tall',[xs[i],sy,sw,sh],x,y,w+.15,h+.15,'stretch',[1169,1345]);x+=w;});
   };
   strip([0,280,490,680,890,1169],0,444,b.y-444*q,444*q);
   strip([0,280,425,745,890,1169],998,347,b.y+b.h,347*q);
   for(const [sx,sw,x]of [[0,280,left],[890,279,b.x+b.w]])image('journal-cabin-tall',[sx,444,sw,554],x,b.y,sw*q+.15,b.h+.15,'stretch',[1169,1345]);
   return true;
  }
  // Source opening is [384,348]..[1152,752]. Preserve both complete side
  // silhouettes and stretch only the central bands around the live grid.
  const q=b.hullScale*.6,left=b.x-384*q,right=b.x+b.w+384*q;
  const strip=(xs,sy,sh,y,h)=>{
   let x=left;const widths=xs.slice(1).map((n,i)=>n-xs[i]);
   const spare=right-left-(widths[0]+widths[2]+widths[4])*q;
   widths.forEach((sw,i)=>{const w=i%2?spare/2:sw*q;image('journal-cabin-complete',[xs[i],sy,sw,sh],x,y,w+.15,h+.15,'stretch',[1536,1024]);x+=w;});
  };
  strip([0,384,650,886,1152,1536],0,348,b.y-348*q,348*q);
  strip([0,384,580,956,1152,1536],752,272,b.y+b.h,272*q);
  // Keep the portholes and lower machinery at their authored aspect ratio.
  // Only the quiet shoulder and lower wall bands absorb extra height.
  for(const [sx,x]of [[0,left],[1152,b.x+b.w]])slice('journal-cabin-complete',[sx,sx+384],[348,400,728,752],[x,x+384*q],[b.y,b.y+(b.h-328*q)/2,b.y+(b.h+328*q)/2,b.y+b.h],[1536,1024]);
  return true;
 }
 // Light masks follow the same source slices as the complete hull; never
 // tint the puzzle cells or move the cabin's structural edges.
 // The two lamp gradients are unit radius and never change, so they are built
 // once and reused. Rebuilding them every frame allocated eight gradient
 // shaders per frame and forced a driver flush on each composite switch.
 let glowDim=null,glowPigment=null;
 function cabinGlow(b,ui){
  if(ui.mode!=='play'||!journalSkyActive(ui.mode,ui.reduced,ui.modal)||ui.drag||ui.cabinMotion)return;
  const light=journalPlayFrame(ui.ambientTime??ui.time,true).light;
  const tall=b.hullTall&&!!art['journal-cabin-tall'],q=b.hullScale*(tall?.8:.6),left=b.x-(tall?280:384)*q;
  if(!glowDim){
   glowDim=ctx.createRadialGradient(0,0,0,0,0,1);glowDim.addColorStop(0,'#80603a');glowDim.addColorStop(.55,'#80603acc');glowDim.addColorStop(1,'#80603a00');
   glowPigment=ctx.createRadialGradient(0,0,0,0,0,1);glowPigment.addColorStop(0,'#ffe2a0');glowPigment.addColorStop(.45,'#f6cb7c99');glowPigment.addColorStop(1,'#f6cb7c00');
  }
  const glow=(x,y,rx,ry,strength)=>{
   ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
   // Modulate the printed lamp itself: a glow laid over an already bright
   // source hardly changes its appearance. Feather both passes at the edge.
   ctx.save();ctx.globalCompositeOperation='multiply';ctx.globalAlpha*=.48*(1-light)*strength;ctx.fillStyle=glowDim;
   ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
   ctx.globalCompositeOperation='screen';ctx.globalAlpha*=(.08+.5*light)*strength;ctx.fillStyle=glowPigment;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
  };
  for(const x of [left+(tall?158:268)*q,b.x+b.w+(tall?123:114)*q])glow(x,b.y-(tall?87:60)*q,32*q,42*q,1);
  for(const x of [b.x+b.w*.12,b.x+b.w*.88])glow(x,b.y-(tall?34:32)*q,50*q,13*q,1);
  const wy=tall?b.y+(652-444)/554*b.h:b.y+b.h/2-72*q;
  for(const x of [left+(tall?101:188)*q,b.x+b.w+(tall?172:194)*q])glow(x,wy,(tall?38:42)*q,(tall?67:62)*q,.65);
 }
 function board(ui){
  if(!ready())return false;const b=ui.geometry.board;
  image('journal-play-single',[160,435,620,370],b.x,b.y,b.w,b.h);
  for(const [x,y]of ui.level.board)rect(b.x+x*b.u+.7,b.y+y*b.u+.7,b.u-1.4,b.u-1.4,'#f3e5b807',1,'#9bada16b');
  return true;
 }
 function creature(piece,cells,shape,u,{selected=false,emphasized=false,happy=false,blink=0,seatGoal=false,seatSatisfied=false}={}){
  if(!ready())return false;
  const w=(Math.max(...cells.map(c=>c[0]))+1)*u,h=(Math.max(...cells.map(c=>c[1]))+1)*u;
  const pigments={A:'#a9c3a0',B:'#e6c986',C:'#c3b2c8',D:'#dea98d',E:'#a6c4cb',F:'#c3b2c8',G:'#dfb4ac'};
  // Local-space fabric survives floating and dragging. Reuse the bounded
  // artwork LRU; faces, selection outlines and placement cues stay live.
  const pad=Math.max(4,u*.24);
  cachedArtwork(['fabric',piece.id,cells,u],-pad,-pad,w+pad*2,h+pad*2,()=>{
  ctx.save();ctx.beginPath();replayPath(ctx,shape);ctx.shadowColor='#182b2866';ctx.shadowBlur=u*.09;ctx.shadowOffsetY=u*.06;
  ctx.fillStyle=pigments[piece.id]??'#b9c9ad';ctx.fill();ctx.shadowColor='transparent';ctx.clip();
  const idx={A:0,B:1,C:2,D:4,E:5,F:2,G:3}[piece.id]??0;
  ctx.globalAlpha*=.28;image('journal-washes',[idx*65,0,65,65],0,0,w,h,'stretch',[390,65]);ctx.restore();
  // A single fabric surface and perimeter seam; never draw boxes per cell.
  ctx.save();ctx.beginPath();replayPath(ctx,shape);ctx.clip();
  const light=ctx.createLinearGradient(0,0,w,h);light.addColorStop(0,'#fff5dc42');light.addColorStop(.55,'#fff5dc00');light.addColorStop(1,'#58493319');ctx.fillStyle=light;ctx.fillRect(0,0,w,h);
  const step=Math.max(4,u*.19);ctx.lineWidth=Math.max(.45,u*.012);ctx.strokeStyle='#fff5dc45';ctx.beginPath();
  for(let row=0;row<h/step;row++)for(let col=0;col<w/step;col++){
   const seed=(row*17+col*31)%13,x=(col+.16+seed*.045)*step,y=(row+.15+(seed%5)*.13)*step;
   ctx.moveTo(x,y);ctx.lineTo(x+step*.25,y-step*.18);ctx.moveTo(x+step*.28,y);ctx.lineTo(x+step*.43,y+step*.20);
  }ctx.stroke();
  ctx.beginPath();replayPath(ctx,shape);ctx.lineWidth=Math.max(3,u*.11);ctx.strokeStyle='#6a72543d';ctx.stroke();
  ctx.lineWidth=Math.max(1.4,u*.05);ctx.setLineDash([u*.055,u*.065]);ctx.strokeStyle='#fff0c9b3';ctx.stroke();ctx.restore();
  },fabricCacheReady);
  ctx.save();ctx.beginPath();replayPath(ctx,shape);ctx.lineWidth=selected||emphasized?2.2:1;ctx.strokeStyle=selected||emphasized?'#d0a160':'#64715a99';ctx.stroke();ctx.restore();
  const face=journalBuddyFace(cells),cx=face.x*u,cy=face.y*u;
  ctx.save();ctx.fillStyle='#384534';for(const dx of [-.12,.12])oval(cx+dx*u,cy-.05*u,.044*u,Math.max(.009,.059*(1-blink))*u);
  ctx.fillStyle='#d88b80a6';for(const dx of [-.23,.23])oval(cx+dx*u,cy+.09*u,.075*u,.046*u);
  ctx.strokeStyle='#43503a';ctx.lineWidth=Math.max(1,u*.026);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(cx-.08*u,cy+.08*u);ctx.quadraticCurveTo(cx,cy+(happy?.24:.19)*u,cx+.08*u,cy+.08*u);ctx.stroke();ctx.restore();
  if(seatGoal)paintSeatTag(ctx,cells,u,seatSatisfied,viewport().scale);
  if(piece.locked){const anchor=cells.reduce((a,b)=>a[1]>b[1]||a[1]===b[1]&&a[0]>b[0]?a:b);rect((anchor[0]+.74)*u,(anchor[1]+.74)*u,u*.20,u*.20,'#8f7756',3);label('定',(anchor[0]+.84)*u,(anchor[1]+.84)*u,u*.13,CREAM);}return true;
 }
 function playHeader(ui,add){
  const v=viewport(),u=1/v.scale,ch=catalog.chapterFor(ui.level.id),y=nav(ui,add)+12*u,d=44*u;
  const w=Math.min(260*u,390-48*u),x=(390-w)/2;
  image('journal-play-single',[300,65,340,90],x,y,w,d);
  if(ui.drag&&(ui.a.hint??ui.guide?.hint)?.status==='ready'){
   label(catalog.ui.message(ui).replace(/^下一步：/,''),195,y+d*.58,12*u,INK,'center',w-18*u);return;
  }
  label(`${ch?.name??'试玩'} · ${String(ui.level.id).padStart(2,'0')}`,195,y+d*.43,17*u,INK,'center',w-8);
  const compactChallenge=!!ui.challenge&&v.logicalHeight/u<500;
  if(!compactChallenge)label(ui.level.title??ui.level.tag??'',195,y+d*.76,10*u,MUTED,'center',w-10);
  if(ui.challenge){const r=ui.challenge,timed=r.kind==='time',sec=Math.ceil(r.remaining/1000),s=timed?`${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`:`剩余步数 ${r.remaining}`,yy=y+d+8*u;
   if(!compactChallenge)panel(110,yy,170,26*u);label(s,195,compactChallenge?y+d*.77:yy+13*u,(compactChallenge?12:16)*u,r.remaining<=(timed?10000:2)?'#a15b3e':INK,'center',compactChallenge?w-10:160);
  }
 }
 // Reuse the engine's cabin hit geometry; materials never change the action.
 function controls(ui,add){
  if(!ui.level.cabin)return;
  const v=viewport(),u=1/v.scale,b=ui.geometry.board,cs=cabinsFor(ui.level),frozen=ui.mode!=='play'||!!ui.cabinMotion;
  for(const [i] of cs.entries()){
   const g=cabinControlGeometry(ui.level,b,v.scale,i),side=cs.length===1?'船舱':i?'右舱':'左舱',held=ui.a.heldCabin===i;
   const id=i?'turn-cabin-1':'turn-cabin',focus=ui.a.hint?.button??ui.guide?.button;
   add({id,label:'旋转'+side,x:g.turnX,y:g.turnY,w:g.h,h:g.turnH,kind:'hit-only',disabled:frozen||held,action:'turn-cabin:'+i,dragThrough:true});
   round(g.cornerX-14*u,g.turnCenterY-14*u,28*u,28*u,'rotate',frozen||held);
   if(focus===id){ctx.strokeStyle='#b58c4a';ctx.lineWidth=2*u;ctx.beginPath();ctx.arc(g.cornerX,g.turnCenterY,18*u,0,Math.PI*2);ctx.stroke();}
   if(ui.level.clutch){
    add({id:'hold-'+i,label:(held?'解锁':'锁定')+side,x:g.holdX,y:g.holdY,w:g.holdW,h:g.h,kind:'hit-only',disabled:frozen,action:'hold:'+i});
    panel(g.holdX,b.y-27*u,g.holdW,27*u,held?'leather':'paper');
    label(side,g.cx+(i?-5:5)*u,b.y-12*u,11*u,held?CREAM:INK,'center',g.holdW-13*u);
    controlIcon(ctx,ui,i,'hold',g.cx+(i?-27:27)*u,b.y-10*u,v.scale);
   }else{panel(g.cx-24*u,b.y-27*u,48*u,23*u);label(side,g.cx,b.y-15*u,11*u);}
  }
 }
 function dock(ui,add,buttons,paintCreature){
  const v=viewport(),u=1/v.scale,g=ui.geometry,b=g.trayBounds,q=Math.min(.4,b.w/941),top=b.y;
  slice('journal-play-single',[0,160,781,941],[988,1090,1310,1405],[b.x,b.x+160*q,b.x+b.w-160*q,b.x+b.w],[top,top+102*q,top+b.h-95*q,top+b.h]);
  label('候船口袋',b.x+b.w/2,top+58*q,16*u,INK,'center',b.w*.44);
  const aboard=Object.keys(ui.a.placements).length;
  const counterY=g.board.y+g.board.h+(g.board.journal?(g.board.hullTall?126:74)*g.board.hullScale:16*u);
  const counterW=Math.min(124*u,g.board.w*.8),counterH=counterW*56/294;
  image('journal-play-single',[325,872,294,56],195-counterW/2,counterY-counterH/2,counterW,counterH);
  label(`已登船 ${aboard} / ${ui.level.pieces.length}`,195,counterY,11*u,INK,'center',counterW-12*u);
  const msg=ui.saveWarning||catalog.ui?.message?.(ui)||`把伙伴拖进船舱，填满 ${ui.level.board.length} 个格子`;
  const noteW=Math.min(b.w-12*u,320*u),noteY=top-33*u;
  notePaper(195-noteW/2,noteY,noteW,26*u);
  label(msg,195,noteY+13*u,12*u,ui.saveWarning?'#944e39':INK,'center',noteW-24*u);
  ctx.save();ctx.beginPath();ctx.rect(b.x+8,top+32*u,b.w-16,b.h-39*u);ctx.clip();
  for(const [index,piece] of g.pieces.filter(p=>!p.locked).entries()){
   const selected=ui.selected===piece.id;
   if(piece.placed){label('已登船',piece.slot.x+piece.slot.w/2,piece.slot.y+piece.slot.h/2,12*u,'#7b8a6d','center',piece.slot.w);}
   else if(ui.drag?.id!==piece.id&&ui.returning?.id!==piece.id){
    const idle=journalSkyActive(ui.mode,ui.reduced,ui.modal)&&!selected&&!ui.drag&&!ui.returning&&!ui.cabinMotion;
    const time=ui.ambientTime??ui.time,offset=journalBuddyFloat(time,index,idle)*u;
    // Dense/small trays can have no upper spare space. Keep the complete
    // silhouette inside the same clipping region instead of shaving its edge.
    const dy=Math.max(Math.min(0,top+32*u-piece.tray.y),Math.min(Math.max(0,top+b.h-7*u-piece.tray.y-piece.tray.h),offset));
    paintCreature(piece,piece.tray.x,piece.tray.y+dy,piece.tray.u,piece.r,{selected,emphasized:ui.guide?.piece===piece.id,blink:journalBuddyBlink(time,index,idle)});
   }
   if(piece.heavy&&!piece.placed)label('重',piece.slot.x+piece.slot.w-6*u,piece.slot.y+8*u,11*u,MUTED);
   buttons.push({id:'piece-'+piece.id,label:`选择伙伴 ${piece.id}`,x:piece.view.x,y:piece.view.y,w:piece.view.w,h:piece.view.h,action:'select:'+piece.id,piece:true});
  }
  ctx.restore();const near=nearbyRotation(ui,v.scale);if(near){buttons.push(near);round(near.cx-14*u,near.cy-14*u,28*u,28*u,'rotate');}
  for(const [i,id]of ['undo','rotate','hint'].entries())add({id,label:['撤销','旋转','提示'][i],icon:['undo','rotate','spark'][i],x:g.ui.toolsX+i*(g.ui.toolsW+g.ui.toolGap)/3,y:g.ui.toolsY,w:(g.ui.toolsW-2*g.ui.toolGap)/3,h:g.ui.buttonH,kind:'tool',disabled:ui.mode!=='play'||(!!ui.cabinMotion&&!(catalog.hint&&['undo','hint'].includes(id)))||(id==='undo'?!ui.a.history.length:id==='rotate'?!ui.selected||!!ui.level.pieces.find(p=>p.id===ui.selected)?.heavy:false),action:id});
 }
 function tutorialPicture(step,x,y,w,h){
  const cell=Math.min(w/4,h/3),gx=x+(w-cell*3)/2,gy=y+(h-cell*2)/2;
  panel(gx-4,gy-4,cell*3+8,cell*2+8,'photo');
  for(let row=0;row<2;row++)for(let col=0;col<3;col++)rect(gx+col*cell+1,gy+row*cell+1,cell-2,cell-2,'#c2d1bc',2,'#8da18b');
  const cells=step===2?[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]]:[[0,0],[0,1],[1,1]];
  ctx.save();ctx.translate(gx+(step===0?-cell*.35:0),gy+(step===0?-cell*.3:0));creature({id:'A'},cells,contour(cells,cell),cell);ctx.restore();
  if(step===0)icon('forward',gx+cell*2.5,gy+cell*.5,cell*.8,'#866a42');
  if(step===1)round(gx+cell*2,gy+cell*.4,cell,cell,'rotate');
  if(step===2)icon('check',gx+cell*2.6,gy+cell*1.5,cell*.7,'#5c7559');
 }
 function modal(ui,add,outside){
  if(!ready()||!ui.modal)return false;
  const v=viewport(),u=1/v.scale,H=v.logicalHeight,touch=44*u,small=H/u<650,w=340,x=25;
  const drawPanel=(h,title)=>{const y=Math.max(8*u,(H-h)/2);panel(x,y,w,h);label(title,195,y+34*u,25*u,INK,'center',w-68*u);return y;};
  const close=(y)=>add({id:'modal-dismiss',label:'关闭弹窗',x:365-44*u,y:y+6*u,w:touch,h:touch,kind:'setting-close',action:'close'});
  if(ui.modal==='menu'){
   const playing=ui.mode==='play',failed=Object.values(ui.art??{}).includes('failed');
   const rows=[];if(playing)rows.push(['重玩本关','restart-confirm']);if(failed)rows.push(['画面未加载 · 点此重试','retry-art']);
   const tight=H/u<440,compact=v.width<360,pad=(compact?18:24)*u,px=(compact?10:13)*u,pw=390-2*px,cw=pw-2*pad;
   const gap=8*u,rh=(tight?44:compact?46:56)*u,head=(tight?42:compact?48:66)*u,tog=(tight?44:compact?48:64)*u,lead=(compact?12:18)*u,foot=(tight?28:compact?33:38)*u;
   const hh=pad+head+tog*3+lead+rows.length*rh+Math.max(0,rows.length-1)*gap+foot,y=Math.max(4*u,(H-hh)/2);
   panel(px,y,pw,hh);label('航行设置',195,y+pad+head*.32,(compact?25:30)*u,INK,'center',cw-44*u);
   add({id:'modal-dismiss',label:'关闭弹窗',x:px+pw-pad-36*u,y:y+pad-8*u,w:touch,h:touch,kind:'setting-close',action:'close'});
   ctx.save();ctx.strokeStyle='#ac92735c';ctx.lineWidth=u;ctx.beginPath();ctx.moveTo(px+pad,y+pad+head-9*u);ctx.lineTo(px+pw-pad,y+pad+head-9*u);ctx.stroke();ctx.restore();
   let at=y+pad+head;for(const [id,name,on]of [['music','音乐',ui.save.music],['sound','音效',ui.save.sound],['motion','轻动效',ui.reduced]]){add({id:'modal-'+id,label:name,x:px+pad,y:at,w:cw,h:tog,kind:'setting-toggle',on,action:id});at+=tog;}
   at+=lead;for(const [name,action]of rows){add({id:'modal-'+action,label:name,x:px+pad,y:at,w:cw,h:rh,kind:'setting-link',fontSize:compact?17:20,navIcon:'restart',disabled:action==='restart-confirm'&&!!ui.cabinMotion,action});at+=rh+gap;}
   label('设置会立即生效，并保存在本机',195,y+hh-foot/2,11*u,MUTED,'center',cw);outside(px,y,pw,hh);return true;
  }
  if(ui.modal==='challenge-failed'){
   const hh=Math.min(H-24*u,(small?420:540)*u),y=drawPanel(hh,'航行受阻'),timed=ui.challenge?.kind==='time';
   label(`第 ${String(ui.level.id).padStart(2,'0')} 关 · ${timed?'时间到了':'步数用完了'}`,195,y+70*u,15*u,MUTED,'center',300);
   const ph=hh-280*u;image('journal-buddy-04',null,52,y+98*u,286,ph,'cover');
   label('差一点就成功了，',195,y+hh-156*u,18*u);label('要不要再试一次？',195,y+hh-132*u,18*u);
   add({id:'modal-restart',label:'重新挑战',x:48,y:y+hh-106*u,w:294,h:touch,action:'restart'});add({id:'modal-chapter',label:'返回航线',x:90,y:y+hh-56*u,w:210,h:touch,kind:'light',action:'chapter'});return true;
  }
  if(ui.modal==='hint'||ui.modal==='hint-used'){
   const used=ui.modal==='hint-used',hint=used?ui.a.hint:ui.offeredHint,remove=hint?.type==='remove',placed=hint&&ui.a.placements[hint.id];
   const done=used&&hint&&(remove?!placed:!!placed),blocked=used&&hint&&!remove&&!placed&&!validPlacement(ui.level,ui.a.placements,hint.id,hint.pose),actionable=!used||!!hint&&!done&&!blocked;
   const hh=(small?365:445)*u,y=drawPanel(hh,'航行提示');close(y);
   stamp(used?'本关提示已使用':'本关免费 · 1 次',195,y+79*u,180,13*u);
   panel(49,y+111*u,292,(small?112:180)*u,'photo');
   if(done||remove)icon(done?'check':'undo',110,y+(small?164:195)*u,42*u,'#87936d');else tutorialPicture(0,65,y+(small?139:166)*u,76*u,66*u);
   const headline=done?'这一步已完成':blocked?'提示位置被占用':!hint?'本关提示已使用':remove?'移回一位伙伴':'刚刚好的位置';
   label(headline,248,y+(small?150:179)*u,17*u,INK,'center',151);
   label(done?'继续安排剩余伙伴':blocked?'先腾出位置，再回看':used?'可反复回看这一步':'确认后显示引导',248,y+(small?180:213)*u,13*u,MUTED,'center',151);
   const by=y+hh-113*u;
   if(actionable)add({id:used?'modal-show-hint':'modal-use-hint',label:used?'回看提示':'显示提示',x:48,y:by,w:294,h:48*u,action:used?'show-hint':'use-hint'});
   else add({id:'modal-rules',label:'玩法说明',x:48,y:by,w:294,h:48*u,action:'rules',kind:'light'});
   label(used?'慢慢来，每位伙伴都有位置。':'使用后，本次记为辅助通关',195,y+hh-34*u,12*u,MUTED,'center',300);outside(x,y,w,hh);return true;
  }
  const rules=ui.modal==='rules',restart=ui.modal==='restart-confirm',resume=ui.modal==='resume';if(!rules&&!restart&&!resume)return false;
  let title=restart?'重新安排这一船？':resume?'继续上次的救援？':'玩法说明';
  let lines=restart?['清空本关摆放，保留救援进度。','已经使用的免费提示不会刷新。']:resume?[`第 ${ui.level.id} 关 · 已登船 ${Object.keys(ui.a.placements).length} / ${ui.level.pieces.length}`,'已保存摆放，回来就能接着想。']:['拖进船舱，填满标出的空位。','选中伙伴，旋转方向；放错可撤销。','让每位伙伴登船，满载出发。'];
  if(rules&&ui.challenge){const r=ui.challenge;title=r.kind==='time'?'倒计时挑战':'限步挑战';lines=r.kind==='time'?[`${r.limit} 秒内安排所有伙伴登船。`,'画面显示后自动开始计时。','设置、提示、后台和离开时暂停。','重开恢复时间。']:[`${r.limit} 步内安排所有伙伴登船。`,'登船、调整、移回和撤销摆放各用1步。','待命旋转、选中和无效落点不扣步。','最后一步填满船舱，仍算成功。'];}
  if(rules&&ui.level.cabin){title='联动船舱';lines=[ui.level.lesson,'常驻伙伴随舱转动，不能单独拖动。',...(ui.level.pieces.some(p=>p.heavy)?['重型伙伴可拖动，要借船舱调头。']:[]),...(ui.level.gears?['齿轮联动时，两舱同时反向旋转。']:[]),...(ui.level.clutch?['固定一舱，另一舱独立转；再点松开。']:[]),'跨舱伙伴会挡住转动，先移开。'];}
  if(rules&&ui.level.seatGoals?.length){title=ui.level.cabin?'联动与专属座位':'专属座位';const seatLines=['信封布签伙伴，对应同款信封座位。','伙伴任意一格盖住座位，就算已就座。',...(ui.level.cabin?['座位留在原处，不随船舱转动。']:[]),'其他伙伴可暂坐；选中目标可找座位。','全员登船且坐对专属座位，才能出发。'];lines=ui.level.cabin?[...lines,...seatLines]:seatLines;}
  const basic=rules&&!ui.challenge&&!ui.level.cabin&&!ui.level.seatGoals?.length;
  const step=basic?(small?80:116)*u:35*u,actions=rules?1:2,hh=82*u+lines.length*step+actions*52*u+20*u,y=drawPanel(hh,title);
  lines.forEach((s,i)=>{const yy=y+78*u+i*step;if(basic){panel(45,yy,300,step-10*u,'photo');tutorialPicture(i,54,yy+12*u,70*u,step-32*u);const copy=[['拖进船舱','填满标出的空位'],['旋转方向','放错了可以撤销'],['伙伴全部登船','满载出发！']][i];label(String(i+1).padStart(2,'0'),236,yy+18*u,11*u,MUTED);label(copy[0],236,yy+step*.46,16*u,INK,'center',176);label(copy[1],236,yy+step*.73,13*u,MUTED,'center',176);}else label(s,195,yy+12*u,13*u,MUTED,'center',300);});
  let at=y+78*u+lines.length*step;const specs=rules?[[ui.level.cabin?'开始安排':'知道了','close']]:restart?[['继续现在的摆放','close'],['确认重新开始','restart']]:[['继续这一船','close'],['重新开始本关','restart-confirm']];
  for(const [copy,action]of specs){add({id:'modal-'+action,label:copy,x:47,y:at,w:296,h:44*u,kind:action==='close'&&!rules?'light':'main',action});at+=52*u;}outside(x,y,w,hh);return true;
 }
 Object.assign(p,{image,label,panel,leaf,nav});
 // A native host may hand back a fresh 2D context after a background cycle.
 // Every cached shader belongs to the old context and must be rebuilt.
 function setContext(next){if(!next||next===ctx)return;ctx=next;p.ctx=next;glowDim=null;glowPigment=null;}
 return {clearArtwork,ready,background,button,screen,modal,hull,cabinGlow,board,creature,playHeader,controls,dock,label,panel,notePaper,image,routeGeometry,reward,setContext};
}

module.exports={journalBuddyFace,journalHomeLayout,createJournalUI};
