// Native scene layer. Coordinates and clock are those of the approved 941×1672
// transit preview. No progress, labels, input routing, timers or save writes here.
const spine=require('./motion-spine.js');
const assets=require('./motion-assets.js');
const data=require('./motion-data.js');
const {dockFrame}=require('./motion-timeline.js');
const {crewPose}=require('./motion-crew-pose.js');
const {createTrack,cartPose}=require('./motion-cart-rig.js');
const {createCartRenderer}=require('./motion-cart-render.js');
const {createEnvironment}=require('./motion-effects.js');
const {createFlight}=require('./motion-flight.js');
const {createPresentation}=require('./motion-presentation.js');

async function createMotionScene({wx,image}){
 const cache=new Map();
 const load=path=>{if(!cache.has(path))cache.set(path,image(path));return cache.get(path);};
 function make(width,height,type='2d'){
  const canvas=wx.createOffscreenCanvas?wx.createOffscreenCanvas({type,width,height}):wx.createCanvas();
  canvas.width=width;canvas.height=height;return canvas;
 }
 const [stage,environment,flight,assemblyImage,crewImage,clean,foreground,patches,cartForeground,materials]=await Promise.all([
  load('dock-assets/stage.jpg'),createEnvironment({image:load,assets}),createFlight({make,image:load,assets}),
  ...['assembly/assembly.png','transit/companions.png','life/berth-clean.png','life/berth-foreground.png','life/scene-patches.png','cart/foreground.png'].map(n=>load(assets[n])),
  Promise.all(Object.entries(data.cart.materials).map(async([name,file])=>[name,await load(assets['cart/'+file])])).then(Object.fromEntries),
 ]);
 const presentation=await createPresentation({flight,image:load,assets});
 function skeleton(json,text,bitmap){
  const atlas=new spine.TextureAtlas(text);atlas.pages[0].setTexture(new spine.CanvasTexture(bitmap));
  const parsed=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas)).readSkeletonData(json);
  return {rig:new spine.Skeleton(parsed),parsed};
 }
 const assembly=skeleton(data.assembly,data.assemblyAtlas,assemblyImage),crew=skeleton(data.crew,data.crewAtlas,crewImage);
 const animation=assembly.parsed.findAnimation('assemble');
 const berth=make(650,518),b=berth.getContext('2d'),assemblyRenderer=new spine.SkeletonRenderer(b);
 // Crew renderer belongs to an isolated surface, so no caller context is kept.
 const crewCanvas=make(941,1672),c=crewCanvas.getContext('2d'),crewRenderer=new spine.SkeletonRenderer(c);
 const cartConfig=JSON.parse(JSON.stringify(data.cart));
 Object.assign(cartConfig.body,{length:62.4,widthOverGauge:6,rimZ:34,parcelLength:36.4,parcelWidthRatio:.91,parcelHeight:24.7});
 const track=createTrack(cartConfig),renderCart=createCartRenderer(cartConfig,materials);
 const cartCanvas=make(...cartConfig.size),cb=cartCanvas.getContext('2d');
 let metrics=null;
 function draw(ctx,t,visit='first',options={}){
  const reduced=!!options.reduced,state=options.state??dockFrame(t,visit,reduced);
  // The host draws its text-free stage first. Every overlay below follows the
  // source renderer's order; foreground masks never cover live actors or UI.
  const upper=options.upper??0,time=reduced?0:t;
  environment.drawSky(ctx,time,upper);
  flight.drawSky(ctx,state,time);
  environment.drawWindow(ctx,upper);
  environment.drawWater(ctx,time,state);
  b.clearRect(0,0,650,518);b.drawImage(clean,0,0);
  assembly.rig.setToSetupPose();animation.apply(assembly.rig,0,state.armTime??.37,false,[],1,spine.MixBlend.setup,spine.MixDirection.mixIn);assembly.rig.updateWorldTransform(spine.Physics.none);
  b.save();b.translate(...data.assemblyOrigin);b.scale(1,-1);assemblyRenderer.draw(assembly.rig);b.restore();
  b.drawImage(foreground,...data.placements['berth-foreground.png'].slice(0,2));ctx.drawImage(berth,0,535);
  presentation.drawLighting(ctx,state,reduced?0:t);
  crew.rig.setToSetupPose();
  for(const [name,pose]of Object.entries(crewPose(state))){const bone=crew.rig.findBone(name);for(const [key,value]of Object.entries(pose))if(key==='x'||key==='y')bone[key]+=value;else bone[key]=value;}
  const happy=!!(state.blink||(state.joy??0)>.5);
  for(const id of ['mint','peach']){crew.rig.setAttachment(id+'-face',happy?null:id+'-face');crew.rig.setAttachment(id+'-happy',happy?id+'-happy':null);}
  crew.rig.updateWorldTransform(spine.Physics.none);c.clearRect(0,0,941,1672);
  c.save();c.fillStyle='#19161938';for(const [x,y,w]of [[363,1036,28],[446,1048,25]]){c.beginPath();c.ellipse(x,y,w,4.5,0,0,Math.PI*2);c.fill();}c.scale(1,-1);crewRenderer.draw(crew.rig);c.restore();ctx.drawImage(crewCanvas,0,0);
  metrics=null;
  if(state.cart!==null){
   cb.clearRect(0,0,cartCanvas.width,cartCanvas.height);
   metrics=renderCart(cb,cartPose(track,cartConfig,state.cart),{heave:state.cartHeave??0,pitch:state.cartPitch??0,bridgeLight:state.bridgeLight??0});
   cb.save();cb.globalCompositeOperation='destination-out';cb.drawImage(cartForeground,0,0);cb.restore();
   ctx.save();ctx.globalAlpha*=state.cartOpacity??1;ctx.drawImage(cartCanvas,0,0);ctx.restore();
  }
  ctx.drawImage(patches,...data.placements['scene-patches.png'].slice(0,2));
  return state;
 }
 return {stage,draw,frame:dockFrame,drawPreview:(ctx,id,state)=>presentation.drawPreview(ctx,id,null,state),
  get cartMetrics(){return metrics;},
  resources:{kind:'native-canvas-2d',clock:'working-dock-transit',spine:'4.2.119',bitmaps:cache.size,assets:[...cache.keys()]},

 };
}
module.exports={createMotionScene};
