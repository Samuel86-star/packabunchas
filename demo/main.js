import {createGame} from './controller.js';
import {makeRenderer,W,H} from './render.js';
import {loadGameArt} from './art-assets.js';
import {createMusic} from './music.js';
import {SAMPLE_CATALOG} from './sample-levels.js';
import {LINKED_CATALOG} from './linked-level.js';
import {LINKED_CAMPAIGN} from './linked-campaign.js';
import {playLinkedSound} from './linked-sound.js';
const sample=new URLSearchParams(location.search).get('sample');
const catalog=sample==='linked40'?LINKED_CAMPAIGN:sample==='linked'?LINKED_CATALOG:sample==='v2'?SAMPLE_CATALOG:undefined;
if(catalog)document.title=sample==='linked40'?'星际拼客 · 转盘港 31—40':catalog.linked?'星际拼客 · 联动船舱':'星际拼客 · 六关心愿试航';

const canvas=document.querySelector('canvas'),controls=document.querySelector('#controls'),announcer=document.querySelector('#announce');
if(catalog?.linked)document.body.classList.add('linked-sample');
const renderer=makeRenderer(canvas,{onBrandNeeded:loadBrand,catalog,...(catalog?.linked?{touchOnly:true,viewport:()=>{const b=canvas.getBoundingClientRect();return {width:b.width,height:b.height,pixelRatio:devicePixelRatio};}}:{})});let controlSignature='',brandIcon=null;
let storage;try{storage=window.localStorage;}catch{storage={getItem(){throw Error('Storage unavailable');},setItem(){throw Error('Storage unavailable');}};}
let audio,artLoader;
const music=createMusic({createAudio:()=>new Audio(),src:new URL('../assets/audio/star-voyage.mp3',import.meta.url).href,onError:()=>console.warn('背景音乐暂不可用，游戏可继续')});
music.setHidden(document.hidden);
function sound(kind,detail={}){
  try{
    audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')void audio.resume();
    if(detail.linkedLevel&&playLinkedSound(audio,kind,detail))return;
    if(kind==='cabin'){
      const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.type='triangle';
      o.frequency.setValueAtTime(125,t);o.frequency.exponentialRampToValueAtTime(420,t+.4);o.frequency.setValueAtTime(660,t+.44);
      g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.085,t+.045);g.gain.setValueAtTime(.065,t+.44);g.gain.exponentialRampToValueAtTime(.001,t+.59);
      o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.6);o.onended=()=>{o.disconnect();g.disconnect();};return;
    }
    const tone=[523,659,784,988][Math.max(0,Math.min(3,(detail.count??1)-1))];
    const notes={board:[tone,tone*1.5],wish:[659,831,988,1318],full:detail.wish?[523,659,784,988,1318]:[523,659,784,1046,1568],pick:[510],rotate:[610,720],drop:[720,980],reject:[260],win:[523,659,784,1046],hint:[550,740]}[kind]??[500];
    notes.forEach((freq,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*(kind==='board'?.035:['wish','full'].includes(kind)?.065:.08);o.type=['board','wish','full'].includes(kind)?'triangle':'sine';o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(kind==='reject'?.025:['board','wish','full'].includes(kind)?.06:.045,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+.14);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.16);o.onended=()=>{o.disconnect();g.disconnect();};});
  }catch{/* Audio unavailable must never block a move. */}
}
function syncControls(specs,action){
  const vp=catalog?.linked?renderer.getViewport():null;
  const signature=JSON.stringify([specs,vp]);if(signature===controlSignature)return;controlSignature=signature;
  const focused=document.activeElement?.dataset?.control;
  controls.replaceChildren(...specs.map(s=>{
    const b=document.createElement('button');b.type='button';b.className='game-control'+(s.piece?' piece-control':'');b.dataset.control=s.id;b.dataset.action=s.action;b.id='control-'+s.id;b.setAttribute('aria-label',s.label);b.textContent=s.label;b.disabled=!!s.disabled;
    const box=vp?{x:(vp.offsetX+s.x*vp.scale)/vp.width,y:(vp.offsetY+s.y*vp.scale)/vp.height,w:s.w*vp.scale/vp.width,h:(s.h??50)*vp.scale/vp.height}:{x:s.x/W,y:s.y/H,w:s.w/W,h:(s.h??50)/H};
    Object.assign(b.style,{left:box.x*100+'%',top:box.y*100+'%',width:box.w*100+'%',height:box.h*100+'%'});
    if(s.backdrop){b.classList.add('modal-backdrop');b.tabIndex=-1;b.setAttribute('aria-hidden','true');}
    if(s.kind==='setting-toggle'){b.setAttribute('role','switch');b.setAttribute('aria-checked',String(!!s.on));}
    b.addEventListener('click',()=>{music.activate();action(s.action);});return b;
  }));
  if(focused)controls.querySelector(`[data-control="${focused}"]`)?.focus({preventScroll:true});
}

const game=createGame({renderer,storage,catalog,platform:{
  reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,sound,setSoundEnabled:music.setEnabled,syncControls,retryArt:()=>artLoader?.retry(),
  announce:text=>announcer.textContent=text,focus:()=>canvas.focus({preventScroll:true}),
  capture:id=>canvas.setPointerCapture(id),release:id=>{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);},
}});
function loadBrand(){
  if(brandIcon)return;
  brandIcon=new Image();
  brandIcon.onload=()=>{renderer.setBrandIcon(brandIcon);game.redraw();};
  brandIcon.onerror=()=>console.warn('游戏图标加载失败，使用默认标记');
  brandIcon.src=new URL('../assets/art/p1/icon.png',import.meta.url).href;
}
artLoader=loadGameArt({createImage:()=>new Image(),resolve:file=>new URL('../assets/art/p1/'+file,import.meta.url).href,
  onAsset:(id,image)=>renderer.setArtAsset(id,image),onState:state=>{renderer.setArtStatus(state);game.redraw();}});
catalog?.ui?.load?.(()=>game.redraw());
function point(e){const b=canvas.getBoundingClientRect();if(catalog?.linked)return renderer.screenToGame({x:e.clientX-b.left,y:e.clientY-b.top});return {x:(e.clientX-b.left)/b.width*W,y:(e.clientY-b.top)/b.height*H};}
canvas.addEventListener('pointerdown',e=>{music.activate();if(e.pointerType==='touch')e.preventDefault();game.pointerDown({id:e.pointerId,point:point(e),touch:e.pointerType==='touch',button:e.button});});
window.addEventListener('pointermove',e=>{if(e.buttons)e.preventDefault();game.pointerMove({id:e.pointerId,point:point(e),buttons:e.buttons});});
window.addEventListener('pointerup',e=>game.pointerUp({id:e.pointerId,point:point(e)}));
window.addEventListener('mouseup',e=>{if(e.button===0)game.mouseUp(point(e));});
window.addEventListener('pointercancel',e=>game.pointerCancel(e.pointerId));
canvas.addEventListener('lostpointercapture',e=>game.lostCapture(e.pointerId));
window.addEventListener('blur',()=>{music.setInterrupted(true);game.setHidden(true);});
window.addEventListener('focus',()=>{music.setInterrupted(false);game.setHidden(document.hidden);});
window.addEventListener('pagehide',()=>{music.setHidden(true);game.setHidden(true);});
window.addEventListener('pageshow',()=>{music.setHidden(document.hidden);game.setHidden(document.hidden);});
document.addEventListener('visibilitychange',()=>{music.setHidden(document.hidden);game.setHidden(document.hidden);});
window.addEventListener('resize',()=>game.resize());
window.addEventListener('keydown',e=>{
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey)music.activate();
  if(e.key.toLowerCase()==='f'&&!e.metaKey&&!e.ctrlKey){e.preventDefault();if(document.fullscreenElement)document.exitFullscreen?.();else document.querySelector('#game').requestFullscreen?.().catch(()=>{});return;}
  if(e.key.startsWith('Arrow')||['r','z'].includes(e.key.toLowerCase())||(e.key==='Enter'&&e.target===canvas))e.preventDefault();
  game.keyDown({key:e.key,metaKey:e.metaKey,ctrlKey:e.ctrlKey,altKey:e.altKey,onCanvas:e.target===canvas});
});
window.advanceTime=game.advanceTime;
window.render_game_to_text=()=>JSON.stringify({...game.getState(),viewport:renderer.getViewport()});
