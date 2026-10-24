import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const requireFromTest=createRequire(import.meta.url);
export const SAVE_KEY='packabunchas.rescue.wechat.v1';
export const LEGACY_KEY='packabunchas.wechat-spike.level-1.v1';

function recordingContext(){
  const calls=[];
  const record=name=>(...args)=>calls.push([name,...args]);
  const context={calls};
  for(const name of ['setTransform','clearRect','fillRect','drawImage','beginPath','moveTo','lineTo','quadraticCurveTo','bezierCurveTo','closePath','fill','stroke','arc','save','restore','translate','scale','rotate','rect','clip','setLineDash','strokeText'])context[name]=record(name);
  context.fillText=(value,...args)=>calls.push(['fillText',String(value),...args]);
  context.measureText=value=>({width:String(value).length*8});
  context.createLinearGradient=(...args)=>{calls.push(['createLinearGradient',...args]);return {addColorStop:record('addColorStop')};};
  context.createRadialGradient=context.createLinearGradient;
  return context;
}

export function harness({seed=new Map(),windowInfo,menuButton,deviceInfo,envVersion,storageWriteFails=false}={}){
  const listeners=new Map(),frames=new Map(),timers=new Map(),storage=seed,modals=[],images=[],musicPlayers=[];
  const context=recordingContext(),canvas={width:0,height:0,getContext:type=>type==='2d'?context:null};
  let info=windowInfo??{windowWidth:390,windowHeight:844,pixelRatio:2,safeArea:{left:0,right:390,top:0,bottom:844,width:390,height:844}};
  let clock=0,nextFrame=1,nextTimer=1,audioStarts=0,audioDisconnects=0;
  const wx={
    loadSubpackage({success}){success();},
    createImage(){const image={};images.push(image);return image;},
    getWindowInfo:()=>info,
    getDeviceInfo:()=>deviceInfo,
    getAccountInfoSync:()=>envVersion===undefined?{}:{miniProgram:{envVersion}},
    getMenuButtonBoundingClientRect:()=>menuButton,
    getStorageSync:key=>storage.get(key),
    setStorageSync:(key,value)=>{if(storageWriteFails)throw Error('storage full');storage.set(key,value);},
    showModal:args=>modals.push(args),
    createInnerAudioContext(){
      const p={plays:0,pauses:0,destroyed:false,events:{},play(){this.plays++;this.events.play?.();},pause(){this.pauses++;},destroy(){this.destroyed=true;},onError(fn){this.events.error=fn;},offError(){delete this.events.error;},onPlay(fn){this.events.play=fn;},offPlay(){delete this.events.play;}};
      musicPlayers.push(p);return p;
    },
    createWebAudioContext(){return {state:'running',currentTime:0,destination:{},suspend(){},close(){},resume(){},createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},start(){audioStarts++;},stop(){this.onended?.();},disconnect(){audioDisconnects++;}};},createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){audioDisconnects++;}};}};},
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
  return {wx,canvas,context,storage,modals,images,musicPlayers,frames,timers,requestFrame,cancelFrame,setTimer,clearTimer,now:()=>clock,flushFrame,advanceTimers,event,trigger:(type,payload)=>listeners.get(type)?.(payload),setWindowInfo:next=>{info=next;},get audioStarts(){return audioStarts;},get audioDisconnects(){return audioDisconnects;}};
}

export function createFixture(options={}){
  const h=harness(options),runtime=requireFromTest(path.join(root,'runtime.js'));
  const game=runtime.createWechatGame({wx:h.wx,canvas:h.canvas,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,now:h.now,setTimer:h.setTimer,clearTimer:h.clearTimer});
  h.flushFrame();return {h,game,runtime};
}

export function toScreen(game,{x,y}){const viewport=game.getViewport();return {x:viewport.offsetX+x*viewport.scale,y:viewport.offsetY+y*viewport.scale};}

export function touchPoint(h,game,type,logical,id=1,options={}){
  const screen=toScreen(game,logical),changed=options.changed??[{id,...screen}],touches=options.touches?.map(t=>({...t,...toScreen(game,t)}));
  h.event(type,{changed,touches});
}

export function click(h,game,id,touchId=1){
  const button=game.getState().buttons.find(item=>item.id===id);if(!button)throw Error(`Button ${id} is not visible in mode ${game.getState().mode}`);
  const point={x:button.x+button.w/2,y:button.y+button.h/2};touchPoint(h,game,'TouchStart',point,touchId);touchPoint(h,game,'TouchEnd',point,touchId);h.flushFrame();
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
    click(h,game,game.getState().journey.selectedFriendLevel<level?'friend-next':'friend-prev');game.advanceTime(240);
  }
  if(game.getState().journey.selectedFriendLevel!==level)throw Error('Companion navigation failed');
}
