const {createGame}=require('./dist/controller.js');
const {makeRenderer}=require('./dist/render.js');
const {PACKING_CAMPAIGN:catalog}=require('./dist/packing-campaign.js');
const LEVELS=catalog.levels;
const {newAttempt,validLayout,complete}=require('./dist/core.js');
const {freshSave,settle,SAVE_KEY:CORE_SAVE_KEY}=require('./dist/storage.js');
const {ART_ASSETS,loadGameArt}=require('./dist/art-assets.js');
const {JOURNAL_ART_ASSETS}=require('./dist/journal-art.js');
const {PACKING_HANGAR_ASSETS}=require('./dist/packing-hangar.js');
const {PACKING_ROUTE_ASSETS}=require('./dist/packing-route.js');
const {PACKING_ROUTE_MOTION_ASSETS}=require('./dist/packing-route-spine.js');
const packingSpine=require('./motion-spine.js');
const {setLinkedMaterial}=require('./dist/linked-materials.js');
const {createGameAudio}=require('./dist/audio.js');

const SAVE_KEY='packabunchas.rescue.wechat.v1';
const LEGACY_KEY='packabunchas.wechat-spike.level-1.v1';
const BACKUP_KEY='packabunchas.rescue.wechat.unreadable.v1';
// Import only the known single-level prototype format; never overwrite its source.
function migrateLegacy(raw){
  const data=typeof raw==='string'?JSON.parse(raw):raw,level=LEVELS[0];
  if(data?.schema!==1||data.levelId!==1||data.version!==level.version||!validLayout(level,data.placements)||!level.pieces.every(p=>Number.isInteger(data.rotations?.[p.id])&&data.rotations[p.id]>=0&&data.rotations[p.id]<4&&(!data.placements[p.id]||data.rotations[p.id]===data.placements[p.id].r)))throw Error('Invalid legacy save');
  const save=freshSave(catalog),attempt=newAttempt(level);
  attempt.placements=JSON.parse(JSON.stringify(data.placements));attempt.rotations={...data.rotations};save.current=attempt;
  if(complete(level,attempt.placements))settle(save,level,attempt);
  return JSON.stringify(save);
}
function createWechatStorage(wx){
  // Never replace an unreadable primary record until its exact bytes are safe.
  // A different existing backup belongs to another record and must also survive.
  let unreadable=false,backupPending=false;
  function preserveUnreadable(raw){
    const backup=wx.getStorageSync(BACKUP_KEY);
    if(backup===raw)return;
    if(backup!==''&&backup!==undefined&&backup!==null)throw Error('Unreadable save backup occupied');
    wx.setStorageSync(BACKUP_KEY,raw);
    if(wx.getStorageSync(BACKUP_KEY)!==raw)throw Error('Unreadable save backup not retained');
  }
  function readSave(){
    const raw=wx.getStorageSync(SAVE_KEY);
    if(raw===''||raw===undefined||raw===null)return null;
    const text=typeof raw==='string'?raw:JSON.stringify(raw);
    try{JSON.parse(text);return text;}catch{/* unreadable payload */}
    unreadable=true;
    try{preserveUnreadable(raw);backupPending=false;}catch{backupPending=true;}
    return null;
  }
  return {
    // Packing validates and preserves the exact legacy payload itself. A corrupt
    // nonempty primary record must not look absent or fall back to the prototype.
    getLegacyRaw(){
      const raw=wx.getStorageSync(SAVE_KEY);
      if(raw!==''&&raw!==undefined&&raw!==null)return typeof raw==='string'?raw:JSON.stringify(raw);
      const legacy=wx.getStorageSync(LEGACY_KEY);
      return legacy!==''&&legacy!==undefined&&legacy!==null?migrateLegacy(legacy):null;
    },
    getItem(key){
      if(key!==CORE_SAVE_KEY&&key!==SAVE_KEY){const raw=wx.getStorageSync(key);return raw===''||raw===undefined||raw===null?null:typeof raw==='string'?raw:JSON.stringify(raw);}
      const text=readSave();if(text!==null)return text;
      const legacy=wx.getStorageSync(LEGACY_KEY);return legacy!==''&&legacy!==undefined&&legacy!==null?migrateLegacy(legacy):null;},
    // The player is told that the previous record could not be read.
    warning:()=>unreadable?(backupPending?'原始记录未另存，暂不能保存，请勿关闭。':'上次存档无法读取，已保留原始记录，本趟从第一关重新开始。'):'',
    setItem(key,value){
      if(key!==CORE_SAVE_KEY&&key!==SAVE_KEY){wx.setStorageSync(key,value);return;}
      // Retry protection on every save; failures propagate to persist(), which
      // reports unavailable saving while keeping the in-memory game playable.
      const raw=wx.getStorageSync(SAVE_KEY);
      if(raw!==''&&raw!==undefined&&raw!==null){try{JSON.parse(typeof raw==='string'?raw:JSON.stringify(raw));}catch{preserveUnreadable(raw);backupPending=false;}}
      wx.setStorageSync(SAVE_KEY,value);},
  };
}
function readWechatViewport(wx){
  const info=wx.getWindowInfo(),safe=info.safeArea??{},width=info.windowWidth,height=info.windowHeight;
  let capsule;try{capsule=wx.getMenuButtonBoundingClientRect?.();}catch{/* Use the navigation-row fallback below. */}
  // DevTools iPhone 13 Pro Max returns {} for this API. The safe area only
  // clears the notch; reserve a 44px navigation row when no capsule is given.
  const capsuleBottom=Number(capsule?.bottom),top=Math.max(0,safe.top??0,info.statusBarHeight??0);
  let insetTop=Number.isFinite(capsuleBottom)&&capsuleBottom>0&&capsuleBottom<height?Math.max(top,capsuleBottom+6):top+44;
  const capsuleTop=Number(capsule?.top),capsuleHeight=capsuleBottom-capsuleTop;
  const validCapsule=Number.isFinite(capsuleTop)&&capsuleTop>=0&&capsuleHeight>=24&&capsuleHeight<=48&&capsuleBottom<height;
  let navigation={top,center:validCapsule?(capsuleTop+capsuleBottom)/2:top+22,height:validCapsule?capsuleHeight:32};
  if(!validCapsule){
    let device;try{device=wx.getDeviceInfo?.();}catch{/* Keep the general navigation-row fallback. */}
    // Verified DevTools 2.02 iPhone frame paints its capsule at y=44..76,
    // despite reporting safeTop=47 and an empty capsule rect. Real devices
    // always prefer their returned rect; do not apply this simulator offset.
    if(device?.platform==='devtools'&&device.model==='iPhone 12/13 Pro Max'&&width===428&&height===926&&top===47)navigation={top:38,center:60,height:32};
  }
  // Keep the artwork aligned with the system capsule, but reserve a full
  // 44px touch row even when its visual centre is close to the status bar.
  navigation.top=Math.max(top,navigation.top);
  insetTop=Math.max(insetTop,navigation.top+44);
  const capsuleLeft=Number(capsule?.left),capsuleRight=Number(capsule?.right);
  navigation.hasCapsule=validCapsule&&Number.isFinite(capsuleLeft)&&capsuleLeft>0&&capsuleRight>capsuleLeft&&capsuleRight<=width;
  navigation.right=navigation.hasCapsule?capsuleLeft:width-Math.max(0,width-(safe.right??width))-96;
  if(navigation.right-Math.max(0,safe.left??0)<146){
    navigation={top:insetTop+4,center:insetTop+26,height:32,right:width-Math.max(0,width-(safe.right??width)),hasCapsule:navigation.hasCapsule};
    insetTop=navigation.top+48;
  }
  return {width,height,pixelRatio:info.pixelRatio||1,insetTop,navigation,insetBottom:Math.max(0,height-(safe.bottom??height)),insetLeft:Math.max(0,safe.left??0),insetRight:Math.max(0,width-(safe.right??width))};
}

function createWechatGame({wx,canvas,requestFrame,cancelFrame,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout,audioDiagnostics=false,homeView,storage=createWechatStorage(wx)}){
  let active=null,hidden=false,destroyed=false,artLoader=null;
  let artStatus={};
  let homeMusicReady=false,homeMusicStarted=false,homeMusicTimer=null;
  let retainSilentMusic=false;try{retainSilentMusic=wx.getDeviceInfo?.()?.platform==='ios';}catch{/* Keep normal playback on unknown hosts. */}
  let previewAllowed=false;try{previewAllowed=['develop','trial'].includes(wx.getAccountInfoSync?.()?.miniProgram?.envVersion);}catch{/* Release-safe default. */}
  if(audioDiagnostics&&previewAllowed){
    const unavailable=()=>console.warn('[music] 手机调试面板未开启，可尝试右上角菜单中的开发调试入口');
    try{if(wx.setEnableDebug)wx.setEnableDebug({enableDebug:true,fail:unavailable});else unavailable();}catch{unavailable();}
    console.info('[music]',JSON.stringify({event:'diagnostics-ready',build:'music-home-ready-20261030',retainSilentMusic}));
  }
  const music=createGameAudio({silentHome:homeView?.silent,createAudio:()=>wx.createInnerAudioContext(),createContext:()=>wx.createWebAudioContext(),resolve:file=>'assets/audio/'+file,now,setTimer,clearTimer,retainSilentMusic,onError:()=>console.warn('声音暂不可用，游戏可继续'),...(audioDiagnostics&&previewAllowed?{onDiagnostic:state=>console.info('[music]',JSON.stringify({time:now(),...state}))}:{})});
  function cancelHomeMusic(){if(homeMusicTimer!==null)clearTimer(homeMusicTimer);homeMusicTimer=null;}
  function activateAudio(){homeMusicStarted=true;cancelHomeMusic();music.activate();}
  function queueHomeMusic(){
    if(!homeMusicReady||homeMusicStarted||homeMusicTimer!==null||hidden||destroyed)return;
    // Yield out of the completed home frame; no audio creation during drawing.
    homeMusicTimer=setTimer(()=>{homeMusicTimer=null;if(!hidden&&!destroyed)activateAudio();},0);
  }
  const viewport=()=>readWechatViewport(wx);
  const renderer=makeRenderer(canvas,{createSurface:wx.createCanvas?()=>wx.createCanvas():undefined,catalog,viewport,touchOnly:true,homeView,packingSpine});
  // Use one clock for both scheduling and callbacks; platform RAF timestamps can
  // have a different epoch from Date.now(). Ambient motion shares this RAF clock and stops while hidden.
  const game=createGame({renderer,storage,catalog,platform:{now,dockRoutes:homeView?.dockRoutes,nextDockOrder:homeView?.nextOrder,homeRouteFeedback:homeView?.routeFeedback,requestFrame:fn=>requestFrame(()=>fn(now())),cancelFrame,setTimer,clearTimer,previewAllowed,sound:music.play,setAudioPreferences:music.setPreferences,setAudioScene:music.setScene,onHomePresented:()=>{homeMusicReady=true;queueHomeMusic();},retryArt:()=>{artLoader?.retry();if(artStatus['journal-font']==='failed')loadJournalFont();if(artStatus['packing-font']==='failed')loadPackingFont();if(artStatus['storybook-font']==='failed')loadDisplayFont();}}});
const reportArt=state=>{if(destroyed)return;artStatus={...artStatus,...state};if(renderer.setArtStatus(artStatus)!==false)game.redraw();};
  const packageTimers=new Set(),packages=new Map();
  function requestPackage(name,ready,failed){
    if(destroyed)return;
    let entry=packages.get(name);
    if(entry?.state==='ready'){ready();return;}
    if(entry?.state==='loading'){entry.waiting.push([ready,failed]);return;}
    entry={state:'loading',waiting:[[ready,failed]]};packages.set(name,entry);
    const finish=ok=>{
      if(destroyed||entry.state!=='loading')return;
      clearTimer(entry.timer);packageTimers.delete(entry.timer);entry.state=ok?'ready':'failed';
      const waiting=entry.waiting;entry.waiting=[];for(const callbacks of waiting)callbacks[ok?0:1]();
    };
    entry.timer=setTimer(()=>finish(false),15000);packageTimers.add(entry.timer);
    try{wx.loadSubpackage({name,success:()=>finish(true),fail:()=>finish(false)});}catch{finish(false);}
  }
  function loadJournalFont(){
    if(destroyed)return;reportArt({'journal-font':'loading'});
    requestPackage('journey-assets',()=>{
      try{const family=wx.loadFont('journey-assets/assets/fonts/star-journal.ttf');if(!family)throw Error('Font unavailable');renderer.setJournalFont(family);reportArt({'journal-font':'ready'});}
      catch{reportArt({'journal-font':'failed'});}
    },()=>reportArt({'journal-font':'failed'}));
  }
  function loadPackingFont(){
    if(destroyed)return;reportArt({'packing-font':'loading'});
    requestPackage('journey-assets',()=>{
      try{const family=wx.loadFont('journey-assets/assets/fonts/packing-journal.ttf');if(!family)throw Error('Font unavailable');renderer.setPackingFont(family);reportArt({'packing-font':'ready'});}
      catch{reportArt({'packing-font':'failed'});}
    },()=>reportArt({'packing-font':'failed'}));
  }
  function loadDisplayFont(){
    if(destroyed)return;reportArt({'storybook-font':'loading'});
    requestPackage('journey-assets',()=>{
      try{const family=wx.loadFont('journey-assets/assets/fonts/storybook-display.ttf');if(!family)throw Error('Font unavailable');renderer.setDisplayFont(family);reportArt({'storybook-font':'ready'});}
      catch{reportArt({'storybook-font':'failed'});}
    },()=>reportArt({'storybook-font':'failed'}));
  }
  const journalPackages=new Map(JOURNAL_ART_ASSETS.map(item=>[item.id,item.nativePackage??'journal-assets']));
  for(const item of PACKING_HANGAR_ASSETS)journalPackages.set(item.id,'packing-hangar-assets');
  const packingRoutePackages=new Map([...PACKING_ROUTE_ASSETS.map(item=>[item.id,'packing-route-assets']),
    ...PACKING_ROUTE_MOTION_ASSETS.map(item=>[item.id,'packing-route-motion'])]);
  artLoader=loadGameArt({createImage:()=>wx.createImage(),initialIds:[],
    assets:[...ART_ASSETS,...JOURNAL_ART_ASSETS,...PACKING_HANGAR_ASSETS,...PACKING_ROUTE_ASSETS,...PACKING_ROUTE_MOTION_ASSETS,{id:'boarding-console',file:'boarding-console.png'}],
    prepare:(item,ready,failed)=>{
      if(item.id==='boarding-console')requestPackage('linked-assets',ready,failed);
      else if(packingRoutePackages.has(item.id))requestPackage(packingRoutePackages.get(item.id),ready,failed);
      else if(journalPackages.has(item.id))requestPackage(journalPackages.get(item.id),ready,failed);
      else ready();
    },
    resolve:(file,id)=>id==='boarding-console'?'linked-assets/assets/linked-materials/'+file:packingRoutePackages.has(id)?packingRoutePackages.get(id)+'/assets/'+file:journalPackages.has(id)?journalPackages.get(id)+'/assets/journal/'+file:'assets/art/p1/'+file,
    onAsset:(id,image)=>{renderer.setArtAsset(id,image);if(id==='boarding-console')setLinkedMaterial(id,image);},onState:reportArt,setTimer,clearTimer});
  renderer.setResourceLoader(artLoader);loadJournalFont();loadPackingFont();loadDisplayFont();
  const inside=(b,p)=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+(b.h??50);
  const touchFor=(e,id)=>Array.from(e.changedTouches??[]).find(t=>id===undefined||t.identifier===id);
  const point=t=>renderer.screenToGame({x:t.clientX,y:t.clientY});
  function cancel(){active=null;game.pointerCancel();}
  function start(e){
    if(hidden||homeView?.arrival)return;
    if(e.touches?.length!==1){cancel();return;}
    if(active){
      // Exactly one finger is down and it is not the one this gesture started
      // with: that gesture's finger already lifted without a release we saw.
      // Keep the stale gesture would block every later touch.
      if(e.touches?.some(t=>t.identifier===active.id))return;
      cancel();
    }
    const t=touchFor(e);if(!t)return;activateAudio();const p=point(t);
    // Buttons come from the last painted screen, exactly matching visible targets.
    let button=game.getButtons().find(b=>!b.piece&&!(b.disabled&&b.dragThrough&&!b.action?.startsWith('turn-cabin'))&&inside(b,p));
    const overCrew=button?.dragThrough&&!button.dockDrag&&game.getState().pieces.some(q=>q.visible!==false&&!q.locked&&q.cells.some(([x,y])=>p.x>=q.view.x+x*q.view.u&&p.x<=q.view.x+(x+1)*q.view.u&&p.y>=q.view.y+y*q.view.u&&p.y<=q.view.y+(y+1)*q.view.u));
    if(button?.id==='rotate-nearby'&&overCrew)button=null;
    active={id:t.identifier,start:p,button,cancelled:false};
    if(button?.action?.startsWith('turn-cabin')&&game.controlDown({id:t.identifier,point:p})){active.cabin=true;return;}
    if(button&&!button.disabled)game.pressControl(button.id);
    // Empty padding around a local key must not clear the selected partner.
    if(!button||overCrew||button.routeNode||button.dockDrag)game.pointerDown({id:t.identifier,point:p,touch:true});
  }
  function move(e){
    if(hidden)return;if(e.touches?.length>1){cancel();return;}
    if(!active)return;const t=touchFor(e,active.id);if(!t)return;const p=point(t);
    if(active.cabin){game.controlMove({id:active.id,point:p});return;}
    if(active.button){if(Math.hypot(p.x-active.start.x,p.y-active.start.y)>(active.button.dragThrough?5:16)){active.cancelled=true;game.pressControl(null);}if(active.button.dragThrough)game.pointerMove({id:t.identifier,point:p});}
    else game.pointerMove({id:t.identifier,point:p});
  }
  function end(e){
    if(hidden||!active)return;
    // A foreign release must not end the gesture that is still running.
    const t=touchFor(e,active.id);if(!t)return;
    const current=active,p=point(t);active=null;
    if(current.cabin){game.controlUp({id:current.id,point:p});return;}
    if(current.button){
      if(current.button.dragThrough){
        if(current.cancelled)game.pointerUp({id:t.identifier,point:p});
        else game.pointerCancel(t.identifier);
      }
      game.pressControl(null);
      const b=game.getButtons().find(b=>b.id===current.button.id);
      if(b&&!b.disabled&&!current.cancelled&&b.action===current.button.action&&inside(b,p))game.action(b.action);
    }else game.pointerUp({id:t.identifier,point:p});
  }
  function hide(){cancelHomeMusic();music.setHidden(true);hidden=true;active=null;game.setHidden(true);renderer.releaseResources();}
  function show(){music.setHidden(false);hidden=false;active=null;game.resize();game.setHidden(false);queueHomeMusic();}
  function resize(){active=null;game.resize();}
  const listeners={TouchStart:start,TouchMove:move,TouchEnd:end,TouchCancel:cancel,Hide:hide,Show:show,WindowResize:resize,AudioInterruptionBegin:()=>music.setInterrupted(true),AudioInterruptionEnd:()=>music.setInterrupted(false)};
  for(const [name,fn]of Object.entries(listeners))wx['on'+name]?.(fn);
  return {getState:game.getState,redraw:game.redraw,keyDown(event){if(!hidden&&!homeView?.arrival)game.keyDown(event);},...(previewAllowed?{advanceTime:game.advanceTime}:{}),getViewport:renderer.getViewport,destroy(){cancelHomeMusic();music.destroy();destroyed=true;for(const timer of packageTimers)clearTimer(timer);packageTimers.clear();for(const entry of packages.values())entry.waiting=[];packages.clear();active=null;artLoader?.destroy();game.destroy();for(const [name,fn]of Object.entries(listeners))wx['off'+name]?.(fn);}};
}
module.exports={createWechatGame,readWechatViewport,SAVE_KEY,LEGACY_KEY,BACKUP_KEY,migrateLegacy,createWechatStorage};
