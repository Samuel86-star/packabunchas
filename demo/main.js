import {PACKING_ROUTE_ASSETS} from './packing-route.js';
import {PACKING_ROUTE_MOTION_ASSETS} from './packing-route-spine.js';
import * as packingSpine from './tools/working-dock-hero/vendor/spine-canvas.mjs';
import {PACKING_CAMPAIGN} from './packing-campaign.js';
import {createGame} from './controller.js';
import {makeRenderer,W,H} from './render.js';
import {ART_ASSETS,loadGameArt} from './art-assets.js';
import {JOURNAL_ART_ASSETS} from './journal-art.js';
import {PACKING_HANGAR_ASSETS} from './packing-hangar.js';
import {setLinkedMaterial} from './linked-materials.js';
import {createGameAudio} from './audio.js';
const catalog=PACKING_CAMPAIGN;
// Reuse the preview boundary; URL flags cannot enable mutating release APIs.
const debugAllowed=['localhost','127.0.0.1'].includes(location.hostname);

const canvas=document.querySelector('canvas'),controls=document.querySelector('#controls'),announcer=document.querySelector('#announce');
if(catalog?.ui)document.body.classList.add('production-game');
// Geometry belongs to resize, never to the pointer/animation hot path.
let canvasBounds=canvas.getBoundingClientRect();
const renderer=makeRenderer(canvas,{createSurface:()=>document.createElement('canvas'),catalog,packingSpine,...(catalog?.ui?{touchOnly:true,viewport:()=>({width:canvasBounds.width,height:canvasBounds.height,pixelRatio:devicePixelRatio})}:{})});let controlSignature='',controlContentSignature='';
const controlBoxes=new WeakMap();
let capturedRoute=null,routeControls=false;
let storage;try{storage=window.localStorage;}catch{storage={getItem(){throw Error('Storage unavailable');},setItem(){throw Error('Storage unavailable');}};}
let artLoader,controlDrag=null,artStatus={};
const music=createGameAudio({createAudio:()=>new Audio(),createContext:()=>new (window.AudioContext||window.webkitAudioContext)(),resolve:file=>new URL('../assets/audio/'+file,import.meta.url).href,onError:()=>console.warn('声音暂不可用，游戏可继续')});
music.setHidden(document.hidden);
// Scrolling only changes rectangles: retain DOM nodes and their event handlers.
// Avoid rebuilding/focusing the accessibility controls on every drag frame.
function placeControl(b,s,vp){
 const box=vp?{x:(vp.offsetX+s.x*vp.scale)/vp.width,y:(vp.offsetY+s.y*vp.scale)/vp.height,w:s.w*vp.scale/vp.width,h:(s.h??50)*vp.scale/vp.height}:{x:s.x/W,y:s.y/H,w:s.w/W,h:(s.h??50)/H};
 const previous=controlBoxes.get(b);
 // Move hit targets with the painted islands without laying out the document.
 box.tx=box.x*canvasBounds.width;box.ty=box.y*canvasBounds.height;
 if(!previous){b.style.left='0';b.style.top='0';}
 if(!previous||previous.tx!==box.tx||previous.ty!==box.ty)b.style.transform=`translate(${box.tx}px,${box.ty}px)`;
 for(const key of ['w','h'])if(!previous||previous[key]!==box[key])b.style[key==='w'?'width':'height']=box[key]*100+'%';
 controlBoxes.set(b,box);
}
function syncControls(specs,action){
  // The captured pointer goes directly to Canvas during a pan. Reconcile
  // accessibility nodes once it ends, not as islands cross the clip boundary.
  if(capturedRoute!==null)return;
  routeControls=specs.some(s=>s.id==='route-up'||s.routeNode);
  const vp=catalog?.ui?renderer.getViewport():null;
  const signature=JSON.stringify([specs,vp]);if(signature===controlSignature)return;controlSignature=signature;
  const contentSignature=JSON.stringify(specs.map(({x,y,w,h,...content})=>content));
  if(contentSignature===controlContentSignature){
    specs.forEach((s,i)=>placeControl(controls.children[i],s,vp));return;
  }
  controlContentSignature=contentSignature;
  const focused=document.activeElement?.dataset?.control;
  controls.replaceChildren(...specs.map(s=>{
    const b=document.createElement('button');b.type='button';b.className='game-control'+(s.piece?' piece-control':'');b.dataset.control=s.id;b.dataset.action=s.action;b.id='control-'+s.id;b.setAttribute('aria-label',s.label);b.textContent=s.label;b.disabled=!!s.disabled&&!s.action?.startsWith('turn-cabin:');b.setAttribute('aria-disabled',String(!!s.disabled));
    placeControl(b,s,vp);
    if(s.action?.startsWith('turn-cabin:'))b.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;e.preventDefault();e.stopPropagation();music.activate();
      if(!e.isPrimary){controlDrag=null;game.pointerCancel();return;}
      controlDrag={id:e.pointerId,cabin:true};game.controlDown({id:e.pointerId,point:point(e)});canvas.setPointerCapture(e.pointerId);
    });
    if(s.dragThrough){
      if(s.disabled)b.style.pointerEvents='none';
      else b.addEventListener('pointerdown',e=>{
        if(e.button!==0)return;
        e.preventDefault();e.stopPropagation();music.activate();
        if(!e.isPrimary){controlDrag=null;game.pointerCancel();return;}
        const p=point(e),state=game.getState();
        const overCrew=state.pieces.some(q=>q.visible!==false&&!q.locked&&q.cells.some(([x,y])=>p.x>=q.view.x+x*q.view.u&&p.x<=q.view.x+(x+1)*q.view.u&&p.y>=q.view.y+y*q.view.u&&p.y<=q.view.y+(y+1)*q.view.u));
        controlDrag=s.id==='rotate-nearby'&&overCrew?null:{id:e.pointerId,start:p,moved:false,action:s.action};
        if(overCrew||s.routeNode)game.pointerDown({id:e.pointerId,point:p,touch:e.pointerType==='touch',button:0});
        // Capture on canvas so drag, resize and cancellation cannot produce a
        // second native button click. Keyboard activation still uses click.
        canvas.setPointerCapture(e.pointerId);
      });
    }
    if(s.backdrop){b.classList.add('modal-backdrop');b.tabIndex=-1;b.setAttribute('aria-hidden','true');}
    if(s.kind==='setting-toggle'){b.setAttribute('role','switch');b.setAttribute('aria-checked',String(!!s.on));}
    b.addEventListener('click',e=>{if((s.dragThrough||s.action?.startsWith('turn-cabin:'))&&e.detail!==0)return;if(s.disabled)return;music.activate();action(s.action);});return b;
  }));
  if(focused)controls.querySelector(`[data-control="${focused}"]`)?.focus({preventScroll:true});
}

const game=createGame({renderer,storage,catalog,platform:{
  reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,previewAllowed:debugAllowed,sound:music.play,setAudioPreferences:music.setPreferences,setAudioScene:music.setScene,syncControls,retryArt:()=>{artLoader?.retry();if(artStatus['journal-font']==='failed')loadJournalFont();if(artStatus['packing-font']==='failed')loadPackingFont();if(artStatus['storybook-font']==='failed')loadDisplayFont();},
  announce:text=>announcer.textContent=text,focus:()=>canvas.focus({preventScroll:true}),
  capture:id=>{if(routeControls)capturedRoute=id;canvas.setPointerCapture(id);},release:id=>{if(capturedRoute===id)capturedRoute=null;if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);},
}});
const reportArt=state=>{artStatus={...artStatus,...state};if(renderer.setArtStatus(artStatus)!==false)game.redraw();};
async function loadJournalFont(){
  reportArt({'journal-font':'loading'});
  let timeout;
  try{
    const face=new FontFace('StarJournal',`url(${new URL('../assets/fonts/star-journal.ttf',import.meta.url).href})`);
    await Promise.race([face.load(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Font timeout')),15000);})]);document.fonts.add(face);renderer.setJournalFont(face.family);reportArt({'journal-font':'ready'});
  }catch{reportArt({'journal-font':'failed'});}finally{clearTimeout(timeout);}
}
async function loadPackingFont(){
  reportArt({'packing-font':'loading'});let timeout;
  try{const face=new FontFace('Packing Journal',`url(${new URL('../assets/fonts/packing-journal.ttf',import.meta.url).href})`);
    await Promise.race([face.load(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Font timeout')),15000);})]);document.fonts.add(face);renderer.setPackingFont(face.family);reportArt({'packing-font':'ready'});
  }catch{reportArt({'packing-font':'failed'});}finally{clearTimeout(timeout);}
}
async function loadDisplayFont(){
  reportArt({'storybook-font':'loading'});let timeout;
  try{const face=new FontFace('Storybook Display',`url(${new URL('../assets/fonts/storybook-display.ttf',import.meta.url).href})`);
    await Promise.race([face.load(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Font timeout')),15000);})]);document.fonts.add(face);renderer.setDisplayFont(face.family);reportArt({'storybook-font':'ready'});
  }catch{reportArt({'storybook-font':'failed'});}finally{clearTimeout(timeout);}
}
loadJournalFont();loadPackingFont();loadDisplayFont();
artLoader=loadGameArt({createImage:()=>new Image(),initialIds:[],
  assets:[...ART_ASSETS,...JOURNAL_ART_ASSETS,...PACKING_HANGAR_ASSETS,...PACKING_ROUTE_ASSETS,...PACKING_ROUTE_MOTION_ASSETS,{id:'boarding-console',file:'boarding-console.png'}],
  resolve:(file,id)=>new URL(id.startsWith('packing-route-')?'../'+[...PACKING_ROUTE_ASSETS,...PACKING_ROUTE_MOTION_ASSETS].find(a=>a.id===id).source:id.startsWith('pk-hangar-')?'./assets/packing/hangar/'+file:id==='boarding-console'?'../assets/art/linked-native/linked-materials/'+file:(id.startsWith('journal-')||id.startsWith('pk-'))?'../assets/art/journal-native/'+file:'../assets/art/p1/'+file,import.meta.url).href,
  onAsset:(id,image)=>{renderer.setArtAsset(id,image);if(id==='boarding-console')setLinkedMaterial(id,image);},onState:reportArt});
renderer.setResourceLoader(artLoader);
function point(e){const b=canvasBounds;if(catalog?.ui)return renderer.screenToGame({x:e.clientX-b.left,y:e.clientY-b.top});return {x:(e.clientX-b.left)/b.width*W,y:(e.clientY-b.top)/b.height*H};}
canvas.addEventListener('pointerdown',e=>{if(!e.isPrimary||controlDrag&&controlDrag.id!==e.pointerId){controlDrag=null;game.pointerCancel();return;}music.activate();if(e.pointerType==='touch')e.preventDefault();game.pointerDown({id:e.pointerId,point:point(e),touch:e.pointerType==='touch',button:e.button});});
window.addEventListener('pointermove',e=>{const p=point(e);if(controlDrag?.cabin&&controlDrag.id===e.pointerId){game.controlMove({id:e.pointerId,point:p});return;}if(controlDrag?.id===e.pointerId&&Math.hypot(p.x-controlDrag.start.x,p.y-controlDrag.start.y)>=5)controlDrag.moved=true;if(e.buttons)e.preventDefault();game.pointerMove({id:e.pointerId,point:p,buttons:e.buttons});});
window.addEventListener('pointerup',e=>{const pending=controlDrag?.id===e.pointerId?controlDrag:null,p=point(e);controlDrag=null;if(pending?.cabin){game.controlUp({id:e.pointerId,point:p});return;}game.pointerUp({id:e.pointerId,point:p});if(pending&&!pending.moved&&Math.hypot(p.x-pending.start.x,p.y-pending.start.y)<5)game.action(pending.action);});
window.addEventListener('mouseup',e=>{if(e.button===0)game.mouseUp(point(e));});
window.addEventListener('pointercancel',e=>{controlDrag=null;game.pointerCancel(e.pointerId);});
canvas.addEventListener('lostpointercapture',e=>{if(controlDrag?.id===e.pointerId)controlDrag=null;if(capturedRoute===e.pointerId)capturedRoute=null;game.lostCapture(e.pointerId);});
window.addEventListener('blur',()=>{controlDrag=null;music.setInterrupted(true);game.setHidden(true);});
window.addEventListener('focus',()=>{music.setInterrupted(false);game.setHidden(document.hidden);});
window.addEventListener('pagehide',()=>{controlDrag=null;music.setHidden(true);game.setHidden(true);renderer.releaseResources();});
window.addEventListener('pageshow',()=>{music.setHidden(document.hidden);game.setHidden(document.hidden);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)controlDrag=null;music.setHidden(document.hidden);game.setHidden(document.hidden);});
function resizeCanvas(){canvasBounds=canvas.getBoundingClientRect();controlDrag=null;controlSignature='';game.resize();}
window.addEventListener('resize',resizeCanvas);
document.addEventListener('fullscreenchange',resizeCanvas);
// Also covers container/safe-area changes that do not resize the window.
new ResizeObserver(()=>{
 const next=canvas.getBoundingClientRect(),changed=next.width!==canvasBounds.width||next.height!==canvasBounds.height;
 canvasBounds=next;if(changed){controlDrag=null;controlSignature='';game.resize();}
}).observe(canvas);
window.addEventListener('keydown',e=>{
  if(e.key==='Escape')controlDrag=null;
  if(!e.metaKey&&!e.ctrlKey&&!e.altKey)music.activate();
  if(e.key.toLowerCase()==='f'&&!e.metaKey&&!e.ctrlKey){e.preventDefault();if(document.fullscreenElement)document.exitFullscreen?.();else document.querySelector('#game').requestFullscreen?.().catch(()=>{});return;}
  if(e.key.startsWith('Arrow')||['r','z'].includes(e.key.toLowerCase())||(e.key==='Enter'&&e.target===canvas))e.preventDefault();
  game.keyDown({key:e.key,metaKey:e.metaKey,ctrlKey:e.ctrlKey,altKey:e.altKey,onCanvas:e.target===canvas});
});
if(debugAllowed)window.advanceTime=game.advanceTime;
window.render_game_to_text=()=>JSON.stringify({...game.getState(),viewport:renderer.getViewport()});
