import {portPlanets} from './motion.js';
const source=new URL('../../../assets/art/journal-source/home/handmade/working-dock/transit/',import.meta.url);
// Nearby points diverge from the sky shader's (480,250) vanishing
// point. All share the same window mask as the planets and station frame.
const nearbyStars=[
 {dx:-.80,dy:-.60,offset:1.1,period:10.3,duration:6.3},
 {dx:.89,dy:-.46,offset:2.3,period:12.7,duration:7.2},
 {dx:-.24,dy:-.97,offset:.25,period:14.1,duration:6.9},
 {dx:.55,dy:-.84,offset:-.35,period:12.4,duration:5.4},
 {dx:-.99,dy:.16,offset:-1.3,period:15.7,duration:5.2},
];
function drawNearbyStars(ctx,seconds){
 for(const {dx,dy,offset,period,duration} of nearbyStars){
  const phase=((seconds*1.38+offset)%period)/duration;
  if(phase<=0||phase>=1)continue;
  const radius=44+165*phase+290*phase*phase;
  const x=480+dx*radius,y=250+dy*radius;
  const fade=Math.min(1,phase/.17,(1-phase)/.13);
  const exposure=Math.min(1,seconds/.7);
  const width=1.7+1.1*phase+exposure*phase*.9;
  ctx.save();ctx.globalAlpha=.72*fade;ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx));
  const light=ctx.createRadialGradient(0,0,0,0,0,width*2);
  light.addColorStop(0,'#f3e7ce');light.addColorStop(.36,'#e4debfa8');light.addColorStop(1,'#d5dbee00');
  ctx.scale(1+(.36+exposure*1.6)*phase,1);ctx.fillStyle=light;ctx.fillRect(-2*width,-2*width,4*width,4*width);ctx.restore();
 }
}

export async function createFlight(){
 const names=['distant-planet.png','window-mask.png','rim-left.png','rim-right.png','port-moon.png','port-planet.png','mini-rest-cloth.png','mini-eyes.png'];
 const images=await Promise.all(names.map(async name=>{const image=new Image();image.src=new URL(name,source);await image.decode();return image;}));
 const [planet,mask,left,right,moon,nearPlanet,miniCloth,miniEyes]=images;
 const layer=Object.assign(document.createElement('canvas'),{width:941,height:535}),b=layer.getContext('2d');
 return {
  resources:{bitmaps:images.length,decodedBytes:images.reduce((n,i)=>n+i.width*i.height*4,0)},
  miniCloth,miniEyes,
  drawSky(ctx,state,t=0){
   const {near,far}=portPlanets(t);
   b.clearRect(0,0,941,535);
   function disk(image,pose){
    b.save();b.translate(pose.x,pose.y);b.scale(pose.scale,pose.scale);
    b.drawImage(image,-image.width/2,-image.height/2);b.restore();
   }
   disk(moon,far);disk(nearPlanet,near);
   if(state.transit)disk(planet,state.transit);
   if(state.lightMotion)drawNearbyStars(b,t);
   b.save();b.globalCompositeOperation='destination-in';b.drawImage(mask,0,0);b.restore();ctx.drawImage(layer,0,0);
  },
  drawFrameLight(ctx,state){
   const strength=state.transitLight??0;if(!strength)return;
   const progress=state.transit.progress;
   ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=strength*.52*(1-progress*.65);ctx.drawImage(left,0,0);
   ctx.globalAlpha=strength*.52*(.35+progress*.65);ctx.drawImage(right,0,0);ctx.restore();
  },
 };
}
