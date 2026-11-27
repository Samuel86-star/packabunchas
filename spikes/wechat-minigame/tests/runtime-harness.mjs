import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {readFileSync} from 'node:fs';

export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const requireFromTest=createRequire(import.meta.url);
export const PACKING_SAVE_KEY='packabunchas.packing.slow.v1';
export const SAVE_KEY='packabunchas.rescue.wechat.v1';
export const LEGACY_KEY='packabunchas.wechat-spike.level-1.v1';
export const BACKUP_KEY='packabunchas.rescue.wechat.unreadable.v1';


function completeImage(image){
  if(!image.src||!image.onload)return;
  const data=readFileSync(path.join(root,image.src));
  if(data.toString('ascii',1,4)==='PNG'){image.width=data.readUInt32BE(16);image.height=data.readUInt32BE(20);}
  else for(let offset=2;offset<data.length;){const marker=data[offset+1],size=data.readUInt16BE(offset+2);if([192,193,194].includes(marker)){image.width=data.readUInt16BE(offset+7);image.height=data.readUInt16BE(offset+5);break;}offset+=size+2;}
  image.onload?.();
}
function recordingContext(){
  const calls=[];
  const record=name=>(...args)=>calls.push([name,...args]);
  const context={calls};
  for(const name of ['setTransform','transform','clearRect','fillRect','strokeRect','drawImage','beginPath','moveTo','lineTo','quadraticCurveTo','bezierCurveTo','closePath','fill','stroke','arc','ellipse','save','restore','translate','scale','rotate','rect','clip','setLineDash','strokeText'])context[name]=record(name);
  context.fillText=(value,...args)=>calls.push(['fillText',String(value),...args]);
  context.measureText=value=>({width:String(value).length*8});
  context.createLinearGradient=(...args)=>{calls.push(['createLinearGradient',...args]);return {addColorStop:record('addColorStop')};};
  context.createRadialGradient=context.createLinearGradient;
  context.createPattern=(image,repetition)=>{calls.push(['createPattern',image,repetition]);return {image,repetition};};
  return context;
}

export function harness({seed=new Map(),windowInfo,menuButton,deviceInfo,envVersion,storageWriteFails=false}={}){
  const listeners=new Map(),frames=new Map(),timers=new Map(),storage=seed,modals=[],images=[],musicPlayers=[];
  const context=recordingContext(),canvas={width:0,height:0,getContext:type=>type==='2d'?context:null};
  let info=windowInfo??{windowWidth:390,windowHeight:844,pixelRatio:2,safeArea:{left:0,right:390,top:0,bottom:844,width:390,height:844}};
  let clock=0,nextFrame=1,nextTimer=1,audioStarts=0,audioDisconnects=0,automaticImages=false;
  const wx={
    loadFont:file=>file.endsWith('/storybook-display.ttf')?'Storybook Display':file.endsWith('/packing-journal.ttf')?'Packing Journal':'Star Journal',
    loadSubpackage({success}){success();},
    createImage(){const image={};let src='';Object.defineProperty(image,'src',{get:()=>src,set:value=>{src=value;if(automaticImages&&src)completeImage(image);}});images.push(image);return image;},
    getWindowInfo:()=>info,
    getDeviceInfo:()=>deviceInfo,
    getAccountInfoSync:()=>envVersion===undefined?{}:{miniProgram:{envVersion}},
    getMenuButtonBoundingClientRect:()=>menuButton,
    getStorageSync:key=>storage.get(key),
    setStorageSync:(key,value)=>{if(typeof storageWriteFails==='function'?storageWriteFails(key,value):storageWriteFails)throw Error('storage full');storage.set(key,value);},
    showModal:args=>modals.push(args),
    createInnerAudioContext(){
      const p={plays:0,pauses:0,paused:true,destroyed:false,events:{},play(){this.plays++;this.paused=false;this.events.play?.();},pause(){this.pauses++;this.paused=true;this.events.pause?.();},destroy(){this.destroyed=true;},onPause(fn){this.events.pause=fn;},offPause(){delete this.events.pause;},onStop(fn){this.events.stop=fn;},offStop(){delete this.events.stop;},onEnded(fn){this.events.ended=fn;},offEnded(){delete this.events.ended;},onError(fn){this.events.error=fn;},offError(){delete this.events.error;},onPlay(fn){this.events.play=fn;},offPlay(){delete this.events.play;}};
      musicPlayers.push(p);return p;
    },
    createWebAudioContext(){return {state:'running',get currentTime(){return clock/1000;},destination:{},suspend(){},close(){},resume(){},
      createBuffer(channels,length,rate){return {duration:length/rate,getChannelData:()=>new Float32Array(length)};},
      createBufferSource(){return {connect(){},start(){audioStarts++;this.onended?.();},stop(){this.onended?.();},disconnect(){audioDisconnects++;}};},
      createGain(){return {gain:{setValueAtTime(){}},connect(){},disconnect(){audioDisconnects++;}};}};},
  };
  for(const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize','AudioInterruptionBegin','AudioInterruptionEnd']){
    wx['on'+name]=fn=>listeners.set(name,fn);
    wx['off'+name]=fn=>{if(listeners.get(name)===fn)listeners.delete(name);};
  }
  const requestFrame=fn=>{const id=nextFrame++;frames.set(id,fn);return id;};
  const cancelFrame=id=>frames.delete(id);
  const setTimer=(fn,delay)=>{const id=nextTimer++;timers.set(id,{fn,at:clock+delay});return id;};
  const clearTimer=id=>timers.delete(id);
  function flushFrame(ms=16){clock+=ms;const pending=[...frames.values()];frames.clear();for(const fn of pending)fn(clock);}
  function advanceTimers(ms){clock+=ms;const ready=[...timers.entries()].filter(([,timer])=>timer.at<=clock);for(const [id,timer]of ready){timers.delete(id);timer.fn();}}
  function event(type,{changed=[],touches}={}){
    const changedTouches=changed.map(({id,x,y})=>({identifier:id,clientX:x,clientY:y}));
    const live=(touches??(type==='TouchEnd'||type==='TouchCancel'?[]:changed)).map(({id,x,y})=>({identifier:id,clientX:x,clientY:y}));
    listeners.get(type)?.({changedTouches,touches:live});
  }
  return {enableAutomaticImages(){automaticImages=true;images.forEach(completeImage);},completeImages:()=>images.forEach(completeImage),wx,canvas,context,storage,modals,images,musicPlayers,frames,timers,requestFrame,cancelFrame,setTimer,clearTimer,now:()=>clock,flushFrame,advanceTimers,event,trigger:(type,payload)=>listeners.get(type)?.(payload),setWindowInfo:next=>{info=next;},get audioStarts(){return audioStarts;},get audioDisconnects(){return audioDisconnects;}};
}

let legacyRuntimeInstance;
// Explicit test-only legacy source contract. The production adapter is evaluated
// unchanged; only its catalog dependency is supplied as the original source
// catalog. No compatibility mode is added to the shipped native runtime.
export function legacyRuntime(){
 if(!legacyRuntimeInstance){
  const module={exports:{}};
  const requireLegacy=file=>file==='./dist/packing-campaign.js'?{PACKING_CAMPAIGN:requireFromTest(path.join(root,'dist/production-campaign.js')).PRODUCTION_CAMPAIGN}:requireFromTest(path.resolve(root,file));
  new Function('module','exports','require',readFileSync(path.join(root,'runtime.js'),'utf8'))(module,module.exports,requireLegacy);
  legacyRuntimeInstance=module.exports;
 }
 return legacyRuntimeInstance;
}
export function createFixture(options={}){
 const h=harness({envVersion:'develop',...options}),runtime=options.legacySourceContract?legacyRuntime():requireFromTest(path.join(root,'runtime.js'));
 const game=runtime.createWechatGame({wx:h.wx,canvas:h.canvas,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,now:h.now,setTimer:h.setTimer,clearTimer:h.clearTimer});
 // Input/layout fixtures model cached decoding; delayed resource tests opt out.
 if(options.loadArt!==false)h.enableAutomaticImages();
 h.flushFrame();return {h,game,runtime};
}
export function createLegacyFixture(options={}){return createFixture({...options,legacySourceContract:true});}

export function toScreen(game,{x,y}){const viewport=game.getViewport();return {x:viewport.offsetX+x*viewport.scale,y:viewport.offsetY+y*viewport.scale};}

export function touchPoint(h,game,type,logical,id=1,options={}){
  const screen=toScreen(game,logical),changed=options.changed??[{id,...screen}],touches=options.touches?.map(t=>({...t,...toScreen(game,t)}));
  h.event(type,{changed,touches});
}

export function click(h,game,id,touchId=1,{settleRoute=true}={}){
  const button=game.getState().buttons.find(item=>item.id===id);if(!button)throw Error(`Button ${id} is not visible in mode ${game.getState().mode}`);
  const point={x:button.x+button.w/2,y:button.y+button.h/2};touchPoint(h,game,'TouchStart',point,touchId);touchPoint(h,game,'TouchEnd',point,touchId);h.flushFrame();
  // Functional tests await the committed route interaction. Animation tests
  // opt out to examine every frame, cancellation and pre-entry save state.
  const focus=game.getState().routeDeparture;
  if(settleRoute&&focus)game.advanceTime(550-focus.elapsed);
}

// Follow actual visible exits; settings no longer duplicate the home shortcut.
export function returnHome(h,game){
 for(let step=0;step<12;step++){
  const state=game.getState();if(state.mode==='home'&&!state.modal)return;
  const ids=state.modal?['modal-resume','modal-chapter','modal-preview-exit','modal-dismiss','modal-close']:['page-home','back','scene-back','return','journey-next','skip-travel','preview-exit','menu'];
  const button=ids.map(id=>state.buttons.find(b=>b.id===id&&!b.disabled)).find(Boolean);
  if(button)click(h,game,button.id);
  else if(['launch','reward','travel','postcard'].includes(state.mode))game.advanceTime(2000);
  else throw Error('No visible home path from '+state.mode+' / '+state.modal);
 }
 throw Error('Home navigation did not finish');
}

export function dragPiece(h,game,pieceId,pose,{cellIndex=0,fraction=.5,jitterX=0,jitterY=0,releaseJitterX=0,releaseJitterY=0,touchId=1,advanceMs=400}={}){
  const state=game.getState(),piece=state.pieces.find(item=>item.id===pieceId),board=state.level.geometry;if(!piece)throw Error(`Missing piece ${pieceId}`);
  const [cx,cy]=piece.cells[Math.min(cellIndex,piece.cells.length-1)],start={x:piece.view.x+(cx+fraction)*piece.view.u,y:piece.view.y+(cy+fraction)*piece.view.u},lift=Math.min(24,board.u*.25),end={x:board.x+(pose.x+cx+fraction+jitterX)*board.u,y:board.y+(pose.y+cy+fraction+jitterY)*board.u+lift};
  touchPoint(h,game,'TouchStart',start,touchId);touchPoint(h,game,'TouchMove',{x:(start.x+end.x)/2+3,y:(start.y+end.y)/2},touchId);touchPoint(h,game,'TouchMove',end,touchId);
  const preview=game.getState().preview;touchPoint(h,game,'TouchEnd',{x:end.x+releaseJitterX,y:end.y+releaseJitterY},touchId);game.advanceTime(advanceMs);return preview;
}

export function saveForLevel(level,{placements={},hintUsed={}}={}){
  const cleared={},independent={};for(let id=1;id<level.id;id++)cleared[id]=independent[id]=true;
  const rotations=Object.fromEntries(level.pieces.map(piece=>[piece.id,placements[piece.id]?.r??piece.initialRotation]));
  return {schema:1,cleared,independent,hintUsed,current:{levelId:level.id,version:level.version,placements,rotations,history:[],moves:0,assisted:false,hint:null},pendingResult:null,sound:false,reducedMotion:true};
}

export function selectFriend(h,game,level){
  const {FRIENDS}=requireFromTest(path.join(root,'dist/levels.js'));
  if(!FRIENDS.some(f=>f.level===level))throw Error('Unknown companion '+level);
  for(let i=0;i<FRIENDS.length&&game.getState().journey.selectedFriendLevel!==level;i++){
    click(h,game,game.getState().journey.selectedFriendLevel<level?'friend-next':'friend-prev');game.advanceTime(game.getState().friendTransition?.duration??0);
  }
  if(game.getState().journey.selectedFriendLevel!==level)throw Error('Companion navigation failed');
}

// Shared renderer-only fixtures use the same current manifests as the native host.
export function loadRendererArt(renderer){
 const manifest=JSON.parse(readFileSync(path.join(root,'../../assets/art/journal-native/manifest.json')));
 for(const asset of manifest.assets)renderer.setArtAsset(asset.id,{width:asset.width,height:asset.height});
 renderer.setArtStatus(Object.fromEntries([...manifest.assets.map(a=>[a.id,'ready']),['journal-font','ready'],['packing-font','ready'],['storybook-font','ready']]));
}
