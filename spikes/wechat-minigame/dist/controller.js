// Generated from demo/controller.js by build.mjs. Do not edit.
const cloneData=value=>JSON.parse(JSON.stringify(value));
const {CAMPAIGN}=require('./levels.js');
const {newAttempt,move,rotate,undo,complete,validPlacement,snapPlacement,findHint,orient,challengeStatus,wishSatisfied,turnCabin,cabinTurnStatus,cabinsFor,holdCabin,occupied,key}=require('./core.js');
const {loadSave,persist,unlocked,continuationLevel,hintKey,settle}=require('./storage.js');
const {layout,W,H,FRIEND_CARD,LAUNCH_MS,ENTRY_MS,FRAGMENT_REVEAL_MS,FRAGMENT_TRANSFER_MS,CHAPTER_TRANSFER_MS,POSTCARD_REVEAL_MS,STAR_TRAVEL_MS,ROUTE_GUIDE_MS}=require('./render.js');

// Platform-neutral game session. Both front ends share progression, input promises and scheduling.
function createGame({renderer,storage,platform={},catalog=CAMPAIGN}){
const {levels:LEVELS,chapters:CHAPTERS,friends:FRIENDS,chapterFor,chapterComplete,postcardProgress,journeyComplete}=catalog;
const getLayout=renderer.getLayout??layout;
const now=platform.now??(()=>performance.now());
const requestFrame=platform.requestFrame??requestAnimationFrame,cancelFrame=platform.cancelFrame??cancelAnimationFrame;
const setTimer=platform.setTimer??setTimeout,clearTimer=platform.clearTimer??clearTimeout;
let hidden=false;
const loaded=loadSave(storage,catalog),save=loaded.save;
platform.setSoundEnabled?.(save.sound);
const initialLevel=LEVELS.find(l=>l.id===(save.current?.levelId??(catalog.sample?LEVELS[0].id:unlocked(save,catalog))));
let hasStarted=!!save.current||Object.keys(save.cleared).length>0;
let level=initialLevel,a=save.current??newAttempt(level),mode=catalog.linked?(journeyComplete(save)&&!save.current?'chapter':'play'):catalog.sample?'chapter':'home';
let resonance=null,lastWish=wishSatisfied(level,a.placements);
let cabinMotion=null;
let modal=null,selected=null,drag=null,pointer=null,preview=null,keyboardPose=null,pressedControl=null;
let chapterId=chapterFor(initialLevel.id).id,postcardId=1,arrivalLevel=16,sceneBack='result',albumBack='home',galaxyBack='home',albumPage=0,selectedFriendLevel=4;
let returning=null,landing=null,friendsBackChapter=null;
let time=0,launchTime=0,returnMode='chapter',offeredHint=null,notice=null,saveWarning=loaded.warning,buttons=[];
const pops={};const systemReduced=!!platform.reducedMotion;
let frameId=0,wakeId=0,dirty=false,previous=now(),lastPaint=-Infinity;
const HOME_ARRIVAL_MS=960;
let resultReveal=null;
let homeArrival=null,homeArrivalSeen=false;
let levelArrival=null,completionReward=null,chapterTransition=null,friendTransition=null,previewSession=null,previewRouteBack=null;
let challengeClock=now();
if(!save.current&&!LEVELS.every(l=>save.cleared[l.id]))save.current=a;
if(!save.pendingResult&&complete(level,a.placements)){settle(save,level,a);store();}
if(save.pendingResult)finishDeparture();

function sound(kind,detail){if(save.sound)platform.sound?.(kind,{...detail,linkedLevel:catalog.feel?.enabled(level,save)?(level.feedbackStage??level.id):0});}
function store(){
  if(loaded.blocked){saveWarning='本次进度暂未保存，原存档未覆盖';return false;}
  const ok=persist(storage,save,catalog);saveWarning=ok?'':'保存暂不可用，请勿关闭页面';return ok;
}
function say(text,error=false){notice={text,error,until:time+3000};platform.announce?.(text);}
function clockRunning(){return !hidden&&mode==='play'&&!modal&&a.challenge?.kind==='time'&&a.challenge.started&&!challengeStatus(level,a)?.failed;}
function checkChallenge(){
  if(mode==='play'&&challengeStatus(level,a)?.failed){
    cancelDrag();landing=null;selected=null;notice=null;modal='challenge-failed';if(!previewSession)store();draw();return true;
  }return false;
}
function chargeChallenge(ms){
  if(!clockRunning())return;
  const before=a.challenge.elapsedMs;
  a.challenge.elapsedMs=Math.min(level.challenge.limit*1000,before+Math.max(0,ms));
  if(Math.ceil((level.challenge.limit*1000-before)/1000)!==Math.ceil((level.challenge.limit*1000-a.challenge.elapsedMs)/1000)){dirty=true;if(!previewSession)store();}
  checkChallenge();
}
function syncChallenge(){const current=now();chargeChallenge(current-challengeClock);challengeClock=current;}
function beginChallenge(){
  if(a.challenge?.kind==='time'&&!a.challenge.started){a.challenge.started=true;challengeClock=now();if(!previewSession)store();}
}
function cancelDrag(){
  const id=pointer?.id;
  pointer=null;drag=null;preview=null;keyboardPose=null;returning=null;pressedControl=null;
  if(id!==undefined)platform.release?.(id);
}
function previewBackState(){return {mode,chapterId,postcardId,arrivalLevel,sceneBack,albumBack,galaxyBack,albumPage,level,a,modal,selected,offeredHint,notice,resonance,cabinMotion,lastWish,resultReveal,homeArrival,levelArrival,completionReward,chapterTransition,friendTransition,launchTime,returnMode,friendsBackChapter};}
function restoreBackState(back){
  cancelDrag();landing=null;
  ({mode,chapterId,postcardId,arrivalLevel,sceneBack,albumBack,galaxyBack,albumPage,level,a,modal,selected,offeredHint,notice,resonance,cabinMotion,lastWish,resultReveal,homeArrival,levelArrival,completionReward,chapterTransition,friendTransition,launchTime,returnMode,friendsBackChapter}=back);
  challengeClock=now();
}
function beginPreview(id){
  if(!platform.previewAllowed)return;
  const target=LEVELS.find(level=>level.id===id);if(!target)return;
  if(!previewSession)previewSession={back:previewBackState(),hintUsed:false};
  cancelDrag();landing=null;level=target;a=newAttempt(target);chapterId=chapterFor(id).id;previewSession.levelId=id;previewSession.hintUsed=false;
  mode='play';modal=null;selected=null;offeredHint=null;notice=null;resonance=null;cabinMotion=null;lastWish=wishSatisfied(level,a.placements);
  resultReveal=null;homeArrival=null;levelArrival=null;completionReward=null;chapterTransition=null;friendTransition=null;launchTime=0;challengeClock=now();draw();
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
function enter(id,{restart=false,animate=false,elapsed=0}={}){
  if(!LEVELS.some(l=>l.id===id)||id>unlocked(save,catalog))return;
  cancelDrag();landing=null;level=LEVELS.find(l=>l.id===id);chapterId=chapterFor(id).id;a=!restart&&save.current?.levelId===id&&!complete(level,save.current.placements)?save.current:newAttempt(level);
  hasStarted=true;save.current=a;save.pendingResult=null;mode='play';modal=null;selected=null;offeredHint=null;notice=null;
  resonance=null;cabinMotion=null;lastWish=wishSatisfied(level,a.placements);
  challengeClock=now();
  levelArrival=animate&&!save.reducedMotion&&!systemReduced&&elapsed<ENTRY_MS?elapsed:null;completionReward=null;chapterTransition=null;checkChallenge();store();draw();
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
  const direction=FRIENDS.indexOf(target)>FRIENDS.indexOf(from)?1:-1;
  cancelDrag();selectedFriendLevel=target.level;chapterId=target.chapterId;readFriend(target.level);
  friendTransition=from&&!save.reducedMotion&&!systemReduced?{fromLevel:from.level,direction,start,elapsed:0,duration:220}:null;
  platform.announce?.(`${target.name}，${save.cleared[target.level]?'已相遇':'尚未相遇'}，第 ${target.level} 关`);draw();
}
function finishDeparture({animate=false,showReward=false,elapsed=0}={}){
  if(previewSession){
    cancelDrag();landing=null;notice=null;resultReveal=null;modal=null;levelArrival=null;launchTime=0;completionReward=null;mode='preview-complete';draw();return;
  }
  const result=save.pendingResult;if(!result)return;
  if(['travel','route'].includes(result.stage)){arriveChapter();return;}
  const id=result.levelId,ch=chapterFor(id),friend=FRIENDS.find(f=>f.level===id),fragments=postcardProgress(save,ch.id);
  const chapterEnd=ch.postcardAvailable&&id===ch.end&&result.first&&chapterComplete(save,ch);
  const fragment=!!fragments?.collected.includes(id),transfer=showReward&&result.first&&fragment&&!save.reducedMotion&&!systemReduced;
  const duration=transfer?(chapterEnd?CHAPTER_TRANSFER_MS:FRAGMENT_TRANSFER_MS):2200,reward=showReward&&result.first&&(friend||fragment)&&elapsed<duration?{levelId:id,friendLevel:chapterEnd?null:friend?.level??null,fragment,count:fragments?.count??0,total:fragments?.total??0,elapsed,duration,...(transfer?{kind:'fragment-transfer',chapterEnd}:{})}:null;
  cancelDrag();landing=null;notice=null;resultReveal=null;modal=null;levelArrival=null;launchTime=0;
  if(transfer&&elapsed<(chapterEnd?duration:FRAGMENT_REVEAL_MS)){mode='reward';completionReward=reward;draw();return;}
  if(chapterEnd){
    revealPostcard(ch,{animate:transfer,elapsed:Math.max(0,elapsed-duration)});return;
  }else if(id<LEVELS[LEVELS.length-1].id)enter(catalog.sample?id+1:continuationLevel(save,catalog)??id+1,{animate,elapsed:transfer?elapsed-FRAGMENT_REVEAL_MS:elapsed});
  else{
    chapterId=ch.id;mode='chapter';save.current=null;save.pendingResult=null;store();
    // Keep the full departure, then use the ordinary entry duration to reveal
    // the finished route. No extra confirmation screen or saved reward flag.
    if(animate&&journeyComplete(save)&&!save.reducedMotion&&!systemReduced&&elapsed<ENTRY_MS)
      chapterTransition={kind:'journey-complete',elapsed,duration:ENTRY_MS};
  }
  completionReward=reward;draw();
}
function continueGame(){
  const target=continuationLevel(save,catalog);
  if(target===null){
    if(mode==='chapter'){enter(CHAPTERS.find(c=>c.id===chapterId).start);return;}
    chapterId=chapterFor(LEVELS[LEVELS.length-1].id).id;action('galaxy');return;
  }
  enter(target);
}
function afterChange(kind='drop',id=selected,detail={}){
  if(kind==='undo'&&catalog.hint&&level.cabin){selected=null;id=null;for(const key of Object.keys(pops))delete pops[key];}
  if(catalog.hint&&level.cabin)a.hint=null;
  preview=null;keyboardPose=null;notice=null;if(resonance?.kind==='cabin')resonance=null;if(id)pops[id]=time;
  const wish=wishSatisfied(level,a.placements),full=complete(level,a.placements),enhanced=(catalog.sample||catalog.feel?.enabled(level,save))&&save.feedback!==false;
  const newWish=wish&&!lastWish&&kind!=='undo';lastWish=wish;
  if(enhanced&&newWish)resonance={kind:'wish',at:time};
  landing=kind==='drop'&&a.placements[id]?{id,pose:{...a.placements[id]},at:time,boarded:!a.history[a.history.length-1]?.placements[id]}:null;
  if(landing&&enhanced&&!full){const milestone=catalog.feel?.land?.(level,a,id);if(milestone)landing.milestone=milestone;}
  if(!full||!enhanced)sound(landing?.milestone?'crew-seat':enhanced&&newWish?'wish':enhanced&&landing?.boarded?'board':kind==='undo'?'rotate':kind,{count:Object.keys(a.placements).length,...detail,...(landing?.milestone?{milestone:landing.milestone}:{})});
  if(landing)platform.announce?.(landing.milestone?.text??`${landing.boarded?'登船成功':'位置已调整'}，已登船 ${Object.keys(a.placements).length} / ${level.pieces.length}`);
  if(complete(level,a.placements)){
    if(previewSession){cancelDrag();selected=null;mode='launch';launchTime=0;sound(enhanced?'full':'win',{wish});platform.announce?.(wish?'心愿达成，满载出发！':'所有伙伴已登船，试玩起飞！');}
    else{settle(save,level,a);store();cancelDrag();selected=null;mode='launch';launchTime=0;sound(enhanced?'full':'win',{wish});platform.announce?.(wish?'心愿达成，满载出发！':'所有伙伴已登船，救援完成！');}
  }else if(previewSession)checkChallenge();else{save.current=a;checkChallenge();store();}
  draw();
}
function setSelected(id){if(level.pieces.find(p=>p.id===id)?.locked)return;beginChallenge();selected=id;keyboardPose=null;preview=null;sound('pick');platform.focus?.();draw();}
function action(command){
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
  if((previewSession||mode==='preview-route')&&['home','chapter','galaxy','album'].includes(command)){
    if(previewSession)restorePreview();if(mode==='preview-route')exitPreviewRoute();modal=null;notice=null;
    if(command==='galaxy'){galaxyBack=mode;mode='galaxy';}
    else if(command==='album'){albumBack=['home','chapter','result','play','postcard'].includes(mode)?mode:'home';albumPage=0;mode='album';}
    else mode=command;
    draw();return;
  }
  if(mode==='preview-route'&&command.startsWith('level:'))exitPreviewRoute();
  if(previewSession&&!['menu','close','sound','motion','rules','restart-confirm','restart','retry-art','rotate','undo','hint','use-hint','show-hint','turn-cabin','result'].includes(command)&&!command.startsWith('select:')&&!command.startsWith('hold:')&&!command.startsWith('turn-cabin:'))return;
  // A turn is already committed. Help may show its final layout immediately;
  // undo may restore the previous one, without queuing a late latch or input.
  const interruptTurn=cabinMotion&&mode==='play'&&!modal&&catalog.hint&&['hint','undo'].includes(command);
  if(cabinMotion&&!interruptTurn&&!['menu','close','sound','motion','rules','home','chapter','retry-art'].includes(command))return;
  if(interruptTurn){cabinMotion=null;resonance=null;}
  if(['home','chapter'].includes(command))cabinMotion=null;
  if(a.challenge?.kind==='time'&&!previewSession)store();
  if(mode==='play'&&challengeStatus(level,a)?.failed&&!['restart','home','chapter','menu','close','sound','motion','rules','restart-confirm','retry-art'].includes(command))return;
  // Navigating away settles the saved completion; settings can pause the brief
  // reveal without consuming its time or losing the next puzzle destination.
  const settingsAction=['menu','close','sound','motion','retry-art'].includes(command);
  if(mode==='travel'&&!settingsAction&&command!=='skip-travel'){if(['home','chapter'].includes(command))arriveChapter();else return;}
  if(mode==='reward'&&!settingsAction&&command!=='reveal-postcard')finishDeparture();
  if(!settingsAction)chapterTransition=null;
  levelArrival=null;
  if(mode!=='reward'&&!(completionReward?.kind==='fragment-transfer'&&['menu','close','sound','motion','retry-art'].includes(command)))completionReward=null;
  // Any intentional home action takes priority over its decorative entrance.
  if(mode==='home'){homeArrival=null;homeArrivalSeen=true;}
  if(mode==='result')resultReveal=null;
  pressedControl=null;
  friendTransition=null;
  returning=null;
  if(pointer)cancelDrag();
  if(command.startsWith('select:')){if(mode==='play'&&!modal)setSelected(command.slice(7));return;}
  if(command.startsWith('level:')){enter(Number(command.slice(6)));return;}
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
      if(mode==='friends'&&friendsBackChapter!==null)chapterId=friendsBackChapter;
      cancelDrag();modal=null;mode='chapter';notice=null;
      if((save.current&&complete(LEVELS.find(l=>l.id===save.current.levelId),save.current.placements))||(!save.current&&save.pendingResult&&journeyComplete(save))){save.current=null;save.pendingResult=null;store();}
      break;
    case 'menu':modal='menu';break;
    case 'retry-art':platform.retryArt?.();break;
    case 'close':modal=null;checkChallenge();platform.focus?.();break;
    case 'rules':modal='rules';break;
    case 'sound':save.sound=!save.sound;platform.setSoundEnabled?.(save.sound);store();if(save.sound)sound('drop');break;
    case 'motion':save.reducedMotion=!(save.reducedMotion||systemReduced);if(systemReduced)save.reducedMotion=true;store();break;
    case 'feedback':if(catalog.sample){save.feedback=!save.feedback;resonance=null;store();}break;
    case 'restart-confirm':modal='restart-confirm';break;
    case 'restart':if(previewSession)beginPreview(level.id);else enter(level.id,{restart:true});break;
    case 'turn-cabin':{
      if(mode!=='play'||modal||!level.cabin)break;
      const status=cabinTurnStatus(level,a,cabinIndex);
      if(!status.allowed){say(status.blocked.length?'描边伙伴跨在舱边，移开后再转':'这侧已锁定，请先解锁',true);notice.blocked=status.blocked;sound('reject');break;}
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
        chapterId=chapterFor(id).id;save.current=null;save.pendingResult=null;store();galaxyBack='chapter';mode='galaxy';modal=null;
      }break;
    }
    case 'galaxy':galaxyBack=mode==='galaxy'?galaxyBack:mode;mode='galaxy';modal=null;notice=null;break;
    case 'galaxy-return':mode=galaxyBack;modal=null;break;
    case 'album':albumBack=['home','chapter','result','play','postcard','galaxy'].includes(mode)?mode:albumBack;albumPage=0;mode='album';modal=null;notice=null;break;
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
  const reduced=save.reducedMotion||systemReduced,shipStatus=renderer.getArtStatus?.()?.ship;
  // Wait for the ship, not every collection image. No frame loop while loading;
  // the existing asset callback schedules a redraw when the ship is available.
  if(mode==='home'&&!modal&&!homeArrivalSeen){
    if(reduced||shipStatus==='failed'||shipStatus===undefined)homeArrivalSeen=true;
    else if(shipStatus==='ready'){homeArrivalSeen=true;homeArrival={elapsed:0};}
  }
  buttons=renderer.draw({guide:catalog.guide?.(level,a,save)??null,linked:!!catalog.linked,cabinMotion,cabinStatus:cabinTurnStatus(level,a),cabinStatuses:cabinsFor(level).map((_,i)=>cabinTurnStatus(level,a,i)),sample:!!catalog.sample,previewAllowed:!!platform.previewAllowed,previewing:!!previewSession,resonance,wishMet:wishSatisfied(level,a.placements),save,level,a,mode,modal,challenge:challengeStatus(level,a),hasStarted,pressedControl,selected,drag,preview,returning,landing,geometry:getLayout(level,a),time,launchTime,resultReveal:resultReveal===null?null:resultReveal/320,homeArrival:homeArrival?homeArrival.elapsed/HOME_ARRIVAL_MS:null,levelArrival:levelArrival===null?null:levelArrival/ENTRY_MS,completionReward,chapterTransition,postcardCelebration:celebratingPostcard(),pops,notice,saveWarning,returnMode,albumBack,galaxyBack,albumPage,selectedFriendLevel,friendTransition,friendOffset:pointer?.kind==='friend'?pointer.offset:0,chapterId,postcardId,arrivalLevel,sceneBack,offeredHint,reduced});platform.syncControls?.(buttons,action);
}
// Input updates the snap immediately; painting is coalesced into one display frame.
function draw(){dirty=true;queueFrame();}
function queueFrame(){
  clearTimer(wakeId);wakeId=0;
  if(!hidden&&!frameId){previous=now();frameId=requestFrame(frame);}
}
function stopFrames(){cancelFrame(frameId);clearTimer(wakeId);frameId=0;wakeId=0;}
function animating(){return (!modal&&(!!cabinMotion||!!friendTransition||levelArrival!==null||!!completionReward||!!chapterTransition))||(mode==='home'&&!modal&&!!homeArrival)||(mode==='result'&&!modal&&resultReveal!==null)||(mode==='launch'&&!modal)||!!returning||!!landing||(!!resonance&&!(modal&&resonance.impact))||
  (!(save.reducedMotion||systemReduced)&&Object.values(pops).some(at=>time-at<340));}
function rest(){
  // Wake once per displayed second; charge actual time, not capped frame deltas.
  if(hidden)return;
  const delay=Math.min(notice?Math.max(1,notice.until-time):Infinity,clockRunning()?Math.max(1,1000-a.challenge.elapsedMs%1000):Infinity);
  if(Number.isFinite(delay))wakeId=setTimer(()=>{wakeId=0;syncChallenge();update(delay);draw();},delay);
}
function frame(now){
  // Keep this frame's handle until painting ends. Scene transitions call draw()
  // during update; they must not start another RAF chain inside this one.
  if(hidden){frameId=0;return;}
  syncChallenge();const active=animating();update(Math.min(50,now-previous));previous=now;
  if(active)dirty=true;
  // Keep input responsive without doubling drawing work on 120Hz displays.
  if(dirty&&now-lastPaint>=15){renderNow();dirty=false;lastPaint=now;}
  frameId=0;
  if(dirty||animating())frameId=requestFrame(frame);else rest();
}
function hitPiece(p){
  const g=getLayout(level,a);let near=null,dist=13;
  for(const piece of [...g.pieces].reverse()){
    if(piece.locked)continue;
    const v=piece.view;
    for(const [cx,cy] of piece.oriented){
      const x=v.x+cx*v.u,y=v.y+cy*v.u,dx=Math.max(x-p.x,0,p.x-x-v.u),dy=Math.max(y-p.y,0,p.y-y-v.u),d=Math.hypot(dx,dy);
      if(d===0)return {piece,cx,cy};if(!piece.placed&&d<dist){near={piece,cx,cy};dist=d;}
    }
  }return near;
}
function pointerDown({id,point:p,touch=false,button=0}){
  syncChallenge();
  if(cabinMotion)return;
  if(mode==='friends'&&!modal&&button===0){
    if(pointer){cancelDrag();draw();return;}
    const sy=(renderer.getViewport?.().logicalHeight??H)/H,b=FRIEND_CARD;
    if(p.x<b.x||p.x>b.x+b.w||p.y<b.y*sy||p.y>(b.y+b.h)*sy)return;
    friendTransition=null;pointer={id,start:p,lastPoint:p,touch,kind:'friend',offset:0};
    platform.capture?.(id);platform.focus?.();draw();return;
  }
  if(mode==='chapter'&&chapterTransition){chapterTransition=null;draw();}
  if(button!==0||mode!=='play'||modal)return;
  levelArrival=null;if(completionReward?.kind!=='fragment-transfer')completionReward=null;
  if(pointer){cancelDrag();say('已保留原位置，请用一根手指拖动');draw();return;}
  returning=null;landing=null;notice=null;
  const hit=hitPiece(p);if(!hit){selected=null;preview=null;draw();return;}
  beginChallenge();const {piece,cx,cy}=hit;selected=piece.id;keyboardPose=null;preview=null;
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
  if(preview?.valid&&(preview.hint||sameSlot)){pointer.snap={preview,point:p};}
  else if(preview&&pointer.snap&&Math.hypot(p.x-pointer.snap.point.x,p.y-pointer.snap.point.y)<=16&&
      validPlacement(level,a.placements,drag.id,pointer.snap.preview.pose)){
    preview=pointer.snap.preview;
  }else pointer.snap=preview?.valid?{preview,point:p}:null;
  // Render the piece at the very same slot that release will commit. Raw grab
  // coordinates remain separate so moving away releases the magnetic preview.
  drag.display=preview?.valid?{x:b.x+preview.pose.x*b.u,y:b.y+preview.pose.y*b.u,r:preview.pose.r,snapped:true}:
    {x:drag.x,y:drag.y,r:drag.r,snapped:false};
}
function pointerMove({id,point:p,buttons=1}){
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
    if(changed)afterChange('drop',d.id);
    else{
      if(!save.reducedMotion&&!systemReduced)returning={...d,start:time};
      if(target?.valid)say('位置没有改变，可以继续安排');
      else if(inTray)say('已放回待命区，随时可以再试');
      else{say('这里放不下，已回到原位',true);sound('reject');}
    }
  }
  draw();
}
function pointerUp({id,point:p}){
  if(pointer?.kind==='friend'&&pointer.id===id){
    const dx=p.x-pointer.start.x,dy=p.y-pointer.start.y,index=FRIENDS.findIndex(f=>f.level===selectedFriendLevel);
    const target=FRIENDS[index+(dx<0?1:-1)],offset=pointer.offset,commit=pointer.horizontal&&Math.abs(dx)>=50&&Math.abs(dx)>Math.abs(dy)*1.3;
    cancelDrag();if(commit&&target)browseFriend(target.level,offset);else draw();return;
  }
  if(pointer?.id===id)finishDrag(p);
}
function mouseUp(p){if(pointer&&!pointer.touch)pointerUp({id:pointer.id,point:p});}
function pointerCancel(id){if(id===undefined||pointer?.id===id){cancelDrag();draw();}}
function lostCapture(id){if(pointer?.touch&&pointer.id===id){cancelDrag();draw();}}
function suspend(){syncChallenge();cabinMotion=null;landing=null;if(resonance?.impact)resonance=null;friendTransition=null;if(mode==='launch'||mode==='reward')finishDeparture();if(mode==='travel')arriveChapter();chapterTransition=null;levelArrival=null;completionReward=null;if(mode==='result')resultReveal=null;if(mode==='home'){homeArrival=null;homeArrivalSeen=true;}cancelDrag();if(!previewSession)store();draw();}
function setHidden(value){syncChallenge();hidden=value;challengeClock=now();if(hidden){stopFrames();suspend();}else draw();}
function resize(){friendTransition=null;cancelDrag();renderer.resize();draw();}
function keyDown(e){
  syncChallenge();
  if(e.key==='Escape'){cancelDrag();if(modal)action('close');else if(mode==='play'||mode==='reward')action('menu');return;}
  if(cabinMotion)return;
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
  if(mode==='launch'&&!modal){launchTime+=ms;const duration=save.reducedMotion||systemReduced?200:LAUNCH_MS;if(launchTime>=duration)finishDeparture({animate:true,showReward:true,elapsed:launchTime-duration});}
}
const advanceTime=ms=>{stopFrames();chargeChallenge(Math.max(0,Math.min(Number(ms)||0,60000)));challengeClock=now();update(Math.max(0,Math.min(Number(ms)||0,60000)));stopFrames();renderNow();dirty=false;if(animating())queueFrame();else rest();};
const getState=()=>{
  const g=getLayout(level,a);
  return {guide:catalog.guide?.(level,a,save)??null,linked:!!catalog.linked,cabins:cabinsFor(level),heldCabin:a.heldCabin??null,cabin:level.cabin?{...level.cabin,turns:a.cabinTurns,...cabinTurnStatus(level,a)}:null,cabinMotion,sample:!!catalog.sample,previewAllowed:!!platform.previewAllowed,previewing:!!previewSession,galaxyBack,albumPage,feedback:save.feedback!==false,wish:level.wish?{...level.wish,met:wishSatisfied(level,a.placements)}:null,wishBadges:save.wishBadges??{},resonance,challenge:challengeStatus(level,a),coordinateSystem:'Canvas 390 logical px wide with viewport-adapted height, origin top-left, x right, y down; grid origin board.x/y, one cell = board.u. Touch lift = min(24px, 0.25 cell); drag.display is the magnetic visual position.',mode,modal,launchTime,friendTransition:friendTransition?{...friendTransition}:null,resultReveal:resultReveal===null?null:resultReveal/320,homeArrival:homeArrival?{progress:homeArrival.elapsed/HOME_ARRIVAL_MS}:null,levelArrival:levelArrival===null?null:levelArrival/ENTRY_MS,completionReward:completionReward?{...completionReward}:null,chapterTransition:chapterTransition?{...chapterTransition}:null,postcardCelebration:celebratingPostcard(),art:renderer.getArtStatus?.()??{},journey:{chapterId,postcardId,arrivalLevel,selectedFriendLevel,chapters:CHAPTERS.map(c=>({id:c.id,name:c.name,complete:chapterComplete(save,c),availableEnd:c.availableEnd,fragments:postcardProgress(save,c.id)})),friends:FRIENDS.filter(f=>save.cleared[f.level]).map(f=>({name:f.name,level:f.level,chapterId:f.chapterId,unread:!!save.unreadFriends[f.level]}))},tray:{bounds:g.trayBounds,interior:g.trayInterior??null},level:{chapterId:level.chapterId,id:level.id,title:level.title,board:level.board,geometry:g.board},pieces:g.pieces.map(p=>({id:p.id,locked:!!p.locked,heavy:!!p.heavy,cells:p.oriented,rotation:p.r,placed:a.placements[p.id]??null,view:p.view,tray:p.tray})),selected,drag,preview,landing,assisted:a.assisted,hint:a.hint,hintUsed:previewSession?previewSession.hintUsed:!!save.hintUsed[hintKey(level)],undoCount:a.history.length,progress:{cleared:Object.keys(save.cleared).map(Number),independent:Object.keys(save.independent).map(Number),unlocked:unlocked(save,catalog)},notice:notice?.text??null,saveWarning,buttons:buttons.filter(b=>!b.piece).map(({id,label,x,y,w,h=50,disabled})=>({id,label,x,y,w,h,disabled:!!disabled}))};
};
draw();
return {action,pointerDown,pointerMove,pointerUp,mouseUp,pointerCancel,lostCapture,suspend,setHidden,resize,redraw:draw,pressControl:id=>{if(id&&chapterTransition?.kind==='route')chapterTransition=null;pressedControl=id;draw();},keyDown,advanceTime,getState,getButtons:()=>buttons,destroy(){hidden=true;cancelDrag();stopFrames();}};
}

module.exports={createGame};
