export {dockLayout,ENTRIES,entryRect,VIEWPORTS} from '../working-dock-lobby/motion.js';
export const IDLE_START=6.5;
export const ARM_DURATION=2.85;
export const PERIOD=12;
const clamp=t=>Math.max(0,Math.min(1,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
function response(t){
  if(t<0||t>1.08)return 0;
  if(t<.28)return smooth(t/.28);
  if(t<.55)return 1;
  if(t<.85)return 1-1.12*smooth((t-.55)/.3);
  return -.12*(1-smooth((t-.85)/.23));
}
function phase(t,start,duration){return t>=start&&t<start+duration?(t-start)/duration:null;}
export function dockFrame(seconds,visit,reduce=false){
  const focus=visit==='return'?'convoy':'packing';
  const still={focus,arm:0,armTime:null,crew:0,peach:0,cart:null,distantCart:null,blink:0,lightMotion:0,edge:null};
  if(reduce)return still;
  const idle=seconds>=IDLE_START?(seconds-IDLE_START)%PERIOD:-1;
  const armStart=visit==='return'?3.2:.4;
  const initialArm=phase(seconds,armStart,ARM_DURATION);
  const idleArm=phase(idle,5.9,ARM_DURATION);
  const armTime=initialArm!==null?initialArm*ARM_DURATION:idleArm!==null?idleArm*ARM_DURATION:null;
  const initialCart=visit==='return'?phase(seconds,.3,2.2):null;
  const cart=initialCart??phase(idle,0,2.2);
  const crew=response(seconds-armStart-.18)+response(idle-6.08)+.58*response(idle-10);
  const peach=.5*response(seconds-armStart-.4)+.5*response(idle-6.3);
  const blinkTimes=[armStart+.56];
  const blink=blinkTimes.some(start=>phase(seconds,start,.13)!==null)||phase(idle,6.46,.13)!==null||phase(idle,10.35,.13)!==null?1:0;
  const entryEdge=phase(seconds,visit==='return'?2.7:3.5,.7);
  const edge=entryEdge??phase(idle,3,.7);
  return {...still,arm:armTime===null?0:Math.sin(Math.PI*armTime/ARM_DURATION),armTime,crew,peach,cart,blink,lightMotion:1,edge};
}

// Arc-length sampling keeps the cart speed continuous around the curved rail.
export function makeTrack(points){
  const samples=[];
  for(let i=0;i<points.length-1;i++)for(let j=0;j<12;j++){
    const t=j/12,p0=points[Math.max(0,i-1)],p1=points[i],p2=points[i+1],p3=points[Math.min(points.length-1,i+2)];
    samples.push([0,1].map(a=>.5*((2*p1[a])+(-p0[a]+p2[a])*t+(2*p0[a]-5*p1[a]+4*p2[a]-p3[a])*t*t+(-p0[a]+3*p1[a]-3*p2[a]+p3[a])*t*t*t)));
  }
  samples.push(points.at(-1));
  const lengths=[0];for(let i=1;i<samples.length;i++)lengths.push(lengths.at(-1)+Math.hypot(samples[i][0]-samples[i-1][0],samples[i][1]-samples[i-1][1]));
  return progress=>{
    const d=clamp(progress)*lengths.at(-1);let i=lengths.findIndex(x=>x>d);if(i<1)i=samples.length-1;
    const a=samples[i-1],b=samples[i],r=(d-lengths[i-1])/(lengths[i]-lengths[i-1]);
    return {x:a[0]+(b[0]-a[0])*r,y:a[1]+(b[1]-a[1])*r,angle:Math.atan2(b[1]-a[1],b[0]-a[0])};
  };
}
