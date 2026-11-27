import {dockFrame, dockLayout, ENTRIES, entryRect, IDLE_START, VIEWPORTS} from './motion.js';
import {createDockView} from './draw.js';

const transit=document.body.dataset.motion==='transit';
const hero=transit||document.body.dataset.motion==='hero';
const layered=hero||document.body.dataset.motion==='layered';
const profile=transit?await import('../working-dock-transit/draw.js'):hero?await import('../working-dock-hero/draw.js'):layered?await import('../working-dock-motion/draw.js'):{dockFrame,createDockView};
const idleStart=profile.IDLE_START??IDLE_START;

const field = id => document.getElementById(id);
const stage = field('stage');
const canvas = stage.querySelector('canvas');
const targets = field('targets');
const buttons = [...targets.querySelectorAll('button')];
const visit = field('visit');
const viewport = field('viewport');
const pause = field('pause');
const time = field('time');
const reducedPreference = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const deferReturnInspection = params.get('return-timing') === 'b';
const sampleLevel = 2;

if (params.get('view') === 'stage') document.body.classList.add('stage-only');
if (params.get('state') === 'return') visit.value = 'return';
if (Object.hasOwn(VIEWPORTS,params.get('size'))) viewport.value = params.get('size');

let reduced = reducedPreference.matches;
let audioEnabled = false;
let layout;
let render;
let visualFrame;
let elapsed = Math.max(0, Math.min(Number(time.max), Number(params.get('at')) || 0));
let travel = elapsed;
let paused = params.has('at');
let animation = 0;
let lastStamp = 0;
let panel;
let panelTrigger;
let focusedPress;
let pressFrom = 0;
let releasedPress;
let releaseAt = 0;
let releaseStrength = 0;
let pointerId;
let ignoreClick = false;
let audio;
let sceneSound;

function configureViewport() {
  const width = Number(viewport.value);
  layout = dockLayout(width,VIEWPORTS[width]);
  const ratio = Math.min(2,devicePixelRatio || 1);
  stage.style.setProperty('--width',width+'px');
  stage.style.setProperty('--ratio',`${width}/${layout.height}`);
  canvas.width = Math.round(width*ratio);
  canvas.height = Math.round(layout.height*ratio);
  visualFrame=undefined;
  const returning = visit.value==='return';
  for (const button of buttons) {
    const id=button.dataset.entry;
    const r=(profile.entryRect??entryRect)(id,returning,layout);
    button.style.left=100*(r.x+r.w/2)/width+'%';
    button.style.top=100*(r.y+r.h/2)/layout.height+'%';
    button.style.width=100*r.w/width+'%';
    button.style.height=100*r.h/layout.height+'%';
    let label=ENTRIES[id].label;
    if(returning && id==='convoy') label+=`，续玩第 ${sampleLevel} 关`;
    if(!returning && id==='packing') label+='，推荐';
    button.setAttribute('aria-label',label);
  }
}

function paint(stamp=performance.now()) {
  if(!render) return;
  const state=profile.dockFrame(elapsed,visit.value,reduced,deferReturnInspection);
  sceneSound?.tick(elapsed,visit.value,audioEnabled&&running());
  const progress=focusedPress ? Math.min(1,Math.max(0,(stamp-pressFrom)/84)) : 0;
  const releasing=layered&&releasedPress&&stamp-releaseAt<120&&!reduced;
  const visualPress=focusedPress??(releasing?releasedPress:undefined);
  const press=reduced ? Number(!!focusedPress) : focusedPress?1-Math.pow(1-progress,3):releasing?releaseStrength*Math.pow(1-(stamp-releaseAt)/120,3):0;
  const ambient=reduced ? null : Math.round(travel*30)/30;
  const idle=reduced||elapsed<idleStart ? null : Math.round((elapsed-idleStart)*30)/30;
  const key=[visit.value,visualPress,press.toFixed(3),state.arm.toFixed(3),state.crew.toFixed(3),
    state.cart?.toFixed(4),state.distantCart?.toFixed(4),state.blink.toFixed(3),state.lightMotion,ambient,idle].join('|');
  if(key!==visualFrame){
    render(layout,visit.value,state,visualPress,press,sampleLevel,{ambient,idle,elapsed,reduced});
    visualFrame=key;
  }
  stage.dataset.focus=state.focus;
  stage.dataset.time=elapsed.toFixed(3);
  stage.dataset.arm=state.arm.toFixed(3);
  stage.dataset.crew=state.crew.toFixed(3);
  stage.dataset.cart=state.cart===null ? '' : state.cart.toFixed(3);
  stage.dataset.distantCart=state.distantCart===null ? '' : state.distantCart.toFixed(3);
  stage.dataset.pressed=focusedPress ?? '';
  stage.dataset.travel=ambient===null ? '' : ambient.toFixed(3);
  if(layered&&elapsed>Number(time.max))time.max=String(Math.ceil(elapsed/60)*60);
  time.value=Math.min(Number(time.max),elapsed);
  field('clock').value=elapsed.toFixed(2)+' 秒';
}

function running() {
  return !paused && !reduced && !panel && !document.hidden;
}

function pressAnimating(stamp=performance.now()) {
  return !reduced&&((focusedPress&&stamp-pressFrom<84)||(layered&&releasedPress&&stamp-releaseAt<120));
}

function step(stamp) {
  animation=0;
  if(running() && lastStamp) {
    const dt=Math.min(.05,(stamp-lastStamp)/1000);
    elapsed+=dt;
    travel+=dt;
  }
  lastStamp=stamp;
  paint(stamp);
  if(running()||pressAnimating(stamp)) animation=requestAnimationFrame(step);
}

function redraw() {
  cancelAnimationFrame(animation);
  animation=0;
  lastStamp=0;
  pause.textContent=paused?'继续':'暂停';
  paint();
  if(render&&(running()||pressAnimating())) animation=requestAnimationFrame(step);
}

function setReduced(on) {
  reduced=on;
  field('reduce').checked=on;
  field('settings-reduce').checked=on;
  redraw();
}

async function unlockSound() {
  audioEnabled=field('settings-sound').checked;
  if(!audioEnabled) return;
  try {
    audio??=new AudioContext();
    await audio.resume();
    if(profile.createSceneSound&&!sceneSound)sceneSound=await profile.createSceneSound(audio);
  } catch {
    audioEnabled=false;
    field('settings-sound').checked=false;
  }
}

function thump() {
  if(audioEnabled&&sceneSound){sceneSound.press();return;}
  if(!audioEnabled||audio?.state!=='running') return;
  const length=Math.round(audio.sampleRate*.072);
  const data=audio.createBuffer(1,length,audio.sampleRate);
  const samples=data.getChannelData(0);
  let soft=0;
  for(let i=0;i<length;i++){
    soft=.92*soft+.08*(Math.random()*2-1);
    const t=i/length;
    samples[i]=(soft*.25+Math.sin(i/audio.sampleRate*2*Math.PI*102)*.07)*
      Math.min(1,t*28)*Math.pow(1-t,3);
  }
  const source=audio.createBufferSource();
  source.buffer=data;
  source.connect(audio.destination);
  source.start();
}

function releasePress() {
  if(layered&&focusedPress&&!reduced){releasedPress=focusedPress;releaseAt=performance.now();releaseStrength=1-Math.pow(1-Math.min(1,(releaseAt-pressFrom)/84),3);}
  focusedPress=undefined;
  pointerId=undefined;
  redraw();
}

function openPanel(button) {
  panel=button.dataset.entry;
  panelTrigger=button;
  releasePress();
  releasedPress=undefined;
  const isSettings=panel==='settings';
  field('panel-title').textContent=ENTRIES[panel].label;
  field('route-note').hidden=isSettings;
  field('route-note').textContent=panel==='convoy' && visit.value==='return'
    ? `路线预览 · 第 ${sampleLevel} 关` : '路线预览 · 第 1 关';
  field('settings-options').hidden=!isSettings;
  targets.inert=true;
  field('veil').hidden=false;
  field('back').focus({preventScroll:true});
}

function closePanel() {
  if(!panel) return;
  if(panel!=='settings')elapsed=0;
  panel=undefined;
  field('veil').hidden=true;
  targets.inert=false;
  panelTrigger?.focus({preventScroll:true});
  redraw();
}

for(const button of buttons) {
  button.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0||panel) return;
    focusedPress=button.dataset.entry;
    releasedPress=undefined;
    pointerId=event.pointerId;
    ignoreClick=false;
    pressFrom=performance.now();
    if(focusedPress!=='settings')thump();
    redraw();
  });
  button.addEventListener('pointerup',event=>{
    if(pointerId!==event.pointerId)return;
    const bounds=button.getBoundingClientRect();
    ignoreClick=event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom;
    releasePress();
  });
  button.addEventListener('pointercancel',()=>{
    ignoreClick=true;
    releasePress();
  });
  button.addEventListener('pointerleave',event=>{
    if(event.pointerType!=='mouse'||pointerId!==event.pointerId)return;
    ignoreClick=true;
    releasePress();
  });
  button.addEventListener('click',event=>{
    if(event.detail && ignoreClick) {
      ignoreClick=false;
      return;
    }
    if(!event.detail && button.dataset.entry!=='settings')thump();
    openPanel(button);
  });
}

field('back').addEventListener('click',closePanel);
stage.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&panel)closePanel();
  if(event.key==='Tab'&&panel){
    const controls=[...field('veil').querySelectorAll('button,input')].filter(el=>el.offsetWidth>0);
    const index=controls.indexOf(document.activeElement);
    event.preventDefault();
    controls[(index+(event.shiftKey?-1:1)+controls.length)%controls.length]?.focus();
  }
});
field('settings-reduce').addEventListener('change',event=>setReduced(event.target.checked));
field('settings-sound')?.addEventListener('change',unlockSound);
field('reduce').addEventListener('change',event=>setReduced(event.target.checked));
reducedPreference.addEventListener('change',event=>setReduced(event.matches));
pause.addEventListener('click',()=>{paused=!paused;redraw();});
field('restart').addEventListener('click',()=>{elapsed=0;travel=0;paused=false;redraw();});
time.addEventListener('input',()=>{elapsed=time.valueAsNumber;travel=elapsed;paused=true;redraw();});
visit.addEventListener('change',()=>{
  elapsed=0;
  configureViewport();
  redraw();
});
viewport.addEventListener('change',()=>{configureViewport();redraw();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)releasePress();
  else redraw();
});

configureViewport();
setReduced(reduced);
try {
  render=await profile.createDockView(canvas);
  field('error').hidden=true;
  targets.hidden=false;
  stage.setAttribute('aria-busy','false');
  stage.dataset.ready='true';
  redraw();
  if(layered)globalThis.dockMotion={seek(seconds,state=visit.value){visit.value=state;elapsed=seconds;travel=seconds;paused=true;configureViewport();redraw();},play(){paused=false;redraw();}};
} catch(error) {
  field('error').textContent='船坞素材加载失败，请刷新后重试。';
  stage.setAttribute('aria-busy','false');
  console.error(error);
}
