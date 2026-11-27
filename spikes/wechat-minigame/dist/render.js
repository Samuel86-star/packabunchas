// Generated from demo/render.js by build.mjs. Do not edit.
const {createPackingView,packingLayout}=require('./packing-view.js');
const {settingsPanelPosition}=require('./settings-panel.js');
const {settingsPanelArt,settingsResourceIds}=require('./settings-art.js');
const {resourceState,paintResourceLoading,pageResourceIds}=require('./resource-loading.js');
const {ROUTE_DEPARTURE_MS,journalPlayFrame,journalRouteCamera,journalRouteDepth,paintJournalRouteDust,journalSkyActive,paintJournalSky,journalFadeOpacity}=require('./journal-atmosphere.js');
const {journalNavigationLayout,journalNavigationSecondary}=require('./journal-navigation.js');
const {orient,validPlacement,cabinsFor}=require('./core.js');
const {createJournalUI}=require('./journal-ui.js');
const {CAMPAIGN}=require('./levels.js');
const {compilePath,replayPath,roundedRectPath}=require('./canvas-path.js');
const {buttonMaterial,panelMaterial}=require('./linked-materials.js');
const W=390,H=844;
const FRIEND_CARD={x:24,y:122,w:342,h:558};
const LAUNCH_MS=2400;
const ENTRY_MS=240;
const FRAGMENT_REVEAL_MS=480;
const FRAGMENT_FLIGHT_MS=520;
const FRAGMENT_TRANSFER_MS=1180;
const CHAPTER_TRANSFER_MS=1360;
const POSTCARD_REVEAL_MS=720;
const STAR_TRAVEL_MS=1320;
const ROUTE_GUIDE_MS=2900;
const INK='#263957',TEAL='#148d8e';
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
  const {levels:LEVELS,chapterFor}=catalog;
  let c=canvas.getContext('2d');
  if(!c)throw new Error('A 2D canvas context is required');
  const viewportSource=options.viewport??(()=>({width:W,height:H,pixelRatio:globalThis.devicePixelRatio||1}));
  let viewport,flow=true,artStatus={},resourceLoader=null,preparingResources=false,requiredIds=options.homeView?[]:null,demandSignature=null,lastResourceUI=null;
  const art={};
  let previousMode=null,fadeSurface=null,fadeCaptured=false,preparedFadeMode=null,journal=null,packingView=null;
  // Fixed geometry: no random allocations, new assets or cached dynamic paths during travel.
  // UI anchors use a flexible vertical rhythm. Puzzle cells and artwork keep
  // uniform proportions; their origins are laid out before drawing.
  const Y=y=>flow?y*viewport.logicalHeight/H:y;
  function resize(){
    // A native host can invalidate its 2D context while the app is in the
    // background. Re-acquire it before the drawing state is reset, or every
    // later frame paints into a dead surface.
    const live=canvas.getContext('2d');
    if(live&&live!==c){c=live;journal?.setContext?.(c);packingView?.setContext(c);}
    fadeCaptured=false;preparedFadeMode=null;if(fadeSurface){fadeSurface.width=1;fadeSurface.height=1;}
    const source=viewportSource()??{},width=Number(source.width)||W,height=Number(source.height)||H;
    const requestedPixelRatio=Number(source.pixelRatio),pixelRatio=Math.min(requestedPixelRatio>0?requestedPixelRatio:1,2);
    const insetTop=Math.max(0,Number(source.insetTop)||0),insetBottom=Math.max(0,Number(source.insetBottom)||0),insetLeft=Math.max(0,Number(source.insetLeft)||0),insetRight=Math.max(0,Number(source.insetRight)||0);
    const availableWidth=Math.max(1,width-insetLeft-insetRight),availableHeight=Math.max(1,height-insetTop-insetBottom),scale=options.touchOnly?Math.min(availableWidth/W,availableHeight/(catalog.ui?.minHeight??660),1.4):Math.min(availableWidth/W,availableHeight/H);
    const logicalHeight=options.touchOnly?Math.min(1000,availableHeight/scale):H;
    const offsetX=insetLeft+(availableWidth-W*scale)/2,offsetY=insetTop+(availableHeight-logicalHeight*scale)/2;
    viewport={width,height,pixelRatio,insetTop,insetBottom,insetLeft,insetRight,scale,offsetX,offsetY,logicalHeight,contentWidth:W*scale,contentHeight:logicalHeight*scale,...(source.navigation?{navigation:{...source.navigation}}:{})};
    // Assigning even the current size discards the visible bootstrap frame.
    const pixelsWide=Math.round(width*pixelRatio),pixelsHigh=Math.round(height*pixelRatio);
    if(canvas.width!==pixelsWide)canvas.width=pixelsWide;
    if(canvas.height!==pixelsHigh)canvas.height=pixelsHigh;
    return {...viewport};
  }
  resize();
  const font=options.touchOnly?'sans-serif':'"PingFang SC","Microsoft YaHei",system-ui,sans-serif';
  const fontFamily=family=>JSON.stringify(String(family).replace(/^(["'])(.*)\1$/, '$2'));
  let journalFont=font,packingFont=fontFamily('Packing Journal'),displayFont=fontFamily('Storybook Display');
  packingView=createPackingView({context:c,art,createSurface:options.createSurface,viewport:()=>viewport,font:()=>packingFont,displayFont:()=>displayFont+','+packingFont});
  journal=createJournalUI({context:c,art,catalog,createSurface:options.createSurface,spine:options.packingSpine,viewport:()=>viewport,font:()=>catalog.packingRuntime?journalFont+','+packingFont:journalFont,displayFont:()=>displayFont+','+journalFont,icon:iconShape,contour:cellContourCommands,timing:{fragmentReveal:FRAGMENT_REVEAL_MS,fragmentFlight:FRAGMENT_FLIGHT_MS}});
  function text(s,x,y,size=16,color=INK,weight=500,align='left',maxWidth=Infinity,centered=false,family=font){
    // Native Canvas font parsers need a simple weight and family; intermediate
    // CSS weights can leave the preceding (often 10px) font active on devices.
    const fontWeight=options.touchOnly?(weight>=600?'bold':'normal'):weight;
    if(options.touchOnly)size=Math.max(size,11/viewport.scale);
    c.fillStyle=color;c.font=`${fontWeight} ${size}px ${family}`;
    const measured=c.measureText(s)?.width??0;if(measured>maxWidth){size*=maxWidth/measured;c.font=`${fontWeight} ${size}px ${family}`;}
    const metrics=centered?c.measureText(s):null;
    const shift=centered?(Number.isFinite(metrics.actualBoundingBoxAscent)&&Number.isFinite(metrics.actualBoundingBoxDescent)?(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2:size*.35):0;
    c.textAlign=align;c.textBaseline='alphabetic';c.fillText(s,x,Y(y)+shift);
  }
  // Paper carries handwriting; navigation remains a quiet, readable sans face.
  // The bundled regular outlines must not receive synthetic bold on phones.
  function journalText(s,x,y,size,color,align='center',maxWidth=Infinity){
    text(s,x,y,size,color,400,align,maxWidth,true,journalFont);
  }
  function gradient(y,h,a,b){const g=c.createLinearGradient(0,Y(y),0,Y(y+h));g.addColorStop(0,a);g.addColorStop(1,b);return g;}
  function trace(commands){c.beginPath();replayPath(c,commands);}
  function fillCommands(commands){trace(commands);c.fill();}
  function strokeCommands(commands){trace(commands);c.stroke();}
  function rect(x,y,w,h,fill,r=16,stroke=null){c.beginPath();roundedRectPath(c,x,Y(y),w,Y(h),r);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.4;c.stroke();}}
  function circle(x,y,r,fill){c.beginPath();c.arc(x,Y(y),r*(flow?Math.min(1,viewport.logicalHeight/H):1),0,Math.PI*2);c.fillStyle=fill;c.fill();}
  function path(d,fill,stroke=null,lw=1.5){c.save();if(flow)c.scale(1,viewport.logicalHeight/H);let commands=pathCache.get(d);if(!commands){commands=compilePath(d);if(pathCache.size>=MAX_CACHED_PATHS)pathCache.delete(pathCache.keys().next().value);pathCache.set(d,commands);}if(fill){c.fillStyle=fill;fillCommands(commands);}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;strokeCommands(commands);}c.restore();}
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
  function material(paint,x,y,w,h){return paint(c,x,Y(y),w,Y(h));}
  function enamel(x,y,w,h){
    if(material(buttonMaterial,x,y,w,h))return;
    rect(x,y+3,w,h,'#4a4432',14);rect(x,y,w,h,gradient(y,h,'#fff4d9','#d7bb90'),14,'#f4d998');
  }
  function equipment(x,y,w,h){
    if(material(panelMaterial,x,y,w,h))return;
    rect(x,y+5,w,h,'#092d39',23);rect(x,y,w,h,gradient(y,h,'#f9edcd','#ae8854'),23,'#ffe9b5');
    rect(x+5,y+5,w-10,h-10,gradient(y,h,'#367f7c','#103f4d'),18,'#91c4b4');
    for(const xx of [x+13,x+w-13])circle(xx,y+18,2,'#f9d794');
  }
  function hullFrame(b,ui){journal.hull(b);journal.cabinGlow(b,ui);}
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
  function creature(piece,x,y,u,r=0,{selected=false,emphasized=false,alpha=1,pop=0,happy=false,blink=0}={}){
    const cells=orient(piece.cells,r),cw=Math.max(...cells.map(a=>a[0]))+1,ch=Math.max(...cells.map(a=>a[1]))+1;
    const oldFlow=flow,k=flow?Math.min(1,viewport.logicalHeight/H):1;c.save();c.translate(x,Y(y));c.scale(k,k);flow=false;c.globalAlpha=alpha;
    if(pop){c.translate(cw*u/2,ch*u/2);c.scale(1+pop,1-pop);c.translate(-cw*u/2,-ch*u/2);}
    const shape=cellContourCommands(cells,u);
    journal.creature(piece,cells,shape,u,{selected,emphasized,happy,blink});flow=oldFlow;c.restore();
  }
  function iconShape(name,x,y,size,color){
    c.save();c.translate(x,Y(y));c.scale(size/20,size/20);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=2.4;c.lineCap='round';c.lineJoin='round';c.beginPath();
    if(name==='close'){c.moveTo(-6,-6);c.lineTo(6,6);c.moveTo(6,-6);c.lineTo(-6,6);}
    else if(name==='back'){c.moveTo(4,-8);c.lineTo(-4,0);c.lineTo(4,8);}
    else if(name==='home'){c.moveTo(-9,-1);c.lineTo(0,-8);c.lineTo(9,-1);c.moveTo(-6,-2);c.lineTo(-6,8);c.lineTo(-2,8);c.lineTo(-2,2);c.lineTo(2,2);c.lineTo(2,8);c.lineTo(6,8);c.lineTo(6,-2);}
    else if(name==='forward'){c.moveTo(-4,-8);c.lineTo(4,0);c.lineTo(-4,8);}
    else if(name==='gear'){for(let i=0;i<32;i++){const a=i*Math.PI/16,r=i%4<2?9:7,xx=Math.cos(a)*r,yy=Math.sin(a)*r;if(i)c.lineTo(xx,yy);else c.moveTo(xx,yy);}c.closePath();c.moveTo(3.2,0);c.arc(0,0,3.2,0,Math.PI*2);}
    else if(name==='sound'){c.moveTo(-8,-3);c.lineTo(-4,-3);c.lineTo(1,-8);c.lineTo(1,8);c.lineTo(-4,3);c.lineTo(-8,3);c.closePath();c.moveTo(5,-4);c.quadraticCurveTo(9,0,5,4);c.moveTo(8,-7);c.quadraticCurveTo(14,0,8,7);}
    else if(name==='book'){c.moveTo(0,-5);c.quadraticCurveTo(-4,-9,-9,-7);c.lineTo(-9,6);c.quadraticCurveTo(-4,4,0,8);c.quadraticCurveTo(4,4,9,6);c.lineTo(9,-7);c.quadraticCurveTo(4,-9,0,-5);c.lineTo(0,8);}
    else if(name==='menu')for(const yy of [-6,0,6]){c.moveTo(-8,yy);c.lineTo(8,yy);}
    else if(name==='check'){c.moveTo(-7,0);c.lineTo(-2,5);c.lineTo(8,-6);}
    else if(name==='undo'){c.moveTo(-3,-7);c.lineTo(-8,-2);c.lineTo(-3,3);c.moveTo(-8,-2);c.lineTo(3,-2);c.quadraticCurveTo(8,-2,8,3);c.lineTo(8,7);}
    else if(name==='restart'){c.arc(0,0,7,-Math.PI*.75,Math.PI*.9);c.moveTo(-5,-9);c.lineTo(-5,-5);c.lineTo(-1,-5);}
    else if(name==='rotate'){c.rect(-7,-1,7,7);c.moveTo(-2,-8);c.arc(-2,1,9,-Math.PI/2,0);c.moveTo(3,-3);c.lineTo(7,1);c.lineTo(10,-3);}
    else if(name==='clock'){c.arc(0,1,7.5,0,Math.PI*2);c.moveTo(0,1);c.lineTo(0,-3);c.moveTo(0,1);c.lineTo(4,3);c.moveTo(-3,-10);c.lineTo(3,-10);}
    else if(name==='steps'){c.rect(-8,1,6,6);c.rect(2,-7,6,6);c.moveTo(-5,-3);c.lineTo(-5,-7);c.lineTo(-1,-7);}
    else if(name==='bulb'){c.moveTo(-3,4);c.quadraticCurveTo(-3,1,-5,-1);c.bezierCurveTo(-10,-10,10,-10,5,-1);c.quadraticCurveTo(3,1,3,4);c.closePath();c.fillStyle=color==='#c5d6d2'?color:'#f4bd54';c.fill();c.stroke();c.beginPath();c.moveTo(-2,7);c.lineTo(2,7);c.moveTo(-1,9);c.lineTo(1,9);c.moveTo(0,3);c.lineTo(0,0);c.moveTo(-9,-3);c.lineTo(-10,-4);c.moveTo(9,-3);c.lineTo(10,-4);}
    else if(name==='hint-star'){for(let j=0;j<10;j++){const a=-Math.PI/2+j*Math.PI/5,r=j%2?4.2:9;const xx=Math.cos(a)*r,yy=Math.sin(a)*r;if(j)c.lineTo(xx,yy);else c.moveTo(xx,yy);}c.closePath();c.fill();}
    else if(name==='spark'){c.moveTo(0,-9);c.quadraticCurveTo(2,-2,9,0);c.quadraticCurveTo(2,2,0,9);c.quadraticCurveTo(-2,2,-9,0);c.quadraticCurveTo(-2,-2,0,-9);c.closePath();c.fill();}
    if(name!=='spark')c.stroke();c.restore();
  }
  function button(spec){journal.button(spec);}
  function allocateFade(){
    if(!options.createSurface)return false;
    fadeSurface??=options.createSurface();
    const q=Math.min(360/canvas.width,720/canvas.height,1);
    const w=Math.max(1,Math.round(canvas.width*q)),h=Math.max(1,Math.round(canvas.height*q));
    if(fadeSurface.width!==w)fadeSurface.width=w;
    if(fadeSurface.height!==h)fadeSurface.height=h;
    return true;
  }
  function captureFade(){
    if(!allocateFade())return;
    fadeSurface.getContext('2d').drawImage(canvas,0,0,fadeSurface.width,fadeSurface.height);
    fadeCaptured=true;
  }
  function prepareResources(ui){
    lastResourceUI=ui;
    if(!resourceLoader)return;
    // The native dock owns its scenery, labels and controls. Journal artwork
    // becomes required when opening a journal screen or a modal inside it.
    const dockOwnsScene=ui.mode==='dock-route'||(options.homeView&&ui.mode==='home');
    const ids=dockOwnsScene&&ui.settingsPanel?settingsResourceIds(ui.settingsPanel.layout.dismissOutside?'browse':'play')
      :dockOwnsScene&&!ui.modal?[]:pageResourceIds(ui,catalog,!!options.packingSpine);
    const signature=ids.join('|');
    if(signature===demandSignature&&requiredIds!==null)return;
    demandSignature=signature;requiredIds=ids;
    journal.clearArtwork();packingView?.clear();
    preparingResources=true;
    try{resourceLoader.enter(ids.filter(id=>!['journal-font','packing-font','storybook-font'].includes(id)));}finally{preparingResources=false;}
  }
  function canDrawSettingsPending(ui=lastResourceUI){
    // Optional settings art must not replace an already presented, ready scene
    // with the bootstrap screen. Keep the full resource gate for every new scene.
    if(!ui?.settingsPanel||previousMode!==ui.mode)return false;
    const dockOwnsScene=ui.mode==='dock-route'||(options.homeView&&ui.mode==='home');
    const baseIds=dockOwnsScene?[]:pageResourceIds({...ui,modal:null,settingsPanel:null},catalog,!!options.packingSpine);
    return resourceState(artStatus,baseIds).phase==='ready';
  }
  function drawSettingsPending(ui,state){
    const v=viewport,failed=state.phase==='failed',mid=v.insetLeft+(v.width-v.insetLeft-v.insetRight)/2;
    const top=Math.max(v.insetTop+24,(v.height-v.insetBottom)/2-55),buttons=[];
    c.save();c.setTransform(v.pixelRatio,0,0,v.pixelRatio,0,0);
    c.fillStyle='rgba(27,22,24,.65)';c.fillRect(0,0,v.width,v.height);
    function label(copy,x,y,size){
      c.font=`${size}px ${journalFont}`;c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle='#fff0cf';
      const m=c.measureText(copy);c.fillText(copy,x,y+((m.actualBoundingBoxAscent??size*.8)-(m.actualBoundingBoxDescent??size*.2))/2);
    }
    label(failed?'设置画面暂未加载成功':'正在打开设置…',mid,top,17);
    label('可以先返回，稍后再打开',mid,top+30,13);
    const actions=failed?[['modal-resource-close','返回','close'],['retry-art','重新加载','retry-art']]:[['modal-resource-close','返回','close']];
    const width=110,gap=12,left=mid-(actions.length*width+(actions.length-1)*gap)/2;
    actions.forEach(([id,copy,action],index)=>{
      const x=left+index*(width+gap),y=top+58;
      c.beginPath();roundedRectPath(c,x,y,width,44,8);c.strokeStyle='#e1c79b';c.lineWidth=1.5;c.stroke();label(copy,x+width/2,y+22,15);
      buttons.push({id,label:copy,action,x:(x-v.offsetX)/v.scale,y:(y-v.offsetY)/v.scale,w:width/v.scale,h:44/v.scale});
    });
    c.restore();return buttons;
  }
  function drawSettings(ui){
    const loading=resourceState(artStatus,requiredIds);
    if(loading.phase!=='ready')return drawSettingsPending(ui,loading);
    const panel=ui.settingsPanel,{layout}=panel,v=viewport,{x,y}=settingsPanelPosition(layout,v);
    const buttons=[];
    function hit(id,label,action,left,top,w,h,extra){
      if(w>0&&h>0)buttons.push({id,label,action,x:(left-v.offsetX)/v.scale,y:(top-v.offsetY)/v.scale,w:w/v.scale,h:h/v.scale,...extra});
    }
    c.save();
    c.setTransform(v.pixelRatio,0,0,v.pixelRatio,0,0);
    c.fillStyle='rgba(27,22,24,.49)';c.fillRect(0,0,v.width,v.height);
    c.translate(x,y);
    panel.paint(c,settingsPanelArt(art),{body:journalFont,title:displayFont});
    c.restore();
    for(const control of layout.controls){
      const {id,kind,label}=control;
      const key=({close:'dismiss',reducedMotion:'motion',restart:'restart-confirm'})[id]??id;
      const extra=kind==='preference'?{kind:'setting-toggle',on:id==='reducedMotion'?ui.reduced:ui.save[id]}:undefined;
      hit('modal-'+key,label,id==='close'?'close':key,x+control.x,y+control.y,control.w,control.h,extra);
    }
    if(layout.dismissOutside){
      const bottom=y+layout.h,right=x+layout.w;
      hit('modal-outside-top','关闭弹窗','backdrop',0,0,v.width,y,{backdrop:true});
      hit('modal-outside-bottom','关闭弹窗','backdrop',0,bottom,v.width,v.height-bottom,{backdrop:true});
      hit('modal-outside-left','关闭弹窗','backdrop',0,y,x,layout.h,{backdrop:true});
      hit('modal-outside-right','关闭弹窗','backdrop',right,y,v.width-right,layout.h,{backdrop:true});
    }
    return buttons;
  }
  function draw(ui){
    if(ui.mode)prepareResources(ui);
    const loading=resourceState(artStatus,requiredIds);
    if(loading.phase!=='ready'&&!canDrawSettingsPending(ui)){fadeCaptured=false;preparedFadeMode=null;previousMode=null;return paintResourceLoading(c,canvas,viewport,art,loading,journalFont);}
    if(ui.mode==='dock-route'){
      previousMode=ui.mode;const controls=ui.dockRoute.draw(c,viewport);
      return ui.settingsPanel?drawSettings(ui):controls;
    }
    if(catalog.packingRuntime&&['play','launch'].includes(ui.mode)){
      c.save();const q=viewport.pixelRatio*viewport.scale;c.setTransform(q,0,0,q,viewport.pixelRatio*viewport.offsetX,viewport.pixelRatio*viewport.offsetY);
      const result=packingView.draw(ui);c.restore();previousMode=ui.mode;
      return ui.settingsPanel?drawSettings(ui):result;
    }
    // Allocate during the camera push or late ascent, then snapshot before handoff.
    // This keeps allocation/canvas copying out of the cold first puzzle frame.
    const finishingLaunch=ui.mode==='launch'&&!ui.reduced&&!ui.modal&&ui.launchTime>=LAUNCH_MS-200;
    if(ui.routeDeparture||finishingLaunch)allocateFade();
    if(ui.pageTransition&&previousMode!==ui.mode){
      if(preparedFadeMode!==previousMode||!fadeCaptured)captureFade();
      preparedFadeMode=null;
    }
    if(!ui.pageTransition&&!ui.routeDeparture&&!finishingLaunch){
      fadeCaptured=false;preparedFadeMode=null;
      if(fadeSurface){if(fadeSurface.width!==1)fadeSurface.width=1;if(fadeSurface.height!==1)fadeSurface.height=1;}
    }
    previousMode=ui.mode;
    flow=false;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);c.save();
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    const route=ui.mode==='chapter'&&!catalog.packingRuntime&&journal.ready(),routeGeometry=route?journal.routeGeometry(ui):null;
    const depth=journalRouteDepth(routeGeometry?(routeGeometry.offset-routeGeometry.initial)*viewport.scale:0,route&&!ui.reduced);
    if(route&&ui.routeDeparture){
      const camera=journalRouteCamera(ui.routeDeparture,.25),s=camera.scale;
      const dx=(camera.dx*viewport.scale+(1-s)*viewport.offsetX)*W/viewport.width;
      const dy=(camera.dy*viewport.scale+(1-s)*viewport.offsetY)*H/viewport.height;
      // Cover the viewport throughout the push, including extreme scroll positions.
      c.translate(Math.max(W*(1-s),Math.min(0,dx)),Math.max(H*(1-s),Math.min(0,dy)));c.scale(s,s);
    }
    // Overscan by eight physical pixels so bounded sky parallax exposes no edge.
    if(route&&!ui.reduced){const sy=H/viewport.height,overscan=8*sy;c.translate(0,depth.sky*sy-overscan);c.scale(1,(H+2*overscan)/H);}
    if(ui.mode==='play'&&journalSkyActive(ui.mode,ui.reduced,ui.modal)){
      const drift=journalPlayFrame(ui.ambientTime??ui.time,true),sx=W/viewport.width,sy=H/viewport.height;
      // Three physical pixels of overscan cover the complete cloud sway.
      c.translate((drift.x-3)*sx,(drift.y-3)*sy);c.scale((W+6*sx)/W,(H+6*sy)/H);
    }
    if(!(ui.mode==='home'&&options.homeView)&&journal.background(ui.mode,W,H)&&journalSkyActive(ui.mode,ui.reduced,ui.modal)){
      paintJournalSky(c,ui.ambientTime??ui.time,W,H,art['journal-play-sky'],route);
      if(route)paintJournalRouteDust(c,ui.ambientTime??ui.time,W,H,(depth.dust-depth.sky)*H/viewport.height);
      // Reuse the bounded paper-fiber layer at half density during puzzles.
      if(ui.mode==='play')paintJournalRouteDust(c,ui.ambientTime??ui.time,W,H,0,12);
    }
    c.restore();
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
    function settingsCapsule(){
      const g=journalNavigationLayout(viewport,ui.mode==='play'?3:2),common={y:g.y,w:g.d,h:g.d,kind:'top-nav',visualSize:g.visualSize};
      flow=false;add({...common,id:'menu',label:'设置',x:g.x,navIcon:'gear',action:'menu'});
      const secondary=journalNavigationSecondary(ui);if(secondary)add({...common,...secondary,x:g.x+g.d+g.gap});
      if(ui.mode==='play')add({...common,id:'back',label:'返回航线',x:g.x+2*(g.d+g.gap),navIcon:'back',action:'chapter'});flow=true;
    }
    function collectionReturn(id,label,action){
      const h=Math.max(54,44/(viewport.scale*viewport.logicalHeight/H));
      add({id,label,x:56,y:793-h/2,w:278,h,kind:'postcard-link',backdrop:true,action});
    }
    flow=false;
    const dockHome=ui.mode==='home'&&options.homeView;
    if(dockHome)buttons.push(...dockHome.draw(c,viewport,ui));
    const journalScreen=dockHome||journal.screen(ui,add);
    flow=true;
    if(journalScreen){}else if(ui.mode==='reward'){
      settingsCapsule();
    }else if(ui.mode==='preview-complete'){
      settingsCapsule();
      text('试玩完成',195,190,33,'#fff0c7',850,'center');
      asset('journal-postcard-'+chapterFor(ui.level.id).id,95,250,200,230);
      text(`第 ${ui.level.id} 关 · 满载出发`,195,530,24,'#fff0c7',750,'center',332);
      text('试玩不会改变正式进度和收藏',195,570,14,'#cde8da',550,'center',332);
      if(ui.level.id<LEVELS.length)add({id:'preview-next',label:`试玩第 ${ui.level.id+1} 关`,x:45,y:635,w:300,h:60,kind:'postcard-main',action:'preview-level:'+(ui.level.id+1)});
      collectionReturn('preview-exit','返回试玩选关','preview-exit');
    }else if(ui.mode==='play'||ui.mode==='launch'){
      const {level,a,geometry:g}=ui;
      flow=false;journal.playHeader(ui,add);flow=true;
      flow=false;c.save();
      if(ui.mode==='play'&&ui.levelArrival!=null)c.globalAlpha=.12+.88*(1-(1-ui.levelArrival)**3);
      const launching=ui.mode==='launch',clock=(ui.launchTime??0)*1500/LAUNCH_MS;
      const closure=launching?Math.max(0,Math.min(1,(clock-100)/460)):0;
      const closed=closure*closure*(3-2*closure),ignition=launching?Math.max(0,Math.min(1,(clock-560)/200)):0;
      const ascent=launching?Math.max(0,Math.min(1,(clock-760)/680)):0;
      const b=g.board,l=b.x-22,t=b.y-(b.rhythm===undefined?46:64*b.rhythm-18),r=b.x+b.w+22,bot=b.y+b.h+(b.rhythm===undefined?37:42*b.rhythm);
      if(launching&&!ui.reduced)c.translate(0,-ascent*ascent*(b.y+b.h+250+viewport.offsetY/viewport.scale));
      if(launching&&ignition>0&&!ui.reduced){
        for(const ex of [b.x-27,b.x+b.w+27]){
          const ey=b.y+b.h*.83,tail=(35+125*ignition)*(1+.05*Math.sin(clock/28));
          // Same curves and timing; transient flames never enter the SVG cache.
          c.beginPath();c.moveTo(ex-12,ey);c.quadraticCurveTo(ex-20,ey+tail*.38,ex,ey+tail);c.quadraticCurveTo(ex+20,ey+tail*.38,ex+12,ey);c.closePath();c.fillStyle=gradient(ey,tail,'#dfbd7d','#dfbd7d00');c.fill();
          c.beginPath();c.moveTo(ex-6,ey);c.quadraticCurveTo(ex-9,ey+tail*.3,ex,ey+tail*.72);c.quadraticCurveTo(ex+9,ey+tail*.3,ex+6,ey);c.closePath();c.fillStyle=gradient(ey,tail*.72,'#ffffe5','#96ffe500');c.fill();
        }
      }
      hullFrame(b,ui);
      // Once sealed, the opaque hatch completely covers the grid, fixtures
      // and buddies. Skip that hidden layer throughout the ascent.
      if(closed<1){journal.board(ui);
      cargoFixtures(level,b);
      // Quiet, dashed recesses read as vacancies; solid volume belongs to
      // companions and fixed cargo. Keep each grid cell visible for aiming.
      c.save();c.setLineDash([Math.max(3,b.u*.08),Math.max(3,b.u*.07)]);
      c.restore();
      if(level.cabin){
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
      for(const p of g.pieces)if(p.placed&&ui.drag?.id!==p.id&&ui.returning?.id!==p.id&&!ui.cabinMotion?.carried.includes(p.id)){
        const elapsed=ui.time-(ui.pops[p.id]??-9999),pop=!ui.reduced&&elapsed<340?Math.sin(elapsed/340*Math.PI*2)*(ui.landing?.id===p.id?.12:.065)*(1-elapsed/340):0;
        creature(p,p.view.x,p.view.y,b.u,p.r,{selected:ui.selected===p.id,pop,happy:ui.mode==='launch'});
      }
      if(level.cabin){
        const cabins=cabinsFor(level);
        for(const [i,cb]of cabins.entries()){
          const x=b.x+cb.x*b.u,y=b.y+cb.y*b.u,size=cb.size*b.u,m=ui.cabinMotion,group=m?.groups.find(g=>g.index===i),held=a.heldCabin===i,color='#a48d62';
          c.save();
          if(group){
            const t=Math.min(1,m.elapsed/m.duration),ease=catalog.feel?.ease(ui,t)??t*t*(3-2*t);
            c.translate(x+size/2,y+size/2);c.rotate(ease*Math.PI/2*(group.turns===3?-1:1));c.translate(-x-size/2,-y-size/2);
            rect(x+1,y+1,size-2,size-2,'#c1d2c1',8);
            for(const id of group.carried){const p=level.pieces.find(p=>p.id===id),pose=m.before[id];creature(p,b.x+pose.x*b.u,b.y+pose.y*b.u,b.u,pose.r,{happy:true});}
          }
          c.strokeStyle=color;c.lineWidth=held?6:3;trace([['M',x+1,y+1],['L',x+size-1,y+1],['L',x+size-1,y+size-1],['L',x+1,y+size-1],['Z']]);c.stroke();
          for(const [dx,dy] of [[0,0],[size,0],[size,size],[0,size]]){circle(x+dx,y+dy,4,'#856127');circle(x+dx,y+dy,2,color);}
          c.restore();
          const label=held?(i===0?'左舱不动':'右舱不动'):cabins.length===1?'联动中舱 ↻':(i===0?'左舱':'右舱')+(group?(group.turns===3?' ↺':' ↻'):'');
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
      if(ui.landing&&!ui.landing.milestone&&!a.hint&&!ui.drag&&!ui.cabinMotion){
        const p=g.pieces.find(p=>p.id===ui.landing.id),elapsed=ui.time-ui.landing.at;
        if(p?.placed&&elapsed<650){
          const t=elapsed/650;c.save();c.globalAlpha=1-t;c.translate(p.view.x,p.view.y);
          c.strokeStyle='#fff9d2';c.lineWidth=ui.reduced?3:5;c.shadowColor='transparent';c.shadowBlur=0;strokeCommands(cellContourCommands(p.oriented,b.u));c.shadowBlur=0;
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
      }
      if(launching&&closed>0)cargoHatch(b,closed);
      c.restore();catalog.feel?.overlay(c,ui,b);flow=true;
      if(ui.mode==='play'){
      flow=false;journal.controls(ui,add);journal.dock(ui,add,buttons,creature);
      if(ui.drag){
        const p=level.pieces.find(p=>p.id===ui.drag.id),v=ui.drag.display??ui.drag;
        creature(p,v.x,v.y,b.u,v.r,{selected:true,alpha:v.snapped?1:.94});
        if(v.snapped){c.save();c.translate(v.x,v.y);c.strokeStyle='#ddbd81';c.lineWidth=2;c.shadowColor='transparent';c.shadowBlur=0;strokeCommands(cellContourCommands(orient(p.cells,v.r),b.u));c.restore();}
      }
      if(ui.returning){
        const f=ui.returning,p=g.pieces.find(p=>p.id===f.id),t=1-Math.pow(1-Math.min(1,(ui.time-f.start)/210),3),v=p.view;
        c.save();c.translate(f.x+(v.x-f.x)*t,f.y+(v.y-f.y)*t);const s=1+(v.u/b.u-1)*t;c.scale(s,s);creature(p,0,0,b.u,p.r,{selected:true});c.restore();
      }
      catalog.ui?.hints?.({rect,text,context:c,paper:journal.notePaper,label:journal.label},ui,viewport);
      flow=true;
      }else{add({id:'skip',label:'跳过动画',x:130,y:760,w:130,h:40,kind:'postcard-link',backdrop:true,action:'result'});if(ui.saveWarning)readableNote(ui.saveWarning,832,{error:true});}
    }else{c.restore();throw new Error(`Unknown render mode: ${ui.mode}`);}
    if(ui.completionReward?.kind==='fragment-transfer'&&['reward','chapter'].includes(ui.mode)){flow=false;journal.reward(ui,add);flow=true;}
    if(ui.modal&&!ui.settingsPanel){
      buttons.splice(0,buttons.length);c.save();c.setTransform(1,0,0,1,0,0);c.fillStyle='#17384b69';c.fillRect(0,0,canvas.width,canvas.height);c.restore();
      flow=false;const journalModal=journal.modal({...ui,art:artStatus},add,outsidePanel);flow=true;
    }
    if(ui.notice&&ui.mode!=='play'&&ui.mode!=='launch'){rect(30,118,330,34,'#ffffffee',12);text(ui.notice.text,195,140,11,ui.notice.error?'#b65956':TEAL,650,'center');}
    c.restore();
    if(fadeCaptured&&ui.pageTransition){
      c.save();c.setTransform(1,0,0,1,0,0);c.globalAlpha=journalFadeOpacity(ui.pageTransition.elapsed,ui.pageTransition.duration);
      c.drawImage(fadeSurface,0,0,canvas.width,canvas.height);c.restore();
    }
    // Only one copy, during the final 50ms of the damped push (already >99.9%
    // settled). Normal frame jumps still use the capture-on-handoff fallback.
    if((ui.routeDeparture?.elapsed>=ROUTE_DEPARTURE_MS-50||finishingLaunch&&ui.launchTime>=LAUNCH_MS-50)&&preparedFadeMode!==ui.mode){captureFade();preparedFadeMode=fadeCaptured?ui.mode:null;}
    if(ui.settingsPanel)return drawSettings(ui);
    return ui.routeDeparture?[]:buttons;
  }
  function screenToGame({x,y}){return {x:(x-viewport.offsetX)/viewport.scale,y:(y-viewport.offsetY)/viewport.scale};}
  function getViewport(){return {...viewport};}
  return {destroy(){resourceLoader?.destroy();for(const id of Object.keys(art)){delete art[id];journal.releasePackingRouteArt(id);}journal.clearArtwork();packingView?.clear();if(fadeSurface){fadeSurface.width=1;fadeSurface.height=1;}},draw,prepareResources,canDrawSettingsPending,releaseResources(){demandSignature=null;resourceLoader?.enter([]);journal.clearArtwork();packingView?.clear();if(fadeSurface){fadeSurface.width=1;fadeSurface.height=1;}},setResourceLoader:loader=>{resourceLoader=loader;demandSignature=null;if(lastResourceUI)prepareResources(lastResourceUI);},resize,screenToGame,getViewport,getRouteLayout:ui=>journal.ready()?journal.routeGeometry(ui):null,getPackingMetrics:()=>packingView.getMetrics(),staticHome:!!options.homeView,get homeArriving(){return !!options.homeView?.arrival;},get animatedHome(){return !!(options.homeView?.motion||options.homeView?.arrival);},getPackingRouteMotionPaint:journal.getPackingRouteMotionPaint,getHomeMetrics:()=>options.homeView?.metrics??journal.getHomeMetrics(),setDisplayFont:family=>{displayFont=fontFamily(family);},setPackingFont:family=>{packingFont=fontFamily(family);},setJournalFont:family=>{journalFont=fontFamily(family);},setArtAsset:(id,image)=>{if(image)art[id]=image;else delete art[id];journal.releasePackingRouteArt(id);journal.clearArtwork();packingView?.clear();},setArtStatus:state=>{artStatus={...state};return !preparingResources;},getArtStatus:()=>({...artStatus}),getResourceState:()=>({...resourceState(artStatus,requiredIds),residentCount:Object.keys(art).length,decodedRGBABytes:Object.values(art).reduce((n,image)=>n+(image.width||0)*(image.height||0)*4,0)}),getLayout:(level,a,page=0)=>catalog.packingRuntime?packingLayout(level,a,viewport,page,catalog.hangarLevel===level.id):catalog.ui?.layout(level,a,{...viewport,journal:true})??layout(level,a,viewport.logicalHeight)};
}

module.exports={W,FRIEND_CARD,LAUNCH_MS,ENTRY_MS,FRAGMENT_REVEAL_MS,FRAGMENT_FLIGHT_MS,FRAGMENT_TRANSFER_MS,CHAPTER_TRANSFER_MS,POSTCARD_REVEAL_MS,STAR_TRAVEL_MS,ROUTE_GUIDE_MS,cellContourCommands,layout,makeRenderer,H};
