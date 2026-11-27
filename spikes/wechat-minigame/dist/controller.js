// Generated from demo/controller.js by build.mjs. Do not edit.
const cloneData=value=>JSON.parse(JSON.stringify(value));
const {packingTeaching,packingHintLayers,requestPackingStep}=require('./packing-guidance.js');
const {createSettingsPanel}=require('./settings-panel.js');
const {journalSkyActive,journalPageChange,JOURNAL_FADE_MS,ROUTE_DEPARTURE_MS}=require('./journal-atmosphere.js');
const {CAMPAIGN}=require('./levels.js');
const {newAttempt,move,rotate,undo,complete,validPlacement,validCabinState,snapPlacement,findHint,orient,challengeStatus,turnCabin,cabinTurnStatus,cabinsFor,holdCabin,occupied,key}=require('./core.js');
const {loadSave,persist,unlocked,continuationLevel,hintKey,settle}=require('./storage.js');
const {layout,W,H,FRIEND_CARD,LAUNCH_MS,ENTRY_MS,FRAGMENT_REVEAL_MS,FRAGMENT_TRANSFER_MS,CHAPTER_TRANSFER_MS,POSTCARD_REVEAL_MS,STAR_TRAVEL_MS,ROUTE_GUIDE_MS}=require('./render.js');
const {packingBerthVisible,PACKING_ADVANCE_MS,PACKING_CLOSE_MS}=require('./packing-route-spine.js');

// Platform-neutral game session. Both front ends share progression, input promises and scheduling.
function createGame({renderer,storage,platform={},catalog=CAMPAIGN}){
const {levels:LEVELS,chapters:CHAPTERS,friends:FRIENDS,chapterFor,chapterComplete,postcardProgress,journeyComplete}=catalog;
const packingEnabled=!!catalog.packingRuntime;
const getLayout=(l,attempt)=>(renderer.getLayout??layout)(l,attempt,packingEnabled?(save.packing?.pages?.[l.id]??0):undefined);
const now=platform.now??(()=>performance.now());
const requestFrame=platform.requestFrame??requestAnimationFrame,cancelFrame=platform.cancelFrame??cancelAnimationFrame;
const setTimer=platform.setTimer??setTimeout,clearTimer=platform.clearTimer??clearTimeout;
let hidden=false;
let dockRoute=null,dockRouteId=null;
const loaded=(catalog.loadSave??loadSave)(storage,catalog),save=loaded.save;
platform.setAudioPreferences?.(save);
const initialLevel=LEVELS.find(l=>l.id===(save.current?.levelId??unlocked(save,catalog)));
let packingRouteResumeId=save.current?.levelId??null;
let hasStarted=!!save.current||Object.keys(save.cleared).length>0;
let level=initialLevel,a=save.current??newAttempt(level),mode='home';
const usesHangar=()=>catalog.hangarLevel===level.id;
let packingRevision=0,packingGuidance=null,packingProjection=null,cabinPreview=null,controlPress=null,pendingSettlement=null,packingCompletionReady=false,packingBack='chapter',hintRequest=0;
let completionCheckpointSaved=false,recoveringSettlement=false,packingSwitch=null;
// Presentation receipts are session-local. Loading a completion checkpoint must
// restore its stable progress without replaying a previous session's celebration.
let livePackingCompletion=null,pendingPackingRouteReceipt=null,packingRouteMotion=null;
const packingRouteReceipts=new Set();
let resonance=null;
let cabinMotion=null;
let modal=null,selected=null,drag=null,pointer=null,preview=null,keyboardPose=null,pressedControl=null;
let chapterId=chapterFor(initialLevel.id).id,postcardId=1,arrivalLevel=16,sceneBack='result',albumBack='home',albumPage=0,selectedFriendLevel=4;
let returning=null,landing=null,friendsBackChapter=null,routeScroll=null;
let ambientTime=0,pageTransition=null,lastRenderedMode=null;
let homeEnteredAt=0,routeEnteredAt=0,lastRouteChapter=null,routeDeparture=null,routeHandoff=false;
let time=0,launchTime=0,returnMode='chapter',offeredHint=null,notice=null,saveWarning=loaded.warning,buttons=[];
const pops={};const systemReduced=!!platform.reducedMotion;
const PAINT_INTERVAL=1000/60;
let frameId=0,wakeId=0,dirty=false,previous=now(),nextPaint=-Infinity,savePending=false,saveTimer=null,inFrame=false;
const HOME_ARRIVAL_MS=960;
let resultReveal=null;
let homeArrival=null,homeArrivalSeen=!!renderer.staticHome,homePresented=false;
let levelArrival=null,completionReward=null,chapterTransition=null,friendTransition=null,previewSession=null,previewRouteBack=null;
let playPresented=false;
let challengeClock=now(),wasResourceBlocked=resourcesBlocked();
function resourcesBlocked(){return !!renderer.getResourceState&&renderer.getResourceState().phase!=='ready';}
if(!save.current&&!LEVELS.every(l=>save.cleared[l.id]))save.current=a;
if(!save.pendingResult&&complete(level,a.placements)){
  if(packingEnabled){completionCheckpointSaved=!!save.packing.pendingCompletion;recoveringSettlement=true;preparePackingSettlement();}
  else{settle(save,level,a);store();}
}
if(save.pendingResult&&!(packingEnabled&&save.pendingResult.completionId))finishDeparture();

function sound(kind,detail){const id=detail?.id??selected,pose=id&&a.placements[id],pan=pose?((pose.x+.5)/level.width-.5)*.8:0;if(save.sound)platform.sound?.(kind,{pan,...detail,linkedLevel:catalog.feel?.enabled(level,save)?(level.feedbackStage??level.id):0});}
function store(){
  if(modal==='packing-switch')return false;
  // Automatic transitions and first/last challenge frames share this boundary.
  // No synchronous storage (including serialization) may run inside RAF.
  if(inFrame){storeSoon();return false;}
  if(saveTimer!==null)clearTimer(saveTimer);saveTimer=null;
  savePending=false;
  if(loaded.blocked){saveWarning='本次进度暂未保存，原存档未覆盖';return false;}
  const persistTarget=(target,completionOwner)=>loaded.persist?loaded.persist(target,{completionOwner}):persist(storage,target,catalog);
  const settlement=recoveringSettlement?null:pendingSettlement;
  if(settlement&&!completionCheckpointSaved){
    if(!persistTarget(save)){saveWarning='本次打开期间暂留';return false;}
    completionCheckpointSaved=true;
  }
  const target=settlement?packingSettlementSave(settlement):save;
  const ok=persistTarget(target,completionCheckpointSaved?pendingSettlement:null);
  saveWarning=ok?'':settlement?'满载盘面已保存 · 成果待登记':'保存暂不可用，请勿关闭页面';
  if(ok&&settlement){
    confirmPackingRouteReceipt(target);
    Object.assign(save,target);pendingSettlement=null;completionCheckpointSaved=false;recoveringSettlement=false;
    packingCompletionReady=true;save.packing.awaitingCompletion=save.current.levelId;
    if(mode==='play'&&modal!=='packing-save-exit')startPackingLaunch();
    draw();
  }
  return ok;
}
// Mark changes during update; only a completed draw queues the storage task.
// A timer yields out of RAF, but synchronous host storage can still delay a later
// frame. Lifecycle saves remain immediate because background timers may not run.
function storeSoon(){if(!previewSession)savePending=true;}
function queueSave(){
  if(!savePending||saveTimer!==null||hidden||resourcesBlocked())return;
  saveTimer=setTimer(()=>{
    saveTimer=null;
    if(!savePending||hidden||resourcesBlocked())return;
    const warning=saveWarning;store();
    if(warning!==saveWarning)draw();
  },0);
}
function say(text,error=false){notice={text,error,until:time+3000};platform.announce?.(text);}
function clockRunning(){return !resourcesBlocked()&&!hidden&&mode==='play'&&playPresented&&!pageTransition&&levelArrival===null&&!modal&&a.challenge?.kind==='time'&&a.challenge.started&&!challengeStatus(level,a)?.failed;}
function checkChallenge(){
  if(mode==='play'&&challengeStatus(level,a)?.failed){
    cancelDrag();landing=null;selected=null;notice=null;modal='challenge-failed';storeSoon();draw();return true;
  }return false;
}
function chargeChallenge(ms){
  if(!clockRunning())return;
  const before=a.challenge.elapsedMs;
  a.challenge.elapsedMs=Math.min(level.challenge.limit*1000,before+Math.max(0,ms));
  if(Math.ceil((level.challenge.limit*1000-before)/1000)!==Math.ceil((level.challenge.limit*1000-a.challenge.elapsedMs)/1000)){dirty=true;if(!previewSession)storeSoon();}
  checkChallenge();
}
function syncChallenge(){const current=now(),blocked=resourcesBlocked();if(!wasResourceBlocked&&!blocked)chargeChallenge(current-challengeClock);challengeClock=current;wasResourceBlocked=blocked;}
function beginChallenge(){
  if(a.challenge?.kind==='time'&&!a.challenge.started){a.challenge.started=true;challengeClock=now();storeSoon();}
}
function cancelDrag(){
  if(pointer?.kind==='dock-route')dockRoute?.cancel();
  const id=pointer?.id;
  controlPress=null;cabinPreview=null;pointer=null;drag=null;preview=null;keyboardPose=null;returning=null;pressedControl=null;
  if(id!==undefined)platform.release?.(id);
}
function previewBackState(){return {mode,chapterId,postcardId,arrivalLevel,sceneBack,albumBack,albumPage,level,a,modal,selected,offeredHint,notice,resonance,cabinMotion,resultReveal,homeArrival,levelArrival,completionReward,chapterTransition,friendTransition,launchTime,returnMode,friendsBackChapter};}
function restoreBackState(back){
  cancelDrag();landing=null;
  ({mode,chapterId,postcardId,arrivalLevel,sceneBack,albumBack,albumPage,level,a,modal,selected,offeredHint,notice,resonance,cabinMotion,resultReveal,homeArrival,levelArrival,completionReward,chapterTransition,friendTransition,launchTime,returnMode,friendsBackChapter}=back);
  playPresented=false;challengeClock=now();
}
function beginPreview(id){
  if(!platform.previewAllowed)return;
  const target=LEVELS.find(level=>level.id===id);if(!target)return;
  if(!previewSession)previewSession={back:previewBackState(),hintUsed:false};
  cancelDrag();landing=null;level=target;a=newAttempt(target);chapterId=chapterFor(id).id;previewSession.levelId=id;previewSession.hintUsed=false;
  mode='play';modal=null;selected=null;offeredHint=null;notice=null;resonance=null;cabinMotion=null;if(packingEnabled)resetPacking(true);
  resultReveal=null;homeArrival=null;levelArrival=null;completionReward=null;chapterTransition=null;friendTransition=null;launchTime=0;playPresented=false;challengeClock=now();draw();
}
function restorePreview(){
  if(!previewSession)return false;
  const back=previewSession.back;previewSession=null;restoreBackState(back);return true;
}
function beginPreviewRoute(){
  if(!platform.previewAllowed)return false;
  if(previewSession)restorePreview();
  if(mode==='preview-route')return true;
  previewRouteBack=previewBackState();cancelDrag();mode='preview-route';modal=null;notice=null;chapterTransition=null;completionReward=null;return true;
}
function exitPreviewRoute(){
  if(mode!=='preview-route'||!previewRouteBack)return false;
  const back=previewRouteBack;previewRouteBack=null;restoreBackState(back);return true;
}
function enter(id,{restart=false,animate=false,elapsed=0,persisted=false}={}){
  if(!LEVELS.some(l=>l.id===id)||id>unlocked(save,catalog))return;
  cancelPackingRouteMotion();
  if(packingEnabled&&(pendingSettlement||packingCompletionReady)){
    if(mode==='chapter'&&completionCheckpointSaved&&id!==save.current.levelId){
      cancelDrag();
      if(saveTimer!==null)clearTimer(saveTimer);saveTimer=null;savePending=false;
      packingSwitch={from:save.current.levelId,target:id,failed:false};
      modal='packing-switch';draw();return;
    }
    packingBack=mode==='home'?'home':mode==='chapter'?'chapter':packingBack;
    cancelDrag();level=LEVELS.find(l=>l.id===save.current.levelId);a=save.current;mode='play';modal=null;
    if(packingCompletionReady)startPackingLaunch();
    else if(recoveringSettlement){recoveringSettlement=false;storeSoon();}
    else store();
    draw();return;
  }
  if(packingEnabled&&mode!=='play'&&mode!=='launch')packingBack=mode==='home'?'home':'chapter';
  cancelDrag();landing=null;level=LEVELS.find(l=>l.id===id);chapterId=chapterFor(id).id;a=!restart&&save.current?.levelId===id&&!complete(level,save.current.placements)?save.current:newAttempt(level);
  if(platform.nextDockOrder&&!save.cleared[id])save.packing.dockVisit=platform.nextDockOrder();
  hasStarted=true;packingRouteResumeId=id;save.current=a;save.pendingResult=null;mode='play';modal=null;selected=null;offeredHint=null;notice=null;
  resonance=null;cabinMotion=null;if(packingEnabled){a.assisted ||= !!save.hintUsed[hintKey(level)];if(restart)save.packing.pages[level.id]=0;resetPacking();}
  playPresented=false;challengeClock=now();
  levelArrival=animate&&!save.reducedMotion&&!systemReduced&&elapsed<ENTRY_MS?elapsed:null;completionReward=null;chapterTransition=null;checkChallenge();if(!persisted)store();draw();
}
function replacePackingAttempt(confirm){
  const {target,failed}=packingSwitch;
  let checkpoint;
  if(confirm||failed){
    try{checkpoint=loaded.readCheckpoint();}
    catch{if(confirm){packingSwitch.failed=true;draw();return;}}
  }
  const registered=checkpoint?.pendingResult?.completionId===pendingSettlement;
  // A successful write may have lost its readback. Respect the accepted switch
  // even if the next input was cancel or a retry.
  const replaced=failed&&checkpoint?.current?.levelId===target&&!checkpoint.packing.pendingCompletion&&
    !checkpoint.pendingResult&&checkpoint.packing.writeRevision>(save.packing.writeRevision??0);
  let next=registered||replaced?checkpoint:null;
  if(!next&&confirm){
    next={...save,current:newAttempt(LEVELS.find(l=>l.id===target)),pendingResult:null,
      packing:{...save.packing,pages:{...save.packing.pages,[target]:0}}};
    delete next.packing.pendingCompletion;delete next.packing.awaitingCompletion;
    if(!loaded.persist(next,{completionOwner:pendingSettlement})){
      packingSwitch.failed=true;draw();return;
    }
  }
  packingSwitch=null;modal=null;
  if(!next){draw();return;}
  if(registered)confirmPackingRouteReceipt(next);
  Object.assign(save,next);
  pendingSettlement=null;packingCompletionReady=false;completionCheckpointSaved=false;recoveringSettlement=false;saveWarning='';
  if(registered){finishDeparture();return;}
  enter(target,{persisted:true});
}
function startRouteDeparture(id){
 const button=buttons.find(b=>b.id==='level-'+id&&!b.disabled),g=routeBounds();
 if(mode!=='chapter'||modal||pendingSettlement||packingCompletionReady||id!==continuationLevel(save,catalog)||save.reducedMotion||systemReduced||!ambientReady()||!button||!g)return false;
 const u=1/(renderer.getViewport?.().scale??1),focus={x:button.x+button.w/2,y:button.y+(button.h??50)/2};
 const clamp=n=>Math.max(-24*u,Math.min(24*u,n));
 cancelDrag();pageTransition=null;
 routeDeparture={id,elapsed:0,focus,drift:{x:clamp((195-focus.x)*.16),y:clamp(((g.top+g.bottom)/2-focus.y)*.16)}};
 sound('ui');draw();return true;
}
function celebratingPostcard(){return mode==='postcard'&&sceneBack==='chapter'&&save.pendingResult?.stage==='postcard'&&save.pendingResult.first&&save.pendingResult.levelId===CHAPTERS.find(c=>c.id===postcardId)?.end;}
function revealPostcard(ch,{animate=false,elapsed=0}={}){
  chapterId=ch.id;postcardId=ch.id;sceneBack='chapter';mode='postcard';completionReward=null;
  chapterTransition=animate&&!save.reducedMotion&&!systemReduced&&elapsed<POSTCARD_REVEAL_MS?{kind:'postcard',elapsed,duration:POSTCARD_REVEAL_MS}:null;
  if(save.pendingResult.stage!=='postcard'){save.pendingResult.stage='postcard';store();}draw();
}
function arriveChapter({animate=false,elapsed=0}={}){
  const next=CHAPTERS.find(c=>c.id===chapterFor(save.pendingResult.levelId).id+1);
  chapterId=next?.id??chapterId;mode='chapter';modal=null;completionReward=null;
  save.pendingResult.stage='route';store();
  chapterTransition=animate&&!save.reducedMotion&&!systemReduced&&elapsed<ROUTE_GUIDE_MS?{kind:'route',elapsed,duration:ROUTE_GUIDE_MS,targetLevel:next?.start}:null;draw();
}
function readFriend(id){if(save.unreadFriends[id]){delete save.unreadFriends[id];store();}}
function browseFriend(id,start=0){
  if(mode!=='friends'||modal)return;
  const target=FRIENDS.find(f=>f.level===id),from=FRIENDS.find(f=>f.level===selectedFriendLevel);
  if(!target||target===from)return;
  sound('page');
  const direction=FRIENDS.indexOf(target)>FRIENDS.indexOf(from)?1:-1;
  cancelDrag();selectedFriendLevel=target.level;chapterId=target.chapterId;readFriend(target.level);
  friendTransition=from&&!save.reducedMotion&&!systemReduced?{fromLevel:from.level,direction,start,elapsed:0,duration:220}:null;
  platform.announce?.(`${target.name}，${save.cleared[target.level]?'已相遇':'尚未相遇'}，第 ${target.level} 关`);draw();
}
function finishDeparture({animate=false,showReward=false,elapsed=0}={}){
  if(previewSession){
    cancelDrag();landing=null;notice=null;resultReveal=null;modal=null;levelArrival=null;launchTime=0;completionReward=null;mode='preview-complete';draw();return;
  }
  const result=save.pendingResult;
  if(!result){
    // No pending result means no departure to show. Leaving the launch or
    // reward scene would strand the player on an animation with no exit.
    mode='chapter';modal=null;notice=null;resultReveal=null;completionReward=null;draw();return;
  }
  if(['travel','route'].includes(result.stage)){arriveChapter();return;}
  const id=result.levelId,ch=chapterFor(id),friend=FRIENDS.find(f=>f.level===id),fragments=postcardProgress(save,ch.id);
  const chapterEnd=ch.postcardAvailable&&id===ch.end&&result.first&&chapterComplete(save,ch);
  const fragment=!!fragments?.collected.includes(id),transfer=showReward&&result.first&&fragment&&!save.reducedMotion&&!systemReduced;
  const duration=transfer?(chapterEnd?CHAPTER_TRANSFER_MS:FRAGMENT_TRANSFER_MS):2200,reward=showReward&&result.first&&(friend||fragment)&&elapsed<duration?{levelId:id,friendLevel:chapterEnd?null:friend?.level??null,fragment,count:fragments?.count??0,total:fragments?.total??0,elapsed,duration,...(transfer?{kind:'fragment-transfer',chapterEnd}:{})}:null;
  cancelDrag();landing=null;notice=null;resultReveal=null;modal=null;levelArrival=null;launchTime=0;
  if(transfer&&elapsed<(chapterEnd?duration:FRAGMENT_REVEAL_MS)){mode='reward';completionReward=reward;draw();return;}
  if(chapterEnd){
    revealPostcard(ch,{animate:transfer,elapsed:Math.max(0,elapsed-duration)});return;
  }else{
    chapterId=ch.id;mode='chapter';
    const nextId=continuationLevel(save,catalog);
    if(nextId===null)save.current=null;
    else{
      level=LEVELS.find(l=>l.id===nextId);
      a=save.current?.levelId===nextId&&!complete(level,save.current.placements)?save.current:newAttempt(level);
      save.current=a;
    }
    save.pendingResult=null;store();
    // Keep the full departure, then use the ordinary entry duration to reveal
    // the finished route. No extra confirmation screen or saved reward flag.
    if(animate&&journeyComplete(save)&&!save.reducedMotion&&!systemReduced&&elapsed<ENTRY_MS)
      chapterTransition={kind:'journey-complete',elapsed,duration:ENTRY_MS};
  }
  completionReward=reward;draw();
}
function continueGame(){
  if(packingEnabled&&save.pendingResult?.completionId&&!packingCompletionReady){
    finishDeparture();return;
  }
  const target=continuationLevel(save,catalog);
  if(target===null){
    if(mode==='chapter'){enter(CHAPTERS.find(c=>c.id===chapterId).start);return;}
    chapterId=chapterFor(LEVELS[LEVELS.length-1].id).id;action('chapter');return;
  }
  enter(target);
}
function afterChange(kind='drop',id=selected,detail={}){
  if(packingEnabled)invalidatePacking();
  if(kind==='undo'&&catalog.hint&&level.cabin){selected=null;id=null;for(const key of Object.keys(pops))delete pops[key];}
  if(catalog.hint&&level.cabin)a.hint=null;
  preview=null;keyboardPose=null;notice=null;if(resonance?.kind==='cabin')resonance=null;if(id)pops[id]=time;
  const full=complete(level,a.placements),enhanced=catalog.feel?.enabled(level,save)&&save.feedback!==false;
  landing=kind==='drop'&&a.placements[id]?{id,pose:{...a.placements[id]},at:time,boarded:!a.history[a.history.length-1]?.placements[id]}:null;
  if(landing&&enhanced&&!full){const milestone=catalog.feel?.land?.(level,a,id);if(milestone)landing.milestone=milestone;}
  if(!full||!enhanced)sound(landing?.milestone?'crew-seat':enhanced&&landing?.boarded?'board':kind==='undo'?'rotate':kind,{count:Object.keys(a.placements).length,...detail,...(landing?.milestone?{milestone:landing.milestone}:{})});
  if(landing)platform.announce?.(landing.milestone?.text??`${landing.boarded?'登船成功':'位置已调整'}，已登船 ${Object.keys(a.placements).length} / ${level.pieces.length}`);
  if(complete(level,a.placements)){
    if(previewSession){cancelDrag();selected=null;mode='launch';launchTime=0;sound(enhanced?'full':'win');platform.announce?.('所有伙伴已登船，试玩起飞！');}
    else{
      // A settlement that fails leaves no pending result. Entering the launch
      // scene without one bricks the run: the departure scene has no way back.
      if(packingEnabled){stagePackingSettlement();draw();return;}
      const settled=settle(save,level,a);
      if(!settled){say('这一船需要重新安排，请再试一次',true);checkChallenge();}
      else{store();cancelDrag();selected=null;mode='launch';launchTime=0;sound(enhanced?'full':'win');platform.announce?.('所有伙伴已登船，救援完成！');}
    }
  }else if(previewSession)checkChallenge();else{save.current=a;checkChallenge();store();}
  draw();
}
function invalidatePacking(){packingRevision++;hintRequest++;packingGuidance=null;packingProjection=null;cabinPreview=null;controlPress=null;a.hint=null;}
function resetPacking(previewing=false){
  invalidatePacking();pendingSettlement=null;
  const teaching=packingTeaching(level),seen=save.packing?.teachingSeen?.[level.id];
  if(teaching.auto&&!seen)packingGuidance={...teaching,expanded:true,revision:packingRevision};
  if(previewing)return;
}
function startPackingLaunch(){packingCompletionReady=false;delete save.packing.awaitingCompletion;cancelDrag();selected=null;mode='launch';launchTime=0;sound('win');platform.announce?.('所有伙伴已登船，进度已保存');}
function packingSettlementSave(identity){
  const attempt=save.current,puzzle=LEVELS.find(l=>l.id===attempt.levelId);
  const candidate={...save,cleared:{...save.cleared},independent:{...save.independent},unreadFriends:{...save.unreadFriends},packing:cloneData(save.packing)};
  delete candidate.packing.awaitingCompletion;
  delete candidate.packing.pendingCompletion;
  const result=settle(candidate,puzzle,attempt);
  result.completionId=identity;
  if(!attempt.assisted)candidate.packing.slowIndependent[puzzle.id]=true;
  return candidate;
}
function preparePackingSettlement(){
  if(!complete(level,a.placements)||!validCabinState(level,a))return false;
  const identity=save.packing.pendingCompletion??(save.packing.writeRevision??0)+1;
  save.current=a;save.packing.pendingCompletion=identity;save.packing.awaitingCompletion=level.id;
  pendingSettlement=identity;selected=null;cancelDrag();return true;
}
function stagePackingSettlement(){
  if(!pendingSettlement&&!preparePackingSettlement())return false;
  if(!recoveringSettlement)livePackingCompletion=pendingSettlement;
  store();return !pendingSettlement;
}
function cancelPackingRouteMotion(){
  livePackingCompletion=null;pendingPackingRouteReceipt=null;packingRouteMotion=null;
}
function confirmPackingRouteReceipt(target){
  const result=target.pendingResult;
  if(!result?.first||result.completionId!==livePackingCompletion||save.cleared[result.levelId]||packingRouteReceipts.has(result.completionId))return;
  packingRouteReceipts.add(result.completionId);livePackingCompletion=null;
  if(hidden||modal||save.reducedMotion||systemReduced)return;
  const chapter=chapterFor(result.levelId),members=catalog.chapterLevels(chapter),modules=members.filter(l=>target.cleared[l.id]===true).length;
  const next=LEVELS[LEVELS.findIndex(l=>l.id===result.levelId)+1];
  pendingPackingRouteReceipt={receiptId:result.completionId,levelId:result.levelId,
    nextLevelId:next&&!target.cleared[next.id]&&next.id<=unlocked(target,catalog)?next.id:null,
    chapterId:chapter.id,sectionCompleted:modules===members.length,modules,total:members.length};
}
function packingRouteReady(){return packingEnabled&&mode==='chapter'&&!hidden&&!modal&&!previewSession&&!save.reducedMotion&&!systemReduced&&!resourcesBlocked();}
function presentPackingRouteMotion(){
  if(!packingEnabled)return;
  if(hidden||modal||save.reducedMotion||systemReduced){cancelPackingRouteMotion();return;}
  if(packingRouteMotion&&(mode!=='chapter'||resourcesBlocked()))packingRouteMotion=null;
  if(pendingPackingRouteReceipt&&!['play','launch','reward','postcard','travel','chapter'].includes(mode))cancelPackingRouteMotion();
  if(!packingRouteReady())return;
  // Claim the receipt only when the complete destination frame can be drawn.
  // This first frame has exact elapsed=0, even after a long resource wait.
  if(pendingPackingRouteReceipt){packingRouteMotion={receipt:pendingPackingRouteReceipt,elapsed:0,berthElapsed:null,berthIndex:null};pendingPackingRouteReceipt=null;}
  else packingRouteMotion??={receipt:null,elapsed:0};
  if(packingRouteMotion.receipt&&packingRouteMotion.berthElapsed===null){
    const g=routeBounds(),tile=g?.tiles?.find(item=>item.sectionId===packingRouteMotion.receipt.chapterId&&packingBerthVisible(g,item));
    // All routes keep their existing focus. An off-screen berth starts at F0
    // the first time the player scrolls it clear of the fixed navigation.
    if(!g?.tiles||tile){packingRouteMotion.berthElapsed=0;packingRouteMotion.berthIndex=tile?.index??null;}
  }
}
function packingRules(){
  if(packingProjection?.revision===packingRevision&&packingProjection.level===level)return packingProjection;
  const statuses=cabinsFor(level).map((_,i)=>cabinTurnStatus(level,a,i)),rotations={};
  for(const piece of level.pieces){
    const pose=a.placements[piece.id],next=pose?{...pose,r:(pose.r+1)%4}:null;
    const allowed=!piece.locked&&!piece.heavy&&(!next||validPlacement(level,a.placements,piece.id,next));
    const busy=new Set(level.pieces.filter(p=>p.id!==piece.id&&a.placements[p.id]).flatMap(p=>occupied(p,a.placements[p.id]).map(key))),board=new Set(level.board.map(key));
    const conflictCells=next?occupied(piece,next).filter(c=>!board.has(key(c))||busy.has(key(c))):[];
    rotations[piece.id]={allowed,reason:piece.locked?'fixed':piece.heavy?'heavy':allowed?null:'occupied',pose:!allowed&&!piece.heavy&&!piece.locked?next:null,conflictCells,text:piece.heavy?'重型伙伴不能单独旋转':piece.locked?'固定伙伴随船舱转动':'这里转不开，移开阻挡或回袋再转'};
  }
  return packingProjection={revision:packingRevision,level,statuses,rotations};
}
function crossedEdges(cabin,cells){
  const inside=(x,y)=>x>=cabin.x&&x<cabin.x+cabin.size&&y>=cabin.y&&y<cabin.y+cabin.size;
  const occupiedKeys=new Set(cells.map(key)),edges=[];
  for(const [x,y] of cells){
    if(!inside(x,y))continue;
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
      const next=[x+dx,y+dy];
      if(inside(...next)||!occupiedKeys.has(key(next)))continue;
      edges.push(dx?{axis:'x',value:x+Math.max(0,dx),from:y,to:y+1}:{axis:'y',value:y+Math.max(0,dy),from:x,to:x+1});
    }
  }
  return edges;
}
function dropFeedback({id,pose,valid}){
  const cells=occupied(level.pieces.find(piece=>piece.id===id),pose);
  if(!valid){
    const floor=new Set(level.board.map(key));
    const outside=cells.filter(([x,y])=>x<0||x>=level.width||y<0||y>=level.height);
    const missing=cells.filter(cell=>!floor.has(key(cell)));
    const busy=new Set(level.pieces.filter(p=>p.id!==id&&a.placements[p.id]).flatMap(p=>occupied(p,a.placements[p.id]).map(key)));
    return outside.length?{text:'超出船舱边界',conflictCells:outside}:
      missing.length?{text:'这里没有舱格',conflictCells:missing}:
      {text:'这里已有伙伴',conflictCells:cells.filter(cell=>busy.has(key(cell)))};
  }
  if(level.pieces.every(piece=>piece.id===id||a.placements[piece.id]))return {text:'松手后全员就位'};
  const cabins=cabinsFor(level);
  const active=new Set(packingRules().statuses.flatMap(status=>status.groups.map(group=>group.index)));
  const affected=[...active].map(index=>({index,edges:crossedEdges(cabins[index],cells)})).filter(entry=>entry.edges.length);
  if(!affected.length)return null;
  const turn=level.gears&&a.heldCabin===null&&cabins.length>1?'两舱联动':
    affected.length>1?'两侧舱转':cabins.length===1?'本舱转动':affected[0].index===0?'左舱转动':'右舱转动';
  return {text:`可登船 · 会挡住${turn}`,boundaries:affected.flatMap(entry=>entry.edges)};
}
function turnRejection(status){
  const cabins=cabinsFor(level);
  const boundaries=status.groups.flatMap(({index})=>status.blocked.flatMap(id=>
    crossedEdges(cabins[index],occupied(level.pieces.find(p=>p.id===id),a.placements[id]))));
  return {text:status.blocked.length?'伙伴跨着转区边界 · 船舱未转':status.allowed?'这里转不开':'这侧已锁定，请先解锁',boundaries,blocked:status.blocked};
}
function packingState(){
  const restartLevel=modal==='restart-confirm'&&isDockPackingMap()?LEVELS.find(l=>l.id===packingMapLevelId()):null;
  return {hangar:usesHangar(),page:save.packing?.pages?.[level.id]??0,revision:packingRevision,context:{kind:'source-journey',sourceId:'packing:'+String(level.id).padStart(2,'0'),sourceNo:level.id,globalNo:null,title:'P'+String(level.id).padStart(2,'0')+' · 船舱拼装',returnMode:packingBack,rulesVersion:catalog.rulesVersion},guidance:packingGuidance,rotationActions:packingRules().rotations,cabinPreview,notice:notice?.page?notice.text:null,savingCompletion:!!pendingSettlement,completion:pendingSettlement?{checkpointSaved:completionCheckpointSaved,failed:!!saveWarning}:null,switch:packingSwitch,restartLevel};
}
function packingDirection(layers=packingHintLayers(level,a)){
  if(!usesHangar())return layers[1];
  return a.placements.C?{...layers[1],text:'给其余伙伴留出\n相连的空位。'}:
    {...layers[1],text:'给方形伙伴留出\n完整的 2×2 空位',target:{type:'partner',id:'C'}};
}
function cancelPackingHint(){
  if(usesHangar()&&packingGuidance?.kind==='hint'){hintRequest++;packingGuidance=null;return;}
  if(packingGuidance?.loading){hintRequest++;packingGuidance={...packingDirection(),expanded:true,revision:packingRevision};}
}
function packingAction(command){
  if(modal==='packing-switch'){
    if(command==='close'||command==='packing-switch-confirm')replacePackingAttempt(command==='packing-switch-confirm');
    return true;
  }
  if(command==='packing-switch-confirm')return true;
  if(isDockPackingMap()&&modal==='restart-confirm'&&command!=='retry-art'){
    if(command==='close'||command==='packing-restart-cancel'){modal='menu';draw();}
    else if(command==='restart'&&!resourcesBlocked())enter(packingMapLevelId(),{restart:true});
    return true;
  }
  if(!['play','launch'].includes(mode))return command==='packing-inspect'||command==='packing-inspect-close';
  if(modal==='packing-save-exit'){
    if(command==='close'||command==='packing-save-stay'){
      modal=null;if(packingCompletionReady)startPackingLaunch();draw();
    }else if(command==='packing-save-leave'||command==='packing-save-retry'&&store()){
      modal=null;
      if(packingCompletionReady){packingCompletionReady=false;delete save.packing.awaitingCompletion;finishDeparture();}
      else{mode=packingBack;draw();}
    }else if(command==='packing-save-retry')draw();
    return true;
  }
  // Inspection is a read-only view of the same attempt, including for commands
  // dispatched outside the visible buttons. Closing never runs navigation/save.
  if(modal==='packing-inspect'){
    if(command==='packing-inspect-close'||command==='close'){modal=null;platform.focus?.();draw();}
    return true;
  }
  if(command==='retry-save'){if(saveWarning||pendingSettlement)store();draw();return true;}
  if(resourcesBlocked())return false;
  // Only the visible modal's actions are admitted, including keyboard/programmatic input.
  const permitted={'restart-confirm':['restart','packing-restart-cancel','close']};
  if(modal&&permitted[modal]&&!permitted[modal].includes(command))return true;
  if(pendingSettlement){
    if(command==='chapter'||command==='home'){cancelDrag();modal='packing-save-exit';draw();}
    return true;
  }
  if(command==='packing-inspect'){
    if(!usesHangar()&&mode==='play'&&!modal&&!cabinMotion){cancelPackingHint();cancelDrag();modal='packing-inspect';draw();}
    return true;
  }
  if(command==='packing-inspect-close')return true;
  if(command==='menu'){cancelPackingHint();cancelDrag();modal='menu';draw();return true;}
  if(command==='packing-restart-cancel'||command==='close'&&modal==='restart-confirm'){modal='menu';draw();return true;}
  if(command==='rules'){cancelPackingHint();cancelDrag();notice=null;modal=null;packingGuidance={...packingTeaching(level),mode:'review',expanded:true,revision:packingRevision};draw();return true;}
  if(command==='chapter'&&mode==='play'&&!previewSession){cancelDrag();invalidatePacking();mode=packingBack;modal=null;store();draw();return true;}
  if(command.startsWith('packing-page-')){
    if(mode!=='play'||modal||pointer||drag||controlPress||cabinMotion)return true;
    const max=Math.max(0,Math.ceil(level.pieces.filter(p=>!p.locked).length/3)-1),page=Math.max(0,Math.min(max,(save.packing.pages[level.id]??0)+(command.endsWith('next')?1:-1)));
    save.packing.pages[level.id]=page;
    if(selected&&!a.placements[selected]&&Math.floor(level.pieces.filter(p=>!p.locked).findIndex(p=>p.id===selected)/3)!==page)selected=null;
    if(!previewSession)store();draw();return true;
  }
  if(command==='teaching-collapse'){if(packingGuidance?.kind==='tutorial'){packingGuidance.expanded=false;if(!previewSession){save.packing.teachingSeen[level.id]=true;store();}}draw();return true;}
  if(command==='hint-collapse'){
    cancelPackingHint();
    if(usesHangar())packingGuidance=null;
    else if(packingGuidance)packingGuidance.expanded=false;
    draw();return true;
  }
  if(command==='hint'||command==='hint-next'){
    if(mode!=='play'||modal||pointer||controlPress)return true;
    cabinMotion=null;notice=null;
    const layers=packingHintLayers(level,a),direction=packingDirection(layers);
    if(command==='hint'){
      if(packingGuidance?.kind==='hint'&&packingGuidance.revision===packingRevision)packingGuidance.expanded=true;
      else packingGuidance={...(usesHangar()?direction:layers[0]),expanded:true,revision:packingRevision};
    }else if(packingGuidance?.layer==='observe')packingGuidance={...direction,expanded:true,revision:packingRevision};
    else if(packingGuidance?.layer==='relation'&&!packingGuidance.loading){
      const revision=packingRevision,id=level.id,token=++hintRequest;packingGuidance={...packingGuidance,loading:true,text:usesHangar()?'正在寻找具体建议…':'正在寻找合法一步'};
      const current=()=>token===hintRequest&&revision===packingRevision&&id===level.id&&mode==='play'&&!modal&&!hidden;
      requestPackingStep(level,a,{isCurrent:current}).then(result=>{
        if(!current())return;
        if(result.status==='ready'){
          packingGuidance={kind:'hint',layer:result.target?.type==='lock'?'lock':'placement',target:result.target,text:result.text,expanded:true,revision};
          a.assisted=true;if(previewSession)previewSession.hintUsed=true;else{save.hintUsed[hintKey(level)]=true;store();}
        }else{packingGuidance={...direction,expanded:true,revision};say(result.status==='timeout'?'这次计算超时，可稍后再试':'暂未找到合法一步，可撤销后再试',true);}
        draw();
      }).catch(()=>{if(current()){packingGuidance={...direction,expanded:true,revision};say('提示暂不可用，请稍后再试',true);draw();}});
    }
    draw();return true;
  }
  return false;
}
const contains=(b,p)=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+(b.h??50);
function controlDown({id,point}){
  if(!packingEnabled||mode!=='play'||modal||resourcesBlocked()||cabinMotion||pendingSettlement||pointer)return false;
  const b=buttons.find(b=>b.action?.startsWith('turn-cabin:')&&contains(b,point));if(!b)return false;
  cancelDrag();notice=null;
  const index=Number(b.action.split(':')[1]),status=packingRules().statuses[index];if(!status)return false;
  controlPress={id,button:{...b},cancelled:false,revision:packingRevision};
  const projected={...a,placements:cloneData(a.placements),rotations:{...a.rotations},cabinTurns:[...a.cabinTurns],history:[]};
  const allowed=status.allowed&&turnCabin(level,projected,index);
  cabinPreview={index,allowed,placements:allowed?projected.placements:null,blocked:status.blocked,rejection:allowed?null:turnRejection(status)};
  draw();return true;
}
function controlMove({id,point}){if(controlPress?.id!==id)return false;if(!contains(controlPress.button,point)){controlPress.cancelled=true;cabinPreview=null;draw();}return true;}
function controlUp({id,point}){
  if(controlPress?.id!==id)return false;
  const press=controlPress,allowed=cabinPreview?.allowed,rejection=cabinPreview?.rejection;
  controlPress=null;cabinPreview=null;
  if(!press.cancelled&&contains(press.button,point)&&press.revision===packingRevision){if(allowed)action(press.button.action);else if(rejection){say(rejection.text,true);notice.rejection=rejection;draw();}}else draw();
  return true;
}
function setSelected(id){if(level.pieces.find(p=>p.id===id)?.locked)return;selected=id;keyboardPose=null;preview=null;sound('pick');platform.focus?.();draw();}
// The dock opens this chapter as the packing station. The journal shell also
// uses chapter screens for its general route browser, with browsing settings.
function isDockPackingMap(){return mode==='chapter'&&packingEnabled&&renderer.staticHome;}
function packingMapLevelId(){return continuationLevel(save,catalog)??CHAPTERS.find(ch=>ch.id===chapterId).start;}
function settingsContext(){
  if(mode==='dock-route')return dockRoute.settingsMenu();
  if(mode==='play'||isDockPackingMap())return {
    mode:'play',resumeLabel:packingEnabled?'返回游戏':'继续游戏',
    restartLabel:cabinMotion||pendingSettlement||packingCompletionReady||save.pendingResult?.completionId?null:'重玩本关',
  };
  return {mode:mode==='home'?'lobby':'browse'};
}
function togglePreference(id){
  if(id==='reducedMotion')save.reducedMotion=systemReduced||!save.reducedMotion;
  else{save[id]=!save[id];platform.setAudioPreferences?.(save);}
  store();
  if(id==='sound'&&save.sound)sound('drop');
}
function leaveSettings(id){
  modal=null;
  if(isDockPackingMap()&&(id==='resume'||id==='rules')){
    continueGame();
    if(id==='rules'&&mode==='play'&&!modal)action('rules');
    return;
  }
  if(id==='rules'||id==='restart'){
    if(mode==='dock-route'){dockRoute.action('settings-'+id);sound('ui');}
    else{action(id==='rules'?'rules':'restart-confirm');return;}
  }else{checkChallenge();platform.focus?.();sound('ui');}
  draw();
}
function activeSettingsPanel(){
  if(modal!=='menu')return null;
  const context=settingsContext();
  if(!context)return null;
  const view=renderer.getViewport?.()??{};
  return createSettingsPanel((view.width??W)-(view.insetLeft??0)-(view.insetRight??0),{
    ...context,availableHeight:(view.height??H)-Math.max(view.insetTop??0,view.navigation?.bottom??0)-(view.insetBottom??0)-16,
    preferences:{read:()=>({music:save.music,sound:save.sound,reducedMotion:save.reducedMotion||systemReduced}),
      toggle(id){togglePreference(id);draw();}},onAction:leaveSettings,
  });
}
function action(command){
  if(packingEnabled&&(command==='menu'||mode==='chapter'&&(command==='chapter'||command.startsWith('chapter:'))))cancelPackingRouteMotion();
  if(modal==='menu'&&command!=='retry-art'){
    if(resourcesBlocked()&&!(renderer.canDrawSettingsPending?.()&&['close','resume','backdrop'].includes(command)))return;
    if(command==='close'&&isDockPackingMap()){leaveSettings('close');return;}
    const key=command==='close'?'back':command==='motion'?'reducedMotion':command==='restart-confirm'?'restart':command;
    activeSettingsPanel()?.activate(key);
    return;
  }
  if(packingEnabled&&packingAction(command))return;
  if(routeDeparture)return; // The 550ms focus is one committed interaction, not a queue.
  if(command==='retry-art'){platform.retryArt?.();draw();return;}
  if(resourcesBlocked())return;
  if(mode==='home'&&!modal&&command.startsWith('dock-route:')){
    const id=command.slice('dock-route:'.length),route=platform.dockRoutes?.[id];
    if(route){
      cancelDrag();notice=null;mode='dock-route';dockRouteId=id;dockRoute=route;
      dockRoute.open(draw);draw();return;
    }
  }
  if(mode==='dock-route'&&!modal){
    cancelDrag();
    if(command==='menu'){
      if(settingsContext()){dockRoute.onOpenSettings?.();modal='menu';sound('ui');}
    }else if(dockRoute.action(command)==='home'){mode='home';dockRoute=null;dockRouteId=null;}
    draw();return;
  }
  if(mode==='home'&&!modal&&platform.homeRouteFeedback){
    const message=platform.homeRouteFeedback(command);
    if(message){say(message);draw();return;}
  }
  if(['route-up','route-down'].includes(command)&&['chapter','preview-route'].includes(mode)&&!modal){const g=routeBounds();if(g)scrollRoute(g.offset+(command==='route-up'?-1:1)*(g.bottom-g.top)*.65);return;}
  syncChallenge();
  if(command==='preview-route'){if(beginPreviewRoute())draw();return;}
  if(command.startsWith('preview-chapter:')){
    const id=Number(command.slice(16)),chapter=CHAPTERS.find(ch=>ch.id===id);if(!chapter||!beginPreviewRoute())return;
    chapterId=id;mode='preview-route';modal=null;draw();return;
  }
  if(command.startsWith('preview-level:')){beginPreview(Number(command.slice(14)));return;}
  if(command==='preview-exit'){if(restorePreview()||exitPreviewRoute())draw();return;}
  if(previewSession&&command.startsWith('level:')){beginPreview(Number(command.slice(6)));return;}
  if((previewSession||mode==='preview-route')&&command.startsWith('chapter:')){
    const id=Number(command.slice(8));if(previewSession)restorePreview();if(mode==='preview-route')exitPreviewRoute();const chapter=CHAPTERS.find(ch=>ch.id===id);
    if(chapter){chapterId=id;mode='chapter';modal=null;}draw();return;
  }
  if((previewSession||mode==='preview-route')&&['home','chapter','album'].includes(command)){
    if(previewSession)restorePreview();if(mode==='preview-route')exitPreviewRoute();modal=null;notice=null;
    if(command==='album'){albumBack=['home','chapter','result','play','postcard'].includes(mode)?mode:'home';albumPage=0;mode='album';}
    else mode=command;
    draw();return;
  }
  if(mode==='preview-route'&&command.startsWith('level:'))exitPreviewRoute();
  if(previewSession&&!['menu','close','sound','music','motion','rules','restart-confirm','restart','retry-art','rotate','undo','hint','use-hint','show-hint','turn-cabin','result'].includes(command)&&!command.startsWith('select:')&&!command.startsWith('hold:')&&!command.startsWith('turn-cabin:'))return;
  // A turn is already committed. Help may show its final layout immediately;
  // undo may restore the previous one, without queuing a late latch or input.
  const interruptTurn=cabinMotion&&mode==='play'&&!modal&&catalog.hint&&['hint','undo'].includes(command);
  if(cabinMotion&&!interruptTurn&&!['menu','close','sound','music','motion','rules','home','chapter','retry-art'].includes(command))return;
  if(interruptTurn){cabinMotion=null;resonance=null;}
  if(['home','chapter'].includes(command))cabinMotion=null;
  if(a.challenge?.kind==='time'&&!previewSession)store();
  if(mode==='play'&&challengeStatus(level,a)?.failed&&!['restart','home','chapter','menu','close','sound','music','motion','rules','restart-confirm','retry-art'].includes(command))return;
  // Navigating away settles the saved completion; settings can pause the brief
  // reveal without consuming its time or losing the next puzzle destination.
  if(['menu','close','rules','home','chapter','continue','restart-confirm','restart'].includes(command))sound('ui');
  if(['album','friends','album-prev','album-next','album-back'].includes(command)||command.startsWith('postcard:')||command.startsWith('chapter:'))sound('page');
  const settingsAction=['menu','close','sound','music','motion','retry-art'].includes(command);
  if(mode==='travel'&&!settingsAction&&command!=='skip-travel'){if(['home','chapter'].includes(command))arriveChapter();else return;}
  if(mode==='reward'&&!settingsAction&&command!=='reveal-postcard')finishDeparture();
  if(!settingsAction)chapterTransition=null;
  levelArrival=null;
  if(mode!=='reward'&&!(completionReward?.kind==='fragment-transfer'&&['menu','close','sound','music','motion','retry-art'].includes(command)))completionReward=null;
  // Any intentional home action takes priority over its decorative entrance.
  if(mode==='home'){homeArrival=null;homeArrivalSeen=true;}
  if(mode==='result')resultReveal=null;
  pressedControl=null;
  friendTransition=null;
  returning=null;
  if(pointer)cancelDrag();
  if(command.startsWith('select:')){if(mode==='play'&&!modal)setSelected(command.slice(7));return;}
  if(command.startsWith('level:')){const id=Number(command.slice(6));if(!startRouteDeparture(id))enter(id);return;}
  if(command.startsWith('chapter:')){
    const c=CHAPTERS.find(c=>c.id===Number(command.slice(8)));
    if(c){chapterId=c.id;mode='chapter';modal=null;draw();}return;
  }
  if(command.startsWith('friend:')){browseFriend(Number(command.slice(7)));return;}
  if(command.startsWith('postcard:')){
    const c=CHAPTERS.find(c=>c.id===Number(command.slice(9)));
    if(c?.postcardAvailable){postcardId=c.id;sceneBack=mode;mode='postcard';modal=null;draw();}return;
  }
  if(command.startsWith('arrival:')){
    const f=FRIENDS.find(f=>f.level===Number(command.slice(8)));
    if(f&&save.cleared[f.level]){arrivalLevel=f.level;sceneBack=mode;mode='arrival';modal=null;draw();}return;
  }
  const cabinIndex=Number(command.split(':')[1]??0);
  if(command.startsWith('turn-cabin:'))command='turn-cabin';
  if(command.startsWith('hold:')&&mode==='play'&&!modal){if(holdCabin(level,a,cabinIndex)){const impact=catalog.feel?.hold(level,a);afterChange(impact&&save.feedback!==false?'cabin-hold':'rotate',null,impact);if(impact)resonance={kind:'cabin',at:time,impact,cells:[]};say(a.heldCabin===null?'齿轮重新咬合，两舱反向联动':'已固定一舱，另一舱可以独立转动');draw();}return;}
  switch(command){
    case 'continue':continueGame();break;
    case 'home':cancelDrag();mode='home';modal=null;notice=null;break;
    case 'chapter':
      if(packingEnabled&&save.pendingResult?.completionId&&!packingCompletionReady){finishDeparture();return;}
      if(mode==='friends'&&friendsBackChapter!==null)chapterId=friendsBackChapter;
      cancelDrag();modal=null;mode='chapter';notice=null;
      if(pendingSettlement||packingCompletionReady)break;
      if((save.current&&complete(LEVELS.find(l=>l.id===save.current.levelId),save.current.placements))||(!save.current&&save.pendingResult&&journeyComplete(save))){save.current=null;save.pendingResult=null;store();}
      break;
    case 'menu':modal='menu';break;
    case 'close':modal=null;checkChallenge();platform.focus?.();break;
    case 'rules':modal='rules';break;
    case 'sound':case 'music':case 'motion':togglePreference(command==='motion'?'reducedMotion':command);break;
    case 'restart-confirm':modal='restart-confirm';break;
    case 'restart':if(previewSession)beginPreview(level.id);else if(!isDockPackingMap())enter(level.id,{restart:true});break;
    case 'turn-cabin':{
      if(mode!=='play'||modal||!level.cabin)break;
      const status=cabinTurnStatus(level,a,cabinIndex);
      if(!status.allowed){
        const rejection=packingEnabled?turnRejection(status):null;
        say(rejection?.text??(status.blocked.length?'描边伙伴跨在舱边，移开后再转':'这侧已锁定，请先解锁'),true);
        notice.blocked=status.blocked;notice.rejection=rejection;sound('reject');break;
      }
      cancelDrag();
      const before=cloneData(a.placements),busy=new Set(level.pieces.flatMap(p=>before[p.id]?occupied(p,before[p.id]).map(key):[]));
      if(!turnCabin(level,a,cabinIndex))break;
      if(!previewSession)catalog.learn?.(level,a,save,status);
      const impact=catalog.feel?.turn(level,status);
      selected=null;afterChange('cabin',null,impact);
      const occupiedNow=new Set(level.pieces.flatMap(p=>a.placements[p.id]?occupied(p,a.placements[p.id]).map(key):[]));
      resonance={kind:'cabin',at:time,impact,cells:level.board.filter(c=>busy.has(key(c))&&!occupiedNow.has(key(c)))};
      if(!save.reducedMotion&&!systemReduced)cabinMotion={before,carried:status.carried,groups:status.groups,impact,elapsed:0,duration:560};
      say(`${status.carried.length} 位伙伴一起换位了，看看新的空缺`);break;
    }
    case 'rotate':
      if(mode!=='play'||modal||!selected)break;
      if(level.pieces.find(p=>p.id===selected)?.heavy){say('重型伙伴不能原地转，先放进金框，再转舱调头');sound('reject');break;}
      if(rotate(level,a,selected)){afterChange('rotate');}else{say('这里转不开，先拖回待命区再旋转',true);sound('reject');}break;
    case 'undo':if(mode==='play'&&!modal&&undo(a,level)){afterChange('undo');if(!modal)say('已撤回一步，可以重新安排');}break;
    case 'hint':
      if(mode!=='play'||modal)break;
      if(catalog.hint&&level.cabin){
        const hint=catalog.hint(level,a);
        if(hint.status!=='ready'){say('暂未找到下一步，请稍后再试',true);break;}
        landing=null;resonance=null;for(const key of Object.keys(pops))delete pops[key];
        a.hint=hint;a.assisted=true;if(previewSession)previewSession.hintUsed=true;else{save.hintUsed[hintKey(level)]=true;store();}selected=hint.id??null;sound('hint');say(hint.text);break;
      }
      if(level.cabin){say(level.instruction);break;}
      if((previewSession?previewSession.hintUsed:save.hintUsed[hintKey(level)])){modal='hint-used';break;}
      offeredHint=findHint(level,a.placements);
      if(offeredHint.status==='ready')modal='hint';else say('暂时没找到合适的提示，可以撤销或稍后再试',true);
      break;
    case 'use-hint':
      if(modal!=='hint'||(previewSession?previewSession.hintUsed:save.hintUsed[hintKey(level)])||offeredHint?.status!=='ready')break;
      a.hint=cloneData(offeredHint);a.assisted=true;if(previewSession)previewSession.hintUsed=true;else{save.hintUsed[hintKey(level)]=true;store();}selected=offeredHint.id;modal=null;sound('hint');say(offeredHint.type==='remove'?'虚线伙伴需要先回到待命区':'把高亮伙伴拖到虚线附近，会自动对齐');break;
    case 'show-hint':modal=null;if(a.hint)selected=a.hint.id;notice=null;break;
    case 'result':if(mode==='launch')finishDeparture({animate:true,showReward:true});break;
    case 'next':finishDeparture();break;
    case 'reveal-postcard':revealPostcard(chapterFor(save.pendingResult.levelId),{animate:true});break;
    case 'skip-travel':arriveChapter({animate:true});break;
    case 'scene-back':mode=sceneBack;if(mode==='result'&&save.pendingResult){delete save.pendingResult.stage;store();}break;
    case 'journey-next':{
      if(mode==='postcard'&&!celebratingPostcard()){mode=sceneBack;modal=null;break;}
      const id=mode==='postcard'?CHAPTERS.find(c=>c.id===postcardId).end:arrivalLevel;
      if(mode==='postcard'&&save.current?.levelId>id&&!complete(LEVELS.find(l=>l.id===save.current.levelId),save.current.placements))continueGame();
      else if(mode==='postcard'&&id<LEVELS[LEVELS.length-1].id){
        save.pendingResult.stage='travel';store();mode='travel';modal=null;
        chapterTransition={kind:'travel',elapsed:0,duration:STAR_TRAVEL_MS};
        if(save.reducedMotion||systemReduced)arriveChapter();
      }else if(id<LEVELS[LEVELS.length-1].id)enter(id+1,{animate:true});else{
        chapterId=chapterFor(id).id;save.current=null;save.pendingResult=null;store();mode='chapter';modal=null;
      }break;
    }
    case 'album':albumBack=['home','chapter','result','play','postcard'].includes(mode)?mode:albumBack;albumPage=0;mode='album';modal=null;notice=null;break;
    case 'album-prev':if(mode==='album')albumPage=Math.max(0,albumPage-1);break;
    case 'album-next':if(mode==='album')albumPage=Math.min(Math.max(0,Math.ceil(CHAPTERS.filter(ch=>ch.postcardAvailable).length/3)-1),albumPage+1);break;
    case 'album-back':mode=albumBack;modal=null;break;
    case 'friends':{
      friendsBackChapter=chapterId;
      const encountered=mode==='result'?FRIENDS.find(f=>f.level===(save.pendingResult?.levelId??level.id)):null;
      if(encountered)chapterId=encountered.chapterId;
      const unread=FRIENDS.find(f=>save.unreadFriends[f.level]);
      if(unread)chapterId=unread.chapterId;
      selectedFriendLevel=(encountered??unread??FRIENDS.find(f=>f.chapterId===chapterId)??FRIENDS[0])?.level??null;readFriend(selectedFriendLevel);
      returnMode=['home','result'].includes(mode)?mode:'chapter';mode='friends';modal=null;break;
    }
  }
  draw();
}
function renderNow(){
  platform.setAudioScene?.(mode);
  // Declare the destination before checking the gate, including pending-result startup.
  const settingsPanel=activeSettingsPanel();
  renderer.prepareResources?.({mode,modal,settingsPanel,level,a,save,chapterId,postcardId,albumPage,selectedFriendLevel,arrivalLevel,friendTransition,completionReward,saveWarning});
  presentPackingRouteMotion();
  if(resourcesBlocked()&&!(settingsPanel&&renderer.canDrawSettingsPending?.())){buttons=renderer.draw({});platform.syncControls?.(buttons,action);return;}
  if(save.reducedMotion||systemReduced||modal||hidden)pageTransition=null;
  else if(ambientReady()&&journalPageChange(lastRenderedMode,mode))pageTransition={elapsed:0,duration:JOURNAL_FADE_MS};
  if(!save.reducedMotion&&!systemReduced&&!hidden&&!modal&&lastRenderedMode==='launch'&&['chapter','reward','postcard'].includes(mode))pageTransition={elapsed:0,duration:160};
  if(routeHandoff){pageTransition=(save.reducedMotion||systemReduced||hidden)?null:{elapsed:0,duration:180};routeHandoff=false;}
  // Reset only on entry/chapter changes, never on scrolling or an asset redraw.
  if(mode==='chapter'&&(lastRenderedMode!==mode||lastRouteChapter!==chapterId))routeEnteredAt=ambientTime;
  if(mode==='home'&&(lastRenderedMode!==mode||renderer.homeArriving))homeEnteredAt=ambientTime;
  lastRouteChapter=mode==='chapter'?chapterId:null;
  lastRenderedMode=mode;
  const reduced=save.reducedMotion||systemReduced,shipStatus=renderer.getArtStatus?.()?.['journal-home-ui'];
  // Wait for the ship, not every collection image. No frame loop while loading;
  // the existing asset callback schedules a redraw when the ship is available.
  if(mode==='home'&&!modal&&!homeArrivalSeen){
    if(reduced||shipStatus==='failed'||shipStatus===undefined)homeArrivalSeen=true;
    else if(shipStatus==='ready'){homeArrivalSeen=true;homeArrival={elapsed:0};}
  }
  buttons=renderer.draw({packingRouteMotion,packingRouteResumeId,settingsPanel,dockRoute,ambientTime,homeElapsed:ambientTime-homeEnteredAt,routeDeparture,routeElapsed:ambientTime-routeEnteredAt,pageTransition,routeScroll,packing:packingEnabled?packingState():null,guide:packingEnabled?null:catalog.guide?.(level,a,save)??null,cabinMotion,cabinStatus:packingEnabled?packingRules().statuses[0]:cabinTurnStatus(level,a),cabinStatuses:packingEnabled?packingRules().statuses:cabinsFor(level).map((_,i)=>cabinTurnStatus(level,a,i)),previewAllowed:!!platform.previewAllowed,previewing:!!previewSession,resonance,save,level,a,mode,modal,challenge:challengeStatus(level,a),hasStarted,pressedControl,selected,drag,preview,returning,landing,geometry:getLayout(level,a),time,launchTime,resultReveal:resultReveal===null?null:resultReveal/320,homeArrival:homeArrival?homeArrival.elapsed/HOME_ARRIVAL_MS:null,levelArrival:levelArrival===null?null:levelArrival/ENTRY_MS,completionReward,chapterTransition,postcardCelebration:celebratingPostcard(),pops,notice,saveWarning,returnMode,albumBack,albumPage,selectedFriendLevel,friendTransition,friendOffset:pointer?.kind==='friend'?pointer.offset:0,chapterId,postcardId,arrivalLevel,sceneBack,offeredHint,reduced});platform.syncControls?.(buttons,action);
  // Start/resume only after a complete, unobscured puzzle frame is drawn.
  // Loading and entry fades are presentation time, never part of the allowance.
  if(mode==='play'&&!hidden&&!modal&&!pageTransition&&levelArrival===null){
    if(!playPresented){playPresented=true;challengeClock=now();}
    beginChallenge();
  }
  if(!homePresented&&mode==='home'&&!renderer.homeArriving&&!hidden&&!modal&&homeArrivalSeen&&!homeArrival){
    homePresented=true;platform.onHomePresented?.();
  }
  queueSave();
}
// Input updates the snap immediately; painting is coalesced into one display frame.
function draw(){
  if(packingEnabled&&(hidden||modal||save.reducedMotion||systemReduced||!['play','launch','reward','postcard','travel','chapter'].includes(mode)))cancelPackingRouteMotion();
  if(packingRouteMotion&&mode!=='chapter')packingRouteMotion=null;
  syncChallenge();dirty=true;queueFrame();
}
function queueFrame(){
  clearTimer(wakeId);wakeId=0;
  if(!hidden&&!frameId){previous=now();frameId=requestFrame(frame);}
}
function stopFrames(){cancelFrame(frameId);clearTimer(wakeId);frameId=0;wakeId=0;}
function ambientReady(){return !resourcesBlocked()&&!!catalog.ui&&renderer.getArtStatus?.()['journal-play-sky']==='ready';}
// Give an explicitly requested hint priority over decorative sky repainting.
// Freeze its own clock, not the user's preference; completion/cancellation
// resumes the existing frame loop through draw(), without a visual time jump.
function ambientActive(){
  if(hidden||packingGuidance?.loading||!journalSkyActive(mode,save.reducedMotion||systemReduced,modal))return false;
  if(mode==='home'&&renderer.staticHome)return !!renderer.animatedHome&&!resourcesBlocked();
  if(packingEnabled&&mode==='chapter')return packingRouteReady();
  if(mode==='play'&&usesHangar())return false;
  return ambientReady();
}
function animating(){if(resourcesBlocked())return false;return !!routeDeparture||ambientActive()||(!modal&&!!pageTransition)||(!modal&&(!!cabinMotion||!!friendTransition||levelArrival!==null||!!completionReward||!!chapterTransition))||(mode==='home'&&!modal&&!!homeArrival)||(mode==='result'&&!modal&&resultReveal!==null)||(mode==='launch'&&!modal)||!!returning||!!landing||(!!resonance&&!(modal&&resonance.impact))||
  (!(save.reducedMotion||systemReduced)&&Object.values(pops).some(at=>time-at<340));}
function rest(){
  // Wake once per displayed second; charge actual time, not capped frame deltas.
  if(hidden||resourcesBlocked())return;
  const delay=Math.min(notice?Math.max(1,notice.until-time):Infinity,clockRunning()?Math.max(1,1000-a.challenge.elapsedMs%1000):Infinity);
  if(Number.isFinite(delay))wakeId=setTimer(()=>{wakeId=0;syncChallenge();update(delay);draw();},delay);
}
function frame(now){
  // Keep this frame's handle until painting ends. Scene transitions call draw()
  // during update; they must not start another RAF chain inside this one.
  if(hidden){frameId=0;return;}
  inFrame=true;
  try{
    syncChallenge();const requested=dirty,active=animating();update(Math.min(50,now-previous));previous=now;
    if(active)dirty=true;
    // Keep a 60Hz deadline instead of measuring from the last delivered frame.
    // RAF can arrive ~2ms early after a late frame; the old 15ms gate discarded
    // that frame and produced a visible 32ms gap despite cheap drawing work.
    // Tolerate that jitter, cap high-refresh displays and never catch up in a loop.
    // An explicit input/resize redraw must appear on the next available frame;
    // only autonomous animation is rate-limited, never the user's new state.
    if(dirty&&(requested||now>=nextPaint-PAINT_INTERVAL*.2)){
      renderNow();dirty=false;
      nextPaint=requested||now>=nextPaint+PAINT_INTERVAL?now+PAINT_INTERVAL:nextPaint+PAINT_INTERVAL;
    }
    frameId=0;
    if(dirty||animating())frameId=requestFrame(frame);else rest();
  }finally{inFrame=false;}
}
function hitPiece(p){
  const g=getLayout(level,a);let near=null,dist=13;
  for(const piece of [...g.pieces].reverse()){
    if(piece.locked||piece.visible===false)continue;
    const v=piece.view;
    for(const [cx,cy] of piece.oriented){
      const x=v.x+cx*v.u,y=v.y+cy*v.u,dx=Math.max(x-p.x,0,p.x-x-v.u),dy=Math.max(y-p.y,0,p.y-y-v.u),d=Math.hypot(dx,dy);
      if(d===0)return {piece,cx,cy};if(!piece.placed&&d<dist){near={piece,cx,cy};dist=d;}
    }
  }return near;
}
function routeBounds(){return renderer.getRouteLayout?.({save,chapterId,mode,routeScroll,packingRouteResumeId});}
function scrollRoute(offset){const g=routeBounds();if(g)routeScroll={chapterId,...(packingEnabled&&mode==='chapter'?{route:'packing'}:{}),offset:Math.max(0,Math.min(g.max,offset))};draw();}
function pointerDown({id,point:p,touch=false,button=0}){
  if(controlPress&&controlPress.id!==id){cancelDrag();draw();return;}
  if(routeDeparture)return;
  if(resourcesBlocked()){cancelDrag();return;}
  syncChallenge();
  if(cabinMotion)return;
  if(mode==='dock-route'&&!modal&&button===0&&dockRoute.down(p)){
    pointer={id,kind:'dock-route'};draw();return;
  }
  if(['chapter','preview-route'].includes(mode)&&!modal&&button===0){
    const g=routeBounds();if(g&&p.y>=g.top&&p.y<=g.bottom){cancelDrag();pointer={id,start:p,touch,kind:'route',offset:g.offset};platform.capture?.(id);platform.focus?.();return;}
  }
  if(mode==='friends'&&!modal&&button===0){
    if(pointer){cancelDrag();draw();return;}
    const sy=(renderer.getViewport?.().logicalHeight??H)/H,b=FRIEND_CARD;
    if(p.x<b.x||p.x>b.x+b.w||p.y<b.y*sy||p.y>(b.y+b.h)*sy)return;
    friendTransition=null;pointer={id,start:p,lastPoint:p,touch,kind:'friend',offset:0};
    platform.capture?.(id);platform.focus?.();draw();return;
  }
  if(mode==='chapter'&&chapterTransition){chapterTransition=null;draw();}
  if(button!==0||mode!=='play'||modal||pendingSettlement)return;
  levelArrival=null;if(completionReward?.kind!=='fragment-transfer')completionReward=null;
  if(pointer){cancelDrag();say('已保留原位置，请用一根手指拖动');draw();return;}
  returning=null;landing=null;notice=null;
  const hit=hitPiece(p);if(!hit){selected=null;preview=null;draw();return;}
  const {piece,cx,cy}=hit;selected=piece.id;keyboardPose=null;preview=null;
  pointer={id,start:p,grabX:Math.max(cx+.15,Math.min(cx+.85,(p.x-piece.view.x)/piece.view.u)),grabY:Math.max(cy+.15,Math.min(cy+.85,(p.y-piece.view.y)/piece.view.u)),pieceId:piece.id,r:piece.r,touch};
  platform.capture?.(id);platform.focus?.();sound('pick');draw();
}
function updateDrag(p){
  pointer.lastPoint=p;
  if(!drag&&Math.hypot(p.x-pointer.start.x,p.y-pointer.start.y)<5)return;
  const geometry=getLayout(level,a),b=geometry.board;
  // A fixed 28px lift exceeded half a small cell, rejecting normal touch aims.
  const lift=pointer.touch?Math.min(24,b.u*.25):0;
  drag={id:pointer.pieceId,r:pointer.r,x:p.x-pointer.grabX*b.u,y:p.y-pointer.grabY*b.u-lift};
  const anchor={x:(drag.x-b.x)/b.u,y:(drag.y-b.y)/b.u,r:drag.r};
  preview=p.y<geometry.boardAreaBottom&&p.y>geometry.boardAreaTop?{id:drag.id,...snapPlacement(level,a.placements,drag.id,anchor)}:null;
  // A revealed solution is an assisted target. Only the indicated partner
  // aligns near its bounds; linked hints also support moving crew already aboard.
  const h=a.hint;
  if(preview&&h?.type==='place'&&h.id===drag.id&&(!a.placements[h.id]||(catalog.hint&&level.cabin))&&validPlacement(level,a.placements,h.id,h.pose)){
    const hp=level.pieces.find(piece=>piece.id===h.id),cells=orient(hp.cells,h.pose.r);
    const w=Math.max(...cells.map(c=>c[0]))+1,hgt=Math.max(...cells.map(c=>c[1]))+1;
    const x=(p.x-b.x)/b.u-h.pose.x,y=(p.y-b.y)/b.u-h.pose.y;
    if(x>=-.2&&x<=w+.2&&y>=-.2&&y<=hgt+.2)preview={id:drag.id,pose:{...h.pose},valid:true,hint:true};
  }
  // Green outlines are a placement promise. Keep the last legal slot through
  // small hand/release jitter; measuring from the last unassisted snap prevents drift.
  const previous=pointer.snap?.preview;
  const sameSlot=preview&&previous&&preview.pose.x===previous.pose.x&&preview.pose.y===previous.pose.y&&preview.pose.r===previous.pose.r;
  const nearPrevious=!packingEnabled||previous&&Math.abs(anchor.x-previous.pose.x)<=.65&&Math.abs(anchor.y-previous.pose.y)<=.65;
  if(preview?.valid&&(preview.hint||sameSlot)){pointer.snap={preview,point:p};}
  else if(preview&&pointer.snap&&nearPrevious&&Math.hypot(p.x-pointer.snap.point.x,p.y-pointer.snap.point.y)<=16&&
      validPlacement(level,a.placements,drag.id,pointer.snap.preview.pose)){
    preview=pointer.snap.preview;
  }else pointer.snap=preview?.valid?{preview,point:p}:null;
  if(packingEnabled&&preview&&!Object.hasOwn(preview,'feedback'))preview.feedback=dropFeedback(preview);
  // Render the piece at the very same slot that release will commit. Raw grab
  // coordinates remain separate so moving away releases the magnetic preview.
  drag.display=preview?.valid?{x:b.x+preview.pose.x*b.u,y:b.y+preview.pose.y*b.u,r:preview.pose.r,snapped:true}:
    {x:drag.x,y:drag.y,r:drag.r,snapped:false};
}
function pointerMove({id,point:p,buttons=1}){
  if(resourcesBlocked()){cancelDrag();return;}
  if(pointer?.kind==='dock-route'&&pointer.id===id){dockRoute.move(p);draw();return;}
  if(pointer?.kind==='route'&&pointer.id===id){if(!pointer.touch&&(buttons&1)===0){cancelDrag();return;}scrollRoute(pointer.offset+pointer.start.y-p.y);return;}
  if(pointer?.kind==='friend'&&pointer.id===id&&mode==='friends'&&!modal){
    if(!pointer.touch&&(buttons&1)===0){cancelDrag();draw();return;}
    const dx=p.x-pointer.start.x,dy=p.y-pointer.start.y;
    if(!pointer.horizontal&&Math.abs(dy)>16&&Math.abs(dy)>Math.abs(dx)){cancelDrag();draw();return;}
    pointer.lastPoint=p;
    if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.3)pointer.horizontal=true;
    if(pointer.horizontal){
      const index=FRIENDS.findIndex(f=>f.level===selectedFriendLevel),neighbor=FRIENDS[index+(dx<0?1:-1)];
      pointer.offset=Math.max(-W,Math.min(W,dx))*(neighbor?1:.18);draw();
    }return;
  }
  if(!pointer||pointer.id!==id||mode!=='play'||modal)return;
  if(!pointer.touch&&(buttons&1)===0){finishDrag();return;}
  updateDrag(p);draw();
}
function finishDrag(p=pointer?.lastPoint??pointer?.start){
  syncChallenge();
  if(!pointer||mode!=='play'||modal)return;
  // A visible snapped slot is the committed release target. Only an actual
  // drag move may withdraw it; release coordinates must not silently replace it.
  if(!preview?.valid)updateDrag(p);
  const d=drag,target=preview;cancelDrag();
  if(d){
    let changed=false;const tray=getLayout(level,a).trayBounds,inTray=p.y>=tray.y&&p.y<=tray.y+tray.h&&p.x>=tray.x&&p.x<=tray.x+tray.w;
    if(target?.valid)changed=move(level,a,d.id,target.pose);
    else if(inTray)changed=move(level,a,d.id,null);
    if(changed){
      afterChange('drop',d.id);
      if(packingEnabled&&target?.feedback?.boundaries?.length){
        say(target.feedback.text.replace('可登船','已落位'));
        notice.rejection={boundaries:target.feedback.boundaries};
      }
      if(packingEnabled&&!a.placements[d.id]){const slot=level.pieces.filter(p=>!p.locked).findIndex(p=>p.id===d.id),page=Math.floor(slot/3);if(page!==(save.packing.pages[level.id]??0)){say(`已回到第 ${page+1} 页原槽位`);notice.page=true;}}
    }
    else{
      if(!save.reducedMotion&&!systemReduced)returning={...d,start:time};
      if(target?.valid)say('位置没有改变，可以继续安排');
      else if(inTray)say('已放回待命区，随时可以再试');
      else{say(target?.feedback?.text?`${target.feedback.text}，已回到原位`:'这里放不下，已回到原位',true);sound('reject');}
    }
  }
  draw();
}
function pointerUp({id,point:p}){
  if(resourcesBlocked()){cancelDrag();return;}
  if(pointer?.kind==='dock-route'&&pointer.id===id){dockRoute.up(p);cancelDrag();draw();return;}
  if(pointer?.kind==='route'&&pointer.id===id){cancelDrag();draw();return;}
  if(pointer?.kind==='friend'&&pointer.id===id){
    const dx=p.x-pointer.start.x,dy=p.y-pointer.start.y,index=FRIENDS.findIndex(f=>f.level===selectedFriendLevel);
    const target=FRIENDS[index+(dx<0?1:-1)],offset=pointer.offset,commit=pointer.horizontal&&Math.abs(dx)>=50&&Math.abs(dx)>Math.abs(dy)*1.3;
    cancelDrag();if(commit&&target)browseFriend(target.level,offset);else draw();
    return;
  }
  if(pointer?.id===id)finishDrag(p);
}
function mouseUp(p){if(pointer&&!pointer.touch)pointerUp({id:pointer.id,point:p});}
function pointerCancel(id){if(id===undefined||pointer?.id===id||controlPress?.id===id){cancelDrag();draw();}}
function lostCapture(id){if(pointer?.id===id||controlPress?.id===id){cancelDrag();draw();}}
function suspend(){cancelPackingRouteMotion();cancelPackingHint();routeDeparture=null;routeHandoff=false;pageTransition=null;syncChallenge();if(resourcesBlocked()){cancelDrag();if(savePending)store();draw();return;}cabinMotion=null;landing=null;if(resonance?.impact)resonance=null;friendTransition=null;if(mode==='launch'||mode==='reward')finishDeparture();if(mode==='travel')arriveChapter();chapterTransition=null;levelArrival=null;completionReward=null;if(mode==='result')resultReveal=null;if(mode==='home'){homeArrival=null;homeArrivalSeen=true;}cancelDrag();if(!previewSession)store();draw();}
function setHidden(value){syncChallenge();hidden=value;challengeClock=now();if(hidden){if(usesHangar())cancelPackingHint();stopFrames();suspend();}else{if(packingEnabled&&saveWarning)store();draw();}}
function resize(){routeDeparture=null;routeHandoff=false;pageTransition=null;friendTransition=null;cancelDrag();renderer.resize();draw();}
function keyDown(e){
  if(routeDeparture){if(e.key==='Escape'){routeDeparture=null;draw();}return;}
  if(resourcesBlocked()){
    cancelDrag();
    if(e.key==='Escape'&&modal==='menu'&&renderer.canDrawSettingsPending?.())action('close');
    return;
  }
  syncChallenge();
  if(e.key==='Escape'){
    cancelDrag();
    if(modal)action('close');
    else if(mode==='dock-route'){
      if(dockRoute.closeOverlay?.())draw();
      else if(settingsContext()?.mode==='play')action('menu');
      else action(dockRoute.snapshot().page==='map'?'dock-home':dockRouteId+'-map');
    }else if(mode==='play'||mode==='reward')action('menu');
    return;
  }
  if(cabinMotion)return;
  if(['chapter','preview-route'].includes(mode)&&!modal){
    if(e.onCanvas&&['ArrowUp','ArrowDown'].includes(e.key))action(e.key==='ArrowUp'?'route-up':'route-down');
    return;
  }
  if(mode==='friends'&&!modal&&!pointer&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){const index=FRIENDS.findIndex(f=>f.level===selectedFriendLevel);browseFriend(FRIENDS[index+(e.key==='ArrowLeft'?-1:1)]?.level);return;}
  if(mode!=='play'||modal||pointer||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key.toLowerCase()==='r'){action('rotate');}
  if(e.key.toLowerCase()==='z'){action('undo');}
  if(e.key.toLowerCase()==='c'&&level.cabin){action('turn-cabin');return;}
  if(!selected)return;
  if(e.key.startsWith('Arrow')){
    keyboardPose??={...(a.placements[selected]??{x:0,y:0,r:a.rotations[selected]})};
    const [dx,dy]={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];keyboardPose.x=Math.max(-2,Math.min(level.width,keyboardPose.x+dx));keyboardPose.y=Math.max(-2,Math.min(level.height,keyboardPose.y+dy));keyboardPose.r=a.rotations[selected];preview={id:selected,pose:{...keyboardPose},valid:validPlacement(level,a.placements,selected,keyboardPose)};draw();
  }
  if(e.key==='Enter'&&e.onCanvas){
    keyboardPose??={x:0,y:0,r:a.rotations[selected]};
    if(move(level,a,selected,keyboardPose))afterChange();else{say('这里放不下，用方向键换个位置',true);draw();}
  }
}
function update(ms){
  if(resourcesBlocked())return;
  if(ambientActive())ambientTime+=ms;
  if(packingRouteMotion?.receipt&&packingRouteReady()){
    packingRouteMotion.elapsed+=ms;
    if(packingRouteMotion.berthElapsed!==null){
      packingRouteMotion.berthElapsed+=ms;
      const duration=PACKING_ADVANCE_MS+(packingRouteMotion.receipt.sectionCompleted?PACKING_CLOSE_MS:0);
      if(packingRouteMotion.berthElapsed>duration)packingRouteMotion={receipt:null,elapsed:0};
    }
  }
  if(routeDeparture&&!hidden&&!modal){
    routeDeparture.elapsed+=ms;
    if(routeDeparture.elapsed>=ROUTE_DEPARTURE_MS){const id=routeDeparture.id;routeDeparture=null;routeHandoff=true;enter(id);}
  }
  if(pageTransition&&!modal){pageTransition.elapsed+=ms;if(pageTransition.elapsed>=pageTransition.duration)pageTransition=null;}
  if(modal&&resonance?.impact)resonance.at+=ms;
  if(cabinMotion&&!modal){cabinMotion.elapsed+=ms;if(cabinMotion.elapsed>=cabinMotion.duration){if(cabinMotion.impact&&catalog.feel?.enabled(level,save)){sound('cabin-seat',cabinMotion.impact);if(resonance)resonance.at=time+ms;}cabinMotion=null;}}
  if(friendTransition&&!modal){friendTransition.elapsed+=ms;if(friendTransition.elapsed>=friendTransition.duration)friendTransition=null;}
  time+=ms;if(notice&&time>=notice.until)notice=null;if(returning&&time-returning.start>=210)returning=null;
  if(resultReveal!==null&&!modal){resultReveal+=ms;if(resultReveal>=320)resultReveal=null;}
  if(homeArrival){homeArrival.elapsed+=ms;if(homeArrival.elapsed>=HOME_ARRIVAL_MS)homeArrival=null;}
  if(!modal&&levelArrival!==null){levelArrival+=ms;if(levelArrival>=ENTRY_MS)levelArrival=null;}
  if(!modal&&chapterTransition){
    const transition=chapterTransition;transition.elapsed+=ms;
    if(transition.elapsed>=transition.duration||save.reducedMotion||systemReduced){
      chapterTransition=null;
      if(transition.kind==='travel')arriveChapter({animate:true,elapsed:Math.max(0,transition.elapsed-transition.duration)});
    }
  }
  if(!modal&&completionReward){
    const reward=completionReward;reward.elapsed+=ms;
    if(reward.chapterEnd){
      if(reward.elapsed>=reward.duration||save.reducedMotion||systemReduced)revealPostcard(chapterFor(reward.levelId),{animate:true,elapsed:Math.max(0,reward.elapsed-reward.duration)});
    }else if(mode==='reward'&&reward.elapsed>=FRAGMENT_REVEAL_MS){
      finishDeparture({animate:true,elapsed:reward.elapsed-FRAGMENT_REVEAL_MS});
      completionReward=reward.elapsed<reward.duration?reward:null;
    }else if(reward.elapsed>=reward.duration)completionReward=null;
  }
  if(resonance&&time-resonance.at>=1100)resonance=null;
  if(landing&&time-landing.at>=1100)landing=null;
  if(mode==='launch'&&!modal){launchTime+=ms;const duration=LAUNCH_MS;if(launchTime>=duration)finishDeparture({animate:true,showReward:true,elapsed:launchTime-duration});}
}
const advanceTime=ms=>{stopFrames();chargeChallenge(Math.max(0,Math.min(Number(ms)||0,60000)));challengeClock=now();update(Math.max(0,Math.min(Number(ms)||0,60000)));stopFrames();renderNow();dirty=false;if(animating())queueFrame();else rest();};
const getState=()=>{
  const g=getLayout(level,a);
  return {packingRouteMotion:packingRouteMotion?cloneData(packingRouteMotion):null,packingRouteMotionPaint:mode==='chapter'?renderer.getPackingRouteMotionPaint?.()??null:null,...(mode==='dock-route'?{dockRouteId,dockRoute:dockRoute.snapshot()}:{}),packing:packingEnabled?cloneData(packingState()):null,packingMetrics:renderer.getPackingMetrics?.()??null,homeLobby:mode==='home'&&!modal?renderer.getHomeMetrics?.()??null:null,audio:{music:save.music,sfx:save.sound},resources:renderer.getResourceState?.()??{phase:'ready'},ambient:{active:ambientActive(),time:ambientTime,reduced:save.reducedMotion||systemReduced},pageTransition:pageTransition?{...pageTransition}:null,routeDeparture:routeDeparture?cloneData(routeDeparture):null,routeElapsed:mode==='chapter'?ambientTime-routeEnteredAt:null,route: ['chapter','preview-route'].includes(mode)?routeBounds():null,guide:catalog.guide?.(level,a,save)??null,cabins:cabinsFor(level),heldCabin:a.heldCabin??null,cabin:level.cabin?{...level.cabin,turns:a.cabinTurns,...cabinTurnStatus(level,a)}:null,cabinMotion,previewAllowed:!!platform.previewAllowed,previewing:!!previewSession,albumPage,resonance,challenge:challengeStatus(level,a),coordinateSystem:'Canvas 390 logical px wide with viewport-adapted height, origin top-left, x right, y down; grid origin board.x/y, one cell = board.u. Touch lift = min(24px, 0.25 cell); drag.display is the magnetic visual position.',mode,modal,launchTime,friendTransition:friendTransition?{...friendTransition}:null,resultReveal:resultReveal===null?null:resultReveal/320,homeArrival:homeArrival?{progress:homeArrival.elapsed/HOME_ARRIVAL_MS}:null,levelArrival:levelArrival===null?null:levelArrival/ENTRY_MS,completionReward:completionReward?{...completionReward}:null,chapterTransition:chapterTransition?{...chapterTransition}:null,postcardCelebration:celebratingPostcard(),art:renderer.getArtStatus?.()??{},journey:{chapterId,postcardId,arrivalLevel,selectedFriendLevel,chapters:CHAPTERS.map(c=>({id:c.id,name:c.name,complete:chapterComplete(save,c),availableEnd:c.availableEnd,fragments:postcardProgress(save,c.id)})),friends:FRIENDS.filter(f=>save.cleared[f.level]).map(f=>({name:f.name,level:f.level,chapterId:f.chapterId,unread:!!save.unreadFriends[f.level]}))},tray:{bounds:g.trayBounds,interior:g.trayInterior??null},level:{chapterId:level.chapterId,id:level.id,title:level.title,board:level.board,geometry:g.board},pieces:g.pieces.map(p=>({id:p.id,locked:!!p.locked,heavy:!!p.heavy,visible:p.visible!==false,originalPage:p.originalPage,originalSlot:p.originalSlot,cells:p.oriented,rotation:p.r,placed:a.placements[p.id]??null,view:p.view,tray:p.tray})),selected,drag,preview,landing,assisted:a.assisted,hint:a.hint,hintUsed:previewSession?previewSession.hintUsed:!!save.hintUsed[hintKey(level)],undoCount:a.history.length,progress:{cleared:Object.keys(save.cleared).map(Number),independent:Object.keys(save.independent).map(Number),unlocked:unlocked(save,catalog)},notice:notice?.text??null,saveWarning,buttons:buttons.filter(b=>!b.piece).map(({id,label,x,y,w,h=50,disabled})=>({id,label,x,y,w,h,disabled:!!disabled}))};
};
draw();
return {action,controlDown,controlMove,controlUp,pointerDown,pointerMove,pointerUp,mouseUp,pointerCancel,lostCapture,suspend,setHidden,resize,redraw:draw,pressControl:id=>{if(id&&chapterTransition?.kind==='route')chapterTransition=null;pressedControl=id;draw();},keyDown,advanceTime,getState,getButtons:()=>buttons,destroy(){cancelPackingRouteMotion();hintRequest++;packingRevision++;if(savePending||pendingSettlement)store();hidden=true;cancelDrag();stopFrames();if(saveTimer!==null)clearTimer(saveTimer);saveTimer=null;savePending=false;renderer.destroy?.();}};
}

module.exports={createGame};
