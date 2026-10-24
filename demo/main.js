import {PRODUCTION_CAMPAIGN} from './production-campaign.js';
import {createGame} from './controller.js';
import {makeRenderer,W,H} from './render.js';
import {loadGameArt} from './art-assets.js';
import {loadJourneyArt} from './journey-art.js';
import {createMusic} from './music.js';
import {SAMPLE_CATALOG} from './sample-levels.js';
import {LINKED_CATALOG} from './linked-level.js';
import {LINKED_CAMPAIGN} from './linked-campaign.js';
import {RELAY_CAMPAIGN} from './relay-campaign.js';
import {TRANSFER_CAMPAIGN} from './transfer-campaign.js';
import {playLinkedSound} from './linked-sound.js';
const sample=new URLSearchParams(location.search).get('sample');
const catalog=sample==='transfer60'?TRANSFER_CAMPAIGN:sample==='relay50'?RELAY_CAMPAIGN:sample==='linked40'?LINKED_CAMPAIGN:sample==='linked'?LINKED_CATALOG:sample==='v2'?SAMPLE_CATALOG:PRODUCTION_CAMPAIGN;
if(sample&&catalog)document.title=sample==='transfer60'?'星际拼客 · 换班空间站 51—60':sample==='relay50'?'星际拼客 · 接力船坞 41—50':sample==='linked40'?'星际拼客 · 转盘港 31—40':catalog.linked?'星际拼客 · 联动船舱':'星际拼客 · 六关心愿试航';

const canvas=document.querySelector('canvas'),controls=document.querySelector('#controls'),announcer=document.querySelector('#announce');
if(catalog?.ui)document.body.classList.add('linked-sample');
const renderer=makeRenderer(canvas,{onBrandNeeded:loadBrand,catalog,...(catalog?.ui?{touchOnly:true,viewport:()=>{const b=canvas.getBoundingClientRect();return {width:b.width,height:b.height,pixelRatio:devicePixelRatio};}}:{})});let controlSignature='',brandIcon=null;
let storage;try{storage=window.localStorage;}catch{storage={getItem(){throw Error('Storage unavailable');},setItem(){throw Error('Storage unavailable');}};}
let audio,artLoader,journeyArtLoader,controlDrag=null,artStatus={};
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
  const vp=catalog?.ui?renderer.getViewport():null;
  const signature=JSON.stringify([specs,vp]);if(signature===controlSignature)return;controlSignature=signature;
  const focused=document.activeElement?.dataset?.control;
  controls.replaceChildren(...specs.map(s=>{
    const b=document.createElement('button');b.type='button';b.className='game-control'+(s.piece?' piece-control':'');b.dataset.control=s.id;b.dataset.action=s.action;b.id='control-'+s.id;b.setAttribute('aria-label',s.label);b.textContent=s.label;b.disabled=!!s.disabled;
    const box=vp?{x:(vp.offsetX+s.x*vp.scale)/vp.width,y:(vp.offsetY+s.y*vp.scale)/vp.height,w:s.w*vp.scale/vp.width,h:(s.h??50)*vp.scale/vp.height}:{x:s.x/W,y:s.y/H,w:s.w/W,h:(s.h??50)/H};
    Object.assign(b.style,{left:box.x*100+'%',top:box.y*100+'%',width:box.w*100+'%',height:box.h*100+'%'});
    if(s.dragThrough){
      if(s.disabled)b.style.pointerEvents='none';
      else b.addEventListener('pointerdown',e=>{
        if(e.button!==0)return;
        e.preventDefault();e.stopPropagation();music.activate();
        if(!e.isPrimary){controlDrag=null;game.pointerCancel();return;}
        const p=point(e),state=game.getState();
        const overCrew=state.pieces.some(q=>!q.locked&&q.cells.some(([x,y])=>p.x>=q.view.x+x*q.view.u&&p.x<=q.view.x+(x+1)*q.view.u&&p.y>=q.view.y+y*q.view.u&&p.y<=q.view.y+(y+1)*q.view.u));
        controlDrag=s.id==='rotate-nearby'&&overCrew?null:{id:e.pointerId,start:p,moved:false,action:s.action};
        if(overCrew)game.pointerDown({id:e.pointerId,point:p,touch:e.pointerType==='touch',button:0});
        // Capture on canvas so drag, resize and cancellation cannot produce a
        // second native button click. Keyboard activation still uses click.
        canvas.setPointerCapture(e.pointerId);
      });
    }
    if(s.backdrop){b.classList.add('modal-backdrop');b.tabIndex=-1;b.setAttribute('aria-hidden','true');}
    if(s.kind==='setting-toggle'){b.setAttribute('role','switch');b.setAttribute('aria-checked',String(!!s.on));}
    b.addEventListener('click',e=>{if(s.dragThrough&&e.detail!==0)return;music.activate();action(s.action);});return b;
  }));
  if(focused)controls.querySelector(`[data-control="${focused}"]`)?.focus({preventScroll:true});
}

const game=createGame({renderer,storage,catalog,platform:{
  reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,previewAllowed:['localhost','127.0.0.1'].includes(location.hostname),sound,setSoundEnabled:music.setEnabled,syncControls,retryArt:()=>{artLoader?.retry();journeyArtLoader?.retry();},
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
const reportArt=state=>{artStatus={...artStatus,...state};renderer.setArtStatus(artStatus);game.redraw();};
artLoader=loadGameArt({createImage:()=>new Image(),resolve:file=>new URL('../assets/art/p1/'+file,import.meta.url).href,
  onAsset:(id,image)=>renderer.setArtAsset(id,image),onState:reportArt});
journeyArtLoader=loadJourneyArt({createImage:()=>new Image(),resolve:file=>new URL('../assets/art/journey-native/'+file,import.meta.url).href,
  onAsset:(id,image)=>renderer.setArtAsset(id,image),onState:reportArt});
catalog?.ui?.load?.(()=>game.redraw());
function point(e){const b=canvas.getBoundingClientRect();if(catalog?.ui)return renderer.screenToGame({x:e.clientX-b.left,y:e.clientY-b.top});return {x:(e.clientX-b.left)/b.width*W,y:(e.clientY-b.top)/b.height*H};}
canvas.addEventListener('pointerdown',e=>{if(controlDrag&&controlDrag.id!==e.pointerId)controlDrag=null;music.activate();if(e.pointerType==='touch')e.preventDefault();game.pointerDown({id:e.pointerId,point:point(e),touch:e.pointerType==='touch',button:e.button});});
window.addEventListener('pointermove',e=>{const p=point(e);if(controlDrag?.id===e.pointerId&&Math.hypot(p.x-controlDrag.start.x,p.y-controlDrag.start.y)>=5)controlDrag.moved=true;if(e.buttons)e.preventDefault();game.pointerMove({id:e.pointerId,point:p,buttons:e.buttons});});
window.addEventListener('pointerup',e=>{const pending=controlDrag?.id===e.pointerId?controlDrag:null,p=point(e);controlDrag=null;game.pointerUp({id:e.pointerId,point:p});if(pending&&!pending.moved&&Math.hypot(p.x-pending.start.x,p.y-pending.start.y)<5)game.action(pending.action);});
window.addEventListener('mouseup',e=>{if(e.button===0)game.mouseUp(point(e));});
window.addEventListener('pointercancel',e=>{controlDrag=null;game.pointerCancel(e.pointerId);});
canvas.addEventListener('lostpointercapture',e=>{if(controlDrag?.id===e.pointerId)controlDrag=null;game.lostCapture(e.pointerId);});
window.addEventListener('blur',()=>{controlDrag=null;music.setInterrupted(true);game.setHidden(true);});
window.addEventListener('focus',()=>{music.setInterrupted(false);game.setHidden(document.hidden);});
window.addEventListener('pagehide',()=>{controlDrag=null;music.setHidden(true);game.setHidden(true);});
window.addEventListener('pageshow',()=>{music.setHidden(document.hidden);game.setHidden(document.hidden);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)controlDrag=null;music.setHidden(document.hidden);game.setHidden(document.hidden);});
window.addEventListener('resize',()=>{controlDrag=null;game.resize();});
window.addEventListener('keydown',e=>{
  if(e.key==='Escape')controlDrag=null;
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey)music.activate();
  if(e.key.toLowerCase()==='f'&&!e.metaKey&&!e.ctrlKey){e.preventDefault();if(document.fullscreenElement)document.exitFullscreen?.();else document.querySelector('#game').requestFullscreen?.().catch(()=>{});return;}
  if(e.key.startsWith('Arrow')||['r','z'].includes(e.key.toLowerCase())||(e.key==='Enter'&&e.target===canvas))e.preventDefault();
  game.keyDown({key:e.key,metaKey:e.metaKey,ctrlKey:e.ctrlKey,altKey:e.altKey,onCanvas:e.target===canvas});
});
window.advanceTime=game.advanceTime;
window.render_game_to_text=()=>JSON.stringify({...game.getState(),viewport:renderer.getViewport()});
