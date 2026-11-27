import {entryRect as baseRect} from '../working-dock-lobby/motion.js';
export {dockLayout,ENTRIES,VIEWPORTS} from '../working-dock-lobby/motion.js';
export const IDLE_START=11;
export const PERIOD=18;
export const ARM_DURATION=3.45;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const phase=(t,start,duration)=>t>=start&&t<start+duration?(t-start)/duration:null;
export function keys(t,points){
  if(t<points[0][0]||t>points.at(-1)[0])return 0;
  for(let i=1;i<points.length;i++)if(t<=points[i][0]){
    const [a,v]=points[i-1],[b,w]=points[i];return v+(w-v)*ease((t-a)/(b-a));
  }
  return points.at(-1)[1];
}
// Time remapping only: the approved skeleton, entry path and contact hold are
// unchanged. The wrist remains at its exact source target from 1.07 to 1.53.
export function assemblyTime(t){
  if(t<0||t>=ARM_DURATION)return null;
  const points=[[0,.37],[1.5,1.07],[2.05,1.53],[3.1,2.22],[3.45,2.85]];
  for(let i=1;i<points.length;i++)if(t<=points[i][0]){
    const [a,v]=points[i-1],[b,w]=points[i];return v+(w-v)*ease((t-a)/(b-a));
  }
  return null;
}
const ring=(t,start,duration)=>{
  const p=phase(t,start,duration);return p===null?0:Math.sin(p*Math.PI)*Math.exp(-p*2.4)*Math.sin(p*Math.PI*3.8);
};
const focusResponse=t=>keys(t,[[0,0],[.12,1],[.4,.7],[.78,0]]);
export function workPose(armLocal){
  const armTime=assemblyTime(armLocal);
  const work=keys(armLocal,[[0,0],[1.47,0],[1.61,1],[1.8,.72],[2.08,.85],[2.48,0],[3.45,0]]);
  const gaze=keys(armLocal,[[0,0],[.18,0],[.52,1],[2.05,1],[2.6,0],[3.45,0]]);
  const joy=keys(armLocal,[[0,0],[2.05,0],[2.25,-.5],[2.45,1],[2.66,-.18],[2.88,.12],[3.12,0],[3.45,0]]);
  const wave=keys(armLocal,[[0,0],[2.16,0],[2.42,1],[2.6,.6],[2.8,1],[3.1,0],[3.45,0]]);
  return {armTime,work,gaze,joy,wave};
}
export function cartSuspension(joint){
  const heave=keys(joint,[[0,0],[.065,2.2],[.18,.5],[.28,1],[.42,0]]);
  const pitch=ring(joint,0,.46)*.035;
  return {heave,pitch};
}
export function packingFit(timeFromDeparture){
  return {previewProgress:ease(timeFromDeparture/.78),previewSettle:ring(timeFromDeparture,.78,.6)};
}
export function tagResponse(age){
  return {tagAngle:ring(age,0,1.18)*.15,tagLift:focusResponse(age)*2.5,edge:phase(age,.1,.62)};
}
export function dockFrame(seconds,visit,reduce=false){
  const focus=visit==='return'?'convoy':'packing';
  const still={focus,arm:0,armTime:null,crew:0,peach:0,cart:null,distantCart:null,blink:0,lightMotion:0,edge:null,workLight:0,tagAngle:0,tagLift:0,cartHeave:0,cartPitch:0,gaze:0,wave:0,exchange:0,joy:0,previewProgress:0,previewVisible:1,previewSettle:0};
  if(reduce)return still;
  const local=seconds>=IDLE_START?(seconds-IDLE_START)%PERIOD:-100;
  const firstArm=seconds-(visit==='return'?6.3:.55),idleArm=local-8;
  const armLocal=firstArm>=0&&firstArm<ARM_DURATION?firstArm:idleArm;
  const {armTime,work,gaze,joy,wave}=workPose(armLocal);
  const exchange=keys(local,[[13.6,0],[14,1],[14.45,1],[15,0]]);
  const initialCart=visit==='return'?phase(seconds,.35,2.4):null;
  const cart=initialCart??phase(local,0,2.4);
  const cartTime=initialCart!==null?seconds-.35:local;
  const joint=cartTime-1.72;
  const {heave,pitch}=cartSuspension(joint);
  const blink=phase(armLocal,.66,.115)!==null||phase(local,5.2,.115)!==null||phase(local,14.46,.115)!==null?1:0;
  // A playable demonstration: the partner follows the existing left arrow
  // into an empty slot. Reset is faded between work sessions, never a jump.
  const lastWork=seconds>=19?19+Math.floor((seconds-19)/PERIOD)*PERIOD:.55;
  const previewAge=seconds-lastWork;
  const tagEvent=visit==='return'?(initialCart!==null||seconds<4?seconds-2.08:local-1.72):previewAge-2.86;
  const fit=packingFit(previewAge-2.08);
  const previewProgress=visit==='first'?fit.previewProgress:0;
  const previewVisible=visit!=='first'?1:previewAge>17.65?1-ease((previewAge-17.65)/.35):seconds>=19&&previewAge<.18?ease(previewAge/.18):1;
  return {...still,arm:armTime===null?0:Math.sin(Math.PI*armTime/2.85),armTime,crew:gaze*.75+joy,peach:joy*.65+exchange*.35,cart,blink,lightMotion:1,workLight:work,gaze,wave,exchange,joy,
    ...tagResponse(tagEvent),
    cartHeave:heave,cartPitch:pitch,previewProgress,previewVisible,previewSettle:fit.previewSettle};
}
export function entryRect(id,returning,layout){
  const rect=baseRect(id,returning,layout);
  // Both the board and its hanging continuation tag remain one fixed target.
  if(returning&&id==='convoy')rect.h=278*layout.scale;
  return rect;
}
