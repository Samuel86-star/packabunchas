const {openJourney,isSliceUnlocked}=require('./dist/phase-one/journey.js');
const {upgradeSignalPreviewSave}=require('./dist/phase-one/journey-storage.js');
const {SIGNAL_LEVELS}=require('./dist/phase-one/signal-levels.js');
const {signalHitAt,beginSignalGesture,updateSignalGesture,finishSignalGesture,paperPan}=require('./dist/phase-one/slice-input.js');
const {render,readProblem}=require('./presentation.js');
const {tutorialNode,tutorialCard,placementFeedback,guidePan}=require('./tutorial.js');
const {createSignalLayout,mapTrayPage}=require('./layout.js');
const {initialCamera}=require('./framing.js');
const {createGameAudio}=require('./dist/audio.js');
const {SETTINGS_ART_ASSETS,settingsResourceIds}=require('./dist/settings-art.js');
const {FINISH_COMPONENTS}=require('./finish-components.js');

const SAVE='packabunchas.wechat.signal-preview.v1',GUIDE=SAVE+'.guide',PREFERENCES=SAVE+'.preferences';
const IDS=SIGNAL_LEVELS.map(level=>level.id),inside=(p,r)=>p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h,now=()=>performance.now();

async function createPreview(wx,canvas){
 const c=canvas.getContext('2d');
 if(!c.roundRect)c.roundRect=function(x,y,w,h,r){this.moveTo(x+r,y);this.arcTo(x+w,y,x+w,y+h,r);this.arcTo(x+w,y+h,x,y+h,r);this.arcTo(x,y+h,x,y,r);this.arcTo(x,y,x+w,y,r);this.closePath();};
 if(!c.setLineDash)c.setLineDash=()=>{};
 const storage={getItem:key=>wx.getStorageSync(key)||null,setItem:(key,value)=>wx.setStorageSync(key,value)};
 const journey=await openJourney({storage,key:SAVE,ids:IDS,clock:now,upgradeSave:upgradeSignalPreviewSave,quiet:true});
 const assets=new Map(),ui={selected:null,preview:null,dragCard:null,panel:null,hint:null,offer:null,step:null,guide:null,feedback:null,focusGroup:null,hintProgress:1,routePage:0,
  preferences:{music:true,sound:true,reducedMotion:false},rulesPage:0,replayAvailable:false,readPhase:null,resultPhase:journey.view==='result'?'letter':null,trayOffset:null,pressed:null};
 let frame,painted,snapshot,active,guideRecords={},hidden=false,entering=false,closed=false,lastView=null;
 let hintRequest=0,hintStarted=null,frameRequested=null,feedbackTimer=null,readStarted=null,coldResume=journey.view==='play';
 const requestFrame=callback=>typeof requestAnimationFrame==='function'?requestAnimationFrame(callback):setTimeout(callback,16);
 try{guideRecords=JSON.parse(storage.getItem(GUIDE)??'{}');}catch{}
 if(!guideRecords||typeof guideRecords!=='object'||Array.isArray(guideRecords))guideRecords={};
 try{const saved=JSON.parse(storage.getItem(PREFERENCES)??'null');if(saved&&typeof saved==='object')for(const key of ['music','sound','reducedMotion'])if(typeof saved[key]==='boolean')ui.preferences[key]=saved[key];}catch{}
 const audio=createGameAudio({createAudio:()=>wx.createInnerAudioContext(),createContext:()=>wx.createWebAudioContext(),resolve:file=>'assets/audio/'+file,now,onError:()=>{}});
 audio.setPreferences(ui.preferences);audio.setScene(journey.view==='result'?'arrival':journey.view);

 function draw(){
  if(closed||hidden)return;
  if(hintStarted!==null){ui.hintProgress=Math.min(1,(now()-hintStarted)/155);if(ui.hintProgress===1)hintStarted=null;}
  if(readStarted!==null&&ui.readPhase&&ui.readPhase!=='settled'){
   const elapsed=now()-readStarted,quiet=ui.preferences.reducedMotion,side=quiet?45:170,front=quiet?100:360,settle=quiet?240:900;
   if(elapsed>=settle){
    readStarted=null;
    if(journey.view==='result'){ui.readPhase=null;ui.resultPhase='letter';closeHint();}
    else ui.readPhase='settled';
   }else{ui.readPhase=elapsed<side?'back':elapsed<front?'side':'front';invalidate();}
  }
  painted=render(c,frame,snapshot,ui,assets,id=>isSliceUnlocked(snapshot.data,id),{preferences:{read:()=>ui.preferences,toggle:key=>{ui.preferences[key]=!ui.preferences[key];storePreferences();refresh();}},onAction:id=>action({restart:'reset',resume:'continue'}[id]??id)});
  if(hintStarted!==null)invalidate();
 }
 function invalidate(){if(hidden||closed||frameRequested!==null)return;frameRequested=requestFrame(()=>{frameRequested=null;draw();});}
 function focusPage(){const ids=journey.data.ids,next=ids.find(id=>journey.data.cleared[id]!==true)??journey.data.current??ids.at(-1);return Math.floor(Math.max(0,ids.indexOf(next))/4);}
 function refresh(){
  const {data,currentGame,session,saveIssue,saveStatus,view,warning}=journey;
  if(view==='route'&&lastView!=='route')ui.routePage=focusPage();lastView=view;
  ui.replayAvailable=!!journey.replayAvailable;
  snapshot={data,currentGame,session,saveIssue,saveStatus,view,warning};audio.setScene(view==='result'?'arrival':view);draw();
 }
 function resize(){
  const info=wx.getWindowInfo?.()??wx.getSystemInfoSync(),{windowWidth:width,windowHeight:height,safeArea}=info;
  let capsule;try{capsule=wx.getMenuButtonBoundingClientRect?.();}catch{}
  const capsuleCenter=Number.isFinite(capsule?.top)&&Number.isFinite(capsule?.bottom)?(capsule.top+capsule.bottom)/2:32;
  const safeBottom=Math.max(0,height-(safeArea?.bottom??height)),ratio=Math.min(3,info.pixelRatio||1),scale=Math.min(1,width/320);
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
  frame={width,height,ratio,scale,x:0,y:0,safeBottom,safeTop:Math.max(0,safeArea?.top??0),safeLeft:Math.max(0,safeArea?.left??0),safeRight:Math.max(0,width-(safeArea?.right??width)),capsuleCenter,capsuleLeft:Number.isFinite(capsule?.left)?capsule.left:width-72,capsuleBottom:Number.isFinite(capsule?.bottom)?capsule.bottom:capsuleCenter+16};
  if(journey.view==='play')migrateTray();refresh();
 }
 function guideRecord(){const saved=guideRecords[journey.currentGame.id];return saved&&Array.isArray(saved.seen)?saved:{seen:[],current:null};}
 function storeGuide(record){guideRecords[journey.currentGame.id]=record;try{storage.setItem(GUIDE,JSON.stringify(guideRecords));}catch{}}
 function updateGuide({reset=false}={}){
  if(journey.view!=='play')return;
  const game=journey.currentGame,session=journey.session;let record=guideRecord();
  const node=tutorialNode(game,session,{...record,seen:record.seen.filter(item=>item!==record.current)});
  if(record.current&&(reset||node!==record.current||ui.hint)){record={seen:record.seen,current:null};storeGuide(record);}
  if(!node||reset||ui.hint){ui.guide=null;if(node&&ui.hint&&!record.seen.includes(node))storeGuide({seen:[...record.seen,node],current:null});return;}
  if(node===record.current){ui.guide=tutorialCard(node);return;}
  if(record.seen.includes(node)){ui.guide=null;return;}
  if(node==='first'&&!session.assisted){const result=journey.action({type:'assist'});if(!result.ok){ui.guide=null;return;}}
  storeGuide({seen:[...record.seen,node],current:node});ui.guide=tutorialCard(node);
 }
 function dismissGuide(){const record=guideRecord();if(record.current)storeGuide({...record,current:null});ui.guide=null;}
 function feedback(value){
  clearTimeout(feedbackTimer);ui.feedback=value;
  if(value&&!value.id)feedbackTimer=setTimeout(()=>{ui.feedback=null;draw();},value.copy?2500:850);
 }
 function closeHint(){++hintRequest;journey.cancelSignalHint();hintStarted=null;ui.hint=ui.step=ui.offer=null;}
 function syncHint(){
  if(ui.hint!=='relation'||hidden||ui.panel||journey.view!=='play')return;
  const request=++hintRequest;ui.offer=journey.signalHintStatus();if(ui.offer.status!=='eligible')return;
  void journey.prepareSignalHint().then(result=>{if(request!==hintRequest||ui.hint!=='relation'||hidden||ui.panel)return;ui.offer=result;refresh();});
 }
 function migrateTray(){
  if(!frame||journey.view!=='play'||!journey.session)return;
  const session=journey.session,size=createSignalLayout(frame).pageSize,loose=Object.keys(journey.currentGame.level.deck).filter(id=>!session.state.poses[id]);
  const page=mapTrayPage({loose,page:session.trayPage??0,pageSize:session.trayPageSize??4,nextSize:size});
  if(session.trayPageSize!==size||page!==(session.trayPage??0))journey.action({type:'signal-page',page,pageSize:size});
 }
 function apply(action){
  const game=journey.currentGame,before=journey.session?.state,grid=painted.board?.grid;
  const result=action.type==='undo'?journey.undo():journey.action(action);
  if(!result.ok){if(action.type==='rotate'&&result.reason)feedback({copy:result.reason.replace('，','\n')});refresh();return;}
  if(action.type==='read'&&journey.view==='result')audio.play('full');
  else if(['place','rotate','undo'].includes(action.type))audio.play(action.type==='place'?'drop':action.type);
  if(journey.view!=='play'&&action.type!=='read'){closeHint();ui.guide=null;refresh();return;}
  const after=journey.session.state,edited=game.rules.hintPositionKey(before)!==game.rules.hintPositionKey(after);
  if(edited){
   ui.focusGroup=null;
   if(action.type==='place'){
    const response=placementFeedback(game,before,after,action);feedback(response?{...response,seamLabel:response.advance?'两对都一样':undefined}:null);
    if(response?.advance&&grid)journey.action(guidePan(game,after,action.id,grid,response.contacts));
   }else feedback(null);
   if(ui.hint==='step'){
    const status=journey.signalHintStatus().status;ui.offer=journey.signalHintStatus();
    if(!['replay','done'].includes(status)){ui.step=null;ui.hint='relation';}
   }
  }
  if(action.type==='read'){
   readStarted=now();ui.readPhase='back';ui.resultPhase=journey.view==='result'?'flip':null;feedback(null);
  }
  if(action.type==='rotate'&&ui.guide?.node==='turn')dismissGuide();
  updateGuide({reset:action.type==='reset'});if(edited||action.type==='read')syncHint();refresh();
 }
 function locate(){
  const {state}=journey.session,problem=readProblem(journey.currentGame,state),grid=painted.board?.grid;let x,y;
  if(problem?.groups){const i=ui.focusGroup===null?problem.groups.length-1:(ui.focusGroup+1)%problem.groups.length;ui.focusGroup=i;({x,y}=state.poses[problem.groups[i][0]]);}
  else if(problem?.point){x=(problem.point.a.x+problem.point.b.x)/2;y=(problem.point.a.y+problem.point.b.y)/2;}
  else{const poses=Object.values(state.poses);if(!poses.length)return;({x,y}=poses[0]);}
  // Pan against the drawn camera so the framed result matches what the player sees.
  const camera=grid?.camera??state.camera;
  apply({type:'pan',dx:Math.round(x-camera.x-(grid?.cols??17.5)/2),dy:Math.round(y-camera.y-(grid?.rows??15.875)/2)});
 }
 async function enter(id){
  if(entering)return;entering=true;
  try{
   const result=await journey.enter(id);if(!result.ok)return;
   ui.selected=ui.panel=ui.focusGroup=null;closeHint();ui.guide=null;ui.readPhase=null;readStarted=null;ui.resultPhase=null;feedback(null);
   if(!result.resumed)journey.action({type:'pan',dx:gameInitialPan(id,frame),dy:gameInitialPanY(id,frame)});
   migrateTray();updateGuide();if(result.resumed)feedback({copy:'已找回上次排布'});
  }finally{entering=false;refresh();}
 }
 function storePreferences(){audio.setPreferences(ui.preferences);try{storage.setItem(PREFERENCES,JSON.stringify(ui.preferences));}catch{}}
 function action(id){
  if(IDS.includes(id)){void enter(id);return;}
  switch(id){
   case 'guide-close':dismissGuide();break;
   case 'menu':cancel();journey.pauseSignalHint();ui.panel='menu';loadSettings();break;
   case 'rules':ui.panel='rules';ui.rulesPage=0;break;
   case 'rules-close':case 'continue':ui.panel=null;syncHint();break;
   case 'reset':
    ui.panel=ui.selected=ui.focusGroup=null;closeHint();dismissGuide();feedback(null);readStarted=null;ui.readPhase=null;
    apply({type:'reset',pan:{dx:gameInitialPan(journey.currentGame.id,frame),dy:gameInitialPanY(journey.currentGame.id,frame)}});break;
   case 'restore':
    if(journey.restoreReplay()){ui.panel=null;ui.selected=ui.focusGroup=null;feedback(null);updateGuide({reset:true});}break;
   case 'back':case 'exit':
    cancel();journey.exit();ui.panel=null;closeHint();ui.readPhase=null;readStarted=null;break;
   case 'result-exit':journey.acknowledgeResult();ui.resultPhase=null;ui.readPhase=null;readStarted=null;break;
   case 'focus':ui.panel=null;locate();break;
   case 'locate':ui.panel=null;locate();break;
   case 'rotate':apply({type:'rotate',id:ui.selected});break;
   case 'undo':apply({type:'undo'});break;
   case 'read':if(readStarted===null)apply({type:'read'});break;
   case 'route-previous':ui.routePage=Math.max(0,(ui.routePage??0)-1);break;
   case 'route-next':ui.routePage=(ui.routePage??0)+1;break;
   case 'hint':if(!ui.hint){feedback(null);ui.hint='observe';hintStarted=now();updateGuide();}break;
   case 'hint-close':closeHint();break;
   case 'hint-more':{
    if(ui.hint==='observe'){ui.hint='relation';syncHint();break;}
    if(ui.offer?.status==='timeout'){syncHint();break;}
    const result=journey.revealSignalHint();if(result.status==='step'){ui.hint='step';ui.step=result;ui.offer=null;}else ui.offer=result;break;
   }
  }
  refresh();
 }
 const point=touch=>({x:((touch.clientX??touch.x??touch.pageX)-frame.x)/frame.scale,y:((touch.clientY??touch.y??touch.pageY)-frame.y)/frame.scale});
 const touchOf=(event,id,end=false)=>{const matches=touch=>id===undefined||touch.identifier===id;return Array.from(event.changedTouches??[]).find(matches)??(end?undefined:Array.from(event.touches??[]).find(matches));};
 function cancel(){active=null;ui.preview=ui.dragCard=ui.pan=ui.trayOffset=null;ui.pressed=null;draw();}
 const listeners={
  TouchStart(event){
   if(hidden||event.touches?.length!==1){cancel();return;}
   if(active){if(touchOf({touches:event.touches},active.id))return;cancel();}
   const touch=touchOf(event);if(!touch)return;audio.activate();
   const p=point(touch),control=painted.hits.findLast(hit=>inside(p,hit));
   if(ui.readPhase&&ui.readPhase!=='settled'){
    if(journey.view==='result'||control?.id==='read')return;
    ui.readPhase='settled';readStarted=null;draw();
   }
   if(ui.panel==='menu'&&!control)return;
   if(ui.panel==='rules'&&!control){active={id:touch.identifier,start:p,mode:'rules'};return;}
   const board=painted.board,hit=board&&signalHitAt(board,p);
   if(!control&&!hit)return;
   const tray=board&&!control&&hit&&(hit.type==='tray'||(hit.type==='piece'&&!hit.placed));
   let gesture=null,mode=tray?'tray-pending':null;
   if(!control&&!tray){gesture=hit&&beginSignalGesture(hit,p,board.grid,snapshot.session.state,8/frame.scale);if(!gesture)return;mode=gesture.mode;if(mode==='card'){ui.selected=gesture.id;if(ui.feedback?.id===gesture.id||ui.feedback?.contacts?.length)feedback(null);}}
   active={id:touch.identifier,start:p,control,gesture,board,hit,mode,started:now(),fits:(id,pose)=>snapshot.currentGame.rules.fits(snapshot.session.state,id,pose)};ui.pressed=control?.id??null;draw();
  },
  TouchMove(event){
   if(hidden||!active)return;if(event.touches?.length>1){cancel();return;}
   const touch=touchOf(event,active.id);if(!touch)return;const p=point(touch),dx=p.x-active.start.x,dy=p.y-active.start.y;
   if(active.control){active.moved ||=Math.hypot(dx,dy)*frame.scale>=8;if(active.moved)ui.pressed=null;invalidate();return;}
   if(active.mode==='rules'){active.dx=dx;active.dy=dy;return;}
   if(active.mode==='tray-pending'&&Math.hypot(dx,dy)*frame.scale>=8){
    if(active.hit.type==='piece'&&dy<0&&Math.abs(dy)>Math.abs(dx)){
     active.mode='card';active.gesture=beginSignalGesture(active.hit,active.start,active.board.grid,snapshot.session.state,8/frame.scale);ui.selected=active.hit.id;
    }else active.mode='page';
   }
   if(active.mode==='page'){ui.trayOffset=dx;invalidate();return;}
   if(active.mode==='card'||active.mode==='pan'){
    const {gesture,board:{grid}}=active;
    updateSignalGesture(gesture,p,grid,active.fits);ui.preview=gesture.preview;
    ui.dragCard=null;
    if(gesture.mode==='card'&&gesture.origin&&gesture.drag&&!inside(p,grid)){
     const {id,grab}=gesture,{u}=grid;ui.dragCard={id,x:p.x-grab.x*u,y:p.y-grab.y*u,u};
    }
    if(gesture.mode==='pan'&&gesture.drag)ui.pan=paperPan(grid,gesture.from,p);invalidate();
   }
  },
  TouchEnd(event){
   if(hidden||!active)return;const touch=touchOf(event,active.id,true);if(!touch)return;
   const current=active,p=point(touch);active=null;ui.preview=ui.dragCard=ui.pan=ui.trayOffset=null;ui.pressed=null;
   if(current.control){const latest=painted.hits.find(hit=>hit.id===current.control.id);if(latest&&!current.moved&&Math.hypot(p.x-current.start.x,p.y-current.start.y)*frame.scale<8&&inside(p,latest)){if(latest.settingsId)painted.settingsPanel.activate(latest.settingsId);else action(latest.id);}return;}
   if(current.mode==='rules'){if(Math.abs(current.dx??0)>=30&&Math.abs(current.dx??0)>Math.abs(current.dy??0))ui.rulesPage=Math.max(0,Math.min(2,ui.rulesPage+(current.dx<0?1:-1)));refresh();return;}
   if(current.mode==='tray-pending'){if(current.hit.type==='piece')ui.selected=current.hit.id;draw();return;}
   if(current.mode==='page'){
    const dx=p.x-current.start.x,delta=dx<=-28?1:dx>=28?-1:0,page=current.board.page.page+delta;
    if(page!==current.board.page.page&&page>=0&&page<current.board.page.pageCount){
     apply({type:'signal-page',page,pageSize:current.board.page.pageSize});
    }else draw();return;
   }
   const {board,gesture}=current,release=finishSignalGesture(gesture,p,{paper:board.grid,tray:board.tray,hit:signalHitAt(board,p),elapsed:now()-current.started,fits:current.fits});
   if(release.selected!==undefined)ui.selected=release.selected;
   if(release.action)apply(release.action);
   else{if(release.blankTap){if(ui.hint)closeHint();else if(ui.guide)dismissGuide();}if(release.reason==='overlap')feedback({copy:'这里会重叠\n换个空位再放'});if(release.reason==='outside-paper')feedback({copy:'超出纸面了\n拖回纸面再放'});draw();}
  },
  TouchCancel:cancel,
  Hide(){hidden=true;audio.setHidden(true);cancel();ui.panel=null;journey.suspend();},
  Show(){hidden=false;audio.setHidden(false);resize();syncHint();},
  WindowResize(){cancel();resize();},
 };
 for(const [name,listener]of Object.entries(listeners))wx['on'+name]?.(listener);
 for(const [key,file]of [['sky','play-sky.jpg'],['paper','warm-paper.jpg'],['leather','leather.jpg'],['cardBack','card-back-stars.jpg'],['emblem','envelope-emblem.jpg']]){
  const image=wx.createImage?.()??canvas.createImage?.();if(!image)continue;image.onload=()=>{assets.set(key,image);invalidate();};image.src='assets/'+file;
 }
 for(const [key,asset]of Object.entries(FINISH_COMPONENTS)){
  const image=wx.createImage?.()??canvas.createImage?.();if(!image)continue;image.onload=()=>{assets.set(key,image);invalidate();};image.src='assets/finish-components/'+asset.file;
 }
 let settingsLoading=false,settingsLoaded=false;
 function loadSettings(){
  if(settingsLoading||settingsLoaded)return;settingsLoading=true;ui.settingsFailed=false;
  const fail=()=>{settingsLoading=false;ui.settingsFailed=true;invalidate();};
  const load=()=>{
   const entries=SETTINGS_ART_ASSETS.filter(asset=>settingsResourceIds('play').includes(asset.id));let remaining=entries.length,failed=false;
   const settled=ok=>{failed||=!ok;if(--remaining===0){settingsLoading=false;settingsLoaded=!failed;ui.settingsFailed=failed;}invalidate();};
   for(const asset of entries){
    const image=wx.createImage?.()??canvas.createImage?.();if(!image){settled(false);continue;}
    image.onload=()=>{assets.set(asset.id,image);settled(true);};
    image.onerror=()=>settled(false);image.src='settings-assets/'+asset.file;
   }
  };
  try{if(wx.loadSubpackage)wx.loadSubpackage({name:'settings',success:load,fail});else fail();}catch{fail();}
 }
 for(const [key,file]of [['bodyFont','star-journal.ttf'],['displayFont','storybook-display.ttf']]){
  try{const family=wx.loadFont?.('assets/'+file);if(typeof family==='string'&&family)assets.set(key,family);}catch{}
 }
 resize();
 if(coldResume){coldResume=false;feedback({copy:'已找回上次排布'});updateGuide();refresh();}
 return {state:()=>({...snapshot,ui:{...ui},painted,frame}),destroy(){closed=true;clearTimeout(feedbackTimer);audio.destroy();journey.destroy();for(const [name,listener]of Object.entries(listeners))wx['off'+name]?.(listener);}};
}
function gameInitialPan(id,frame){
 if(id!=='signal:01')return -4;
 const layout=createSignalLayout(frame),u=layout.compact?16:24;return initialCamera({paper:layout.paper,u}).x;
}
function gameInitialPanY(id,frame){
 if(id!=='signal:01')return 0;
 const layout=createSignalLayout(frame),u=layout.compact?16:24;return initialCamera({paper:layout.paper,u}).y;
}
module.exports={createPreview};
