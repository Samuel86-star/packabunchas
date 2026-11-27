import {dockFrame as introFrame, workPose, cartSuspension, tagResponse, packingFit} from '../working-dock-hero/motion.js';
export {entryRect,ENTRIES,VIEWPORTS,dockLayout} from '../working-dock-hero/motion.js';

export const PERIOD=11;
export const IDLE_START=PERIOD;
export const CART_PERIOD=2*PERIOD;
export const CART_TRAVEL=3;
export const CART_JOINT=CART_TRAVEL*1.72/2.4;
export const TRANSIT_PERIOD=56;
export const TRANSIT_DURATION=18;
export const transitStart=visit=>visit==='return'?51:48;
export const workStart=visit=>visit==='return'?6.3:.55;
export const cartStart=visit=>visit==='return'?.35:6.75;

const smooth=value=>{
 const t=Math.max(0,Math.min(1,value));
 return t*t*(3-2*t);
};

// Outer and inner bodies share a vanishing point near (480,250).
// Stop advancing only after each whole sprite has left the painting.
export function portPlanets(seconds){
 const near=Math.min(28,Math.max(0,seconds));
 const far=Math.min(1600,Math.max(0,seconds));
 const expansion=.034*near;
 return {near:{x:837+(837-480)*expansion,y:143+(143-250)*expansion,scale:1+expansion},
  far:{x:447-.17*far,y:333+.42*far,scale:1+.00028*far}};
}

function pulse(t,start,length){
 const p=(t-start)/length;
 return p<0||p>1?0:Math.sin(Math.PI*p)**2;
}

// Local time starts when the buddy leaves the waiting position.
function packingReplay(seconds,visit){
 const returning=visit==='return';
 const start=workStart(visit)+2.08+(returning?2*PERIOD:0);
 const interval=returning?4*PERIOD:2*PERIOD;
 const t=seconds<start?-1:(seconds-start)%interval;
 const pose=packingFit(t);
 if(t<=1.57)return pose;
 const first=Math.max(0,Math.min(1,(t-1.99)/.58));
 const last=Math.max(0,Math.min(1,(t-2.66)/.34));
 return {...pose,previewProgress:Math.max(0,1-.74*first-.26*last),
  hopHeight:26*4*first*(1-first)+14*4*last*(1-last),
  miniLook:smooth((t-1.62)/.25)*(1-smooth((t-2.87)/.18)),
  miniSquash:.10*pulse(t,1.83,.16)+.095*pulse(t,2.51,.15)+.07*pulse(t,2.95,.17)};
}

export function transitFrame(seconds,visit='first',reduced=false){
 const elapsed=seconds-transitStart(visit);
 const age=elapsed%TRANSIT_PERIOD;
 if(reduced||elapsed<0||age>=TRANSIT_DURATION)
  return {transit:null,transitLight:0,skyLook:0,skyDirection:0};
 const p=age/TRANSIT_DURATION;
 const x=-120+1180*p;
 const exposure=smooth((p-.08)/.30)*(1-smooth((p-.62)/.32));
 return {
  transit:{x,y:64+272*p,scale:(204+14*p)/256,progress:p},
  transitLight:.22*exposure,
  skyLook:.32*smooth((p-.15)/.12)*(1-smooth((p-.74)/.14)),
  skyDirection:Math.max(-1,Math.min(1,(x-400)/400)),
 };
}

export function dockFrame(seconds,visit='first',reduced=false){
 const sky=transitFrame(seconds,visit,reduced);
 if(reduced)return {...introFrame(0,visit,true),...sky};
 const worked=seconds-workStart(visit);
 const armAge=worked<0?-1:worked%PERIOD;
 const cycle=Math.floor(worked/PERIOD);
 const {armTime,work,gaze,joy,wave}=workPose(armAge);
 const expressive=cycle===0||(cycle>0&&cycle%4===3);
 const reaction=expressive?joy:0;
 const travelled=seconds-cartStart(visit);
 const cartAge=travelled<0?-1:travelled%CART_PERIOD;
 const cart=cartAge>=0&&cartAge<CART_TRAVEL?cartAge/CART_TRAVEL:null;
 const jointAge=cartAge-CART_JOINT;
 const {heave,pitch}=cartSuspension(jointAge);
 const still=introFrame(0,visit,true);
 const packing=packingReplay(seconds,visit);
 const lampClock=seconds%17.8,chartClock=seconds%21.4;
 const tag=visit==='return'?tagResponse(travelled<CART_PERIOD?jointAge:-1):tagResponse(cycle===0?armAge-2.86:-1);
 const blink=(armAge>=.66&&armAge<.775)||(armAge>=7.7&&armAge<7.815);
 return {...still,...sky,...tag,...packing,lightMotion:1,
  stallLight:.75*pulse(lampClock,8.8,.72)+.32*pulse(lampClock,9.53,.36),
  chartLightA:pulse(chartClock,13,.86),chartLightB:pulse(chartClock,13.64,1.05),
  bridgeLight:cart===null?0:pulse(cart,.025,.28),
  armTime,arm:armTime===null?0:Math.sin(Math.PI*armTime/2.85),
  workLight:work,crew:gaze*.75+reaction,peach:reaction*.65,
  gaze:gaze*(expressive?1:.48),joy:reaction,wave:expressive?wave:0,exchange:0,blink:Number(blink),
  skyLook:sky.skyLook*(1-gaze),cart,cartOpacity:smooth(cartAge/.12),cartPitch:pitch,cartHeave:heave,
 };
}
