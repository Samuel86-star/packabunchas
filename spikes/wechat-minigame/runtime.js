const {createGame}=require('./dist/controller.js');
const {makeRenderer}=require('./dist/render.js');
const {PRODUCTION_CAMPAIGN:catalog}=require('./dist/production-campaign.js');
const LEVELS=catalog.levels;
const {playLinkedSound}=require('./dist/linked-sound.js');
const {newAttempt,validLayout,complete}=require('./dist/core.js');
const {freshSave,settle}=require('./dist/storage.js');
const {ART_ASSETS,loadGameArt}=require('./dist/art-assets.js');
const {JOURNEY_ART_ASSETS,loadJourneyArt}=require('./dist/journey-art.js');
const {createMusic}=require('./dist/music.js');

const SAVE_KEY='packabunchas.rescue.wechat.v1';
const LEGACY_KEY='packabunchas.wechat-spike.level-1.v1';
// Import only the known single-level prototype format; never overwrite its source.
function migrateLegacy(raw){
  const data=typeof raw==='string'?JSON.parse(raw):raw,level=LEVELS[0];
  if(data?.schema!==1||data.levelId!==1||data.version!==level.version||!validLayout(level,data.placements)||!level.pieces.every(p=>Number.isInteger(data.rotations?.[p.id])&&data.rotations[p.id]>=0&&data.rotations[p.id]<4&&(!data.placements[p.id]||data.rotations[p.id]===data.placements[p.id].r)))throw Error('Invalid legacy save');
  const save=freshSave(catalog),attempt=newAttempt(level);
  attempt.placements=JSON.parse(JSON.stringify(data.placements));attempt.rotations={...data.rotations};save.current=attempt;
  if(complete(level,attempt.placements))settle(save,level,attempt);
  return JSON.stringify(save);
}
function createWechatGame({wx,canvas,requestFrame,cancelFrame,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}){
  let active=null,hidden=false,audio=null,brandIcon=null,destroyed=false,artLoader=null,journeyArtLoader=null,linkedLoader=null,hullLoader=null,packageState='idle',journeyPackageState='idle';
  let artStatus={};
  const music=createMusic({createAudio:()=>wx.createInnerAudioContext(),src:'assets/audio/star-voyage.mp3',onError:()=>console.warn('背景音乐暂不可用，游戏可继续')});
  function viewport(){
    const info=wx.getWindowInfo(),safe=info.safeArea??{},width=info.windowWidth,height=info.windowHeight;
    let capsule;try{capsule=wx.getMenuButtonBoundingClientRect?.();}catch{/* Use the navigation-row fallback below. */}
    // DevTools iPhone 13 Pro Max returns {} for this API. The safe area only
    // clears the notch; reserve a 44px navigation row when no capsule is given.
    const capsuleBottom=Number(capsule?.bottom),top=Math.max(0,safe.top??0,info.statusBarHeight??0);
    let insetTop=Number.isFinite(capsuleBottom)&&capsuleBottom>0&&capsuleBottom<height?Math.max(top,capsuleBottom+6):top+44;
    const capsuleTop=Number(capsule?.top),capsuleHeight=capsuleBottom-capsuleTop;
    const validCapsule=Number.isFinite(capsuleTop)&&capsuleTop>=0&&capsuleHeight>=24&&capsuleHeight<=48&&capsuleBottom<height;
    let navigation={top:validCapsule?Math.min(top,capsuleTop-4):top,center:validCapsule?(capsuleTop+capsuleBottom)/2:top+22,height:validCapsule?capsuleHeight:32};
    if(!validCapsule){
      let device;try{device=wx.getDeviceInfo?.();}catch{/* Keep the general navigation-row fallback. */}
      // Verified DevTools 2.02 iPhone frame paints its capsule at y=44..76,
      // despite reporting safeTop=47 and an empty capsule rect. Real devices
      // always prefer their returned rect; do not apply this simulator offset.
      if(device?.platform==='devtools'&&device.model==='iPhone 12/13 Pro Max'&&width===428&&height===926&&top===47)navigation={top:38,center:60,height:32};
    }
    // Keep the artwork aligned with the system capsule, but reserve a full
    // 44px touch row even when its visual centre is close to the status bar.
    insetTop=Math.max(insetTop,navigation.top+44);
    const capsuleLeft=Number(capsule?.left),capsuleRight=Number(capsule?.right);
    navigation.right=validCapsule&&Number.isFinite(capsuleLeft)&&capsuleLeft>0&&capsuleRight>capsuleLeft&&capsuleRight<=width?capsuleLeft:width-Math.max(0,width-(safe.right??width))-96;
    if(navigation.right-Math.max(0,safe.left??0)<146){
      navigation={top:insetTop+4,center:insetTop+26,height:32,right:width-Math.max(0,width-(safe.right??width))};
      insetTop=navigation.top+48;
    }
    return {width,height,pixelRatio:info.pixelRatio||1,insetTop,navigation,insetBottom:Math.max(0,height-(safe.bottom??height)),insetLeft:Math.max(0,safe.left??0),insetRight:Math.max(0,width-(safe.right??width))};
  }
  const renderer=makeRenderer(canvas,{catalog,viewport,touchOnly:true,onBrandNeeded:loadBrand});
  const storage={
    getItem(key){
      const raw=wx.getStorageSync(SAVE_KEY);if(raw!==''&&raw!==undefined&&raw!==null)return typeof raw==='string'?raw:JSON.stringify(raw);
      const legacy=wx.getStorageSync(LEGACY_KEY);return legacy!==''&&legacy!==undefined&&legacy!==null?migrateLegacy(legacy):null;},
    setItem(key,value){wx.setStorageSync(SAVE_KEY,value);},
  };
  function sound(kind,detail={}){
    try{
      audio??=wx.createWebAudioContext();if(audio.state==='suspended')audio.resume()?.catch?.(()=>{});
      if(detail.linkedLevel&&playLinkedSound(audio,kind,detail))return;
      const notes={pick:[510],rotate:[610,720],drop:[720,980],reject:[260],win:[523,659,784,1046],hint:[550,740]}[kind]??[500];
      notes.forEach((freq,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.08;o.type='sine';o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(kind==='reject'?.025:.045,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+.14);o.connect(g);g.connect(audio.destination);o.onended=()=>{o.disconnect();g.disconnect();};o.start(t);o.stop(t+.16);});
    }catch{/* Unavailable audio must not interrupt placement or saving. */}
  }
  // Use one clock for both scheduling and callbacks; platform RAF timestamps can
  // have a different epoch from Date.now(). No animation runs while idle.
  let previewAllowed=false;try{previewAllowed=['develop','trial'].includes(wx.getAccountInfoSync?.()?.miniProgram?.envVersion);}catch{/* Release-safe default. */}
  const game=createGame({renderer,storage,catalog,platform:{now,requestFrame:fn=>requestFrame(()=>fn(now())),cancelFrame,setTimer,clearTimer,previewAllowed,sound,setSoundEnabled:music.setEnabled,retryArt:()=>{artLoader?.retry();hullLoader?.retry();journeyArtLoader?.retry();if(packageState==='failed')loadPackage();if(journeyPackageState==='failed')loadJourneyPackage();}}});
  function loadBrand(){
    if(brandIcon||!wx.createImage)return;
    brandIcon=wx.createImage();
    brandIcon.onload=()=>{if(!destroyed){renderer.setBrandIcon(brandIcon);game.redraw();}};
    brandIcon.onerror=()=>console.warn('游戏图标加载失败，使用默认标记');
    brandIcon.src='assets/xingji-pinke-icon.png';
  }
  const reportArt=state=>{if(destroyed)return;artStatus={...artStatus,...state};renderer.setArtStatus(artStatus);game.redraw();};
  artLoader=loadGameArt({assets:ART_ASSETS.filter(a=>a.id!=='hull'),createImage:()=>wx.createImage(),resolve:file=>'assets/art/p1/'+file,
    onAsset:(id,image)=>renderer.setArtAsset(id,image),onState:reportArt});
  function loadPackage(){
    if(destroyed||packageState==='loading'||packageState==='ready')return;
    packageState='loading';reportArt({hull:'loading'});
    const success=()=>{
      if(destroyed)return;
      packageState='ready';
      hullLoader=loadGameArt({assets:ART_ASSETS.filter(a=>a.id==='hull'),createImage:()=>wx.createImage(),resolve:file=>'linked-assets/assets/art/p1/'+file,
        onAsset:(id,image)=>renderer.setArtAsset(id,image),onState:reportArt});
      linkedLoader=catalog.ui.load(()=>{if(!destroyed)game.redraw();},()=>wx.createImage(),file=>'linked-assets/'+file.replace(/^\.\//,''));
    };
    const fail=()=>{if(!destroyed){packageState='failed';reportArt({hull:'failed'});}};
    try{wx.loadSubpackage({name:'linked-assets',success,fail});}catch{fail();}
  }
  function loadJourneyPackage(){
    if(destroyed||journeyPackageState==='loading'||journeyPackageState==='ready')return;
    journeyPackageState='loading';reportArt(Object.fromEntries(JOURNEY_ART_ASSETS.map(asset=>[asset.id,'loading'])));
    const success=()=>{
      if(destroyed)return;
      journeyPackageState='ready';
      journeyArtLoader=loadJourneyArt({createImage:()=>wx.createImage(),resolve:file=>'journey-assets/assets/journey/'+file,
        onAsset:(id,image)=>renderer.setArtAsset(id,image),onState:reportArt});
    };
    const fail=()=>{if(!destroyed){journeyPackageState='failed';reportArt(Object.fromEntries(JOURNEY_ART_ASSETS.map(asset=>[asset.id,'failed'])));}};
    try{wx.loadSubpackage({name:'journey-assets',success,fail});}catch{fail();}
  }
  loadPackage();
  loadJourneyPackage();
  const inside=(b,p)=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+(b.h??50);
  const touchFor=(e,id)=>Array.from(e.changedTouches??[]).find(t=>id===undefined||t.identifier===id);
  const point=t=>renderer.screenToGame({x:t.clientX,y:t.clientY});
  function cancel(){active=null;game.pointerCancel();}
  function start(e){
    if(hidden)return;
    if(e.touches?.length!==1){cancel();return;}
    if(active)return;
    const t=touchFor(e);if(!t)return;music.activate();const p=point(t);
    // Buttons come from the last painted screen, exactly matching visible targets.
    let button=game.getButtons().find(b=>!b.piece&&!(b.disabled&&b.dragThrough)&&inside(b,p));
    const overCrew=button?.dragThrough&&game.getState().pieces.some(q=>!q.locked&&q.cells.some(([x,y])=>p.x>=q.view.x+x*q.view.u&&p.x<=q.view.x+(x+1)*q.view.u&&p.y>=q.view.y+y*q.view.u&&p.y<=q.view.y+(y+1)*q.view.u));
    if(button?.id==='rotate-nearby'&&overCrew)button=null;
    active={id:t.identifier,start:p,button,cancelled:false};
    if(button&&!button.disabled)game.pressControl(button.id);
    // Empty padding around a local key must not clear the selected partner.
    if(!button||overCrew)game.pointerDown({id:t.identifier,point:p,touch:true});
  }
  function move(e){
    if(hidden)return;if(e.touches?.length>1){cancel();return;}
    if(!active)return;const t=touchFor(e,active.id);if(!t)return;const p=point(t);
    if(active.button){if(Math.hypot(p.x-active.start.x,p.y-active.start.y)>(active.button.dragThrough?5:16)){active.cancelled=true;game.pressControl(null);}if(active.button.dragThrough)game.pointerMove({id:t.identifier,point:p});}
    else game.pointerMove({id:t.identifier,point:p});
  }
  function end(e){
    if(hidden||!active)return;const t=touchFor(e,active.id);if(!t)return;
    const current=active,p=point(t);active=null;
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
  function hide(){music.setHidden(true);hidden=true;active=null;game.setHidden(true);try{audio?.suspend()?.catch?.(()=>{});}catch{}}
  function show(){music.setHidden(false);hidden=false;active=null;game.resize();game.setHidden(false);}
  function resize(){active=null;game.resize();}
  const listeners={TouchStart:start,TouchMove:move,TouchEnd:end,TouchCancel:cancel,Hide:hide,Show:show,WindowResize:resize,AudioInterruptionBegin:()=>music.setInterrupted(true),AudioInterruptionEnd:()=>music.setInterrupted(false)};
  for(const [name,fn]of Object.entries(listeners))wx['on'+name]?.(fn);
  return {getState:game.getState,advanceTime:game.advanceTime,getViewport:renderer.getViewport,destroy(){music.destroy();destroyed=true;active=null;artLoader?.destroy();hullLoader?.destroy();journeyArtLoader?.destroy();linkedLoader?.destroy();if(brandIcon){brandIcon.onload=null;brandIcon.onerror=null;}game.destroy();for(const [name,fn]of Object.entries(listeners))wx['off'+name]?.(fn);try{audio?.close()?.catch?.(()=>{});}catch{}}};
}
module.exports={createWechatGame,SAVE_KEY,LEGACY_KEY,migrateLegacy};
