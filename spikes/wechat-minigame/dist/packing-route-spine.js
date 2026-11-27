// Generated from demo/packing-route-spine.js by build.mjs. Do not edit.
const {PACKING_ROUTE_MOTION_DATA,applyPackingPose}=require('./packing-route-spine-data.js');

const PACKING_ROUTE_MOTION_ASSETS=Object.values(PACKING_ROUTE_MOTION_DATA).map(({id,file,source})=>({id,file,source}));
const PACKING_ADVANCE_MS=600;
const PACKING_CLOSE_MS=34/30*1000;
const NODE_MS=10/30*1000;
const ROOT_X=1293.75,ROOT_Y=1183.125;
const msToFrame=ms=>ms*30/1000;

function packingBerthVisible(g,tile){
 const y=tile.y+ROOT_Y*g.s/2;
 return y-32>=g.navBottom&&y+32<=g.safeBottom;
}

function createPackingRouteSpine(spine,art){
 const rigs=new Map();
 let report=null,renderer;
 function load(key){
  const source=PACKING_ROUTE_MOTION_DATA[key],image=art[source.id],cached=rigs.get(key);
  if(!spine||!image)return null;
  if(cached?.image===image)return cached;
  const atlas=new spine.TextureAtlas(source.atlas);
  for(const page of atlas.pages)page.setTexture(new spine.CanvasTexture(image));
  const data=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas)).readSkeletonData(source.skeleton);
  const rig={image,data,instances:new Map()};
  rigs.set(key,rig);return rig;
 }
 function instance(rig,key){
  if(!rig.instances.has(key))rig.instances.set(key,{skeleton:new spine.Skeleton(rig.data),ambientStart:null});
  return rig.instances.get(key);
 }
 function settleCloseStart(skeleton,pose){
  if(pose.frame>=6)return;
  const t=pose.frame/6,blend=t*t*(3-2*t);
  const hinge=skeleton.findBone('hinge_01'),clip=skeleton.findBone('closure_clip');
  hinge.y=hinge.data.y+(hinge.y-hinge.data.y)*blend;
  clip.x=clip.data.x+(clip.x-clip.data.x)*blend;
  clip.y=clip.data.y+(clip.y-clip.data.y)*blend;
  clip.rotation=clip.data.rotation+(clip.rotation-clip.data.rotation)*blend;
  skeleton.updateWorldTransform(spine.Physics.none);
  Object.assign(pose,{hingeY:hinge.y,clipY:clip.y,clipRotation:clip.rotation});
 }
 function paint(ctx,skeleton,x,y,scale){
  if(renderer?.ctx!==ctx)renderer=new spine.SkeletonRenderer(ctx);
  ctx.save();ctx.translate(x,y);ctx.scale(scale,-scale);
  renderer.draw(skeleton);
  ctx.restore();
 }
 function begin(){report={tiles:[],badges:[]};}
 function drawBerths(ctx,g,ui){
  const rig=load('berth');
  if(!rig)return false;
  const visible=new Set(g.tiles.map(tile=>tile.index));
  for(const index of rig.instances.keys())if(!visible.has(index))rig.instances.delete(index);
  const motion=ui.packingRouteMotion,receipt=motion?.receipt,stationary=ui.reduced||!!ui.modal||!motion;
  for(const tile of g.tiles){
   const target=!stationary&&receipt?.chapterId===tile.sectionId&&(motion.berthIndex==null||motion.berthIndex===tile.index);
   const elapsed=motion?.berthElapsed;
   const advancing=target&&(elapsed==null||elapsed<PACKING_ADVANCE_MS);
   const closing=target&&receipt.sectionCompleted&&!advancing&&elapsed<=PACKING_ADVANCE_MS+PACKING_CLOSE_MS;
   const animation=advancing?'packing_advance_module':closing?'packing_close_and_light':'ambient_idle';
   const berth=instance(rig,tile.index),{skeleton}=berth,now=ui.ambientTime??0;
   // Return from the finite clip at the idle loop's matching lamp pose.
   if(advancing||closing||stationary||berth.ambientStart===null)berth.ambientStart=now;
   const frame=advancing?msToFrame(elapsed??0):closing?Math.min(34,msToFrame(elapsed-PACKING_ADVANCE_MS)):msToFrame(now-berth.ambientStart);
   const pose=applyPackingPose(spine,skeleton,rig.data,{animation,frame,modules:tile.completed,total:tile.total,
    powered:tile.powered&&!advancing,reducedMotion:stationary});
   // The close clip has its own anticipation. Blend in from the newly settled guide position.
   if(closing)settleCloseStart(skeleton,pose);
   paint(ctx,skeleton,g.left+ROOT_X*g.s/2,tile.y+ROOT_Y*g.s/2,g.s/2);
   report.tiles.push({index:tile.index,chapterId:tile.sectionId,visible:packingBerthVisible(g,tile),...pose});
  }
  return true;
 }
 function drawBadge(ctx,node,ui){
  const rig=load('shared');
  if(!rig)return;
  const motion=ui.reduced||ui.modal?null:ui.packingRouteMotion,receipt=motion?.receipt;
  const active=receipt&&motion.elapsed<=NODE_MS;
  let animation=node.state==='complete'?'stable_complete':node.playable?'stable_available':'stable_locked';
  if(active&&node.id===receipt.levelId)animation='node_check_reveal';
  if(active&&node.id===receipt.nextLevelId)animation='node_unlock';
  const frame=animation.startsWith('stable_')?0:Math.min(10,msToFrame(motion.elapsed));
  const {skeleton}=instance(rig,'node');
  skeleton.setToSetupPose();
  rig.data.findAnimation(animation).apply(skeleton,-1,frame/30,false,[],1,spine.MixBlend.replace,spine.MixDirection.mixIn);
  skeleton.updateWorldTransform(spine.Physics.none);
  paint(ctx,skeleton,node.screenX,node.screenY,.5);
  report.badges.push({id:node.id,animation,frame,
   checkAlpha:skeleton.findSlot('check').color.a,lockAlpha:skeleton.findSlot('lockBody').color.a});
 }
 function release(id){
  for(const [key,data] of Object.entries(PACKING_ROUTE_MOTION_DATA))if(data.id===id&&!art[id])rigs.delete(key);
 }
 return {begin,drawBerths,drawBadge,release,hasBadges:()=>!!load('shared'),getMetrics:()=>report};
}

module.exports={PACKING_ROUTE_MOTION_ASSETS,PACKING_ADVANCE_MS,PACKING_CLOSE_MS,packingBerthVisible,createPackingRouteSpine};
