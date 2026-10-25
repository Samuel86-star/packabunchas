// Generated from demo/render.js by build.mjs. Do not edit.
const {orient,validPlacement,complete,cabinsFor}=require('./core.js');
const {CAMPAIGN}=require('./levels.js');
const {unlocked,continuationLevel}=require('./storage.js');
const {compilePath,replayPath,roundedRectPath}=require('./canvas-path.js');
const {buttonMaterial,glassMaterial,panelMaterial,navigationMaterial}=require('./linked-materials.js');
const W=390,H=844;
const FRIEND_CARD={x:24,y:122,w:342,h:558};
const LAUNCH_MS=1500;
const ENTRY_MS=240;
const FRAGMENT_REVEAL_MS=480;
const FRAGMENT_FLIGHT_MS=520;
const FRAGMENT_TRANSFER_MS=1180;
const CHAPTER_TRANSFER_MS=1360;
const POSTCARD_REVEAL_MS=720;
const STAR_TRAVEL_MS=1320;
const ROUTE_GUIDE_MS=2900;
const INK='#263957',MUTED='#667c94',TEAL='#148d8e';
const contourCache=new Map(),pathCache=new Map();
// Viewport changes and dynamic UI geometry must not retain paths indefinitely.
const MAX_CACHED_PATHS=256;
function cellContourCommands(cells,u){
  const cacheKey=JSON.stringify(cells)+':'+u;if(contourCache.has(cacheKey))return contourCache.get(cacheKey);
  const cs=new Set(cells.map(c=>c.join(','))),edges=new Map();
  for(const [x,y] of cells)for(const [n,a,b] of [[[x,y-1],[x,y],[x+1,y]],[[x+1,y],[x+1,y],[x+1,y+1]],[[x,y+1],[x+1,y+1],[x,y+1]],[[x-1,y],[x,y+1],[x,y]]])if(!cs.has(n.join(',')))edges.set(a.join(','),b);
  const start=[...edges.keys()][0],points=[];let p=start;
  do{points.push(p.split(',').map(Number));p=edges.get(p).join(',');}while(p!==start);
  const pts=points.filter((b,i)=>{const a=points[(i+points.length-1)%points.length],c=points[(i+1)%points.length];return (b[0]-a[0])*(c[1]-b[1])!==(b[1]-a[1])*(c[0]-b[0]);}).map(([x,y])=>[x*u,y*u]);
  const commands=[],r=Math.min(9,u*.18);
  function near(a,b){const d=Math.hypot(a[0]-b[0],a[1]-b[1]);return [b[0]+(a[0]-b[0])*r/d,b[1]+(a[1]-b[1])*r/d];}
  pts.forEach((b,i)=>{const a=near(pts[(i+pts.length-1)%pts.length],b),c=near(pts[(i+1)%pts.length],b);commands.push([i===0?'M':'L',...a],['Q',...b,...c]);});commands.push(['Z']);
  if(contourCache.size>=MAX_CACHED_PATHS)contourCache.delete(contourCache.keys().next().value);
  contourCache.set(cacheKey,commands);return commands;
}
function layout(level,attempt,height=H){
  const sy=height/H;
  const u=Math.min(78,264/level.width,216*sy/level.height);
  const board={x:(W-level.width*u)/2,y:354*sy-level.height*u/2,u,w:level.width*u,h:level.height*u};
  const waiting=level.pieces.filter(p=>!p.locked),slotW=330/waiting.length;
  const pieces=level.pieces.map((p,i)=>{
    const r=attempt.rotations[p.id],cells=orient(p.cells,r),cw=Math.max(...cells.map(c=>c[0]))+1,ch=Math.max(...cells.map(c=>c[1]))+1;
    const unit=Math.min(44,(slotW-13)/cw,99*sy/ch),x=30+Math.max(0,waiting.indexOf(p))*slotW+(slotW-cw*unit)/2,y=641*sy-ch*unit/2;
    const pose=attempt.placements[p.id];
    return {...p,oriented:cells,r,tray:{x,y,u:unit,w:cw*unit,h:ch*unit},view:pose?{x:board.x+pose.x*u,y:board.y+pose.y*u,u,w:cw*u,h:ch*u}:{x,y,u:unit,w:cw*unit,h:ch*unit},placed:!!pose};
  });return {board,pieces,boardAreaTop:170*sy,boardAreaBottom:550*sy,trayBounds:{x:18,y:554*sy,w:354,h:158*sy}};
}
function makeRenderer(canvas,options={}){
  const catalog=options.catalog??CAMPAIGN;
  const {levels:LEVELS,chapters:CHAPTERS,friends:FRIENDS,chapterFor,chapterLevels,chapterComplete,postcardProgress,journeyComplete}=catalog;
  const c=canvas.getContext('2d');
  if(!c)throw new Error('A 2D canvas context is required');
  const viewportSource=options.viewport??(()=>({width:W,height:H,pixelRatio:globalThis.devicePixelRatio||1}));
  let viewport,flow=true,brandIcon=null,production=false,artStatus={};
  const art={};
  // Fixed geometry: no random allocations, new assets or cached dynamic paths during travel.
  const travelStars=Array.from({length:34},(_,i)=>({angle:i*2.399963,r:28+(i*43)%205,size:1+i%3*.45}));
  const guideHand=compilePath('M0 35L-9 18Q-12 12-7 10Q-3 9 1 17L1 -5Q1 -12 7 -12Q12 -12 12 -5V9Q17 5 21 10Q26 8 29 14Q35 13 36 19L35 32Q34 44 23 47H13Q5 44 0 35Z');
  // UI anchors use a flexible vertical rhythm. Puzzle cells and artwork keep
  // uniform proportions; their origins are laid out before drawing.
  const Y=y=>flow?y*viewport.logicalHeight/H:y;
  function resize(){
    const source=viewportSource()??{},width=Number(source.width)||W,height=Number(source.height)||H;
    const requestedPixelRatio=Number(source.pixelRatio),pixelRatio=Math.min(requestedPixelRatio>0?requestedPixelRatio:1,2);
    const insetTop=Math.max(0,Number(source.insetTop)||0),insetBottom=Math.max(0,Number(source.insetBottom)||0),insetLeft=Math.max(0,Number(source.insetLeft)||0),insetRight=Math.max(0,Number(source.insetRight)||0);
    const availableWidth=Math.max(1,width-insetLeft-insetRight),availableHeight=Math.max(1,height-insetTop-insetBottom),scale=options.touchOnly?Math.min(availableWidth/W,availableHeight/(catalog.ui?.minHeight??660),1.4):Math.min(availableWidth/W,availableHeight/H);
    const logicalHeight=options.touchOnly?Math.min(1000,availableHeight/scale):H;
    const offsetX=insetLeft+(availableWidth-W*scale)/2,offsetY=insetTop+(availableHeight-logicalHeight*scale)/2;
    viewport={width,height,pixelRatio,insetTop,insetBottom,insetLeft,insetRight,scale,offsetX,offsetY,logicalHeight,contentWidth:W*scale,contentHeight:logicalHeight*scale,...(source.navigation?{navigation:{...source.navigation}}:{})};
    canvas.width=Math.round(width*pixelRatio);canvas.height=Math.round(height*pixelRatio);return {...viewport};
  }
  resize();
  const font=options.touchOnly?'sans-serif':'"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  function text(s,x,y,size=16,color=INK,weight=500,align='left',maxWidth=Infinity,centered=false){
    // Native Canvas font parsers need a simple weight and family; intermediate
    // CSS weights can leave the preceding (often 10px) font active on devices.
    const fontWeight=options.touchOnly?(weight>=600?'bold':'normal'):weight;
    if(options.touchOnly)size=Math.max(size,11/viewport.scale);
    c.fillStyle=color;c.font=`${fontWeight} ${size}px ${font}`;
    const measured=c.measureText(s)?.width??0;if(measured>maxWidth){size*=maxWidth/measured;c.font=`${fontWeight} ${size}px ${font}`;}
    const metrics=centered?c.measureText(s):null;
    const shift=centered?(Number.isFinite(metrics.actualBoundingBoxAscent)&&Number.isFinite(metrics.actualBoundingBoxDescent)?(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2:size*.35):0;
    c.textAlign=align;c.textBaseline='alphabetic';c.fillText(s,x,Y(y)+shift);
  }
  function gradient(y,h,a,b){const g=c.createLinearGradient(0,Y(y),0,Y(y+h));g.addColorStop(0,a);g.addColorStop(1,b);return g;}
  function trace(commands){c.beginPath();replayPath(c,commands);}
  function fillCommands(commands){trace(commands);c.fill();}
  function strokeCommands(commands){trace(commands);c.stroke();}
  function clipCommands(commands){trace(commands);c.clip();}
  function rect(x,y,w,h,fill,r=16,stroke=null){c.beginPath();roundedRectPath(c,x,Y(y),w,Y(h),r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.4;c.stroke();}}
  function circle(x,y,r,fill){c.beginPath();c.arc(x,Y(y),r*(flow?Math.min(1,viewport.logicalHeight/H):1),0,Math.PI*2);c.fillStyle=fill;c.fill();}
  function path(d,fill,stroke=null,lw=1.5){c.save();if(flow)c.scale(1,viewport.logicalHeight/H);let commands=pathCache.get(d);if(!commands){commands=compilePath(d);if(pathCache.size>=MAX_CACHED_PATHS)pathCache.delete(pathCache.keys().next().value);pathCache.set(d,commands);}if(fill){c.fillStyle=fill;fillCommands(commands);}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;strokeCommands(commands);}c.restore();}
  function shadow(fn,blur=12,dy=6){c.save();c.shadowColor='#41677b22';c.shadowBlur=blur;c.shadowOffsetY=dy;fn();c.restore();}
  function card(x,y,w,h){shadow(()=>rect(x,y,w,h,'#fff',22));}
  function readableNote(s,y,{width=342,error=false,size=13}={}){
    // Keep captions legible even over the brightest planet/cloud pixels.
    rect((W-width)/2,y-22,width,34,'#082f3deb',12);
    text(s,W/2,y,size,error?'#ffdbb7':'#f3f6e8',600,'center',width-20);
  }
  function asset(id,x,y,w,h){
    const image=art[id];if(!image)return false;
    const top=Y(y),height=Y(h),iw=image.width||w,ih=image.height||h,scale=Math.min(w/iw,height/ih);
    c.drawImage(image,x+(w-iw*scale)/2,top+(height-ih*scale)/2,iw*scale,ih*scale);return true;
  }
  function coverAsset(id,x,y,w,h){
    const image=art[id];if(!image)return false;
    const height=Y(h),top=Y(y),scale=Math.max(w/image.width,height/image.height);
    c.save();c.beginPath();roundedRectPath(c,x,top,w,height,14);c.clip();
    c.drawImage(image,x+(w-image.width*scale)/2,top+(height-image.height*scale)/2,image.width*scale,image.height*scale);c.restore();return true;
  }
  function spaceBackground(echo){
    rect(0,0,W,H,gradient(0,H,echo?'#232e51':'#103e4b','#082e40'),0);
    if(art.space){
      const image=art.space,scale=Math.max(W/(image.width||W),H/(image.height||H));
      c.drawImage(image,(W-(image.width||W)*scale)/2,(H-(image.height||H)*scale)/2,(image.width||W)*scale,(image.height||H)*scale);
    }
    // Keep the active puzzle quieter than the home/result environment.
    rect(0,0,W,H,echo?'#211d4b35':'#052d3c22',0);
  }
  function material(paint,x,y,w,h){return paint(c,x,Y(y),w,Y(h));}
  function enamel(x,y,w,h){
    if(material(buttonMaterial,x,y,w,h))return;
    rect(x,y+3,w,h,'#4a4432',14);rect(x,y,w,h,gradient(y,h,'#fff4d9','#d7bb90'),14,'#f4d998');
  }
  function navigationFace(x,y,w,h,tone='ivory',round=false){
    if(navigationMaterial(c,x,Y(y),w,Y(h),{tone,round}))return;
    if(round){circle(x+w/2,y+h/2,Math.min(w,h)/2,gradient(y,h,'#fff4d8','#c2a77c'));return;}
    rect(x,y,w,h,gradient(y,h,tone==='teal'?'#288f91':'#fff8e5',tone==='teal'?'#124e5c':'#d8c6a7'),h/2,'#d7bb7d');
  }
  function navigationKey(spec,tone='teal'){
    const {x,y,w,h,label,disabled}=spec,fh=Math.min(h-6,42/viewport.scale),top=y+(h-fh)/2;
    c.save();if(disabled)c.globalAlpha*=.34;
    navigationFace(x,top,w,fh,tone);
    const glyph=spec.navIcon??(label.includes('首页')?'home':label.includes('返回')?'back':label.includes('星图')?'orbit':label==='下一页'?'forward':label==='上一页'?'back':label.includes('归队')?'spark':'back');
    const color=tone==='ivory'?'#174e54':'#fff1d2',fontSize=Math.max(spec.fontSize??16,options.touchOnly?14/viewport.scale:0);
    if(w<110){text(label,x+w/2,y+h/2,fontSize,color,700,'center',w-16,true);c.restore();return;}
    c.font=`bold ${fontSize}px ${font}`;
    const iconSize=Math.max(20,options.touchOnly?18/viewport.scale:0),gap=6/viewport.scale;
    const labelW=Math.min(c.measureText(label).width,w-iconSize-gap-16/viewport.scale),start=x+(w-labelW-iconSize-gap)/2;
    // Engraved icon and label have separate, optically aligned spaces.
    c.save();c.shadowColor=tone==='ivory'?'#fffdf4':'#032b35';c.shadowOffsetY=1;
    iconShape(glyph,start+iconSize/2,y+h/2,iconSize,color);
    text(label,start+iconSize+gap,y+h/2,fontSize,color,700,'left',labelW,true);c.restore();
    c.restore();
  }
  function plaque(x,y,w,h){
    if(material(glassMaterial,x,y,w,h))return;
    rect(x,y+4,w,h,'#071f2c',17);
    rect(x,y,w,h,gradient(y,h,'#43979a','#14585e'),17,'#b9dfc8');
    rect(x+5,y+4,w-10,h-8,'#103f49',13,'#75b1a6');
    for(const xx of [x+12,x+w-12])circle(xx,y+h/2,2.5,'#f8cc75');
  }
  function equipment(x,y,w,h){
    if(material(panelMaterial,x,y,w,h))return;
    rect(x,y+5,w,h,'#092d39',23);rect(x,y,w,h,gradient(y,h,'#f9edcd','#ae8854'),23,'#ffe9b5');
    rect(x+5,y+5,w-10,h-10,gradient(y,h,'#367f7c','#103f4d'),18,'#91c4b4');
    for(const xx of [x+13,x+w-13])circle(xx,y+18,2,'#f9d794');
  }
  function paper(x,y,w,h){
    const image=art['postcard-mint'];
    if(!image){rect(x,y,w,h,gradient(y,h,'#fff5dd','#e9d2ac'),12,'#dfc79d');return;}
    const top=Y(y),height=Y(h),iw=image.width,ih=image.height,corner=Math.min(22,w*.08,height*.17);
    c.save();c.shadowColor='#071f2c55';c.shadowBlur=8;c.shadowOffsetY=3;
    c.beginPath();roundedRectPath(c,x,top,w,height,6);c.fillStyle='#eee0c5';c.fill();c.shadowColor='transparent';c.clip();
    // Blank stock from the same collectible; no flat L-shaped corner marks.
    c.drawImage(image,iw*.17,ih*.80,iw*.66,ih*.13,x,top,w,height);
    c.restore();
    for(const right of [false,true])for(const bottom of [false,true]){
      c.save();c.translate(right?x+w:x,bottom?top+height:top);c.scale(right?-1:1,bottom?1:-1);
      c.drawImage(image,0,ih*.91,iw*.13,ih*.09,0,-corner,corner,corner);c.restore();
    }
  }
  function lock(x,y,color='#dbe5db'){
    path(`M${x-4} ${y}v-4q0 -6 4 -6q4 0 4 6v4`,null,color,2);rect(x-6,y-1,12,10,color,3);
  }
  function groupPhoto(x,y,w,h,chapter){
    if(art[chapter.postcardArt]){
      // The collected photo uses the same authored scene as the full postcard.
      // Crop only the photograph, keeping its original aspect and foreground friends.
      const image=art[chapter.postcardArt],iw=image.width||1024,ih=image.height||1536;
      const sx=iw*.075,sy=ih*.105,sw=iw*.87,sh=ih*.64,height=Y(h),k=Math.max(w/sw,height/sh);
      c.save();c.beginPath();roundedRectPath(c,x,Y(y),w,height,10);c.clip();
      c.drawImage(image,sx,sy,sw,sh,x+(w-sw*k)/2,Y(y)+(height-sh*k)*.94,sw*k,sh*k);c.restore();return;
    }
    c.save();c.beginPath();roundedRectPath(c,x,Y(y),w,Y(h),10);c.clip();
    rect(x,y,w,h,gradient(y,h,'#236879','#89b5a0'),10);
    coverAsset('space',x,y,w,h);
    displayShip(x+w/2,y+h*.08,w*.88,h*.7,{travelers:false});
    path(`M${x} ${y+h*.85}Q${x+w/2} ${y+h*.7} ${x+w} ${y+h*.85}V${y+h}H${x}Z`,gradient(y+h*.8,h*.2,'#f6e6b9','#a17b4e'),'#e7ca8d',2);
    path(`M${x} ${y+h*.83}Q${x+w/2} ${y+h*.68} ${x+w} ${y+h*.83}L${x+w-10} ${y+h*.95}Q${x+w/2} ${y+h*1.07} ${x+10} ${y+h*.95}Z`,gradient(y+h*.8,h*.2,'#458f84','#1a5662'),'#bde0c7',2);
    const group=FRIENDS.filter(f=>f.chapterId===chapter.id);
    group.forEach((f,i)=>portrait(f,x+w*(i+1)/(group.length+1),y+h*.93,Math.min(w/(group.length*4+3),h*.18)));
    c.restore();
  }
  function postcardMosaic(x,y,w,h,progress,revealLevel=null,reveal=1){
    // Work in physical logical coordinates so the paper and its four crops
    // retain their proportions on short screens as well as the full postcard.
    const oldFlow=flow,top=Y(y),height=Y(h);flow=false;
    paper(x-3,top-3,w+6,height+6);
    for(const [i,id] of progress.milestones.entries()){
      const tx=x+(i%2)*w/2,ty=top+Math.floor(i/2)*height/2,tw=w/2,th=height/2;
      rect(tx+1,ty+1,tw-2,th-2,'#b59a6840',4,'#b8a27788');
      if(progress.collected.includes(id)){
        c.save();
        if(id===revealLevel){c.globalAlpha*=reveal;c.translate((1-reveal)*12,-(1-reveal)*9);}
        c.beginPath();roundedRectPath(c,tx+1,ty+1,tw-2,th-2,3);c.clip();
        const chapter=CHAPTERS.find(ch=>ch.id===progress.chapterId);
        if(!asset(chapter.postcardArt,x,top,w,height))groupPhoto(x,top,w,height,chapter);
        c.restore();
        if(id===revealLevel&&reveal<1){c.save();c.globalAlpha=1-reveal;iconShape('spark',tx+tw*.75,ty+th*.25,15,'#ffe4a0');c.restore();}
      }else{
        lock(tx+tw/2,ty+th*.43,'#897554');
        if(tw>=55)text(`第 ${id} 关`,tx+tw/2,ty+th*.76,11,'#645e4e',550,'center',tw-8);
      }
    }
    flow=oldFlow;
  }
  function completionRibbon(ui,y,compact=false){
    const reward=ui.completionReward;if(!reward)return;
    const h=compact?48:70,friend=FRIENDS.find(f=>f.level===reward.friendLevel),progress=postcardProgress(ui.save,chapterFor(reward.levelId).id);
    c.save();c.globalAlpha=ui.reduced?1:Math.max(0,Math.min(1,reward.elapsed/160,(reward.duration-reward.elapsed)/240));
    rect(35,y+3,320,h,'#062d39',15);
    rect(35,y,320,h,gradient(y,h,'#347b76','#134752'),15,'#e9c981');
    const tx=108;
    if(friend)portrait(friend,72,y+h-7,compact?11:16,c.globalAlpha);
    else if(progress)postcardMosaic(53,y+8,36,h-16,progress,reward.levelId,Math.min(1,reward.elapsed/320));
    text(friend?`新伙伴 · ${friend.name}`:'明信片碎片 +1',tx,y+(compact?19:28),compact?16:17,'#fff0cf',750,'left',233);
    text(reward.fragment?`${chapterFor(reward.levelId).name}明信片  ${reward.count} / ${reward.total}`:'已加入伙伴',tx,y+(compact?39:53),compact?13:14,'#e4d29b',600,'left',232);
    c.restore();
  }
  function fragmentTransfer(ui,add){
    const reward=ui.completionReward,sy=viewport.logicalHeight/H;
    const fly=Math.max(0,Math.min(1,(reward.elapsed-FRAGMENT_REVEAL_MS)/FRAGMENT_FLIGHT_MS));
    const receipt=Math.max(0,reward.elapsed-FRAGMENT_REVEAL_MS-FRAGMENT_FLIGHT_MS);
    const receiving=receipt?Math.sin(Math.min(1,receipt/(reward.chapterEnd?360:180))*Math.PI):0;
    const dock=add({id:'reward-album',label:reward.chapterEnd&&fly===1?'4 / 4':'相册',x:286,y:738,w:80,h:Math.max(74,44/(viewport.scale*sy)),kind:'reward-album',action:reward.chapterEnd?'reveal-postcard':'album',receiving,sway:reward.chapterEnd?Math.sin(receipt/360*Math.PI*2)*.065*receiving:0,alpha:reward.chapterEnd?1:Math.min(1,(reward.duration-reward.elapsed)/100)});
    const start={x:195,y:Y(332)},target={x:dock.x+dock.w/2,y:dock.y+dock.h*.36},bend={x:target.x+15,y:start.y+55*sy};
    const at=t=>{const p=t**1.65,q=1-p;return {x:q*q*start.x+2*q*p*bend.x+p*p*target.x,y:q*q*start.y+2*q*p*bend.y+p*p*target.y};};
    const oldFlow=flow;flow=false;c.save();
    const intro=Math.min(1,reward.elapsed/130)*Math.max(0,1-fly/.43),k=Math.min(1,sy);
    if(intro>0){
      c.save();c.globalAlpha=intro;
      circle(start.x,start.y,112*k,'#063542a8');
      text('明信片碎片 +1',195,214*sy,26,'#fff0c5',800,'center',330);
      text(`${chapterFor(reward.levelId).name}  ${reward.count} / ${reward.total}`,195,453*sy,17,'#e6d397',650,'center',310);
      for(const [dx,dy,s] of [[-85,-58,13],[77,-78,18],[85,60,11],[-80,66,8]])iconShape('spark',start.x+dx*k,start.y+dy*k,s*k,'#ffe0a0');
      c.restore();
    }
    if(fly<1){
      const point=at(fly),e=fly**1.65,w=108*k*(1-.84*e),h=w*1.5;
      if(fly>0)for(let i=1;i<=3;i++){
        const p=at(Math.max(0,fly-i*.055));c.save();c.globalAlpha=(1-i/4)*.45*(1-fly);circle(p.x,p.y,(5-i)*k,'#ffe6a4');c.restore();
      }
      c.save();c.translate(point.x,point.y);c.rotate(-.07+.3*e);
      c.globalAlpha=Math.min(1,reward.elapsed/130)*(1-.9*Math.max(0,(fly-.55)/.45));
      c.shadowColor='#ffd27f77';c.shadowBlur=14*k*(1-e);c.shadowOffsetY=3;
      rect(-w/2-2,-h/2-2,w+4,h+4,'#f5dfac',5,'#ffe9b9');c.shadowColor='transparent';
      c.save();c.beginPath();roundedRectPath(c,-w/2,-h/2,w,h,3);c.clip();
      const chapter=chapterFor(reward.levelId),index=chapter.milestones.indexOf(reward.levelId),col=index%2,row=Math.floor(index/2);
      if(!asset(chapter.postcardArt,-w/2-col*w,-h/2-row*h,w*2,h*2))rect(-w/2,-h/2,w,h,gradient(-h/2,h,'#85cbb6','#356d75'),3);
      c.restore();c.restore();
    }
    c.restore();flow=oldFlow;
  }
  function starTravel(ui){
    const destination=CHAPTERS.find(ch=>ch.id===ui.chapterId+1)??CHAPTERS[CHAPTERS.length-1];
    const t=Math.max(0,Math.min(1,(ui.chapterTransition?.elapsed??STAR_TRAVEL_MS)/STAR_TRAVEL_MS));
    const oldFlow=flow;flow=false;
    const cy=viewport.logicalHeight*.40,accel=Math.sin(Math.PI*t),fade=Math.min(1,t/.16,(1-t)/.18);
    c.save();c.globalAlpha=fade;
    for(const star of travelStars){
      const r=star.r*(1+3*t*t),tail=(8+90*accel)*star.size,dx=Math.cos(star.angle),dy=Math.sin(star.angle);
      c.beginPath();c.moveTo(195+dx*r,cy+dy*r);c.lineTo(195+dx*(r+tail),cy+dy*(r+tail));
      c.strokeStyle=star.size>1.5?'#ffe1a3':'#b9ecea';c.lineWidth=star.size;c.globalAlpha=fade*(.28+star.size*.2);c.stroke();
    }
    c.globalAlpha=Math.max(0,1-t/.85);
    const size=1-.84*(1-(1-t)**3);
    c.translate(195,cy+65*(1-t));c.scale(size,size);c.translate(-195,-130);
    const b={x:127,y:68,w:136,h:128};
    for(const x of [104,286])rect(x-5,160,10,90,gradient(160,90,'#b5fff2','#6ddad000'),5);
    if(hullFrame(b))cargoHatch(b,1);else ship(195,32,1.1);
    c.restore();
    // Destination emerges after the acceleration; the route inherits its colour.
    if(t>.53){
      c.save();c.globalAlpha=Math.min(1,(t-.53)/.25);const r=38+27*(t-.53)/.47;
      destinationPlanet(destination,195,cy,r);

      text(destination.name,195,cy+r+48,28,'#fff0cc',800,'center',300);c.restore();
    }
    if(t>.86){c.save();c.globalAlpha=(t-.86)/.14;rect(0,0,W,viewport.logicalHeight,'#172a46',0);c.restore();}
    flow=oldFlow;
  }
  function routeGuide(ui){
    const transition=ui.chapterTransition;if(transition?.kind!=='route')return;
    const t=transition.elapsed;
    if(t<380){c.save();c.globalAlpha=1-t/380;rect(0,0,W,H,'#172a46',0);c.restore();}
    if(t<900||t>2500)return;
    const cycle=(t-900)%800/800,press=Math.sin(cycle*Math.PI)**2;
    const oldFlow=flow,x=111,y=Y(644);flow=false;c.save();c.translate(x,y+14-8*press);c.rotate(-.26);
    // Small cream glove; its fingertip points to the existing, fully interactive node.
    c.fillStyle=gradient(-4,52,'#fff7dd','#dac299');c.strokeStyle='#537477';c.lineWidth=2;c.lineJoin='round';
    trace(guideHand);c.fill();c.stroke();
    rect(10,42,22,10,'#3b8582',4,'#c4e7cf');c.restore();
    c.save();c.globalAlpha=.5*press;c.beginPath();c.arc(x-2,y-10,10+9*press,0,Math.PI*2);c.strokeStyle='#ffe6a1';c.lineWidth=2;c.stroke();c.restore();flow=oldFlow;
  }
  function hullFrame(b){
    if(!art.hull)return false;
    if(catalog.ui?.hull)return catalog.ui.hull(c,art.hull,b);
    const image=art.hull,iw=image.width||1254,ih=image.height||1254;
    // Measured aperture in the approved production sprite. Omit its centre:
    // the live cells and arbitrary hull gaps remain the only puzzle geometry.
    const sx=[0,iw*320/1254,iw*936/1254,iw],sy=[0,ih*326/1254,ih*930/1254,ih];
    const rhythm=b.rhythm??Math.min(1,viewport.logicalHeight/H);
    const dx=[b.x-52,b.x,b.x+b.w,b.x+b.w+52],dy=[b.y-64*rhythm,b.y,b.y+b.h,b.y+b.h+42*rhythm];
    for(let row=0;row<3;row++)for(let col=0;col<3;col++){
      if(row===1&&col===1)continue;
      c.drawImage(image,sx[col],sy[row],sx[col+1]-sx[col],sy[row+1]-sy[row],dx[col],dy[row],dx[col+1]-dx[col],dy[row+1]-dy[row]);
    }
    return true;
  }
  function cargoFixtures(level,b){
    // Fixed scenery fills only the complement of the playable board. Derive
    // it from geometry, not level id, so the 9/10 comparison keeps the same ship.
    const busy=new Set(level.board.map(([x,y])=>`${x},${y}`));
    const gap=(x,y)=>x<level.width&&y<level.height&&!busy.has(`${x},${y}`);
    c.save();c.beginPath();roundedRectPath(c,b.x,b.y,b.w,b.h,10);c.clip();
    for(let gy=0;gy<level.height;gy++)for(let gx=0;gx<level.width;gx++){
      if(!gap(gx,gy))continue;
      const cols=gap(gx+1,gy)?2:1;
      const rows=gap(gx,gy+1)&&(cols===1||gap(gx+1,gy+1))?2:1;
      for(let dy=0;dy<rows;dy++)for(let dx=0;dx<cols;dx++)busy.add(`${gx+dx},${gy+dy}`);
      const u=b.u,x=b.x+gx*u+u*.09,y=b.y+gy*u+u*.09,w=cols*u-u*.18,h=rows*u-u*.18;
      const depth=u*.055,r=u*.09,device=cols>1||rows>1;
      // A recessed mount, metal bevels and fasteners distinguish cargo from
      // soft, expressive companions and the faint outlines of empty berths.
      rect(x-u*.035,y-u*.035,w+u*.07,h+u*.09,'#393c33',r+2);
      rect(x,y+depth,w,h-depth,'#252e2c',r);
      rect(x,y,w,h-depth,gradient(y,h,device?'#4c7470':'#a48b62',device?'#24494d':'#6c563c'),r,device?'#81988b':'#c0a67a');
      path(`M${x+r} ${y+u*.055}H${x+w-r}`,null,device?'#a8b8a0':'#d9bd8a',Math.max(1,u*.025));
      if(device){
        rect(x+u*.12,y+u*.14,w-u*.24,h-u*.32,'#15383e',r*.6,'#60837b');
        const vertical=rows>cols;
        if(vertical){
          for(let i=0;i<4;i++)rect(x+u*.24,y+u*.3+i*(h-u*.68)/4,w-u*.48,u*.055,'#577c78',u*.02);
        }else{
          for(let i=0;i<5;i++)rect(x+u*.23+i*(w-u*.55)/5,y+u*.27,u*.055,h-u*.6,'#577c78',u*.02);
        }
        rect(x+w-u*.39,y+h-u*.3,u*.18,u*.07,'#c7a86c',u*.02);
      }else{
        rect(x+w*.43,y+u*.06,w*.14,h-depth-u*.11,'#4a584f',u*.025,'#ad9b70');
        rect(x+u*.07,y+h*.42,w-u*.14,h*.15,'#4a584f',u*.025,'#ad9b70');
        rect(x+w*.39,y+h*.38,w*.22,h*.23,'#b49a67',u*.035,'#dbc294');
        path(`M${x+w*.46} ${y+h*.47}h${w*.08}`,null,'#564c36',Math.max(1,u*.025));
      }
      for(const xx of [x+u*.085,x+w-u*.085])for(const yy of [y+u*.1,y+h-depth-u*.1]){
        circle(xx,yy,u*.025,'#233a37');
        path(`M${xx-u*.012} ${yy-u*.012}h${u*.024}`,null,'#b3b796',Math.max(.6,u*.015));
      }
    }
    c.restore();
  }
  function cargoHatch(b,closed){
    // Two rigid lid halves travel across the actual cargo aperture. The last
    // placed companions stay underneath until the doors meet at the centre.
    const x=b.x-3,y=b.y-3,w=b.w+6,h=b.h+6;
    c.save();c.beginPath();roundedRectPath(c,x,y,w,h,12);c.clip();
    for(const side of [-1,1]){
      c.save();c.translate(side*(1-closed)*w/2,0);
      c.beginPath();c.rect(side<0?x:x+w/2,y,w/2,h);c.clip();
      equipment(x,y,w,h);
      path(`M${x+15} ${y+18}Q${x+w/2} ${y+7} ${x+w-15} ${y+18}`,null,'#c2ffdf',2);
      enamel(x+w/2-27,y+h/2-28,54,56);
      iconShape('spark',x+w/2,y+h/2,31,'#185960');
      path(`M${x+w/2} ${y+3}V${y+h-3}`,null,'#073b48',2);
      for(const xx of [x+16,x+w-16])for(const yy of [y+30,y+h-30])circle(xx,yy,2,'#eac47e');
      c.restore();
    }
    c.restore();
    if(closed===1){path(`M${x+w/2-14} ${y+h-15}h28`,null,'#bcffe6',3);}
  }
  function displayShip(center,top,width,height,{travelers=true,flying=false}={}){
    const sy=viewport.logicalHeight/H,k=Math.min(width/390,Y(height)/260),x=center-195*k,y=Y(top)+(Y(height)-260*k)/2;
    const oldFlow=flow;c.save();c.translate(x,y);c.scale(k,k);flow=false;
    if(flying){c.save();c.globalAlpha=.5;path('M55 170Q0 260 0 284L43 256L88 185Z',gradient(150,130,'#ffeab0','#ffeab000'));path('M315 170L286 275L325 258L351 185Z',gradient(150,130,'#ffeab0','#ffeab000'));c.restore();}
    if(!asset('ship',0,0,390,260))ship(195,20,1.2);
    if(travelers){
      creature(FRIENDS[0],163,102,21,0,{happy:true});
      creature(FRIENDS[1],204,139,17,0,{happy:true});
    }
    flow=oldFlow;c.restore();
  }
  function brandMark(center,y,size){
    if(!brandIcon)options.onBrandNeeded?.();
    const side=size*Math.min(1,viewport.logicalHeight/H),x=center-side/2,top=Y(y);
    c.save();c.beginPath();roundedRectPath(c,x,top,side,side,side*.23);c.clip();
    if(brandIcon)c.drawImage(brandIcon,x,top,side,side);
    else{c.fillStyle='#126882';c.fillRect(x,top,side,side);iconShape('spark',center,y+side/(2*(viewport.logicalHeight/H)),side*.5,'#ffe3a7');}
    c.restore();
  }
  function planet(x,y,r,lavender=false){const oldFlow=flow,k=flow?Math.min(1,viewport.logicalHeight/H):1;c.save();c.translate(x,Y(y));c.scale(k,k);flow=false;x=0;y=0;shadow(()=>circle(x,y,r,gradient(y-r,r*2,lavender?'#e5ddfb':'#dcf8df',lavender?'#a0a7d9':'#71c8b4')));circle(x-r*.3,y-r*.3,r*.23,'#ffffff38');circle(x+r*.28,y+r*.4,r*.18,'#527e9718');flow=oldFlow;c.restore();}
  function destinationPlanet(ch,x,y,r){
    const key={1:'planet-mint',2:'planet-echo',3:'planet-ring',4:'planet-turntable',5:'planet-twin',6:'planet-dawn'}[ch.id];
    if(key&&asset(key,x-r*1.3,y-r*1.3,r*2.6,r*2.6))return;
    planet(x,y,r,ch.id===2);
    if(ch.id===3){
      const oldFlow=flow;c.save();c.translate(x,Y(y));c.rotate(-.28);c.scale(1,.3);flow=false;
      c.beginPath();c.arc(0,0,r*1.4,0,Math.PI*2);c.strokeStyle='#f3d793';c.lineWidth=3;c.stroke();c.restore();flow=oldFlow;
    }
  }
  function ship(x,y,s=1){const oldFlow=flow,k=flow?Math.min(1,viewport.logicalHeight/H):1;c.save();c.translate(x,Y(y));c.scale(s*k,s*k);flow=false;path('M-42 75L-73 130Q-72 146-38 124Z','#5bafb8');path('M42 75L73 130Q72 146 38 124Z','#5bafb8');path('M0 0Q53 23 54 92L45 136Q0 153-45 136L-54 92Q-53 23 0 0Z',gradient(0,150,'#fff','#b9dbe4'),'#7ba6b4',2);rect(-31,53,62,49,'#b4e4e9',20,'#6ba3b4');path('M-16 61Q0 50 15 60',null,'#fff',4);rect(-21,124,42,9,'#edab76',5);path('M-12 145Q0 183 12 145Z',gradient(145,24,'#ffe3a7','#f6ad67'));flow=oldFlow;c.restore();}
  function creature(piece,x,y,u,r=0,{selected=false,emphasized=false,alpha=1,pop=0,happy=false}={}){
    const cells=orient(piece.cells,r),cw=Math.max(...cells.map(a=>a[0]))+1,ch=Math.max(...cells.map(a=>a[1]))+1;
    const oldFlow=flow,k=flow?Math.min(1,viewport.logicalHeight/H):1;c.save();c.translate(x,Y(y));c.scale(k,k);flow=false;c.globalAlpha=alpha;
    if(pop){c.translate(cw*u/2,ch*u/2);c.scale(1+pop,1-pop);c.translate(-cw*u/2,-ch*u/2);}
    const shape=cellContourCommands(cells,u);
    if(catalog.ui?.creature){catalog.ui.creature(c,piece,cells,shape,u,{selected,emphasized,happy});flow=oldFlow;c.restore();return;}
    c.shadowColor=selected?'#168d8e3a':'#345e772b';c.shadowBlur=selected?15:7;c.shadowOffsetY=selected?6:4;
    c.fillStyle=gradient(0,ch*u,piece.color[0],piece.color[1]);fillCommands(shape);c.shadowColor='transparent';c.lineWidth=selected?3:1.5;c.strokeStyle=selected?'#117e80':'#5c8791';strokeCommands(shape);
    // Continuous rim lighting, never a seam/highlight on each occupied cell.
    c.save();clipCommands(shape);
    c.translate(0,u*.065);c.strokeStyle='#ffffff86';c.lineWidth=u*.12;strokeCommands(shape);
    c.translate(0,-u*.14);c.strokeStyle='#17474435';c.lineWidth=u*.11;strokeCommands(shape);c.restore();
    if(emphasized){
      // A contrasting continuous outline keeps the selected shape readable,
      // without moving its hit area or drawing seams between occupied cells.
      c.save();c.shadowColor='#ffcf62';c.shadowBlur=12;c.shadowOffsetY=0;
      c.lineWidth=7;c.strokeStyle='#efb84d';strokeCommands(shape);
      c.shadowBlur=0;c.lineWidth=3;c.strokeStyle='#fff6cc';strokeCommands(shape);c.restore();
      rect(cw*u/2-Math.min(30,cw*u*.6)/2,ch*u+7,Math.min(30,cw*u*.6),3,'#ffe59a',2);
    }
    const [fx,fy]=cells[0],cx=(fx+.5)*u,cy=(fy+.46)*u,v=u/48;
    const mint=piece.color[0]==='#b2f0ca',starlit=piece.color[0]==='#e3d3ff'||piece.color[0]==='#ffe4a0';
    if(starlit&&cells.length>1){
      c.save();clipCommands(shape);c.strokeStyle=piece.color[0]==='#e3d3ff'?'#ffe3a0':'#aeffff';c.lineWidth=Math.max(1,u*.035);c.shadowColor=c.strokeStyle;c.shadowBlur=u*.15;
      // Connect adjacent occupied cells only: no line crossing a hull gap.
      const occupied=new Set(cells.map(p=>p.join(',')));
      for(const [xx,yy] of cells)for(const [dx,dy] of [[1,0],[0,1]])if(occupied.has([xx+dx,yy+dy].join(','))){c.beginPath();c.moveTo((xx+.72)*u,(yy+.75)*u);c.lineTo((xx+dx+.72)*u,(yy+dy+.75)*u);c.stroke();}
      for(const [xx,yy] of cells)if(xx!==fx||yy!==fy)iconShape('spark',(xx+.72)*u,(yy+.75)*u,u*.17,c.strokeStyle);
      c.restore();
    }
    for(const [dx,dy] of mint?[[-7,1],[7,1],[0,-9]]:[[-7,0],[7,0]]){circle(cx+dx*v,cy+dy*v,3.2*v,INK);circle(cx+(dx-.8)*v,cy+(dy-1)*v,.8*v,'#fff');}
    circle(cx-13*v,cy+6*v,3*v,'#ee999780');circle(cx+13*v,cy+6*v,3*v,'#ee999780');
    path(`M${cx-4*v} ${cy+7*v}q${4*v} ${happy?9*v:5*v} ${8*v} 0`,null,INK,1.6*v);flow=oldFlow;c.restore();
  }
  function portrait(piece,center,bottom,u,alpha=1){
    const width=(Math.max(...piece.cells.map(cell=>cell[0]))+1)*u,height=(Math.max(...piece.cells.map(cell=>cell[1]))+1)*u,sy=viewport.logicalHeight/H,k=Math.min(1,sy);
    creature(piece,center-width*k/2,bottom-height*k/sy,u,0,{happy:true,alpha});
  }
  function background(time,reduced,echo=false){
    rect(0,0,W,H,gradient(0,H,echo?'#dedcf5':'#c8ecf5',echo?'#f5efe7':'#eff6eb'),0);
    const drift=reduced?0:Math.sin(time/6000)*3;
    circle(344,220+drift,75,'#e4dff64d');
    for(const [x,y,r] of [[26,181,2],[346,173,2.5],[38,390,2],[337,420,2],[74,211,1.5]])circle(x,y,r,'#ffffffb0');
    path('M0 503Q85 455 195 505T390 489V844H0Z','#bddfd4');path('M0 555Q108 500 216 554T390 535V844H0Z','#eaf3e2');
  }
  function iconShape(name,x,y,size,color){
    c.save();c.translate(x,Y(y));c.scale(size/20,size/20);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=2.4;c.lineCap='round';c.lineJoin='round';c.beginPath();
    if(name==='back'){c.moveTo(4,-8);c.lineTo(-4,0);c.lineTo(4,8);}
    else if(name==='home'){c.moveTo(-9,-1);c.lineTo(0,-8);c.lineTo(9,-1);c.moveTo(-6,-2);c.lineTo(-6,8);c.lineTo(-2,8);c.lineTo(-2,2);c.lineTo(2,2);c.lineTo(2,8);c.lineTo(6,8);c.lineTo(6,-2);}
    else if(name==='forward'){c.moveTo(-4,-8);c.lineTo(4,0);c.lineTo(-4,8);}
    else if(name==='gear'){for(let i=0;i<32;i++){const a=i*Math.PI/16,r=i%4<2?9:7,xx=Math.cos(a)*r,yy=Math.sin(a)*r;if(i)c.lineTo(xx,yy);else c.moveTo(xx,yy);}c.closePath();c.moveTo(3.2,0);c.arc(0,0,3.2,0,Math.PI*2);}
    else if(name==='orbit'){c.arc(0,0,6,0,Math.PI*2);c.moveTo(-9,4);c.bezierCurveTo(-15,-2,9,-10,10,-4);c.bezierCurveTo(14,1,-7,10,-9,4);}
    else if(name==='book'){c.moveTo(0,-5);c.quadraticCurveTo(-4,-9,-9,-7);c.lineTo(-9,6);c.quadraticCurveTo(-4,4,0,8);c.quadraticCurveTo(4,4,9,6);c.lineTo(9,-7);c.quadraticCurveTo(4,-9,0,-5);c.lineTo(0,8);}
    else if(name==='menu')for(const yy of [-6,0,6]){c.moveTo(-8,yy);c.lineTo(8,yy);}
    else if(name==='check'){c.moveTo(-7,0);c.lineTo(-2,5);c.lineTo(8,-6);}
    else if(name==='undo'){c.moveTo(-3,-7);c.lineTo(-8,-2);c.lineTo(-3,3);c.moveTo(-8,-2);c.lineTo(3,-2);c.quadraticCurveTo(8,-2,8,3);c.lineTo(8,7);}
    else if(name==='rotate'){c.rect(-7,-1,7,7);c.moveTo(-2,-8);c.arc(-2,1,9,-Math.PI/2,0);c.moveTo(3,-3);c.lineTo(7,1);c.lineTo(10,-3);}
    else if(name==='clock'){c.arc(0,1,7.5,0,Math.PI*2);c.moveTo(0,1);c.lineTo(0,-3);c.moveTo(0,1);c.lineTo(4,3);c.moveTo(-3,-10);c.lineTo(3,-10);}
    else if(name==='steps'){c.rect(-8,1,6,6);c.rect(2,-7,6,6);c.moveTo(-5,-3);c.lineTo(-5,-7);c.lineTo(-1,-7);}
    else if(name==='bulb'){c.moveTo(-3,4);c.quadraticCurveTo(-3,1,-5,-1);c.bezierCurveTo(-10,-10,10,-10,5,-1);c.quadraticCurveTo(3,1,3,4);c.closePath();c.fillStyle=color==='#c5d6d2'?color:'#f4bd54';c.fill();c.stroke();c.beginPath();c.moveTo(-2,7);c.lineTo(2,7);c.moveTo(-1,9);c.lineTo(1,9);c.moveTo(0,3);c.lineTo(0,0);c.moveTo(-9,-3);c.lineTo(-10,-4);c.moveTo(9,-3);c.lineTo(10,-4);}
    else if(name==='hint-star'){for(let j=0;j<10;j++){const a=-Math.PI/2+j*Math.PI/5,r=j%2?4.2:9;const xx=Math.cos(a)*r,yy=Math.sin(a)*r;if(j)c.lineTo(xx,yy);else c.moveTo(xx,yy);}c.closePath();c.fill();}
    else if(name==='spark'){c.moveTo(0,-9);c.quadraticCurveTo(2,-2,9,0);c.quadraticCurveTo(2,2,0,9);c.quadraticCurveTo(-2,2,-9,0);c.quadraticCurveTo(-2,-2,0,-9);c.closePath();c.fill();}
    if(name!=='spark')c.stroke();c.restore();
  }
  function paragraph(s,x,y,width,size=13,color=MUTED){
    const fontSize=options.touchOnly?Math.max(size,11/viewport.scale):size;
    c.font=`normal ${fontSize}px ${font}`;let line='',row=0;
    for(const ch of s){const next=line+ch;if(line&&(c.measureText(next)?.width??0)>width){text(line,x,y+row*20,fontSize,color);line=ch;row++;}else line=next;}
    if(line)text(line,x,y+row*20,fontSize,color);
  }
  function button(spec){
    const {x,y,w,h=50,label,icon,kind='main',disabled}=spec;
    c.save();if(kind==='hit-only'){c.restore();return;}if(spec.pressed&&!disabled){c.translate(0,2);c.globalAlpha=.88;}
    if(kind==='sample-stop'){
      rect(x,y+4,w,h,'#061f2b',16);rect(x,y,w,h,gradient(y,h,'#205d63','#103e4b'),16,spec.done?'#b9d6ac':'#63918d');
      circle(x+33,y+h/2,20,gradient(y,h,'#ffe6a4','#d2a455'));
      text(spec.number,x+33,y+h/2+6,18,'#17454d',800,'center');
      text(label,x+66,y+27,18,'#fff1cf',750,'left',w-110);
      text(spec.tag,x+66,y+49,12,'#c0ded4',550,'left',w-110);
      if(spec.badge){iconShape('spark',x+w-27,y+25,23,'#ffe19b');text('心愿',x+w-27,y+48,10,'#ffe19b',650,'center');}
      else if(spec.done)iconShape('check',x+w-27,y+h/2,22,'#a8e6c8');
      else path(`M${x+w-30} ${y+h/2-5}l6 6l-6 6`,null,'#adcfc4',2);
      c.restore();return;
    }
    if(kind==='reward-album'){
      c.globalAlpha*=spec.alpha??1;
      if(spec.sway){c.translate(x+w/2,y+h/2);c.rotate(spec.sway);c.translate(-x-w/2,-y-h/2);}
      rect(x,y+3,w,h,'#082b38',17);rect(x,y,w,h,gradient(y,h,'#376e70','#123f4b'),17,'#e6c98d');
      const cx=x+w/2,cy=y+h*.36;
      if(spec.receiving){c.save();c.globalAlpha*=spec.receiving;circle(cx,cy,23+9*spec.receiving,'#ffe19b66');c.restore();}
      if(!asset('album',x+w*.18,y+h*.04,w*.64,h*.64))iconShape('spark',cx,cy,27,'#ffdc8a');
      text(label,cx,y+h*.89,14,'#fff0c9',750,'center',w-12);
      c.restore();return;
    }
    if(kind==='setting-toggle'){
      text(label,x+18,y+h/2,Math.max(18,14/viewport.scale),'#fff0d1',700,'left',w-125,true);
      const on=spec.on,sx=x+w-75,cy=y+h/2;
      text(on?'开':'关',sx-12,cy,Math.max(12,12/viewport.scale),on?'#c6f6df':'#b8cecf',600,'right',Infinity,true);
      rect(sx,cy-16,58,32,'#062e38',16,'#9b906c');
      rect(sx+3,cy-13,52,26,gradient(cy-13,26,on?'#45b7ac':'#173e49',on?'#1b756f':'#0b2933'),13,'#365c60');
      navigationFace(sx+(on?29:1),cy-15,30,30,'ivory',true);
      c.restore();return;
    }
    if(kind==='setting-link'||kind==='setting-nav'){
      navigationKey({...spec,navIcon:spec.action==='rules'?'book':spec.action==='restart-confirm'?'rotate':undefined},kind==='setting-link'?'teal':'ivory');
      c.restore();return;
    }
    if(kind==='dismiss'){
      circle(x+w/2,y+h/2,15,'#082f3e');
      path(`M${x+w/2-5} ${y+h/2-5}l10 10M${x+w/2+5} ${y+h/2-5}l-10 10`,null,'#f7e2b6',2);
      c.restore();return;
    }

    if(kind==='journal-arrow'){
      const ink=disabled?'#a99c83':'#315e59',mid=x+w/2,cy=y+h/2;
      // Ink on the actual leaf: a full touch target without another metal key.
      iconShape(spec.direction<0?'back':'forward',mid,cy,20/viewport.scale,ink);
      if(spec.unread)circle(mid+14/viewport.scale,cy-8/viewport.scale,2.5/viewport.scale,'#b98036');
      c.restore();return;
    }
    if(kind==='journal-link'){
      const ink=spec.onPaper?'#315e59':'#eadac0',fs=14/viewport.scale,gap=7/viewport.scale,is=16/viewport.scale;
      c.font=`bold ${fs}px ${font}`;
      const tw=Math.min(c.measureText(label).width,w-is-gap),left=x+(w-tw-is-gap)/2;
      iconShape(spec.navIcon,left+is/2,y+h/2,is,ink);
      text(label,left+is+gap,y+h/2,fs,ink,600,'left',tw,true);
      c.restore();return;
    }

    if(kind==='postcard-link'){
      navigationKey(spec);c.restore();return;
    }
    if(kind==='home-shortcut'){
      const cy=spec.visualCenterY??y+h/2,fh=spec.visualHeight??32/viewport.scale;
      navigationFace(x,cy-fh/2,w,fh);
      const fontSize=14/viewport.scale,iconSize=19/viewport.scale,gap=6/viewport.scale;
      c.font=`bold ${fontSize}px ${font}`;const labelW=c.measureText('首页').width,left=x+(w-iconSize-gap-labelW)/2;
      iconShape('home',left+iconSize/2,cy,iconSize,'#174e54');
      text('首页',left+iconSize+gap,cy,fontSize,'#174e54',750,'left',labelW,true);
      c.restore();return;
    }
    if(kind==='postcard-main'){
      enamel(x,y,w,h);
      text(label,x+w/2-8,y+h/2+7,21,'#174b52',800,'center',w-72);
      path(`M${x+w-34} ${y+h/2-6}l6 6l-6 6`,null,'#37746f',2.4);
      c.restore();return;
    }
    if(kind==='capsule'){
      const size=Math.min(w,spec.visualHeight??32/viewport.scale),cx=x+w/2,cy=spec.visualCenterY??y+h/2;
      navigationFace(cx-size/2,cy-size/2,size,size,'ivory',true);
      iconShape('gear',cx,cy,size*.52,'#1b6266');
      c.restore();return;
    }
    if(kind==='port'){
      const faceY=y+h*.48,faceH=h*.52;
      rect(x+3,faceY+5,w-6,faceH,'#072c37',18);
      rect(x+3,faceY,w-6,faceH,gradient(faceY,faceH,'#f6e5b7','#af8450'),18,'#ffe8ac');
      rect(x+7,faceY+4,w-14,faceH-9,gradient(faceY,faceH,'#257d80','#103e4c'),14,'#8fd0c2');
      material(panelMaterial,x+3,faceY,w-6,faceH);
      for(const xx of [x+13,x+w-13])circle(xx,faceY+faceH*.54,1.8,'#f4d28b');
      if(!asset(spec.artId,x+2,y-5,w-4,h*.77)){
        iconShape(spec.artId==='route'?'rotate':'spark',x+w/2,y+h*.30,34,'#ffdc8e');
      }
      text(label,x+w/2,y+h-12,18,'#fff2d4',750,'center',w-26);
      if(spec.unread){rect(x+w-28,y+10,25,23,'#f8d284',9);text('新',x+w-15,y+27,12,'#224d51',750,'center');}
      if(disabled){
        const bx=x+w-20,by=y+h*.43;
        circle(bx,by,9,'#163e49');
        path(`M${bx-3} ${by}v-3q0 -5 3 -5q3 0 3 5v3`,null,'#f2d69a',1.5);
        rect(bx-4,by-1,8,6,'#f2d69a',2);
      }
      c.restore();return;
    }
    if(kind==='waypoint'){
      const active=spec.current,done=spec.done,mid=x+w/2,face=h-15;
      if(active){rect(x-5,y-5,w+10,face+11,'#ffdc7933',face/2,'#ffe7a5');}
      rect(x+3,y+7,w-6,face,disabled?'#102f3b':'#765832',face/2);
      rect(x,y,w,face,gradient(y,face,disabled?'#7c969a':'#fff2c6',disabled?'#395b65':'#bc8b4d'),face/2,active?'#fff9de':'#b9c7ad');
      rect(x+5,y+4,w-10,face-9,gradient(y,face,disabled?'#35535f':active?'#ffe59a':'#348f8c',disabled?'#1b3947':active?'#e8ad42':'#15515e'),face/2,disabled?'#64878c':'#b9e5d1');
      c.save();if(disabled)c.globalAlpha*=.45;navigationFace(x,y,w,face,active?'ivory':'teal');c.restore();
      text(spec.number,mid,y+face*.68,active?27:23,active?'#204a50':'#f4edd8',800,'center',w-18);
      const badgeY=y+face+2;
      if(active){
        rect(mid-29,badgeY-9,58,23,'#fff0bc',11,'#c79852');
        path(`M${mid-20} ${badgeY-3}l7 5l-7 5Z`,'#215460');
        text(spec.resume?'继续':'出发',mid+7,badgeY+7,13,'#214e53',800,'center');
      }else if(disabled){circle(mid,badgeY,11,'#153946');lock(mid,badgeY+1,'#b9cccd');}
      else if(done){circle(mid,badgeY,11,'#145b62');iconShape('check',mid,badgeY,14,'#f5e5b7');}
      c.restore();return;
    }
    if(kind==='route-arrow'){
      const mid=x+w/2,cy=y+h/2;
      c.save();if(disabled)c.globalAlpha*=.42;
      navigationFace(mid-21,cy-21,42,42,'ivory',true);
      c.restore();
      const d=spec.direction;
      if(spec.locked)lock(mid,cy+3,'#bbcfcb');
      else path(`M${mid-d*4} ${cy-7}l${d*7} 7l${-d*7} 7`,null,disabled?'#789398':'#20565b',3);
      if(spec.unread)circle(mid+16,cy-16,4,'#ffda85');
      c.restore();return;
    }
    if(kind==='route-collection'){
      navigationFace(x,y,w,h,'teal');
      asset(spec.artId,x+8,y+7,46,h-14);
      text(spec.title,x+63,y+h*.43,17,'#fff1d0',750,'left',w-70);
      text(spec.caption,x+63,y+h*.76,12,disabled?'#bbd3d0':'#d1e8dd',550,'left',w-70);
      if(spec.unread){rect(x+w-25,y-5,25,23,'#f8d284',9);text('新',x+w-12,y+12,12,'#224d51',750,'center');}
      c.restore();return;
    }
    if(kind==='encounter'){
      const f=spec.friend,cx=x+w*.19;
      equipment(x,y,w,h);
      circle(cx,y+h*.51,Math.min(w*.14,h*.4),'#a4edd921');
      const cw=Math.max(...f.cells.map(p=>p[0]))+1,ch=Math.max(...f.cells.map(p=>p[1]))+1;
      const u=Math.min(32,(w*.3-16)/cw,(h*.72)/ch);
      creature(f,cx-cw*u/2,y+(h-ch*u)/2,u,0,{happy:true});
      const tx=x+w*.38,tw=w*.57;
      text('新伙伴已登船',tx,y+h*.27,13,'#e9d392',650,'left',tw);
      text(f.name,tx,y+h*.53,22,'#fff2d5',800,'left',tw);
      text('去认识 TA',tx,y+h*.81,14,'#d5f5e9',650,'left',tw-20);
      path(`M${x+w-27} ${y+h*.81-10}l5 5l-5 5`,null,'#ffe1a0',2);
      path(`M${tx} ${y+h*.81+5}h${Math.min(110,tw-20)}`,null,'#a0d2ba',1);
      c.restore();return;
    }
    if(kind==='fragment-reward'){
      const progress=spec.progress;
      equipment(x,y,w,h);
      const ph=h-26,pw=ph*2/3;
      postcardMosaic(x+16,y+13,pw,ph,progress,spec.revealLevel,spec.reveal);
      const tx=x+pw+34,tw=w-pw-48;
      text(progress.complete?'明信片拼好了':'获得明信片碎片',tx,y+h*.27,progress.complete?20:17,'#fff0cf',800,'left',tw);
      text(`${CHAPTERS.find(ch=>ch.id===progress.chapterId).name}  ${progress.count} / ${progress.total}`,tx,y+h*.51,17,'#f3d68d',750,'left',tw);
      text(progress.nextLevel?`下一块 · 第 ${progress.nextLevel} 关`:'四块已集齐',tx,y+h*.71,12,'#c5ded1',600,'left',tw);
      text('去相册查看 ›',tx,y+h*.9,13,'#e0f3df',650,'left',tw);
      c.restore();return;
    }
    if(kind==='album-card'){
      const ch=spec.chapter,owned=spec.owned,leftW=w*.47;
      paper(x,y,w,h);
      const px=x+12,py=y+12,pw=leftW,ph=h-24;
      rect(px-2,py-2,pw+4,ph+4,'#d0b98c',5,'#fff5dc');
      if(owned)groupPhoto(px,py,pw,ph,ch);
      else if(spec.progress){
        // Preserve the collectible silhouette while showing the next target.
        const cw=Math.min(pw,ph*2/3);postcardMosaic(px+(pw-cw)/2,py,cw,ph,spec.progress);
      }
      const tx=x+leftW+29,tw=w-leftW-41;
      text(ch.name,tx,y+h*.29,Math.min(22,h*.20),'#214e51',800,'left',tw);
      text(owned?'已收藏':`碎片 ${spec.progress?.count??0} / 4`,tx,y+h*.49,14,'#526c60',650,'left',tw);
      if(!owned)text(`第 ${spec.progress?.nextLevel??ch.end} 关${spec.progress?.count?'再得一块':'得首块'}`,tx,y+h*.66,12,'#60705d',500,'left',tw);
      const label=owned?'翻开明信片':'查看拼片',by=y+h*.79;
      text(label,tx,by,15,'#245e5b',750,'left',tw-12);
      path(`M${x+w-24} ${by-8}l4 4l-4 4`,null,'#36736b',2);
      c.restore();return;
    }
    if(kind==='tool'||kind==='tool-main'){
      const main=kind==='tool-main',rim=disabled?'#8ca6a4':'#e9cd8d';
      rect(x,y+6,w,h,disabled?'#244750':'#714e2c',19);
      rect(x,y,w,h,gradient(y,h,disabled?'#96aca9':main?'#fff0b3':'#edd9a7',disabled?'#668a8c':main?'#eeb34d':'#ac8451'),19,rim);
      rect(x+4,y+4,w-8,h-8,gradient(y,h,disabled?'#527a7e':main?'#ffdf83':'#fff1cf',disabled?'#345b65':main?'#f4bd54':'#dec29a'),15,disabled?'#a6bcb4':'#fff3c6');
      path(`M${x+17} ${y+8}H${x+w-17}`,null,disabled?'#d1f1de66':'#fff9e4',1.5);
      const color=disabled?'#c5d6d2':'#173f47';
      circle(x+25,y+h/2,14,disabled?'#071f2c70':main?'#bd822333':'#ac874533');
      iconShape(icon,x+25,y+h/2,19,color);
      text(label,x+(w+30)/2,y+h/2+6,17,color,750,'center',w-51);
      c.restore();return;
    }
    const fill=production?(disabled?gradient(y,h,'#a4b8b5','#819c9d'):kind==='main'||kind==='warm'?gradient(y,h,'#ffec9f','#f5b943'):gradient(y,h,'#fff8e5','#e5cfaa')):disabled?'#e0e8eb':kind==='main'?gradient(y,h,'#31b6ab','#138889'):kind==='warm'?gradient(y,h,'#ffdc97','#f4b362'):'#eef5f6';
    const color=production?(disabled?'#17333b':'#173f47'):disabled?'#526774':kind==='main'?'white':INK;
    rect(x,y+4,w,h,production?'#775a31':disabled?'#d6e0e4':kind==='main'?'#117775':'#d3e2e8',production?22:16);rect(x,y,w,h,fill,production?22:16,production?'#fff0b9':null);
    if(production)enamel(x,y,w,h);
    if(production){c.save();c.globalAlpha=.45;path(`M${x+20} ${y+7}H${x+w-20}`,null,'#fff',2);c.restore();}
    if(icon==='back'||icon==='menu')iconShape(icon,x+w/2,y+h/2,20,color);
    else if(icon){
      const size=w<80?14:18,gap=6,fontSize=spec.fontSize??16;
      c.font=`bold ${fontSize}px ${font}`;
      const labelWidth=Math.min(c.measureText(label)?.width??label.length*fontSize,w-size-gap-16),left=x+(w-size-gap-labelWidth)/2;
      iconShape(icon,left+size/2,y+h/2,size,color);text(label,left+size+gap+labelWidth/2,y+h/2+5.5,fontSize,color,750,'center',labelWidth);
    }
    else text(label,x+w/2,y+h/2+5.5,label.length>17?14:production?18:16,color,750,'center',w-24);
    c.restore();
  }

  function draw(ui){
    production=['home','play','launch','reward','result','chapter','friends','album','postcard','arrival','travel','galaxy','preview-route','preview-complete'].includes(ui.mode);
    const chapterId=ui.mode==='play'||ui.mode==='launch'?ui.level.chapterId:ui.mode==='result'?chapterFor(ui.save.pendingResult?.levelId??ui.level.id).id:ui.mode==='postcard'?ui.postcardId:ui.mode==='arrival'?chapterFor(ui.arrivalLevel).id:ui.chapterId,echo=chapterId===2;
    flow=false;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);c.save();
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    if(ui.mode==='friends'){
      // The book owns the composition; a quiet textile surrounds it instead of
      // a second, differently lit album photograph behind the page.
      rect(0,0,W,H,gradient(0,H,'#203f43','#102d34'),0);
    }else if(['postcard','album'].includes(ui.mode)&&art['postcard-desk']){
      const image=art['postcard-desk'],iw=image.width||384,ih=image.height||768;
      if(ui.chapterTransition?.kind==='postcard'){spaceBackground(false);c.globalAlpha=Math.min(1,ui.chapterTransition.elapsed/420);}
      c.drawImage(image,0,0,iw,ih,0,0,W,H);
    }else if(production)spaceBackground(echo);else background(0,true,echo);c.restore();
    c.save();const transform=viewport.pixelRatio*viewport.scale;c.setTransform(transform,0,0,transform,viewport.pixelRatio*viewport.offsetX,viewport.pixelRatio*viewport.offsetY);flow=true;
    const buttons=[];const add=b=>{
      const oldFlow=flow,h=b.h??50,hh=flow?Math.max(Y(h),options.touchOnly?36/viewport.scale:0):h;
      const mapped={...b,y:Y(b.y+h/2)-hh/2,h:hh};buttons.push(mapped);flow=false;button({...mapped,label:b.visualLabel??b.label,pressed:ui.pressedControl===b.id});if(!catalog.ui?.controlsOnCabin&&!ui.cabinMotion&&(ui.guide?.button===b.id||ui.guide?.buttons?.includes(b.id))){c.save();c.lineWidth=3;rect(mapped.x-2,mapped.y-2,mapped.w+4,mapped.h+4,'#ffe69318',14,'#fff2a6');c.restore();}flow=oldFlow;return mapped;
    };
    function outsidePanel(x,y,w,h){
      // Four disjoint hit areas surround the panel. They consume the tap on
      // both hosts, so dismissing can never also activate underlying controls.
      const left=-viewport.offsetX/viewport.scale,top=-viewport.offsetY/viewport.scale;
      const right=(viewport.width-viewport.offsetX)/viewport.scale,bottom=(viewport.height-viewport.offsetY)/viewport.scale;
      for(const [edge,bx,by,bw,bh] of [['top',left,top,right-left,y-top],['bottom',left,y+h,right-left,bottom-y-h],['left',left,y,x-left,h],['right',x+w,y,right-x-w,h]]){
        if(bw>0&&bh>0)buttons.push({id:'modal-outside-'+edge,label:'关闭弹窗',x:bx,y:by,w:bw,h:bh,action:'close',backdrop:true});
      }
    }
    function header(title,sub,back='chapter'){
      brandMark(40,7,32);text('星际拼客',64,32,22,INK,800);text('慢慢拼 · 满载出发',366,29,10,MUTED,500,'right');
      add({id:'back',label:'返回',icon:'back',x:18,y:48,w:44,h:44,kind:'light',action:back});text(title,195,77,20,INK,800,'center',244);add({id:'menu',label:'菜单',icon:'menu',x:328,y:48,w:44,h:44,kind:'light',action:'menu'});if(sub)text(sub,195,112,12,MUTED,500,'center');
    }
    function settingsCapsule(){
      const collection=['chapter','friends','album'].includes(ui.mode),s=viewport.scale,left=viewport.insetLeft+12;
      const candidate=viewport.navigation,homeWidth=Math.max(66,Math.min(78,(candidate?.right??viewport.width-96)-left-68));
      // A narrow system capsule leaves this entire control group below its row.
      const nav=candidate&&viewport.insetTop-candidate.top>=36&&left+(collection?homeWidth+56:44)+12<=(candidate.right??viewport.width-96)?candidate:null;
      const h=(nav?Math.min(44,viewport.insetTop-nav.top):44)/s;
      const y=nav?(Math.max(nav.top,Math.min(nav.center-22,viewport.insetTop-h*s))-viewport.offsetY)/s:4/s;
      const visualCenterY=nav?(nav.center-viewport.offsetY)/s:y+h/2;
      flow=false;
      if(collection)add({id:'page-home',label:'返回首页',x:(left-viewport.offsetX)/s,y,w:homeWidth/s,h,visualCenterY,visualHeight:(nav?Math.min(32,nav.height):32)/s,kind:'home-shortcut',action:'home'});
      add({id:'menu',label:'设置',x:(left+(collection?homeWidth+12:0)-viewport.offsetX)/s,y,w:44/s,h,visualCenterY,visualHeight:(nav?Math.min(32,nav.height):32)/s,kind:'capsule',action:'menu'});
      flow=true;return nav;
    }
    function collectionHeader(title,sub){
      const nav=settingsCapsule(),y=nav?57:83;
      c.save();c.shadowColor='#052e3c';c.shadowBlur=7;c.shadowOffsetY=3;
      text(title,195,y,32,'#fff0cc',800,'center',300);c.restore();
      if(sub)text(sub,195,y+32,14,'#d4eee5',600,'center',334);
    }
    function chapterHeader(ch,{title,progress}){
      const nav=settingsCapsule(),previewRoute=ui.mode==='preview-route';
      const titleY=nav?26:36;
      if(previewRoute)text(title,195,titleY,15,'#c7e7e0',650,'center');
      path('M127 93Q195 116 263 93',null,'#d7b975',1.5);
      c.save();c.shadowColor='#062b39';c.shadowBlur=5;c.shadowOffsetY=3;
      text(ch.name,195,86,37,'#fff0c7',850,'center',220);c.restore();
      rect(123,111,144,31,'#082f3de8',15);
      text(progress,195,133,14,'#deeee1',650,'center');
      for(const direction of [-1,1]){
        const neighbor=CHAPTERS.find(cc=>cc.id===ch.id+direction);
        const locked=!neighbor;
        const arrowH=Math.max(58,44/(viewport.scale*viewport.logicalHeight/H));
        add({id:neighbor?'chapter-'+neighbor.id:'chapter-edge-'+direction,label:neighbor?`浏览${neighbor.name}`:'没有更多航线',x:direction<0?22:308,y:86-arrowH/2,w:60,h:arrowH,kind:'route-arrow',direction,locked:!!neighbor&&locked,disabled:locked,action:neighbor?(previewRoute?'preview-chapter:':'chapter:')+neighbor.id:''});
      }
    }
    function collectionReturn(id,label,action){
      const h=Math.max(54,44/(viewport.scale*viewport.logicalHeight/H));
      add({id,label,x:56,y:793-h/2,w:278,h,kind:'postcard-link',backdrop:true,action});
    }
    if(catalog.ui?.route&&['home','chapter'].includes(ui.mode)){
      settingsCapsule();flow=false;catalog.ui.route({add,rect,text},ui,viewport);flow=true;
    }else if(ui.linked&&['home','chapter'].includes(ui.mode)){
      settingsCapsule();
      text('联 动 船 舱 · 六 关 试 航',195,88,23,'#fff0c5',800,'center');
      text('换位 → 调头 → 双舱 → 齿轮 → 固定 → 接力',195,125,12,'#c7e4da',600,'center');
      text(`已完成 ${LEVELS.filter(l=>ui.save.cleared[l.id]).length} / 6 船`,195,174,17,'#ffe2a6',700,'center');
      for(const [i,l]of LEVELS.entries())add({id:'level-'+l.id,label:l.title,number:String(l.id).padStart(2,'0'),tag:l.tag,done:!!ui.save.cleared[l.id],x:24,y:215+i*85,w:342,h:68,kind:'sample-stop',action:'level:'+l.id});
      text('逐关自动前进 · 也可任选一关重玩',195,785,14,'#c6ddd1',550,'center');
    }else if(ui.sample&&['home','chapter'].includes(ui.mode)){
      settingsCapsule();
      text('六 关 心 愿 试 航',195,76,17,'#d8e8d4',650,'center');
      text('拼得漂亮，满载出发',195,119,29,'#fff0c5',850,'center');
      text('慢慢想好，再一口气拼起来',195,151,14,'#c7e4da',550,'center');
      const count=LEVELS.filter(l=>ui.save.cleared[l.id]).length,badges=Object.keys(ui.save.wishBadges??{}).length;
      rect(85,175,220,32,'#092e3ddf',16,'#9fbc9977');
      text(`已送达 ${count} / 6 船   ·   心愿 ${badges} / 3`,195,197,13,'#ffe2a6',650,'center');
      for(const [i,l]of LEVELS.entries())add({id:'level-'+l.id,label:l.title,number:String(l.id).padStart(2,'0'),tag:l.tag+(l.wish?' · 拼满即可过关':''),done:!!ui.save.cleared[l.id],badge:!!ui.save.wishBadges?.[l.id],x:24,y:228+i*79,w:342,h:65,kind:'sample-stop',action:'level:'+l.id});
      rect(24,723,342,53,'#092e3de8',15,'#679b8f');
      add({id:'sample-feedback',label:'层次反馈',x:27,y:726,w:336,h:47,kind:'setting-toggle',on:ui.save.feedback!==false,action:'feedback'});
      text('可随时选关重玩 · 开关反馈，听听区别',195,802,12,'#c6ddd1',550,'center');
      if(ui.saveWarning)readableNote(ui.saveWarning,832,{error:true});
    }else if(ui.mode==='travel'){
      starTravel(ui);settingsCapsule();
      add({id:'skip-travel',label:'跳过动画',x:130,y:760,w:130,h:40,kind:'postcard-link',backdrop:true,action:'skip-travel'});
    }else if(ui.mode==='reward'){
      settingsCapsule();
    }else if(ui.mode==='home'){
      const nav=settingsCapsule();
      if(!asset('logo',36,nav?16:50,318,nav?131:110)){text('星际拼客',195,nav?103:128,43,'#fff1d3',800,'center');}
      // A dock, not a rectangular webpage hero card.
      c.save();c.translate(195,Y(443));c.scale(1,.17);
      const dockGlow=c.createRadialGradient(0,0,25,0,0,155);dockGlow.addColorStop(0,'#092b3d99');dockGlow.addColorStop(.7,'#4bdedb35');dockGlow.addColorStop(1,'#39d4cd00');
      c.fillStyle=dockGlow;c.beginPath();c.arc(0,0,155,0,Math.PI*2);c.fill();c.restore();
      const arriving=!ui.reduced&&Number.isFinite(ui.homeArrival),p=arriving?Math.max(0,Math.min(1,ui.homeArrival)):1;
      if(arriving){
        const remaining=(1-p)**3,settle=p>.55?Math.sin((p-.55)/.45*Math.PI*2)*(1-p)*7:0;
        c.save();
        c.globalAlpha=Math.min(1,p/.14);
        c.translate(195+72*remaining,Y(325-52*remaining+settle));c.rotate(-.065*remaining);
        c.scale(1-.18*remaining,1-.18*remaining);c.translate(-195,-Y(325));
        displayShip(195,190,386,266,{travelers:false});c.restore();
        c.save();c.globalAlpha=Math.sin(Math.PI*p)**2*.65;
        path('M74 442Q195 477 316 442',null,'#a6fff0',2.5);c.restore();
      }else if(!['loading','pending'].includes(artStatus.ship))displayShip(195,190,386,266,{travelers:false});
      const target=continuationLevel(ui.save,catalog),chapter=chapterFor(target??unlocked(ui.save,catalog)),count=chapterLevels(chapter).filter(l=>ui.save.cleared[l.id]).length;
      plaque(111,446,168,56);text(chapter.name,195,470,17,'#fff1d3',800,'center');
      const stops=chapterLevels(chapter).length;
      for(let i=0;i<stops;i++)circle(195-(stops-1)*5+i*10,487,2.5,i<count?'#ffdb79':'#57868a');
      const label=target===null?'回看救援旅途':ui.hasStarted?`继续第 ${String(target).padStart(2,'0')} 关`:'开始救援';
      add({id:'home-continue',label,icon:'spark',x:75,y:536,w:240,h:62,action:'continue'});
      add({id:'home-galaxy',label:'六站星图 ›',x:113,y:610,w:164,h:44,kind:'postcard-link',action:'galaxy'});
      const props=[{x:24,label:'航线',action:'chapter',id:'home-route',artId:'route'},{x:142,label:'伙伴',action:'friends',id:'home-friends',artId:'crew'},{x:260,label:'相册',action:'album',id:'home-album',artId:'album'}];
      for(const p of props)add({...p,y:667,w:106,h:106,kind:'port',unread:p.artId==='crew'&&Object.keys(ui.save.unreadFriends??{}).length>0});
      if(ui.saveWarning)readableNote(ui.saveWarning,810,{error:true});
    }else if(ui.mode==='galaxy'){
      const nav=settingsCapsule();flow=false;
      const unit=1/viewport.scale,vh=viewport.logicalHeight,titleY=nav?40:73;
      const total=LEVELS.filter(l=>ui.save.cleared[l.id]).length,cards=CHAPTERS.filter(ch=>chapterComplete(ui.save,ch)).length;
      text(total===LEVELS.length?'满载而归':'六站星际旅程',195,titleY,29,'#fff0c7',850,'center',320);
      text(`${total} / ${LEVELS.length} 关  ·  ${cards} / ${CHAPTERS.length} 张明信片`,195,titleY+27,14,'#cee7db',650,'center',330);
      const top=titleY+44,footer=vh-110*unit,gap=10*unit,row=(footer-top-2*gap)/3;
      for(const [i,ch] of CHAPTERS.entries()){
        const x=20+(i%2)*183,y=top+Math.floor(i/2)*(row+gap),w=167;
        const count=chapterLevels(ch).filter(l=>ui.save.cleared[l.id]).length,arrived=unlocked(ui.save,catalog)>=ch.start;
        rect(x,y+3,w,row,'#062c38',18);
        rect(x,y,w,row,gradient(y,row,'#428c86','#103947'),18,arrived?'#e4c984':'#82a9a7');
        material(panelMaterial,x,y,w,row);
        const artBottom=y+row-43,artH=Math.max(36,row-48);
        destinationPlanet(ch,x+w/2,y+7+artH/2,Math.min(48,artH/2.5));
        text(ch.name,x+w/2,artBottom+15,20,'#fff0cb',800,'center',w-20);
        text(`${ch.start}–${ch.end} 关 · ${count}/${ch.end-ch.start+1}`,x+w/2,y+row-9,12,'#cbe7dd',600,'center',w-15);
        if(count===ch.end-ch.start+1){circle(x+w-16,y+17,10,'#f6d28a');iconShape('check',x+w-16,y+17,12,'#175d61');}
        add({id:'star-'+ch.id,label:`浏览${ch.name}，第 ${ch.start} 至 ${ch.end} 关，已完成 ${count} 关`,x,y,w,h:row,kind:'hit-only',action:'chapter:'+ch.id});
      }
      const target=continuationLevel(ui.save,catalog),bh=44*unit,firstY=vh-98*unit;
      add({id:'galaxy-continue',label:target===null?'翻开旅途相册':`继续第 ${String(target).padStart(2,'0')} 关`,x:24,y:firstY,w:342,h:bh,kind:'postcard-main',action:target===null?'album':'continue'});
      const y=vh-48*unit;
      rect(24,y,342,bh,'#073c4be8',20,'#a1b9b055');
      add({id:'galaxy-return',label:'返回',x:24,y,w:ui.previewAllowed?102:162,h:bh,kind:'postcard-link',action:'galaxy-return'});
      add({id:'galaxy-album',label:'相册',x:ui.previewAllowed?144:204,y,w:ui.previewAllowed?102:162,h:bh,kind:'postcard-link',action:'album'});
      if(ui.previewAllowed)add({id:'preview-route',label:'开发试玩',x:264,y,w:102,h:bh,kind:'postcard-link',action:'preview-route'});
      flow=true;
    }else if(ui.mode==='preview-complete'){
      settingsCapsule();
      text('试玩完成',195,190,33,'#fff0c7',850,'center');
      destinationPlanet(chapterFor(ui.level.id),195,350,85);
      text(`第 ${ui.level.id} 关 · 满载出发`,195,530,24,'#fff0c7',750,'center',332);
      text('试玩不会改变正式进度和收藏',195,570,14,'#cde8da',550,'center',332);
      if(ui.level.id<LEVELS.length)add({id:'preview-next',label:`试玩第 ${ui.level.id+1} 关`,x:45,y:635,w:300,h:60,kind:'postcard-main',action:'preview-level:'+(ui.level.id+1)});
      collectionReturn('preview-exit','返回试玩选关','preview-exit');
    }else if(ui.mode==='play'||ui.mode==='launch'){
      const {level,a,geometry:g}=ui;
      const nav=settingsCapsule(),headingY=nav?44:68;
      if(catalog.ui&&(ui.sample||ui.previewing)){flow=false;add({id:'sample-route',label:ui.previewing?'退出试玩':'选关',x:390-76/viewport.scale,y:4/viewport.scale,w:64/viewport.scale,h:44/viewport.scale,kind:'postcard-link',action:ui.previewing?'preview-exit':'chapter'});flow=true;}else if(ui.sample)add({id:'sample-route',label:'选关',x:314,y:8,w:64,h:36,kind:'postcard-link',backdrop:true,action:'chapter'});
      if(ui.mode==='play'){
      if(catalog.ui?.header){
        flow=false;catalog.ui.header({text},ui,viewport);flow=true;
      }else if(ui.sample){
        text(level.title,195,headingY,27,'#fff1d3',800,'center',305);
        text(`试航 ${String(level.id).padStart(2,'0')} / 06 · ${level.tag}`,195,headingY+28,13,'#c8ece3',600,'center');
        const aboard=Object.keys(a.placements).length,wish=level.wish,met=ui.wishMet;
        rect(28,115,334,69,gradient(115,69,met?'#377867':'#174c58','#0c3543'),16,met?'#ffe09a':'#86afa0');
        if(wish){
          const ids=wish.kind==='window'?[wish.piece]:wish.pieces;
          ids.forEach((id,i)=>{const p=level.pieces.find(p=>p.id===id);circle(48+i*18,135,8,p.color[0]);});
          text(wish.label,75,139,15,'#fff1c9',700,'left',232);
          text(met?'心愿达成 · 保持到起飞':wish.kind==='window'?'让这位伙伴盖住金色窗格':'让两颗心共边相邻',43,164,12,met?'#ffe19b':'#c6e1d4',550,'left',253);
          text(`${aboard}/${level.pieces.length}`,337,162,14,'#ffe2a6',750,'right');
        }else{
          text(`已登船  ${aboard} / ${level.pieces.length}`,195,142,18,'#fff1d3',800,'center');
          for(let i=0;i<level.pieces.length;i++)rect(195-(level.pieces.length*22-8)/2+i*22,157,14,5,i<aboard?'#ffdc88':'#527c80',2);
        }
      }else{
      text(`第 ${String(level.id).padStart(2,'0')} 关`,195,headingY,30,'#fff1d3',800,'center');
      text(chapterFor(level.id).name,195,headingY+29,14,'#c8ece3',650,'center');
      for(const side of [-1,1]){const x=195+side*61;path(`M${x-side*12} ${headingY+24}h${side*29}`,null,'#bdcba577',1);circle(x-side*17,headingY+24,2,'#f8d78c');}
      const aboard=Object.keys(a.placements).length;
      if(ui.completionReward&&ui.completionReward.kind!=='fragment-transfer')completionRibbon(ui,108);
      else{
      if(ui.challenge){
        const rule=ui.challenge,timed=rule.kind==='time',seconds=Math.ceil(rule.remaining/1000),low=rule.remaining<=(timed?10000:2);
        plaque(21,113,157,62);text(`已登船 ${aboard} / ${level.pieces.length}`,100,150,16,'#fff1d3',800,'center');
        plaque(190,113,179,62);iconShape(timed?'clock':'steps',211,135,18,low?'#ffbba0':'#f8d78c');
        const amount=timed?`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`:`${rule.remaining} 步`;
        text(timed?amount:`剩余 ${amount}`,287,137,20,low?'#ffc4a4':'#fff1d3',800,'center',128);
        text(timed?(rule.started?'剩余时间':'操作伙伴开始计时'):'待命区旋转不扣步',280,160,11,'#cbe3d8',600,'center',154);
      }else{
      plaque(105,113,180,53);text(`已登船  ${aboard} / ${level.pieces.length}`,195,137,16,'#fff1d3',800,'center');
      for(let i=0;i<level.pieces.length;i++)rect(195-(level.pieces.length*16-6)/2+i*16,147,10,5,i<aboard?'#ffdc88':'#527c80',2);
      if(ui.landing?.boarded){c.save();c.globalAlpha=Math.max(0,1-(ui.time-ui.landing.at)/1100);text('+1',311,145-(ui.reduced?0:Math.min(10,(ui.time-ui.landing.at)/45)),20,'#ffdf8d',850,'right');c.restore();}
      }
      }
      }
      }
      if(ui.sample&&ui.mode==='launch'){
        text(ui.wishMet?'心愿满载，出发！':'满载出发！',195,headingY+12,30,'#fff0c5',850,'center');
        text(ui.wishMet?level.wish.thanks:'大家都坐好了，下一站见！',195,headingY+44,15,'#d4eddd',600,'center');
      }
      flow=false;c.save();
      if(ui.mode==='play'&&ui.levelArrival!=null)c.globalAlpha=.12+.88*(1-(1-ui.levelArrival)**3);
      const launching=ui.mode==='launch',clock=ui.launchTime??0;
      const closure=launching?Math.max(0,Math.min(1,(clock-100)/460)):0;
      const closed=closure*closure*(3-2*closure),ignition=launching?Math.max(0,Math.min(1,(clock-560)/200)):0;
      const ascent=launching?Math.max(0,Math.min(1,(clock-760)/680)):0;
      const b=g.board,l=b.x-22,t=b.y-(b.rhythm===undefined?46:64*b.rhythm-18),r=b.x+b.w+22,bot=b.y+b.h+(b.rhythm===undefined?37:42*b.rhythm);
      if(launching&&!ui.reduced)c.translate(0,-ascent*ascent*(b.y+b.h+250+viewport.offsetY/viewport.scale));
      if(launching&&ignition>0&&!ui.reduced){
        for(const ex of [b.x-27,b.x+b.w+27]){
          const ey=b.y+b.h*.83,tail=(35+125*ignition)*(1+.05*Math.sin(clock/28));
          // Same curves and timing; transient flames never enter the SVG cache.
          c.beginPath();c.moveTo(ex-12,ey);c.quadraticCurveTo(ex-20,ey+tail*.38,ex,ey+tail);c.quadraticCurveTo(ex+20,ey+tail*.38,ex+12,ey);c.closePath();c.fillStyle=gradient(ey,tail,'#36eedd','#1cbdd000');c.fill();
          c.beginPath();c.moveTo(ex-6,ey);c.quadraticCurveTo(ex-9,ey+tail*.3,ex,ey+tail*.72);c.quadraticCurveTo(ex+9,ey+tail*.3,ex+6,ey);c.closePath();c.fillStyle=gradient(ey,tail*.72,'#ffffe5','#96ffe500');c.fill();
        }
      }
      if(!hullFrame(b)){
      // Two side engines and one crown retain the approved ship silhouette.
      for(const side of [-1,1]){
        const ex=side<0?l-20:r-7;
        rect(ex,b.y+b.h*.28,27,b.h*.54,gradient(b.y,b.h,'#42b6b2','#12565f'),14,'#c9ae75');
        rect(ex+4,b.y+b.h*.70,19,12,'#f9d37a',8);
        rect(ex+8,b.y+b.h*.72,11,5,'#fff1b7',4);
      }
      shadow(()=>path(`M195 ${t-18}Q${r-28} ${t-10} ${r} ${b.y}L${r+9} ${bot-26}Q${r+10} ${bot} ${r-20} ${bot}H${l+20}Q${l-10} ${bot} ${l-9} ${bot-26}L${l} ${b.y}Q${l+28} ${t-10} 195 ${t-18}Z`,gradient(t,bot-t,'#fff5dc','#d3bd91'),'#ffeac1',2));
      rect(b.x-13,b.y-13,b.w+26,b.h+26,gradient(b.y,b.h,'#54b7ae','#19626b'),19,'#efcc83');
      rect(b.x-5,b.y-5,b.w+10,b.h+10,'#806b4d',13);
      iconShape('spark',195,t+8,18,'#287e7e');
      }
      rect(b.x,b.y,b.w,b.h,gradient(b.y,b.h,'#163f45','#214e50'),10);
      cargoFixtures(level,b);
      // Quiet, dashed recesses read as vacancies; solid volume belongs to
      // companions and fixed cargo. Keep each grid cell visible for aiming.
      c.save();c.setLineDash([Math.max(3,b.u*.08),Math.max(3,b.u*.07)]);
      for(const [x,y] of level.board)rect(b.x+x*b.u+3,b.y+y*b.u+3,b.u-6,b.u-6,gradient(b.y+y*b.u,b.u,'#c5e9df1a','#b2dcd008'),6,'#b9ded369');
      c.restore();
      if(ui.sample&&level.wish?.kind==='window'){
        const [cx,cy]=level.wish.cell,x=b.x+cx*b.u,y=b.y+cy*b.u;
        rect(x+4,y+4,b.u-8,b.u-8,ui.wishMet?'#f7d27844':'#f7d27828',8,'#ffdc83');
      }
      if(level.cabin){
        for(const [i,cb] of cabinsFor(level).entries())rect(b.x+cb.x*b.u+1,b.y+cb.y*b.u+1,cb.size*b.u-2,cb.size*b.u-2,i===1?'#84cfff22':'#edbd3930',8);
        if(ui.resonance?.kind==='cabin'&&!ui.cabinMotion&&!a.hint){
          c.save();c.globalAlpha=Math.max(0,1-(ui.time-ui.resonance.at)/1100);
          for(const [cx,cy] of ui.resonance.cells)rect(b.x+cx*b.u+4,b.y+cy*b.u+4,b.u-8,b.u-8,'#b5ffe655',6,'#c2ffe5');c.restore();
        }
      }
      if(ui.guide?.stage==='load'&&!ui.cabinMotion&&!a.hint){
        const guide=ui.guide,p=level.pieces.find(p=>p.id===guide.piece),pose=guide.pose;
        c.save();c.translate(b.x+pose.x*b.u,b.y+pose.y*b.u);c.fillStyle='#ffdda52b';fillCommands(cellContourCommands(orient(p.cells,pose.r),b.u));c.setLineDash([7,5]);c.lineWidth=3;c.strokeStyle='#fff1ac';strokeCommands(cellContourCommands(orient(p.cells,pose.r),b.u));c.restore();
        text('拖到这里',b.x+(pose.x+1)*b.u,b.y+(pose.y+.5)*b.u,12,'#fff2bb',800,'center');
      }
      if(!art.hull)for(const xx of [l+7,r-7]){rect(xx-2,b.y+b.h*.4,4,24,'#ffc859',3);circle(xx,b.y+b.h*.4-13,2.3,'#b59562');}
      for(const p of g.pieces)if(p.placed&&ui.drag?.id!==p.id&&ui.returning?.id!==p.id&&!ui.cabinMotion?.carried.includes(p.id)){
        const elapsed=ui.time-(ui.pops[p.id]??-9999),pop=!ui.reduced&&elapsed<340?Math.sin(elapsed/340*Math.PI*2)*(ui.landing?.id===p.id?.12:.065)*(1-elapsed/340):0;
        creature(p,p.view.x,p.view.y,b.u,p.r,{selected:ui.selected===p.id,pop,happy:ui.mode==='launch'||ui.sample&&ui.wishMet&&!!ui.resonance});
      }
      if(level.cabin){
        const cabins=cabinsFor(level);
        for(const [i,cb]of cabins.entries()){
          const x=b.x+cb.x*b.u,y=b.y+cb.y*b.u,size=cb.size*b.u,m=ui.cabinMotion,group=m?.groups.find(g=>g.index===i),held=a.heldCabin===i,color=i===0?'#ffe09a':'#a2deff';
          c.save();
          if(group){
            const t=Math.min(1,m.elapsed/m.duration),ease=catalog.feel?.ease(ui,t)??t*t*(3-2*t);
            c.translate(x+size/2,y+size/2);c.rotate(ease*Math.PI/2*(group.turns===3?-1:1));c.translate(-x-size/2,-y-size/2);
            rect(x+1,y+1,size-2,size-2,'#274d4d',8);
            for(const id of group.carried){const p=level.pieces.find(p=>p.id===id),pose=m.before[id];creature(p,b.x+pose.x*b.u,b.y+pose.y*b.u,b.u,pose.r,{happy:true});}
          }
          c.strokeStyle=color;c.lineWidth=held?6:3;trace([['M',x+1,y+1],['L',x+size-1,y+1],['L',x+size-1,y+size-1],['L',x+1,y+size-1],['Z']]);c.stroke();
          for(const [dx,dy] of [[0,0],[size,0],[size,size],[0,size]]){circle(x+dx,y+dy,4,'#856127');circle(x+dx,y+dy,2,color);}
          c.restore();
          const label=held?(i===0?'左舱不动':'右舱不动'):cabins.length===1?'联动中舱 ↻':(i===0?'左舱':'右舱')+(group?(group.turns===3?' ↺':' ↻'):'');
          if(!catalog.ui?.cabinBadge?.(c,{rect,text},ui,b,i)){rect(x+size/2-35,y-25,70,20,i===0?'#715325':'#24516a',8,color);text(label,x+size/2,y-11,11,'#fff1c8',750,'center');}
        }
        if(level.gears&&!catalog.ui?.controlsOnCabin){
          const x=b.x+(cabins[0].x+cabins[0].size+cabins[1].x)*b.u/2,y=b.y-15,linked=a.heldCabin===null;
          c.save();c.strokeStyle=linked?'#ffe3a5':'#7b9e9d';c.lineWidth=2;
          for(const [side,dx]of [[1,-7],[-1,7]]){c.save();c.translate(x+dx,y);if(linked&&ui.cabinMotion)c.rotate(side*ui.cabinMotion.elapsed/200);c.beginPath();c.arc(0,0,5,0,Math.PI*2);c.stroke();for(let n=0;n<8;n++){c.rotate(Math.PI/4);c.beginPath();c.moveTo(5,0);c.lineTo(8,0);c.stroke();}c.restore();}
          if(!linked){c.beginPath();c.moveTo(x-9,y+9);c.lineTo(x+9,y-9);c.stroke();}c.restore();
        }
        if(!ui.cabinMotion)for(const p of g.pieces.filter(p=>p.heavy)){
          if(!p.placed)continue;
          const [cx,cy]=p.oriented[0],px=p.view.x+(cx+.25)*b.u,py=p.view.y+(cy+.23)*b.u;
          circle(px,py,8,'#5d4829');text('重',px,py+4,10,'#ffe5a0',750,'center');
        }
      }
      if(ui.sample&&level.wish?.kind==='window'){
        const [cx,cy]=level.wish.cell,x=b.x+(cx+1)*b.u-15,y=b.y+cy*b.u+5;
        rect(x,y,12,16,'#103b48',3,'#ffdc83');path(`M${x+6} ${y+2}v12M${x+2} ${y+8}h8`,null,'#ffdc83',1.5);
      }
      if(ui.sample&&level.wish?.kind==='neighbors')for(const id of level.wish.pieces){
        const p=g.pieces.find(p=>p.id===id);if(!p.placed||ui.drag?.id===id)continue;
        const [cx,cy]=p.oriented[0],x=p.view.x+(cx+.23)*b.u,y=p.view.y+(cy+.23)*b.u;
        circle(x,y,10,'#153f4c');text('♥',x,y+4,13,'#ffe3a7',700,'center');
      }
      if(ui.sample&&ui.save.feedback!==false&&launching){
        const pulse=ui.reduced?.55:Math.max(0,1-clock/560);
        c.save();c.globalAlpha=pulse;c.strokeStyle=ui.wishMet?'#ffe5a0':'#b8fff0';c.lineWidth=4;c.shadowColor=c.strokeStyle;c.shadowBlur=ui.reduced?0:18;
        for(const p of g.pieces){c.save();c.translate(p.view.x,p.view.y);strokeCommands(cellContourCommands(p.oriented,b.u));c.restore();}c.restore();
      }
      if(ui.landing&&!ui.landing.milestone&&!a.hint&&!ui.drag&&!ui.cabinMotion){
        const p=g.pieces.find(p=>p.id===ui.landing.id),elapsed=ui.time-ui.landing.at;
        if(p?.placed&&elapsed<650){
          const t=elapsed/650;c.save();c.globalAlpha=1-t;c.translate(p.view.x,p.view.y);
          c.strokeStyle='#fff9d2';c.lineWidth=ui.reduced?3:5;c.shadowColor='#19bfa8';c.shadowBlur=ui.reduced?0:18;strokeCommands(cellContourCommands(p.oriented,b.u));c.shadowBlur=0;
          if(!ui.reduced)for(const [x,y] of [[0,0],[.5,0],[1,0],[0,1],[.5,1],[1,1]]){
            const dx=(x-.5)*(12+20*t),dy=(y-.5)*(12+20*t);iconShape('spark',x*p.view.w+dx,y*p.view.h+dy,12*(1-t)+4,'#f4bf5f');
          }
          c.restore();
        }
      }
      const hintPlace=!catalog.ui?.hints&&a.hint?.type==='place'&&!a.placements[a.hint.id],hintRemove=!catalog.ui?.hints&&a.hint?.type==='remove'&&a.placements[a.hint.id];
      const hintValid=hintPlace&&validPlacement(level,a.placements,a.hint.id,a.hint.pose);
      const preview=ui.preview??(!ui.drag&&hintValid?{id:a.hint.id,pose:a.hint.pose,valid:true,hint:true}:null);
      if(preview){const p=level.pieces.find(p=>p.id===preview.id);if(p){creature(p,b.x+preview.pose.x*b.u,b.y+preview.pose.y*b.u,b.u,preview.pose.r,{alpha:.3,selected:preview.valid});const cells=orient(p.cells,preview.pose.r);c.save();c.translate(b.x+preview.pose.x*b.u,b.y+preview.pose.y*b.u);c.lineWidth=2.7;c.setLineDash([6,4]);c.strokeStyle=preview.valid?TEAL:'#c46562';strokeCommands(cellContourCommands(cells,b.u));c.restore();}}
      if(hintRemove){const p=g.pieces.find(p=>p.id===a.hint.id);c.save();c.translate(p.view.x,p.view.y);c.lineWidth=4;c.strokeStyle='#db7a60';c.setLineDash([6,4]);strokeCommands(cellContourCommands(p.oriented,b.u));c.restore();}
      catalog.feel?.paint(c,ui,b);catalog.ui?.board(c,ui,b);
      if(launching&&closed>0)cargoHatch(b,closed);
      if(!art.hull)rect(164,bot-18,62,7,'#efb276',4);c.restore();catalog.feel?.overlay(c,ui,b);flow=true;
      if(ui.mode==='play'){
      const msg=ui.resonance&&ui.wishMet?level.wish.thanks:ui.mode==='launch'?'大家都到齐了，出发！':ui.preview?(ui.preview.valid?'已吸附，松手确认':'这里放不下，松手会回原位'):ui.landing?`${ui.landing.boarded?'登船成功':'位置已调整'} · ${Object.keys(a.placements).length} / ${level.pieces.length}`:ui.notice?.text||
        (hintRemove?`先把 ${a.hint.id} 伙伴拖回待命区，再重新安排`:hintPlace?(hintValid?'把高亮伙伴拖到虚线附近，自动对齐':'局面变了，原提示暂不适用，可以撤销一步'):ui.challenge?.kind==='moves'?'登船、调整、移回和撤销摆放，各用 1 步':ui.challenge?.kind==='time'?'倒计时挑战 · 设置与提示中暂停':level.instruction);
      const cue=(!ui.preview&&!ui.notice?.error&&catalog.feel?.cue(ui))||(ui.guide&&!ui.preview&&!ui.notice?.error&&!ui.cabinMotion?ui.guide.text:msg);
      if(catalog.ui){flow=false;catalog.ui.note({rect,text,context:c},ui,viewport);catalog.ui.controls({add,rect,text,context:c},ui,viewport);catalog.ui.tray({rect,text,creature,buttons,context:c},ui,viewport);flow=true;}else{
      if(cue)readableNote(cue,529,{width:366,size:cue.length>24?12:14,error:ui.notice?.error||ui.preview?.valid===false});
      rect(18,560,354,158,'#071f2c',24);
      rect(18,554,354,158,gradient(554,158,'#f7ebca','#ad8c5d'),24,'#fff0bf');
      rect(23,559,344,148,gradient(559,148,'#418e8b','#164c5b'),20,'#b2d6be');
      rect(29,585,332,115,gradient(585,115,'#103f4d','#256d74'),15,'#539a99');
      path('M48 704H342',null,'#ebd29b',2);
      for(const x of [29,361])circle(x,574,2,'#f9d284');
      text('待命区',42,578,12,'#fff0d0',750);
      if(a.assisted)text('已使用帮助',348,578,11,'#e1f2e6',500,'right');
      else for(let i=0;i<3;i++)rect(320+i*10,569,5,4,'#d3efc9',2);
      for(const p of g.pieces.filter(p=>!p.locked)){
        flow=false;
        if(!p.placed&&ui.drag?.id!==p.id&&ui.returning?.id!==p.id)creature(p,p.tray.x,p.tray.y,p.tray.u,p.r,{selected:ui.selected===p.id,emphasized:ui.selected===p.id||ui.guide?.piece===p.id});
        if(ui.guide?.piece===p.id&&!p.placed&&!ui.drag){rect(p.tray.x+p.tray.w/2-42,p.tray.y-25,84,20,'#715325',8,'#ffe693');text('① 拖我上船 ↑',p.tray.x+p.tray.w/2,p.tray.y-11,11,'#fff1b9',750,'center');}
        if(p.heavy&&!p.placed){circle(p.tray.x+p.tray.w-3,p.tray.y-5,10,'#715325');text('重',p.tray.x+p.tray.w-3,p.tray.y-1,11,'#fff0c5',750,'center');}
        if(ui.sample&&level.wish&&!p.placed&&(level.wish.piece===p.id||level.wish.pieces?.includes(p.id))){
          circle(p.tray.x+p.tray.w-3,p.tray.y-7,11,'#173f4c');text(level.wish.kind==='window'?'✦':'♥',p.tray.x+p.tray.w-3,p.tray.y-3,14,'#ffe09a',750,'center');
        }
        if(p.placed){creature(p,p.tray.x,p.tray.y,p.tray.u,p.r,{alpha:.13});text('已登船',p.tray.x+p.tray.w/2,700*viewport.logicalHeight/H,11,'#e5f5e8',600,'center');}
        if(ui.mode==='play')buttons.push({id:'piece-'+p.id,label:`选择伙伴 ${p.id}`,x:p.view.x,y:p.view.y,w:p.view.w,h:p.view.h,action:'select:'+p.id,piece:true});
      }
      flow=true;}
      const frozen=ui.mode==='launch'||!!ui.cabinMotion;
      // Bottom-anchor equal controls; preserve 36 physical px touch height on
      // short screens, with space below the tray and above the saved-state note.
      const controlHeight=Math.max(Y(52),options.touchOnly?36/viewport.scale:0),controlY=Y(800)-controlHeight;
      flow=false;
      if(catalog.ui)catalog.ui.tools({add,rect,text,context:c,icon:iconShape},ui,viewport);else if(ui.completionReward?.kind!=='fragment-transfer'){
      add({id:'undo',label:'撤销',icon:'undo',x:18,y:controlY,w:108,h:controlHeight,kind:'tool',disabled:frozen||!a.history.length,action:'undo'});
      add({id:'rotate',label:ui.linked&&level.pieces.find(p=>p.id===ui.selected)?.heavy?'不能单转':ui.linked?'转伙伴':'旋转',icon:'rotate',x:141,y:controlY,w:108,h:controlHeight,kind:'tool-main',disabled:frozen||!ui.selected||!!level.pieces.find(p=>p.id===ui.selected)?.heavy,action:'rotate'});
      add({id:ui.linked?'restart':'hint',label:ui.linked?'重来':'提示',icon:ui.linked?'rotate':'bulb',x:264,y:controlY,w:108,h:controlHeight,kind:'tool',disabled:frozen,action:ui.linked?'restart-confirm':'hint'});
      }
      flow=true;if(ui.saveWarning)readableNote(ui.saveWarning,832,{error:true});
      flow=false;
      if(ui.drag){
        const p=level.pieces.find(p=>p.id===ui.drag.id),v=ui.drag.display??ui.drag;
        creature(p,v.x,v.y,b.u,v.r,{selected:true,alpha:v.snapped?1:.94});
        if(v.snapped){c.save();c.translate(v.x,v.y);c.strokeStyle='#f4fff9';c.lineWidth=4;c.shadowColor='#19bfa8';c.shadowBlur=ui.reduced?0:15;strokeCommands(cellContourCommands(orient(p.cells,v.r),b.u));c.restore();}
      }
      if(ui.returning){
        const f=ui.returning,p=g.pieces.find(p=>p.id===f.id),t=1-Math.pow(1-Math.min(1,(ui.time-f.start)/210),3),v=p.view;
        c.save();c.translate(f.x+(v.x-f.x)*t,f.y+(v.y-f.y)*t);const s=1+(v.u/b.u-1)*t;c.scale(s,s);creature(p,0,0,b.u,p.r,{selected:true});c.restore();
      }
      catalog.ui?.hints?.({rect,text,context:c},ui,viewport);
      flow=true;
      }else{add({id:'skip',label:'跳过动画',x:130,y:760,w:130,h:40,kind:'postcard-link',backdrop:true,action:'result'});if(ui.saveWarning)readableNote(ui.saveWarning,832,{error:true});}
    }else if(ui.mode==='chapter'||ui.mode==='preview-route'){
      const ch=CHAPTERS.find(c=>c.id===ui.chapterId),ls=chapterLevels(ch),count=ls.filter(l=>ui.save.cleared[l.id]).length,previewRoute=ui.mode==='preview-route';
      const current=continuationLevel(ui.save,catalog),frontier=unlocked(ui.save,catalog);
      const finished=!previewRoute&&journeyComplete(ui.save)&&ch.id===chapterFor(LEVELS.length).id;
      const entry=ui.chapterTransition?.kind==='journey-complete'?Math.min(1,ui.chapterTransition.elapsed/ui.chapterTransition.duration):1;
      c.save();c.globalAlpha=1-(1-entry)**3;
      chapterHeader(ch,{title:previewRoute?`开发试玩 · 第 ${ch.id} / ${CHAPTERS.length} 站`:'',progress:previewRoute?'任选关卡 · 不存进度':`已完成 ${count} / ${ls.length}`});
      if(!previewRoute&&ch.start>frontier)readableNote(`先完成第 ${ch.start-1} 关，再从这里出发`,174,{size:13});
      // One continuous trail climbs through staggered islands; no grid or duplicate start CTA.
      const points=[[77,644],[195,627],[309,598],[309,486],[192,505],[77,472],[77,362],[195,381],[310,346],[309,239],[194,258],[77,227]];
      const nodes=ls.map((l,i)=>({l,x:points[i][0],y:points[i][1]}));
      for(let i=1;i<nodes.length;i++){
        const a=nodes[i-1],b=nodes[i],lit=ui.save.cleared[a.l.id],d=`M${a.x} ${a.y}Q${(a.x+b.x)/2+(Math.abs(a.x-b.x)<30?36:0)} ${(a.y+b.y)/2+14} ${b.x} ${b.y}`;
        path(d,null,'#082e3e',9);c.save();c.setLineDash([3,8]);path(d,null,lit?'#f0d78e':'#659b9f',3);c.restore();
      }
      for(const {l,x,y} of nodes){
        const active=!previewRoute&&l.id===current,done=!previewRoute&&!!ui.save.cleared[l.id],locked=!previewRoute&&l.id>frontier;
        c.save();if(locked)c.globalAlpha=.68;
        if(!asset('island',x-66,y-34,132,111)){path(`M${x-48} ${y+23}L${x-30} ${y+62}L${x+20} ${y+69}L${x+48} ${y+23}Z`,'#366f73','#79aca4',2);}
        c.restore();
        const nodeH=Math.max(66,44/(viewport.scale*viewport.logicalHeight/H));
        const resume=ui.save.current?.levelId===l.id&&!complete(l,ui.save.current.placements);
        add({id:'level-'+l.id,label:`第 ${String(l.id).padStart(2,'0')} 关 · ${previewRoute?'开发试玩':active?(resume?'继续':'出发'):done?'已完成，可重玩':locked?'未解锁':'可出发'}${l.challenge?` · ${l.challenge.limit}${l.challenge.kind==='time'?'秒':'步'}挑战`:''}`,number:String(l.id).padStart(2,'0'),x:x-(active?49:43),y:y-nodeH/2,w:active?98:86,h:nodeH,kind:'waypoint',done,current:active,resume,disabled:locked,action:(previewRoute?'preview-level:':'level:')+l.id});
        if(l.challenge){
          rect(x-39,y+nodeH/2+2,78,23,'#0b3543',10,'#d8bb7a');
          text(l.challenge.kind==='time'?`${l.challenge.limit} 秒`:`${l.challenge.limit} 步`,x,y+nodeH/2+18,12,'#ffe0a1',700,'center',66);
        }
        const f=FRIENDS.find(f=>f.level===l.id);
        if(f){
          const fx=x+(x<195?56:-56),fy=y-32;
          circle(fx,fy,20,'#c5b183');circle(fx,fy,18,'#103d4b');
          const halfHeight=(Math.max(...f.cells.map(cell=>cell[1]))+1)*9/2;
          c.save();if(!done)c.globalAlpha=.65;portrait(f,fx,fy+halfHeight,9);c.restore();
        }
      }
      if(ls.length<=6&&!finished){
        destinationPlanet(ch,195,284,64);
        path('M108 301Q195 358 282 267',null,'#d7c18b',2);
        for(const [x,y,s] of [[104,242,13],[285,323,18],[253,211,10]])iconShape('spark',x,y,s,'#f3d798');
      }
      if(finished&&ls.length<=6){
        plaque(55,247,280,116);iconShape('spark',195,267,22,'#ffda86');
        text('本次旅程已完成',195,305,24,'#fff0c7',800,'center',248);
        text(`${LEVELS.length} / ${LEVELS.length} 关 · 满载而归`,195,340,16,'#deeee1',650,'center',248);
      }
      const friends=FRIENDS.filter(f=>f.chapterId===ch.id),owned=friends.filter(f=>ui.save.cleared[f.level]).length,collected=chapterComplete(ui.save,ch);
      const fragments=postcardProgress(ui.save,ch.id);
      const collectionH=Math.max(72,44/(viewport.scale*viewport.logicalHeight/H));
      if(previewRoute)collectionReturn('preview-exit','退出试玩选关','preview-exit');
      else{
      add({id:'friends',label:`伙伴，已相遇 ${owned} 位`,title:'伙伴',caption:`已相遇 ${owned} 位`,artId:'crew',x:23,y:784-collectionH/2,w:166,h:collectionH,kind:'route-collection',action:'friends',unread:Object.keys(ui.save.unreadFriends??{}).length>0});
      if(ch.postcardAvailable)add({id:'postcard',label:collected?'查看章节明信片':fragments?`明信片碎片 ${fragments.count} / ${fragments.total}`:`完成第 ${ch.end} 关解锁明信片`,title:'明信片',caption:collected?'已收入相册':fragments?`碎片 ${fragments.count} / ${fragments.total}`:`第 ${ch.end} 关解锁`,artId:'album',x:201,y:784-collectionH/2,w:166,h:collectionH,kind:'route-collection',action:'postcard:'+ch.id});
      else add({id:'album',label:'查看旅途相册',title:'相册',caption:'旅途明信片',artId:'album',x:201,y:784-collectionH/2,w:166,h:collectionH,kind:'route-collection',action:'album'});
      }
      if(ui.saveWarning)readableNote(ui.saveWarning,178,{error:true});
      routeGuide(ui);
      c.restore();
    }else if(ui.mode==='result'){
      const result=ui.save.pendingResult??{levelId:ui.level.id,independent:!ui.a.assisted},ch=chapterFor(result.levelId),friend=FRIENDS.find(f=>f.level===result.levelId),last=result.levelId===ch.end&&chapterComplete(ui.save,ch),reviewEnd=result.levelId===LEVELS.length;
      settingsCapsule();
      // Move the whole result group up together; controls use the same anchors.
      const rise=150;
      const reveal=ui.reduced||ui.resultReveal==null?1:Math.max(0,Math.min(1,ui.resultReveal));
      c.save();c.globalAlpha=reveal;c.translate(0,Y((1-reveal)*12));
      // A single typographic lockup replaces the stationary ship and two
      // disconnected headings: completion is the eyebrow, departure the hero.
      path(`M77 ${341-rise}Q195 ${283-rise} 313 ${341-rise}`,null,'#83cfc457',1.5);
      path(`M82 ${443-rise}Q195 ${483-rise} 308 ${443-rise}`,null,'#e9bc69',2);
      iconShape('spark',195,281-rise,30,'#ffe2a1');
      text(`第 ${String(result.levelId).padStart(2,'0')} 关完成`,195,345-rise,21,'#c8f2e7',700,'center',300);
      for(const side of [-1,1])path(`M${195+side*93} ${336-rise}h${side*35}`,null,'#cfb77c',1.5);
      c.save();c.shadowColor='#072c3f';c.shadowBlur=6;c.shadowOffsetY=4;
      text(reviewEnd?'满载而归':'满载出发',195,414-rise,48,'#fff0c5',850,'center',332);c.restore();
      c.restore();
      const newFriend=friend&&result.first;
      const fragments=postcardProgress(ui.save,ch.id),newFragment=result.first&&fragments?.collected.includes(result.levelId);
      if(newFriend)add({id:'result-friends',label:`新伙伴${friend.name}已登船，去认识TA`,x:30,y:494-rise,w:330,h:newFragment?116:168,kind:'encounter',friend,action:'friends'});
      if(newFragment)add({id:'result-fragment',label:`获得明信片碎片，已收集 ${fragments.count} / ${fragments.total}，查看相册`,x:30,y:newFriend?478:344,w:330,h:newFriend?132:180,kind:'fragment-reward',progress:fragments,revealLevel:result.levelId,reveal,action:'album'});
      if(last&&!newFragment)text('旅途明信片已解锁',195,(newFriend?701:565)-rise,18,'#fff1d3',750,'center');
      if(reviewEnd)readableNote('六站旅程 · 感谢一路同行',590-rise);
      add({id:'next',label:last?'收下旅途明信片':reviewEnd?'回看救援旅途':friend?.level===16&&result.first?'迎接桥桥归队':'继续下一关',icon:'spark',fontSize:22,x:45,y:newFragment?(newFriend?640:580):(newFriend?730:654)-rise,w:300,h:62,action:'next'});
      if(ui.saveWarning)readableNote(ui.saveWarning,818,{error:true});
    }else if(ui.mode==='album'){
      const nav=settingsCapsule();flow=false;
      const unit=1/viewport.scale,vh=viewport.logicalHeight,titleY=nav?42:77;
      text('旅途相册',195,titleY,30,'#fff0cc',800,'center',320);
      const page=ui.albumPage??0,all=CHAPTERS.filter(ch=>ch.postcardAvailable),pages=Math.ceil(all.length/3);
      const top=titleY+25,footer=vh-54*unit,pager=footer-52*unit,gap=10*unit,row=(pager-top-20*unit-2*gap)/3;
      for(const [i,ch] of all.slice(page*3,page*3+3).entries()){
        const owned=chapterComplete(ui.save,ch),count=chapterLevels(ch).filter(l=>ui.save.cleared[l.id]).length,progress=postcardProgress(ui.save,ch.id);
        add({id:'album-card-'+ch.id,label:owned?`翻开${ch.name}明信片`:`${ch.name}明信片，碎片 ${progress?.count??0} / 4`,x:29,y:top+i*(row+gap),w:332,h:row,kind:'album-card',chapter:ch,owned,count,progress,action:'postcard:'+ch.id});
      }
      add({id:'album-prev',label:'上一页',x:45,y:pager,w:105,h:44*unit,kind:'postcard-link',disabled:page===0,action:'album-prev'});
      text(`${page+1} / ${pages}`,195,pager+27*unit,16,'#fff0cf',750,'center');
      add({id:'album-next',label:'下一页',x:240,y:pager,w:105,h:44*unit,kind:'postcard-link',disabled:page>=pages-1,action:'album-next'});
      add({id:'album-return',label:ui.albumBack==='galaxy'?'返回星图':ui.albumBack==='chapter'?'返回航线':ui.albumBack==='result'?'返回救援成果':ui.albumBack==='play'?`返回第 ${String(ui.level.id).padStart(2,'0')} 关`:'返回首页',x:56,y:footer,w:278,h:44*unit,kind:'postcard-link',action:'album-back'});
      flow=true;
    }else if(ui.mode==='postcard'){
      const ch=CHAPTERS.find(c=>c.id===ui.postcardId),nav=settingsCapsule();
      const fragments=postcardProgress(ui.save,ch.id),partial=fragments&&!fragments.complete;
      const reveal=ui.chapterTransition?.kind==='postcard'?Math.min(1,ui.chapterTransition.elapsed/POSTCARD_REVEAL_MS):1;
      c.save();c.globalAlpha=Math.max(0,Math.min(1,(reveal-.25)/.45));
      if(!asset('postcard-title',33,nav?2:36,324,nav?99:77))text('旅途明信片',195,nav?72:91,34,'#fff0cc',800,'center',320);
      c.restore();
      // A physical collectible, uniformly scaled and gently tilted on the album.
      // Keep the lettering in this same local transform so it sits on the paper.
      const cardW=Math.min(366,Y(partial?550:576)*2/3),cardH=cardW*1.5,cardTop=Y(110)+(Y(576)-cardH)/2;
      const ease=1-(1-reveal)**3,centerY=cardTop+cardH/2;
      c.save();c.translate(326+(195-326)*ease,Y(765)+(centerY-Y(765))*ease);c.rotate(.08-.115*ease);c.scale(.14+.86*ease,.14+.86*ease);flow=false;
      const left=-cardW/2,top=-cardH/2;
      const paintCard=()=>{
      if(partial)postcardMosaic(left,top,cardW,cardH,fragments);
      else if(!asset(ch.postcardArt,left,top,cardW,cardH)){
        paper(left,top,cardW,cardH);
        groupPhoto(left+cardW*.06,top+cardH*.1,cardW*.88,cardH*.64,ch);
      }
      if(!partial){
        const headingY=top+cardH*.827;
        text(ch.name,0,headingY,23,'#245753',750,'center',cardW*.78);
        path(`M${-cardW*.15} ${headingY+8}H${cardW*.15}`,null,'#b89554',1);
        text(ch.caption[0],0,top+cardH*.886,14,'#3b625a',500,'center',cardW*.82);
        text(ch.caption[1],0,top+cardH*.932,14,'#3b625a',500,'center',cardW*.82);
      }
      };
      if(reveal<1){
        const join=Math.max(0,Math.min(1,(reveal-.2)/.55));
        c.save();c.beginPath();c.rect(left,top,cardW,cardH/2);c.rect(left,0,cardW/2,cardH/2);c.clip();paintCard();c.restore();
        c.save();c.globalAlpha=join;c.translate(12*(1-join),10*(1-join));c.beginPath();c.rect(0,0,cardW/2,cardH/2);c.clip();paintCard();c.restore();
      }else paintCard();
      c.restore();flow=true;
      if(partial){
        text(`${ch.name} · 已收集 ${fragments.count} / ${fragments.total}`,195,710,18,'#ffe1a4',750,'center',320);
        text(fragments.nextLevel?`下一块 · 完成第 ${fragments.nextLevel} 关`:`完成${ch.name}，收下完整明信片`,195,745,14,'#e0eade',600,'center',320);
        collectionReturn('scene-back',ui.sceneBack==='album'?'返回相册':'返回航线','scene-back');
      }else if(ui.postcardCelebration){
        if(ch.end===LEVELS.length)text(`${LEVELS.length} 关完成 · 满载而归`,195,713,19,'#ffe1a4',750,'center',320);
        const ongoing=ui.save.current&&ui.save.current.levelId>ch.end&&!complete(LEVELS[ui.save.current.levelId-1],ui.save.current.placements);
        const primaryH=Math.max(57,options.touchOnly?44/(viewport.scale*viewport.logicalHeight/H):57);
        if(reveal>=.85){c.save();c.globalAlpha=Math.min(1,(reveal-.85)/.15);add({id:'journey-next',label:ongoing?`继续第 ${String(ui.save.current.levelId).padStart(2,'0')} 关`:ch.end===LEVELS.length?'回看旅程':`前往${CHAPTERS.find(c=>c.id===ch.id+1).name}`,x:43,y:752,w:304,h:primaryH,kind:'postcard-main',action:'journey-next'});c.restore();}
      }else collectionReturn('scene-back',ui.sceneBack==='album'?'收好，返回相册':'收好，返回航线','scene-back');
    }else if(ui.mode==='arrival'){
      const friend=FRIENDS.find(f=>f.level===ui.arrivalLevel),ch=chapterFor(friend.level);
      collectionHeader('欢迎归队',`${ch.name} · 第 ${friend.level} 关相遇`);
      equipment(25,132,340,354);coverAsset('cabin',33,141,324,331);
      plaque(62,416,266,47);
      portrait(friend,195,420,57);
      for(const [x,y]of [[65,230],[325,254],[100,353],[295,365]])iconShape('spark',x,y,17,'#ffe4a3');
      plaque(102,449,186,44);text(friend.name,195,477,21,'#fff1cd',800,'center');
      paper(30,519,330,143);text('“你留出的空位，',195,561,21,'#24565a',750,'center');text('刚好连起了我们。”',195,591,21,'#24565a',750,'center');
      text('已记录这次相遇',195,632,13,'#608277',600,'center');
      if(ui.sceneBack==='result'){
        add({id:'journey-next',label:'继续第 17 关',x:45,y:709,w:300,h:58,icon:'spark',action:'journey-next'});
        add({id:'scene-back',label:'返回救援成果',x:78,y:790,w:234,h:38,kind:'postcard-link',backdrop:true,action:'scene-back'});
      }else collectionReturn('journey-next','收好，返回伙伴','scene-back');
    }else if(ui.mode==='friends'){
      const chosen=FRIENDS.find(f=>f.level===ui.selectedFriendLevel)??FRIENDS[0],index=FRIENDS.indexOf(chosen),known=!!ui.save.cleared[chosen.level];
      const nav=settingsCapsule();flow=false;
      const unit=options.touchOnly?1/viewport.scale:1,vh=viewport.logicalHeight;
      const top=nav?10*unit:58*unit,returnH=44*unit,available=vh-top-returnH-16*unit;
      const leafH=Math.min(610,available),leafY=top+(available-leafH)/2,leafX=12,leafW=366;
      const headH=44*unit,photoH=Math.min(290,leafH-headH-205*unit),photoY=leafY+headH,photoEnd=photoY+photoH;
      const pagerY=leafY+leafH-61*unit,recordY=leafY+leafH-114*unit;
      const motion=ui.friendTransition,offset=ui.friendOffset??0;
      const paintFriend=(friend,offset=0)=>{
        const met=!!ui.save.cleared[friend.level],ch=CHAPTERS.find(c=>c.id===friend.chapterId);
        c.save();c.translate(offset,0);
        const image=art['companion-journal'];
        if(image){
          const iw=image.width,ih=image.height;
          // Only blank paper and narrow binding strips stretch. The photograph
          // is cover-cropped, while the character keeps square cells.
          c.drawImage(image,0,0,iw,ih*.12,leafX,leafY,leafW,headH);
          const footH=44*unit;
          c.drawImage(image,0,ih*.625,iw,ih*.275,leafX,photoEnd,leafW,leafY+leafH-photoEnd-footH);
          c.drawImage(image,0,ih*.9,iw,ih*.1,leafX,leafY+leafH-footH,leafW,footH);
          const side=.105;
          for(const right of [false,true])c.drawImage(image,iw*(right?1-side:0),ih*.12,iw*side,ih*.505,leafX+leafW*(right?1-side:0),photoY,leafW*side,photoH);
          const sx=iw*side,sy=ih*.12,sw=iw*(1-side*2),sh=ih*.505,dx=leafX+leafW*side,dw=leafW*(1-side*2);
          const k=Math.max(dw/sw,photoH/sh),dh=sh*k;
          c.save();c.beginPath();c.rect(dx,photoY,dw,photoH);c.clip();
          c.drawImage(image,sx,sy,sw,sh,dx,photoY+(photoH-dh)*.65,dw,dh);c.restore();
        }else{
          paper(leafX,leafY,leafW,leafH);coverAsset('cabin',50,photoY,290,photoH);
        }
        text('伙伴手记',203,leafY+headH*.61,Math.max(19,18*unit),'#315b55',750,'center',260,true);
        const cw=Math.max(...friend.cells.map(p=>p[0]))+1,hh=Math.max(...friend.cells.map(p=>p[1]))+1;
        const u=Math.min(66,230/cw,photoH*.65/hh),bottom=photoEnd-Math.max(14,photoH*.075),center=203;
        // Soft contact on the photographed seat, not a detached glossy pedestal.
        const feet=friend.cells.filter(p=>p[1]===hh-1).map(p=>p[0]),footLeft=Math.min(...feet),footSpan=Math.max(...feet)-footLeft+1;
        const contactX=center-cw*u/2+(footLeft+footSpan/2)*u,contactRadius=footSpan*u*.6;
        c.save();c.translate(contactX,bottom+2);c.scale(1,.15);
        const shade=c.createRadialGradient(0,0,1,0,0,contactRadius);shade.addColorStop(0,'#061d2488');shade.addColorStop(.55,'#102f3a44');shade.addColorStop(1,'#102f3a00');
        c.fillStyle=shade;c.beginPath();c.arc(0,0,contactRadius,0,Math.PI*2);c.fill();c.restore();
        creature(friend,center-cw*u/2,bottom-hh*u,u,0,{happy:true});
        const nameY=photoEnd+22*unit,descriptionY=nameY+26*unit;
        text(friend.name,203,nameY,Math.max(24,22*unit),'#245551',800,'center',290,true);
        // Two deliberate lines stay readable on phones; no squeezed single row.
        const parts=friend.description.split('，');
        if(parts.length===2){
          text(parts[0]+'，',203,descriptionY,14*unit,'#4e655c',500,'center',278,true);
          text(parts[1],203,descriptionY+21*unit,14*unit,'#4e655c',500,'center',278,true);
        }else text(friend.description,203,descriptionY+10*unit,14*unit,'#4e655c',500,'center',278,true);
        const record=met?`${ch.name} · 第 ${String(friend.level).padStart(2,'0')} 关相遇`:`完成第 ${String(friend.level).padStart(2,'0')} 关，与 TA 相遇`;
        text(record,203,recordY+(met&&friend.level===16?10:23)*unit,12*unit,met?'#476d60':'#776c58',650,'center',275,true);
        if(met&&friend.level===16){
          const ink=ui.pressedControl==='memory-16'?'#a27532':'#315e59';
          c.font=`bold ${12*unit}px ${font}`;
          const labelW=c.measureText('回看归队').width,left=203-(labelW+20*unit)/2;
          iconShape('book',left+7*unit,recordY+32*unit,14*unit,ink);
          text('回看归队',left+20*unit,recordY+32*unit,12*unit,ink,600,'left',128,true);
        }
        c.restore();
      };
      c.save();c.beginPath();c.rect(0,leafY,W,leafH);c.clip();
      if(motion){
        const from=FRIENDS.find(f=>f.level===motion.fromLevel),t=1-(1-Math.min(1,motion.elapsed/motion.duration))**3;
        const x=motion.start+(-motion.direction*W-motion.start)*t;
        paintFriend(from,x);paintFriend(chosen,x+motion.direction*W);
      }else{
        paintFriend(chosen,offset);
        const direction=offset<0?1:-1,neighbor=FRIENDS[index+direction];
        if(offset&&neighbor)paintFriend(neighbor,offset+direction*W);
      }
      c.restore();
      if(known&&chosen.level===16&&!motion&&!offset)add({id:'memory-16',label:'回看归队',x:64,y:recordY,w:278,h:44*unit,kind:'hit-only',action:'arrival:16',backdrop:true});
      for(const direction of [-1,1]){
        const neighbor=FRIENDS[index+direction];
        add({id:direction<0?'friend-prev':'friend-next',label:neighbor?`${direction<0?'上一位':'下一位'}伙伴：${neighbor.name}`:direction<0?'已经是第一位伙伴':'已经是最后一位伙伴',x:direction<0?43:363-44*unit,y:pagerY,w:44*unit,h:44*unit,kind:'journal-arrow',direction,disabled:!neighbor,unread:neighbor&&ui.save.unreadFriends?.[neighbor.level],action:neighbor?'friend:'+neighbor.level:''});
      }
      text(`${String(index+1).padStart(2,'0')}  /  ${String(FRIENDS.length).padStart(2,'0')}`,203,pagerY+22*unit,12*unit,'#6c7864',600,'center',100,true);
      add({id:'return',label:ui.returnMode==='result'?'返回救援成果':ui.returnMode==='home'?'返回首页':'返回航线',x:80,y:leafY+leafH+4*unit,w:230,h:returnH,kind:'journal-link',navIcon:ui.returnMode==='home'?'home':'back',backdrop:true,action:ui.returnMode});
      flow=true;
    }else{c.restore();throw new Error(`Unknown render mode: ${ui.mode}`);}
    if(ui.completionReward?.kind==='fragment-transfer'&&['reward','play'].includes(ui.mode))fragmentTransfer(ui,add);
    if(ui.modal){
      buttons.splice(0,buttons.length);c.save();c.setTransform(1,0,0,1,0,0);c.fillStyle='#17384b69';c.fillRect(0,0,canvas.width,canvas.height);c.restore();
      if(ui.modal==='menu'){
        flow=false;
        const playing=ui.mode==='play',onRoute=ui.mode==='chapter',route=['play','launch','reward','result'].includes(ui.mode),home=ui.mode!=='home',failed=Object.values(artStatus).includes('failed');
        const row=Math.max(57,44/viewport.scale),gap=Math.max(12,10/viewport.scale),closeSize=Math.max(40,44/viewport.scale);
        const columnGap=Math.max(12,12/viewport.scale),columnWidth=(304-columnGap)/2,rightColumn=43+columnWidth+columnGap;
        const hh=88+row*(ui.sample?3:2)+16+(playing?row+gap:0)+(home?row+gap:0)+(failed?row+gap:0)+24;
        const y=(viewport.logicalHeight-hh)/2;
        equipment(25,y,340,hh);
        rect(35,y+10,320,hh-20,gradient(y,hh,'#13515d','#0b3543'),18,'#3c7376');
        circle(195,y+3,20,gradient(y-17,40,'#fff0bd','#bd8f47'));
        iconShape('gear',195,y+3,22,'#18565d');
        text('航行设置',195,y+51,25,'#fff1d1',800,'center');
        add({id:'modal-dismiss',label:'关闭设置',x:351-closeSize,y:y+20,w:closeSize,h:closeSize,kind:'dismiss',action:'close'});
        let at=y+76;
        rect(43,at,304,row*(ui.sample?3:2),'#0b3543',16,'#6ca497');
        add({id:'modal-sound',label:'声音',x:44,y:at,w:302,h:row,kind:'setting-toggle',on:ui.save.sound,action:'sound'});
        path(`M59 ${at+row}H331`,null,'#6b9c9366',1);
        add({id:'modal-motion',label:'轻动效',x:44,y:at+row,w:302,h:row,kind:'setting-toggle',on:ui.reduced,action:'motion'});
        if(ui.sample)add({id:'modal-feedback',label:'层次反馈',x:44,y:at+row*2,w:302,h:row,kind:'setting-toggle',on:ui.save.feedback!==false,action:'feedback'});
        at+=row*(ui.sample?3:2)+16;
        if(playing){
          add({id:'modal-rules',label:'玩法说明',x:43,y:at,w:columnWidth,h:row,kind:'setting-link',action:'rules'});
          add({id:'modal-restart-confirm',label:'重新开始',x:rightColumn,y:at,w:columnWidth,h:row,kind:'setting-link',action:'restart-confirm'});at+=row+gap;
        }
        if(home){
          if(route)add({id:'modal-chapter',label:ui.previewing?'退出试玩':'返回航线',x:43,y:at,w:columnWidth,h:row,kind:'setting-nav',action:ui.previewing?'preview-exit':'chapter'});
          if(onRoute)add({id:'modal-galaxy',label:'六站星图',x:43,y:at,w:columnWidth,h:row,kind:'setting-nav',action:'galaxy'});
          add({id:'modal-home',label:'返回首页',x:route||onRoute?rightColumn:43,y:at,w:route||onRoute?columnWidth:304,h:row,kind:'setting-nav',action:'home'});at+=row+gap;
        }
        if(failed){add({id:'modal-retry-art',label:'画面未加载 · 点此重试',x:43,y:at,w:304,h:row,kind:'setting-link',action:'retry-art'});at+=row+gap;}
        outsidePanel(25,y-18,340,hh+23);flow=true;
      }else if(ui.modal==='challenge-failed'){
        flow=false;
        const timed=ui.challenge?.kind==='time',bh=Math.max(54,44/viewport.scale),hh=256+bh,y=(viewport.logicalHeight-hh)/2;
        equipment(25,y,340,hh);circle(195,y+25,32,gradient(y-7,64,'#fff0c7','#d1a35d'));
        iconShape(timed?'clock':'steps',195,y+25,31,'#24545b');
        text(timed?'时间到了':'步数用完了',195,y+94,28,'#fff1d1',800,'center');
        text(`第 ${String(ui.level.id).padStart(2,'0')} 关 · ${ui.challenge.limit}${timed?' 秒':' 步'}挑战`,195,y+125,15,'#f2d590',650,'center');
        text('换个安排，再试一船',195,y+160,16,'#cce7da',500,'center');
        add({id:'modal-restart',label:'再试一次',icon:'rotate',x:47,y:y+184,w:296,h:bh,action:'restart'});
        add({id:'modal-chapter',label:'返回航线',x:90,y:y+195+bh,w:210,h:46,kind:'setting-nav',action:'chapter'});
        flow=true;
      }else if(ui.modal==='hint'||ui.modal==='hint-used'){
        // The offer explains what will be revealed, without showing the solution
        // before confirmation. A spent hint only offers replay if it can act now.
        flow=false;
        const used=ui.modal==='hint-used',hint=used?ui.a.hint:ui.offeredHint,remove=hint?.type==='remove';
        const placed=hint&&ui.a.placements[hint.id];
        const done=used&&hint&&(remove?!placed:!!placed);
        const blocked=used&&hint&&!remove&&!placed&&!validPlacement(ui.level,ui.a.placements,hint.id,hint.pose);
        const actionable=!used||!!hint&&!done&&!blocked;
        const linkHeight=Math.max(44,options.touchOnly?44/viewport.scale:44),closeSize=Math.max(40,linkHeight),buttonHeight=Math.max(54,linkHeight);
        const hh=actionable?(used?298+buttonHeight+linkHeight:316+buttonHeight):282+linkHeight,y=(viewport.logicalHeight-hh)/2;
        equipment(25,y,340,hh);
        circle(195,y+23,34,'#092e38');circle(195,y+19,32,gradient(y-13,64,'#fff2c9','#d0a159'));
        circle(195,y+19,25,gradient(y-6,50,'#fff6d8','#f5cd71'));
        iconShape('hint-star',195,y+18,34,'#25545a');
        add({id:'modal-dismiss',label:'关闭提示',x:351-closeSize,y:y+17,w:closeSize,h:closeSize,kind:'dismiss',action:'close'});
        const title=!used?'解题提示':done?(remove?'伙伴已回到待命区':'伙伴已经登船'):blocked?'提示位置被占用':hint?'解题提示':'本关提示已使用';
        text(title,195,y+88,25,'#fff0cf',800,'center',284);
        rect(121,y+103,148,27,'#0b3543',14,'#83afa06b');
        text(used?(actionable?'已解锁 · 可反复回看':'每关 1 次免费提示'):'本关免费 · 1 次',195,y+122,13,'#f1d491',650,'center',136);
        rect(43,y+148,304,100,'#0a3642',16,'#71a39780');
        const dx=64,dy=y+168;
        if(done){
          circle(dx+30,dy+30,27,'#3e8075');iconShape('check',dx+30,dy+30,29,'#d4f0d1');
        }else if(!hint){
          circle(dx+30,dy+30,27,'#264f57');iconShape('hint-star',dx+30,dy+30,28,'#c5d6d2');
        }else if(remove){
          rect(dx+5,dy+2,25,25,gradient(dy,25,'#b3e8d0','#53a593'),6,'#c1dfbd');
          path(`M${dx+42} ${dy+5}q17 15 0 32l-5-4m5 4l8-1`,null,'#f3d38b',2);
          path(`M${dx+2} ${dy+43}v13h57v-13`,null,'#9bc9b8',2);
        }else{
          c.save();c.setLineDash([4,4]);
          for(let row=0;row<2;row++)for(let col=0;col<2;col++)rect(dx+col*31,dy+row*31,26,26,'#a0d7c014',5,'#a7d7c0');
          c.restore();
          if(blocked){iconShape('undo',dx+29,dy+29,29,'#f0cb86');}
          else{path(`M${dx-4} ${dy+11}v-15h15M${dx+48} ${dy+61}h15v-15`,null,'#f4d58a',2);}
        }
        const tx=148,tw=183;
        const headline=done?'继续安排剩余伙伴':blocked?'先腾出原提示位置':!hint?'重开不会恢复次数':remove?'先移回一位伙伴':'标出一个可放位置';
        const lines=done?['本关提示已用过，','可以自己接着拼。']:blocked?['可先撤销或移回伙伴，','再来回看这一步。']:!hint?['可撤销，或移回伙伴，','再试一种摆法。']:remove?['标出需要移回的伙伴，','放回待命区，再安排。']:['拖到虚线处，','自动对齐位置与方向。'];
        text(headline,tx,y+179,17,'#f8edcf',750,'left',tw);
        lines.forEach((line,i)=>text(line,tx,y+207+i*21,14,'#c6e2d5',500,'left',tw));
        if(actionable){
          add({id:used?'modal-show-hint':'modal-use-hint',label:used?'回看提示':'显示提示',icon:'hint-star',fontSize:21,x:47,y:y+270,w:296,h:buttonHeight,action:used?'show-hint':'use-hint'});
          if(used)add({id:'modal-rules',label:'玩法说明',x:105,y:y+280+buttonHeight,w:180,h:linkHeight,kind:'setting-nav',action:'rules'});
          else text(ui.sample&&ui.level.wish?'提示兼顾心愿 · 不影响纪念章':'使用后，本次记为辅助通关',195,y+294+buttonHeight,13,'#c4d9cc',500,'center',290);
        }else add({id:'modal-rules',label:'玩法说明',x:105,y:y+262,w:180,h:linkHeight,kind:'setting-nav',action:'rules'});
        outsidePanel(25,y-15,340,hh+20);flow=true;
      }else{
      const specs={
        rules:{title:ui.challenge?(ui.challenge.kind==='time'?'倒计时挑战':'限步挑战'):'给每位伙伴找到位置',lines:ui.challenge?(ui.challenge.kind==='time'?[`${ui.challenge.limit} 秒内，安排所有伙伴登船。`,'首次操作伙伴开始计时。','设置、提示、后台和离开关卡时暂停。','回来继续剩余时间；重开恢复时间。']:['登船、船内调整、移回各用 1 步。','撤销摆放也用 1 步，不退还步数。','待命区旋转、选中、无效落点不扣步。','最后一步填满船舱，仍算成功。']):['拖进船舱，填满虚线标出的空位。','点伙伴，再点「旋转」调整方向。','放错会退回；撤销与重开都免费。','拖回待命区，可以重新安排。',options.touchOnly?'单指拖动伙伴，点下方按钮使用帮助。':'键盘：方向键移动，R 旋转，Enter 放下。'],buttons:[['明白了，继续救援','close']]},
        'restart-confirm':{title:'重新安排这一船？',lines:['清空本关摆放，保留救援进度。','已经使用的免费提示不会刷新。'],buttons:[['继续现在的摆放','close'],['确认重新开始','restart']]},
        resume:{title:'继续上次的救援？',lines:[`第 ${String(ui.level.id).padStart(2,'0')} 关 · 已登船 ${Object.keys(ui.a.placements).length} / ${ui.level.pieces.length}`,'已保存摆放，回来就能接着想。'],buttons:[['继续这一船','close'],['重新开始本关','restart-confirm']]},
      };
      if(ui.sample&&ui.modal==='rules')specs.rules={title:ui.level.wish?'帮伙伴实现一个心愿':'慢慢拼，满载出发',lines:['拖动伙伴，点「旋转」调整朝向。','填满船舱即可过关，撤销与重开免费。',...(ui.level.wish?[ui.level.wish.kind==='window'?'带星标伙伴任一格盖住金色窗格。':'带心标的两位伙伴共边相邻。','心愿保持到起飞，收下本关纪念章。','不做心愿也能出发，提示会兼顾心愿。']:['落位音色随登船人数逐步升高。','最后一块落下，全员一起出发。']),'设置中可开关层次反馈，比较手感。'],buttons:[['明白了，继续出发','close']]};
      if(ui.level.cabin){
        specs.rules={title:`第 ${ui.level.id} 关 · ${ui.level.tag}`,lines:[ui.level.lesson,'常驻伙伴不能拖动，会随船舱一起转动。',...(ui.level.pieces.some(p=>p.heavy)?['带「重」标记的伙伴可拖动，但要借舱转身。']:[]),...(ui.level.gears?['齿轮咬合时，两舱会同时反向旋转。']:[]),...(ui.level.clutch?['固定一舱，另一舱就能独立转；再点可松开。']:[]),'跨过舱边的伙伴会挡住转动，先移开。','撤销可退回上一步；填满整船自动下一关。'],buttons:[['开始安排','close']]};
        specs['restart-confirm']={title:'重新安排这一船？',lines:['所有船舱和伙伴回到本关初始位置。','保留已完成的关卡进度。'],buttons:[['继续现在的摆放','close'],['确认重新开始','restart']]};
      }
      const s=specs[ui.modal],buttonHeight=options.touchOnly?Math.max(44,36/(viewport.scale*viewport.logicalHeight/H)):44,step=buttonHeight+13;
      const rows=s.buttons.length;
      const hh=108+s.lines.length*25+rows*step,y=Math.max(100,(H-hh)/2);
      if(production&&ui.mode!=='home'){
        equipment(25,y,340,hh);
        text(s.title,195,y+43,22,'#fff1d3',800,'center',290);
        s.lines.forEach((l,i)=>text(l,195,y+79+i*25,13,'#d5e9df',500,'center',296));
      }else{
        card(25,y,340,hh);text(s.title,195,y+43,21,INK,800,'center',300);
        s.lines.forEach((l,i)=>text(l,195,y+79+i*25,13,MUTED,500,'center',300));
      }
      s.buttons.forEach(([label,action],i)=>{
        add({id:'modal-'+action,label,action,x:46,y:y+94+s.lines.length*25+i*step,w:298,h:buttonHeight,kind:i===0?'main':'light'});
      });
      outsidePanel(25,Y(y),340,Y(hh)+6);
      }
    }
    if(ui.notice&&ui.mode!=='play'&&ui.mode!=='launch'){rect(30,118,330,34,'#ffffffee',12);text(ui.notice.text,195,140,11,ui.notice.error?'#b65956':TEAL,650,'center');}
    c.restore();return buttons;
  }
  function screenToGame({x,y}){return {x:(x-viewport.offsetX)/viewport.scale,y:(y-viewport.offsetY)/viewport.scale};}
  function getViewport(){return {...viewport};}
  return {draw,resize,screenToGame,getViewport,setArtAsset:(id,image)=>{art[id]=image;},setArtStatus:state=>{artStatus={...state};},getArtStatus:()=>({...artStatus}),setBrandIcon:image=>{brandIcon=image;},getLayout:(level,a)=>catalog.ui?.layout(level,a,viewport)??layout(level,a,viewport.logicalHeight)};
}

module.exports={W,FRIEND_CARD,LAUNCH_MS,ENTRY_MS,FRAGMENT_REVEAL_MS,FRAGMENT_FLIGHT_MS,FRAGMENT_TRANSFER_MS,CHAPTER_TRANSFER_MS,POSTCARD_REVEAL_MS,STAR_TRAVEL_MS,ROUTE_GUIDE_MS,cellContourCommands,layout,makeRenderer,H};
