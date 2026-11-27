// Generated from demo/packing-route.js by build.mjs. Do not edit.
const {continuationLevel,unlocked}=require('./storage.js');
const {validLayout,validCabinState,complete}=require('./core.js');
const {createPackingRenderer}=require('./packing-route-trim.js');
const {createPackingRouteBadges}=require('./packing-route-badges.js');
const {roundedRectPath}=require('./canvas-path.js');
const {createPackingRouteSpine}=require('./packing-route-spine.js');

// P4 is a static client composition. Shared badge/navigation pieces remain the
// explicitly identified P1/P2 placeholders; Spine ownership starts in P5.
const PACKING_ROUTE_Z=[0,10,20,30,40,41,50,60,70,80,90];
const PACKING_ROUTE_SHARED_PLACEHOLDERS=['badge faces','completion check','padlock','action tag','back/settings','browser capsule'];
const PACKING_ROUTE_LAYERS=[
 ['scene_tile','scene_tile.webp',[0,0,1440,3463],0],
 ['berth_lantern_static','berth-lantern-static.png',[1210,213,199,203],10],
 ['rocket_fixed_body','paint_rocket_fixed_body.png',[1129,673,311,1068],10],
 ['rocket_panel','paint_rocket_panel.png',[1173,1305,131,136],10],
 ['rocket_porthole_glass','paint_rocket_porthole_glass.png',[1227,1114,134,133],10],
 ['rocket_porthole_light','rocket_porthole_light.png',[1236,1124,116,127],10],
 ['rocket_movable_glow','rocket_movable_glow.png',[1198,1084,191,199],10],
 ['rocket_hatch_interior','paint_rocket_hatch_interior.png',[1180,1478,106,171],10],
 ['occluder_hatch_frame','occluder_hatch_frame.png',[1168,1457,137,208],30],
 ['occluder_ramp','occluder_ramp.png',[1044,1533,263,362],30],
].map(([key,file,rect,z])=>({key,id:'packing-route-'+key,file,rect,z,source:'art/backgrounds/route/packing/'+(key==='scene_tile'?'scene_tile.png':file)}));
const PACKING_ROUTE_ASSETS=[...PACKING_ROUTE_LAYERS.map(({id,file,source})=>({id,file,source})),
 {id:'packing-route-back',file:'back.png',source:'art/ui/route/starport/back.png'},
 {id:'packing-route-settings',file:'settings.png',source:'art/ui/home/lobby-plaques/settings.png'}];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

// Input is the already decoded session save. Recheck snapshot identity/geometry
// so the view cannot advertise a continuation that enter() would replace.
function packingRouteSnapshot(save,catalog,resumeId=save.current?.levelId){
 const levels=catalog.levels,target=continuationLevel(save,catalog),next=unlocked(save,catalog);
 const current=target!=null&&!save.cleared[target]?target:levels.every(l=>save.cleared[l.id])?null:next;
 const attempt=save.current,puzzle=levels.find(l=>l.id===current);
 const resumable=!!(puzzle&&resumeId===current&&attempt?.levelId===current&&attempt.version===puzzle.version&&
  validLayout(puzzle,attempt.placements)&&validCabinState(puzzle,attempt)&&!complete(puzzle,attempt.placements)&&
  attempt.rotations&&puzzle.pieces.every(p=>Number.isInteger(attempt.rotations[p.id])&&attempt.rotations[p.id]>=0&&attempt.rotations[p.id]<4));
 const sections=catalog.chapters.map(ch=>{const members=catalog.chapterLevels(ch);return {id:ch.id,levelIds:members.map(l=>l.id),completed:members.filter(l=>save.cleared[l.id]===true).length,total:members.length,complete:members.every(l=>save.cleared[l.id]===true)};});
 const nodes=levels.map((l,index)=>{
  const checkpoint=l.routeCheckpoint===true||catalog.chapters.some(ch=>ch.end===l.id);
  const state=save.cleared[l.id]===true?'complete':l.id===current?'current':checkpoint?'locked_checkpoint':'locked';
  return {id:l.id,number:l.id,index,sectionId:l.chapterId,checkpoint,state,playable:state==='complete'||state==='current',actionLabel:state==='current'?(resumable?'继续':'出发'):state==='complete'?'重玩':null};
 });
 const rails=nodes.slice(1).map((node,index)=>({from:nodes[index].id,to:node.id,reached:save.cleared[nodes[index].id]===true&&node.playable}));
 return {current,resumable,nodes,rails,sections};
}

// Geometry exposes legacy controller coordinates plus physical and 720-wide
// world coordinates. All scene layers share this exact scroll transform.
function packingRouteGeometry(ui,v,catalog){
 const snapshot=packingRouteSnapshot(ui.save,catalog,ui.packingRouteResumeId),width=v.width-(v.insetLeft??0)-(v.insetRight??0),left=v.insetLeft??0,s=width/720;
 const safeBottom=v.height-(v.insetBottom??0),navY=v.navigation?.center??49,navBottom=Math.max(navY+63,v.insetTop??0),focusY=Math.round(v.height*.57);
 const tileHeight=1731.5*s,pitch=Math.round(1847*width/768)*.12,padding=tileHeight*.12,count=snapshot.nodes.length;
 const worldY=index=>(padding+(count-1-index)*pitch)/s;
 // Entire boundary badge + current action tag must fit once the gesture settles.
 const upper=navBottom+36,lower=safeBottom-52;
 const minPx=padding-upper,maxPx=Math.max(minPx,padding+(count-1)*pitch-lower);
 const focusIndex=Math.max(0,snapshot.nodes.findIndex(n=>n.id===(snapshot.current??snapshot.nodes.at(-1)?.id)));
 const initialPx=clamp(worldY(focusIndex)*s-focusY,minPx,maxPx);
 const initial=(initialPx-minPx)/v.scale,max=(maxPx-minPx)/v.scale;
 const stored=ui.routeScroll?.route==='packing'?ui.routeScroll.offset:initial;
 const offset=clamp(Number.isFinite(stored)?stored:initial,0,max),scrollPx=minPx+offset*v.scale;
 const xFor=index=>left+width*(.5+.075*Math.cos(Math.PI*(snapshot.nodes[index].number-18)));
 const points=snapshot.nodes.map((node,index)=>({...node,l:catalog.levels[index],worldX:(xFor(index)-left)/s,worldY:worldY(index),screenX:xFor(index),screenY:worldY(index)*s-scrollPx,x:(xFor(index)-v.offsetX)/v.scale,y:(worldY(index)*s-scrollPx-v.offsetY)/v.scale}));
 const geometry={route:'packing',top:(navBottom-v.offsetY)/v.scale,bottom:(safeBottom-v.offsetY)/v.scale,max,offset,initial,step:pitch/v.scale,points,snapshot,
  width,height:v.height,left,s,tileHeight,pitch,scrollY:scrollPx/s,scrollPx,navY,navBottom,safeBottom,focusY,
  // Align the approved 18 fixture without moving the scenery when progress changes.
  scenePhase:-.315365-(count-24)*pitch/tileHeight,
  zOrder:PACKING_ROUTE_Z,sharedPlaceholders:PACKING_ROUTE_SHARED_PLACEHOLDERS};
 geometry.tiles=packingRouteTiles(geometry);return geometry;
}

// The original berth anchor belongs to one immutable world tile. Nearest
// catalog node selects its section; scrolling and the current target never
// participate in that binding. Boundary tiles inherit the endpoint section.
function packingRouteTiles(g){
 const paintOffset=g.scrollPx+g.scenePhase*g.tileHeight,first=Math.floor(paintOffset/g.tileHeight),tiles=[];
 for(let index=first;index*g.tileHeight<paintOffset+g.height;index++){
  const anchorWorldY=(index-g.scenePhase)*1731.5+1183.125/2;
  const nearest=g.points.reduce((best,p)=>!best||Math.abs(p.worldY-anchorWorldY)<Math.abs(best.worldY-anchorWorldY)?p:best,null);
  const section=g.snapshot.sections.find(s=>s.id===nearest?.sectionId),fraction=section?.total?section.completed/section.total:0;
  tiles.push({index,y:index*g.tileHeight-paintOffset,anchorWorldY,sectionId:section?.id??null,
   completed:section?.completed??0,total:section?.total??0,fraction,phase:section?.complete?'complete':fraction>0?'partial':'initial',powered:section?.complete===true});
 }
 return tiles;
}

function createPackingRouteView({context,art,catalog,viewport,displayFont,spine}){
 let ctx=context;
 const motion=createPackingRouteSpine(spine,art);
 function draw(ui,add){
  const v=viewport(),g=packingRouteGeometry(ui,v,catalog),{width,left,s,scrollPx}=g,p2=createPackingRenderer(ctx),badges=createPackingRouteBadges(ctx,p2,displayFont());
  const visible=g.points.filter(p=>p.screenY>=-80&&p.screenY<=v.height+80);
  const hit=(id,label,action,x,y,w,h,extra={})=>add({id,label,action,x:(x-v.offsetX)/v.scale,y:(y-v.offsetY)/v.scale,w:w/v.scale,h:h/v.scale,kind:'hit-only',...extra});
  ctx.save();ctx.setTransform(v.pixelRatio,0,0,v.pixelRatio,0,0);
  ctx.fillStyle='#283636';ctx.fillRect(0,0,v.width,v.height);
  ctx.beginPath();ctx.rect(left,0,width,v.height);ctx.clip();
  const tiles=packingRouteTiles(g);g.tiles=tiles;
  function scene(z){for(const tile of tiles)for(const layer of PACKING_ROUTE_LAYERS){
   if(layer.z!==z)continue;
   const img=art[layer.id];if(!img)continue;
   if(['rocket_porthole_light','rocket_movable_glow'].includes(layer.key)&&!tile.powered)continue;
   ctx.save();if(layer.key==='rocket_panel')ctx.globalAlpha*=tile.fraction;
   const [x,y,w,h]=layer.rect;
   if(layer.key==='scene_tile'){
    const y0=Math.round(tile.y*v.pixelRatio)/v.pixelRatio,y1=Math.round((tile.y+g.tileHeight)*v.pixelRatio)/v.pixelRatio;
    ctx.drawImage(img,left,y0,width,y1-y0);
   }else ctx.drawImage(img,left+x*s/2,tile.y+y*s/2,w*s/2,h*s/2);
   ctx.restore();
  }}
  motion.begin();
  scene(0);
  if(!motion.drawBerths(ctx,g,ui))scene(10);
  // Z20 remains reserved for underpasses; this approved route has upper rails.
  scene(30);
  const rails=g.snapshot.rails.map(r=>({...r,a:g.points.find(p=>p.id===r.to),b:g.points.find(p=>p.id===r.from)})).filter(r=>r.b.screenY>=-80&&r.a.screenY<=v.height+80);
  for(const {a,b,reached} of rails)p2.drawRail(a.screenX,a.screenY,b.screenX,b.screenY,reached);
  for(const {a,b,reached} of rails){const slope=1.5*(b.screenX-a.screenX)/(.765*(b.screenY-a.screenY));p2.drawJoint((a.screenX+b.screenX)/2,(a.screenY+b.screenY)/2,slope,reached,a.state==='current');}
  const spineBadges=motion.hasBadges();
  for(const node of visible){
   badges.paint(node,node.screenX,node.screenY,!spineBadges);
   if(spineBadges)motion.drawBadge(ctx,node,ui);
  }
  for(const node of visible)badges.label(node,node.screenX,node.screenY);
  const shade=ctx.createLinearGradient(0,0,0,g.navBottom);shade.addColorStop(0,'rgba(17,30,31,1)');shade.addColorStop(.6,'rgba(17,30,31,1)');shade.addColorStop(.79,'rgba(17,30,31,.35)');shade.addColorStop(1,'rgba(16,29,30,0)');
  ctx.fillStyle=shade;ctx.fillRect(left,0,width,g.navBottom);
  const navY=g.navY,keySize=37,backX=left+38,settingsX=left+88,capsuleLeft=v.navigation?.right??left+width-97;
  for(const [id,x] of [['back',backX],['settings',settingsX]])if(art['packing-route-'+id])ctx.drawImage(art['packing-route-'+id],x-keySize/2,navY-keySize/2,keySize,keySize);
  // Browser-only mock capsule; real WeChat capsule remains entirely host owned.
  if(!v.navigation){ctx.beginPath();roundedRectPath(ctx,capsuleLeft,navY-15,88,30,15);ctx.fillStyle='#203943';ctx.fill();ctx.strokeStyle='#83938d';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#ecd8ad';for(const dx of [18,25,32]){ctx.beginPath();ctx.arc(capsuleLeft+dx,navY,1,0,Math.PI*2);ctx.fill();}ctx.beginPath();ctx.moveTo(capsuleLeft+43,navY-8);ctx.lineTo(capsuleLeft+43,navY+8);ctx.stroke();ctx.beginPath();ctx.arc(capsuleLeft+65,navY,4,0,Math.PI*2);ctx.stroke();}
  const settingsInkRight=settingsX+keySize*(80/82-.5),titleCenter=(settingsInkRight+capsuleLeft-.5)/2;
  ctx.font='700 15.7px "Songti SC",serif';ctx.textBaseline='alphabetic';ctx.textAlign='left';
  const chars=Array.from('船舱拼装'),metrics=chars.map(c=>ctx.measureText(c)),tracking=1.35,ink=ctx.measureText('船舱拼装');
  const titleWidth=metrics.slice(0,-1).reduce((n,m)=>n+m.width+tracking,0)+(metrics.at(-1).actualBoundingBoxRight??metrics.at(-1).width)-(metrics[0].actualBoundingBoxLeft??0);
  let x=titleCenter-titleWidth/2;const y=navY+((ink.actualBoundingBoxAscent??12)-(ink.actualBoundingBoxDescent??3))/2;
  ctx.fillStyle='#f2e7cc';ctx.strokeStyle='#e7d9b7';ctx.lineWidth=.42;ctx.shadowColor='rgba(7,16,17,.69)';ctx.shadowBlur=2.1*v.pixelRatio;ctx.shadowOffsetY=.75*v.pixelRatio;
  chars.forEach((char,i)=>{ctx.strokeText(char,x,y);ctx.fillText(char,x,y);x+=metrics[i].width+tracking;});
  ctx.restore();
  // Adding controls occurs after restoring the caller's transform.
  for(const node of visible)if(node.playable&&node.screenY-34>=g.navBottom&&node.screenY+(node.state==='current'?50:34)<=g.safeBottom)
   hit('level-'+node.id,`第 ${node.number} 关 · ${node.actionLabel}`,'level:'+node.id,node.screenX-26,node.screenY-26,52,52,{routeNode:true,dragThrough:true});
  hit('page-home','返回大厅','home',backX-22,navY-22,44,44);hit('menu','设置','menu',settingsX-22,navY-22,44,44);
  return g;
 }
 return {draw,setContext(value){ctx=value;},release:motion.release,getMotionPaint:motion.getMetrics};
}

module.exports={PACKING_ROUTE_Z,PACKING_ROUTE_SHARED_PLACEHOLDERS,PACKING_ROUTE_LAYERS,PACKING_ROUTE_ASSETS,packingRouteSnapshot,packingRouteGeometry,packingRouteTiles,createPackingRouteView};
