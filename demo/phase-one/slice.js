import {openJourney,DEFAULT_SLICE_IDS,SLICE_SAVE_KEY,isSliceUnlocked} from './journey.js';
import {createResources} from './resources.js';
import {drawBoard,pointAction,hitAt,boardHeight,WIDTH,HEIGHT,OPENING_HULL_SPEC} from './slice-view.js';
import {phaseOneCatalog} from './catalog.js';
import {strokeSegment,cabinPreview,paperPan,signalHitAt,beginSignalGesture,updateSignalGesture,finishSignalGesture} from './slice-input.js';
import {OPENING_IDS,OPENING_SAVE_KEY,PRACTICE_IDS} from './opening.js';
import {rulesHelp} from './rules-help.js';

const $=id=>document.getElementById(id),canvas=$('board'),ctx=canvas.getContext('2d');
const titles={packing:'船舱拼装',jigsaw:'拼合星图',convoy:'星港编队',bridge:'陨石立交',signal:'星讯编织'};
const goals={packing:'让所有伙伴坐进船舱',jigsaw:'把旅图拼回完整的模样',convoy:'铺通轨道，让小艇按序归队',bridge:'上层铺桥，下层留一条空路',signal:'选七张纸卡，每条缝两对符号相同'};
const source=path=>new URL('../../'+path,import.meta.url).href;
const manifest={
 sky:{src:source('assets/art/journal-native/play-sky.jpg'),width:720,height:1280},
 paper:{src:source('assets/art/journal-native/crumpled-paper.jpg'),width:683,height:1024},
 hull:{src:source('assets/art/phase-one/pk-cabin-single.png'),width:OPENING_HULL_SPEC.width,height:OPENING_HULL_SPEC.height},
 picture:{src:source('assets/art/journal-native/postcard-1.jpg'),width:819,height:1024},
 boat:{src:source('assets/art/journal-source/starport-convoy/runtime/boat-hull.webp'),width:256,height:151},
 crate:{src:source('assets/art/journal-source/starport-convoy/runtime/cargo-crate.webp'),width:192,height:199},
};
const requirements=kind=>['sky','paper',...(kind==='packing'?(journey?.currentGame.level.width===2&&journey?.currentGame.level.height===2?['hull']:[]):({jigsaw:['picture'],convoy:['boat','crate']}[kind]??[]))];
const ui={selected:null,reference:false,bridgeLower:false,bridgeYaw:0,packingPage:0,cabinPreview:null,signalPan:null,signalPreview:null,signalHint:null,erase:false,stroke:[],runFrame:0};
let journey=null,diagram=null,gesture=null,contacts=new Set(),serial=0,ready=false,hidden=false,message='',resources=null,panel=null;
let signalCheck=0,signalOffer=null,restoreNoticeTimer;
const unsavedSignalMessage={exit:'这次排布还没存好',reset:'新局还没存好','restore-reset':'旧局还没存好',result:'来信还没存好',hint:'指引还没存好'};
const params=new URLSearchParams(location.search),opening=document.body.dataset.route==='opening';
const practice=opening&&PRACTICE_IDS.includes(params.get('practice'))?params.get('practice'):null;
const routeIds=practice?[practice]:opening?OPENING_IDS:DEFAULT_SLICE_IDS;
const routeKey=practice?`${OPENING_SAVE_KEY}:practice:${practice}`:opening?OPENING_SAVE_KEY:SLICE_SAVE_KEY;
const testName=params.get('test');
const baseKey=testName?`${routeKey}:test:${testName.replace(/[^\w-]/g,'').slice(0,60)}`:routeKey;
const recovery=new URLSearchParams(location.search).get('recovery');
let key=recovery&&/^[a-z0-9-]{1,80}$/.test(recovery)?`${baseKey}:recovery:${recovery}`:baseKey;
function release(image){image.onload=image.onerror=null;image.remove();image.removeAttribute('src');}
resources=createResources({manifest,load:item=>new Promise((resolve,reject)=>{
 const image=new Image();const timer=setTimeout(()=>{image.onload=image.onerror=null;image.removeAttribute('src');reject(Error('资源加载超时'));},12000);
 image.onload=async()=>{try{await image.decode();clearTimeout(timer);resolve(image);}catch(error){clearTimeout(timer);reject(error);}};image.onerror=()=>{clearTimeout(timer);reject(Error('资源暂时无法读取'));};image.src=item.src;
}),release,onChange:()=>{if(!ready)$('loading-text').textContent=`正在准备这一站… ${resources?.status().ready??0}/${resources?.status().total??0}`;}});
function cancelGesture(){const ids=[...contacts];contacts.clear();if(gesture?.mode==='orbit')ui.bridgeYaw=gesture.yaw;gesture=null;ui.stroke=[];ui.signalPan=null;ui.signalPreview=null;for(const id of ids)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);if(ready)paint();}
function report(result){if(result?.reason&&result.ok===false)message=({ 'invalid-or-unchanged-action':'这里暂时放不下，原局面已保留。','wrong-turn':'朝向还不对，转一转再试。','wrong-slot':'这片属于另一个位置，再看看图案。','occupied-slot':'这个位置已经有拼片。','outside-tolerance':'请把碎片拖到拼图区的落点。','ambiguous-slot':'落点在两格之间，请再移近一点。','result-pending':'成果正在等待保存，请先重试保存。','locked-or-outside-slice':'先完成前一站，再来这里。','invalid-action':'这一步没有改变局面。'}[result.reason]??( /[\u3400-\u9fff]/.test(result.reason)?result.reason:'这一步没有改变局面。'));else message='';}
function makeButton(id,label,fn,{disabled=false,primary=false,pressed}={}){const b=document.createElement('button');b.id=id;b.textContent=label;b.disabled=disabled;if(primary)b.className='primary';if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));b.onclick=fn;return b;}
function takeAction(action){if(!ready||hidden||panel||journey?.view!=='play'||journey.saveIssue)return;clearRestoreNotice();cancelGesture();ui.cabinPreview=null;try{const result=journey.action(action);report(result);if(action.type==='read'&&result.ok&&journey.view==='play'&&result.reason)message=result.reason;if(journey.currentGame.kind==='jigsaw')ui.selected=journey.session.state.selected;if(result.ok&&!['pan','signal-page'].includes(action.type))syncSignalHint();refresh();}catch{message='这一步无法提交，局面仍保留。';render();}}
function resetPresentation(){clearRestoreNotice();closeSignalDrawer();Object.assign(ui,{selected:null,reference:false,bridgeLower:false,bridgeYaw:0,packingPage:0,cabinPreview:null,signalPan:null,erase:false,stroke:[],runFrame:0});if(journey.currentGame.kind==='jigsaw')ui.selected=journey.session.state.selected;}
function clearRestoreNotice(){clearTimeout(restoreNoticeTimer);restoreNoticeTimer=null;}
function showRestored(){
 clearRestoreNotice();
 restoreNoticeTimer=setTimeout(()=>{restoreNoticeTimer=null;if(ready)render();},1800);
}
function closePanel(){panel=null;if($('panel').open)$('panel').close();}
function openPanel(kind){
 if(!ready||hidden||journey.view!=='play'||journey.data.pendingResult||journey.saveIssue)return;
 cancelGesture();ui.cabinPreview=null;message='';panel=kind;
 if(journey.currentGame.kind==='signal'){++signalCheck;journey.pauseSignalHint();}
 const help=kind==='help'?rulesHelp(journey.currentGame):kind==='restart'?{title:'重新开始这一关？',paragraphs:['本关会回到初始布局，当前摆放、操作步数和撤销记录会清空。','已完成的关卡和已有成果保留；本关已有的辅助标记也会保留。']}:{title:'本关设置',paragraphs:['想换个思路，可以从初始布局重新开始。']};
 $('panel-title').textContent=help.title;$('panel-body').replaceChildren(...help.paragraphs.map(text=>{const p=document.createElement('p');p.textContent=text;return p;}));
 const actions=$('panel-actions');actions.replaceChildren();
 if(kind==='settings')actions.append(makeButton('restart','重玩本关',()=>openPanel('restart'),{disabled:!!journey.warning}));
 if(kind==='restart')actions.append(makeButton('restart-confirm','确认重开',()=>{
  if(panel!=='restart'||!ready||hidden||journey.warning||journey.data.pendingResult)return;
  closePanel();cancelGesture();const result=journey.action({type:'reset'});report(result);
  if(result.ok||result.reason==='unchanged'){resetPresentation();message='已回到本关初始布局。';$('content').scrollTop=0;}
  refresh();
 },{disabled:!!journey.warning}));
 if(kind!=='help'&&journey.warning){const p=document.createElement('p');p.textContent='请先重试保存或另存当前试航，再重开本关。';$('panel-body').append(p);}
 actions.append(makeButton('panel-close',kind==='restart'?'保留当前局面':'继续游戏',()=>{
  closePanel();syncSignalHint();render();
 },{primary:true}));
 render();if(!$('panel').open)$('panel').showModal();$('panel-body').scrollTop=0;$('panel-close').focus();
}

function tool(id,label,action,options){const button=makeButton(id,label,typeof action==='function'?action:()=>takeAction(action),options);$('tools').append(button);return button;}
function closeSignalDrawer(){
 ++signalCheck;
 journey?.cancelSignalHint();
 ui.signalHint=null;ui.signalStep=null;signalOffer=null;
}
function syncSignalHint(){
 if(!ui.signalHint||panel||hidden)return;
 if(journey.view!=='play'){closeSignalDrawer();return;}
 const current=journey.signalHintStatus();
 if(ui.signalStep&&current.status==='replay')return;
 if(ui.signalStep){ui.signalStep=null;ui.signalHint='relation';}
 const check=++signalCheck;
 signalOffer=current;
 if(current.status==='eligible')void journey.prepareSignalHint().then(result=>{
  if(check!==signalCheck||!ui.signalHint)return;
  signalOffer=result;
  render();
 });
}
const signalHint=document.createElement('aside'),signalHintCopy=document.createElement('div');
const signalHintStage=document.createElement('small'),signalHintText=document.createElement('p');
signalHint.id='signal-hint-card';signalHint.hidden=true;
signalHintText.setAttribute('aria-live','polite');
signalHintCopy.className='signal-hint-copy';
signalHintCopy.append(signalHintStage,signalHintText);
const signalHintMore=makeButton('signal-hint-more','再给一点',()=>{
 if(gesture)return;
 if(ui.signalHint==='observe')ui.signalHint='relation';
 else{
  const result=journey.revealSignalHint();
  if(result.status==='step'){ui.signalHint='step';ui.signalStep=result;}
  signalOffer=result;
 }
 render();
});
const signalHintClose=makeButton('signal-hint-close','×',()=>{
 if(!gesture){closeSignalDrawer();render();$('signal-hint')?.focus();}
});
signalHintClose.setAttribute('aria-label','关闭提示');
signalHint.append(signalHintCopy,signalHintMore,signalHintClose);
document.querySelector('header').append(signalHint);

function paint(){if(!ready||journey?.view!=='play')return;const height=boardHeight(journey.currentGame),ratio=Math.min(devicePixelRatio||1,2);if(canvas.height!==height*ratio||canvas.width!==WIDTH*ratio){canvas.width=WIDTH*ratio;canvas.height=height*ratio;}ctx.setTransform(ratio,0,0,ratio,0,0);const session=gesture?.signal?{...gesture.session}:journey.session;if(ui.signalPan)session.state={...session.state,camera:ui.signalPan};diagram=drawBoard(ctx,{game:journey.currentGame,session,assets:resources,ui});$('board-note').textContent=diagram.note;if(diagram.caption)$('goal').textContent=restoreNoticeTimer&&journey.currentGame.kind==='signal'?'已找回上次排布':diagram.caption;
 if(ui.signalStep&&!signalHint.hidden){
  const {id,text:instruction}=ui.signalStep;
  const text=diagram.hintDirection?`把 ${id} 卡拖到落点。向${diagram.hintDirection}移纸查看。`:instruction;
  if(signalHintText.textContent!==text)signalHintText.textContent=text;
 }
}
function renderTools(){
 const game=journey.currentGame,s=journey.session.state,kind=game.kind;$('tools').replaceChildren();
 const blocked=!!(journey.data.pendingResult||journey.saveIssue);
 tool('undo','撤销',()=>{cancelGesture();ui.cabinPreview=null;report(journey.undo());if(kind==='jigsaw')ui.selected=journey.session.state.selected;syncSignalHint();refresh();},{disabled:blocked});
 const selectedPiece=kind==='packing'?game.level.pieces.find(p=>p.id===ui.selected):null;
 if(['packing','jigsaw','signal','bridge'].includes(kind))tool('rotate','转向',{type:'rotate',id:ui.selected,...(kind==='bridge'?{axis:'Z'}:{})},{disabled:blocked||!ui.selected||!!selectedPiece?.locked||!!selectedPiece?.heavy});
 if(['packing','signal','bridge'].includes(kind))tool('return-piece','收回',{type:'return',id:ui.selected},{disabled:blocked||!ui.selected||!!selectedPiece?.locked});
 if(kind==='packing'){
  if(diagram.page?.pageCount>1){
   tool('packing-prev','上一页伙伴',()=>{ui.packingPage=diagram.page.page-1;render();},{disabled:diagram.page.page===0});
   tool('packing-next','下一页伙伴',()=>{ui.packingPage=diagram.page.page+1;render();},{disabled:diagram.page.page>=diagram.page.pageCount-1});
  }
  for(const cabin of diagram.cabins??[]){
   tool(`cabin-preview-${cabin.index}`,diagram.cabins.length===1?'预览转舱':`预览${cabin.index+1}号舱`,()=>{cancelGesture();ui.cabinPreview=cabinPreview(game,journey.session,cabin.index);message=ui.cabinPreview?.reason||'虚影是转动后的落点；确认后才转舱。';render();},{disabled:blocked});
   if(game.level.clutch)tool(`cabin-hold-${cabin.index}`,cabin.held?'松开舱锁':`锁住${cabin.index+1}号舱`,{type:'holdCabin',index:cabin.index},{disabled:blocked});
  }
  if(ui.cabinPreview){
   tool('cabin-turn','确认转舱',{type:'turnCabin',index:ui.cabinPreview.index},{primary:true,disabled:blocked||!ui.cabinPreview.state});
   tool('cabin-cancel','取消预览',()=>{ui.cabinPreview=null;message='';render();});
  }
 }
 if(kind==='jigsaw'){
  tool('reference',ui.reference?'收起参考':'参考图',()=>{ui.reference=!ui.reference;render();},{pressed:ui.reference});
  if(diagram.page.pageCount>1){tool('page-prev','上一页',{type:'page',page:s.page-1},{disabled:s.page===0});tool('page-next','下一页',{type:'page',page:s.page+1},{disabled:s.page>=diagram.page.pageCount-1});}
 }
 if(kind==='bridge'){tool('observe',ui.bridgeLower?'看两层':'看下层',()=>{ui.bridgeLower=!ui.bridgeLower;render();},{pressed:ui.bridgeLower});tool('trial','试跑',{type:'trial'},{primary:true,disabled:blocked});}
 if(kind==='signal'){
  tool('signal-hint','提示',()=>{if(!gesture&&!ui.signalHint){ui.signalHint='observe';syncSignalHint();render();}},{disabled:blocked,pressed:!!ui.signalHint});
  for(const [direction,arrow,label,dx,dy] of [['up','↑','向上移纸',0,-3],['down','↓','向下移纸',0,3],['left','←','向左移纸',-3,0],['right','→','向右移纸',3,0]]){
   tool(`pan-${direction}`,arrow,{type:'pan',dx,dy},{disabled:blocked}).setAttribute('aria-label',label);
  }
  if(diagram.page.pageCount>1)tool('hand-page','换页',{type:'signal-page',page:(diagram.page.page+1)%diagram.page.pageCount},{disabled:blocked}).setAttribute('aria-label','换一页手牌');
  tool('read','✧ 译读',{type:'read'},{primary:true,disabled:blocked});
 }
 if(kind==='convoy'){tool('erase',ui.erase?'改为铺轨':'改为擦除',()=>{ui.erase=!ui.erase;render();},{pressed:ui.erase,disabled:blocked});tool('run','▶ 试运行',{type:'run'},{primary:true,disabled:blocked});}
}
function render(){
 if(!journey)return;
 const data=journey.data,view=journey.view,game=journey.currentGame,issue=journey.saveIssue;document.body.dataset.kind=view==='play'?game.kind:'route';
 if(view!=='play'&&ui.signalHint)closeSignalDrawer();
 signalHint.hidden=view!=='play'||game.kind!=='signal'||!ready||!ui.signalHint;
 if(!signalHint.hidden){
  const stage=ui.signalHint,offer=signalOffer;
  signalHintStage.textContent=stage==='observe'?'观察 1/3':stage==='relation'?'关系 2/3':'具体一步 3/3';
  if(offer?.notify)signalHintStage.textContent+=' · 有一步指引可查看';
  if(stage==='observe')signalHintText.textContent='看看纸卡上还空着的边。';
  if(stage==='relation')signalHintText.textContent=({
   read:'七张已接好，现在可以译读。',
   done:offer?.canRead?'这一步已接好，可以译读。':'这一步已完成，继续比对两对图案。',
   timeout:'先比对空边上的两对图案。',
  })[offer?.status]??'同一条缝的两对图案都要相同。';
  signalHintMore.hidden=!!issue||stage==='step'||stage==='relation'&&!['available','replay'].includes(offer?.status);
  signalHintMore.textContent=stage==='observe'?'再给一点':offer?.status==='replay'?'回看指引':'看一步';
  signalHintClose.disabled=!!issue;
 }
 $('session-nav').hidden=view!=='play'||!ready;$('settings').disabled=!!(data.pendingResult||issue);$('help').disabled=$('settings').disabled;
 $('notice').textContent=(game?.kind==='signal'&&issue?.status!=='protected'&&
  (issue?.kind==='acknowledge'?'来信已存好，返回还没确认':issue?.status==='unsaved'&&unsavedSignalMessage[issue.kind]))||journey.warning||message;
 $('notice').hidden=!$('notice').textContent;
 $('retry-save').hidden=!journey.warning||journey.blocked;
 $('retry-save').textContent='重试';
 $('retry-save').onclick=()=>{
  if(journey.retrySave(issue?.id??null)){
   if(issue?.kind==='reset')message='已回到本关初始布局。';
   if(issue?.kind==='restore-reset'){resetPresentation();showRestored();}
   if(issue?.kind==='hint'){
    ui.signalStep=journey.revealSignalHint();
    ui.signalHint='step';
    signalOffer=null;
   }else syncSignalHint();
  }
  refresh();
 };
 $('save-recovery').hidden=journey.blocked||!(issue?.kind==='exit'||issue?.kind==='reset'||issue?.kind==='hint'&&issue.status==='unsaved');
 $('save-recovery').textContent=issue?.kind==='reset'?'恢复旧局':'继续玩';
 $('save-recovery').onclick=()=>{
  if(issue?.kind==='exit'&&journey.continueAfterFailedExit(issue.id)){message='';syncSignalHint();}
  if(issue?.kind==='reset'&&journey.restoreBeforeFailedReset(issue.id)){resetPresentation();showRestored();}
  if(issue?.kind==='hint'&&journey.continueAfterFailedHint(issue.id)){closeSignalDrawer();}
  refresh();
 };
 $('save-copy').hidden=!journey.blocked;$('exit').hidden=view!=='play'||!!issue;$('exit').disabled=!!data.pendingResult;
 $('acknowledge').disabled=!!issue;
 $('acknowledge').textContent=game?.kind==='signal'?'收好返航':'收好成果，返回航线';
 $('route').hidden=view!=='route'||!ready;$('play').hidden=view!=='play'||!ready;$('result').hidden=view!=='result'||!ready;$('tools').hidden=view!=='play'||!ready;$('loading').hidden=ready;
 if(!ready)return;
 $('scope').textContent=practice?'专项操作验证 · 测试配置与现有净图':opening?'开场16关开发切片 · 非正式主线':'开发切片 · 五道代表配置，非正式150关';
 const sky=resources.get('sky');if(sky&&$('sky').firstChild!==sky)$('sky').replaceChildren(sky);
 if(view==='route'){
  document.querySelector('.eyebrow').textContent=practice?'星际拼客 · 专项验证':opening?'星际拼客 · 开场十六站':'星际拼客 · 五站试航';
  $('title').textContent=Object.keys(data.cleared).length===data.ids.length?'每一站都有了你的足迹':'沿着航线，慢慢出发';$('goal').textContent='每一站有自己的玩法；随时离开，下次继续。';
  const intro=document.createElement('p');intro.className='route-intro';intro.textContent=opening?`${data.ids.length}道配置 · 已完成${Object.keys(data.cleared).length}道`:'五道代表配置 · 依次体验与恢复';$('route').replaceChildren(intro);
  const first=data.ids.find(id=>!data.cleared[id]);
  if(opening&&first){const b=makeButton('continue',`继续第${data.ids.indexOf(first)+1}站`,()=>enter(first),{primary:true});b.className='stop next';$('route').append(b);}
  for(const [index,id]of data.ids.entries()){
   const entry=phaseOneCatalog.get(id),done=data.cleared[id]===true,can=isSliceUnlocked(data,id),resume=!!data.sessions[id]&&!done;
   const b=makeButton(opening?`stop-${id.replace(':','-')}`:`stop-${entry.kind}`,titles[entry.kind],()=>enter(id),{disabled:!can});b.className=`stop${id===first?' next':''}`;b.dataset.level=id;
   const n=document.createElement('span');n.className='number';n.textContent=String(index+1);
   const words=document.createElement('span');words.className='words';const title=document.createElement('strong');title.textContent=titles[entry.kind];const caption=document.createElement('small');caption.textContent=`${entry.localId} · ${entry.title}`;words.append(title,caption);
   const state=document.createElement('span');state.className='state';state.textContent=done?'重玩':resume?'继续':can?'出发':'待抵达';b.replaceChildren(n,words,state);$('route').append(b);
  }
 }else{
  const entry=phaseOneCatalog.get(game.id);document.querySelector('.eyebrow').textContent=opening?`${practice?'专项验证':`第${data.ids.indexOf(game.id)+1}站 / ${data.ids.length}`} · ${entry.localId} · ${titles[game.kind]}`:'星际拼客 · 五站试航';
  $('title').textContent=opening?entry.title:titles[game.kind];$('goal').textContent=goals[game.kind];
  if(view==='play'){paint();renderTools();}
  else{
   const p=data.pendingResult;
   $('result-title').textContent=({packing:'伙伴们坐稳了',jigsaw:'旅图完整了',convoy:'小艇都已归队',bridge:'上下两路都通了',signal:'星讯已经译读'}[game.kind]);
   const detail=issue?.kind==='result'?'保存确认后可收好星讯。':p.first?'这一站已记入旅途。':'重玩已完成，已有成果继续保留。';
   $('result-detail').textContent=`${p.independent?'独立完成':'辅助完成'} · ${detail}`;
  }
 }
}
async function refresh(retry=false){
 if(!journey||hidden)return;const request=++serial,kind=journey.view==='route'?null:journey.currentGame?.kind;
 ready=false;render();$('retry-load').hidden=true;
 const result=await (retry?resources.retry():resources.enter(requirements(kind)));if(request!==serial||hidden)return;
 ready=result.ok;if(!ready){$('loading-text').textContent='这一站的素材暂未准备好，原局面仍保留。';$('retry-load').hidden=false;}render();
}
async function enter(id){closePanel();cancelGesture();const saved=journey.data,continuing=!!saved.sessions[id]&&!saved.cleared[id];ready=false;render();const result=await journey.enter(id);report(result);if(result.ok){resetPresentation();$('content').scrollTop=0;if(continuing&&journey.currentGame.kind==='signal')showRestored();}await refresh();}
function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*WIDTH/r.width,y:(e.clientY-r.top)*(diagram?.height??HEIGHT)/r.height};}
function consumeStroke(active,p){
 if(active.invalid)return;
 const segment=strokeSegment(diagram.grid,active.last??active.from,p);active.last=p;
 if(!segment.ok){active.invalid=true;return;}
 for(const cell of segment.cells){const last=ui.stroke.at(-1);if(!last||last[0]!==cell[0]||last[1]!==cell[1])ui.stroke.push(cell);}
}
function gridCell(p){const g=diagram?.grid;if(!g)return null;const x=Math.floor((p.x-g.x)/g.u),y=Math.floor((p.y-g.y)/g.u);return x>=0&&x<g.cols&&y>=0&&y<g.rows?[x,y]:null;}
canvas.addEventListener('pointerdown',e=>{
 if(!ready||hidden||panel||journey.view!=='play'||journey.data.pendingResult||journey.saveIssue||ui.cabinPreview)return;
 const kind=journey.currentGame.kind,p=point(e);
 if(kind==='signal'){
  if(gesture)return;
  const hit=signalHitAt(diagram,p),session=journey.session;
  const active=beginSignalGesture(hit,p,diagram.grid,session.state,8*WIDTH/canvas.getBoundingClientRect().width);
  if(!active)return;
  canvas.setPointerCapture(e.pointerId);contacts.add(e.pointerId);e.preventDefault();
  gesture={...active,signal:true,pointerId:e.pointerId,started:e.timeStamp,session};
  return;
 }
 canvas.setPointerCapture(e.pointerId);contacts.add(e.pointerId);e.preventDefault();
 if(contacts.size>1){if(gesture?.mode==='orbit')ui.bridgeYaw=gesture.yaw;gesture=null;ui.signalPan=null;ui.stroke=[];paint();return;}
 const hit=hitAt(diagram,p);gesture={id:e.pointerId,from:p,to:p,hit,drag:false};
 const observe=diagram.observation;
 if(kind==='bridge'&&hit?.type!=='piece'&&observe&&p.x>=observe.x&&p.x<=observe.x+observe.w&&p.y>=observe.y&&p.y<=observe.y+observe.h){gesture.mode='orbit';gesture.yaw=ui.bridgeYaw;}
 if(journey.currentGame.kind==='convoy'){const cell=gridCell(p);ui.stroke=cell?[cell]:[];}
});
canvas.addEventListener('pointermove',e=>{
 if(!gesture||contacts.size!==1||(gesture.signal?gesture.pointerId:gesture.id)!==e.pointerId)return;
 const p=point(e);gesture.to=p;
 if(gesture.signal){
  const rules=journey.currentGame.rules;
  updateSignalGesture(gesture,p,diagram.grid,(id,pose)=>rules.fits(gesture.session.state,id,pose));
  if(gesture.drag&&gesture.mode==='pan'){
   const delta=paperPan(diagram.grid,gesture.from,p);
   if(delta)ui.signalPan={x:gesture.camera.x+delta.dx,y:gesture.camera.y+delta.dy};
  }
  ui.signalPreview=gesture.preview;
  if(gesture.drag)paint();
  return;
 }
 gesture.drag ||= Math.hypot(p.x-gesture.from.x,p.y-gesture.from.y)>5;
 if(gesture.mode==='orbit'&&gesture.drag){ui.bridgeYaw=gesture.yaw+(p.x-gesture.from.x)*.012;paint();return;}
 if(journey.currentGame.kind==='convoy'){consumeStroke(gesture,p);paint();}
});
canvas.addEventListener('pointerup',e=>{
 if(gesture?.signal&&gesture.pointerId!==e.pointerId)return;
 const active=gesture,only=contacts.size===1;contacts.delete(e.pointerId);gesture=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
 if(active?.signal){
  ui.signalPan=null;ui.signalPreview=null;
  if(hidden)return;
  const to=point(e),hit=signalHitAt(diagram,to),session=journey.session,game=journey.currentGame;
  const result=finishSignalGesture(active,to,{paper:diagram.grid,tray:diagram.tray,hit,elapsed:e.timeStamp-active.started,fits:(id,pose)=>game.rules.fits(session.state,id,pose)});
  if(result.blankTap){
   if(ui.signalHint){closeSignalDrawer();render();return;}
   const placement=pointAction(game,session,diagram,{hit,to,drag:false,selected:ui.selected});
   if(placement.action){takeAction(placement.action);return;}
  }
  if(result.selected)ui.selected=result.selected;
  if(result.action)takeAction(result.action);else render();
  return;
 }
 if(!active||!only||active.id!==e.pointerId||hidden)return;
 const to=point(e),drag=active.drag||Math.hypot(to.x-active.from.x,to.y-active.from.y)>5;
 if(active.mode==='orbit'){if(drag)ui.bridgeYaw=active.yaw+(to.x-active.from.x)*.012;render();return;}
 if(active.hit?.type==='fixed-piece'){message='固定伙伴不能单独移动，会随所在船舱一起转动。';render();return;}
 if(journey.currentGame.kind==='bridge'&&active.hit?.type==='piece'&&active.hit.placed&&!drag){ui.selected=active.hit.id;takeAction({type:'rotate',id:active.hit.id,axis:'Z'});return;}
 if(journey.currentGame.kind==='convoy'){consumeStroke(active,to);if(active.invalid){ui.stroke=[];message='笔画越出棋盘，已保留原轨道。';render();return;}}
 const result=pointAction(journey.currentGame,journey.session,diagram,{...active,to,drag,selected:ui.selected,stroke:ui.stroke,erase:ui.erase,reference:ui.reference});ui.stroke=[];
 if(Object.hasOwn(result,'selected'))ui.selected=result.selected;
 if(result.action)takeAction(result.action);else{message='';render();}
});
canvas.addEventListener('pointercancel',e=>{if(!gesture?.signal||gesture.pointerId===e.pointerId)cancelGesture();});
canvas.addEventListener('lostpointercapture',e=>{if(gesture&&(!gesture.signal||gesture.pointerId===e.pointerId))cancelGesture();});
canvas.addEventListener('keydown',e=>{if(panel)return;if(e.key==='Escape'){cancelGesture();ui.cabinPreview=null;message='';render();}if(e.key==='r'){e.preventDefault();$('rotate')?.click();}if(e.key==='z'){e.preventDefault();$('undo')?.click();}});
$('settings').onclick=()=>openPanel('settings');$('help').onclick=()=>openPanel('help');
$('panel').addEventListener('cancel',e=>{e.preventDefault();closePanel();syncSignalHint();render();});
$('panel').addEventListener('keydown',e=>{
 if(e.key!=='Tab')return;
 const buttons=[...$('panel').querySelectorAll('[tabindex="0"],button:not(:disabled)')],index=buttons.indexOf(document.activeElement);
 if(!buttons.length)return;e.preventDefault();buttons[(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
});
$('exit').onclick=()=>{clearRestoreNotice();cancelGesture();report(journey.exit());refresh();};
$('acknowledge').onclick=()=>{report(journey.acknowledgeResult());refresh();};
$('scope').before(makeButton('save-recovery','继续游戏',()=>{}));
$('save-recovery').hidden=true;
$('save-copy').onclick=async()=>{
 cancelGesture();
 const token=`${Date.now().toString(36)}-${crypto.randomUUID()}`,nextKey=`${baseKey}:recovery:${token}`,bytes=JSON.stringify(journey.data);
 try{
  if(localStorage.getItem(nextKey)!==null)throw Error('Copy key occupied');
  localStorage.setItem(nextKey,bytes);if(localStorage.getItem(nextKey)!==bytes)throw Error('Copy was not confirmed');
  const restored=await openJourney({storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},key:nextKey,ids:routeIds});
  if(restored.blocked)throw Error('Copy cannot be restored');
  journey=restored;key=nextKey;const url=new URL(location.href);url.searchParams.set('recovery',token);history.replaceState(null,'',url);
  message='当前试航已另存，原记录保持不变。';await refresh();
 }catch{message='另存尚未成功，当前局面仍在内存中，请稍后重试。';render();}
};$('retry-load').onclick=()=>refresh(true);
function suspend(){if(hidden)return;hidden=true;closePanel();closeSignalDrawer();cancelGesture();ui.cabinPreview=null;++serial;ready=false;journey?.suspend();resources.enter([]);}
function resume(){hidden=false;refresh();}
window.addEventListener('blur',suspend);window.addEventListener('focus',resume);window.addEventListener('pagehide',suspend);window.addEventListener('pageshow',()=>{if(hidden)resume();});
document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume());
window.addEventListener('resize',()=>{cancelGesture();const ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(WIDTH*ratio);canvas.height=Math.round(HEIGHT*ratio);if(ready)paint();});
window.advanceTime=ms=>{if(!hidden&&!panel&&journey?.view==='play'&&journey.currentGame?.kind==='convoy'){ui.runFrame+=Math.floor(ms/550);paint();}};
window.render_game_to_text=()=>JSON.stringify({scope:practice?'opening-practice':opening?'opening-sixteen-development-slice':'five-station-development-slice',ids:routeIds,view:journey?.view??'loading',ready,hidden,panel,assisted:journey?.session?.assisted??false,saveKey:key,warning:journey?.warning??'',blocked:journey?.blocked??false,current:journey?.data.current??null,cleared:journey?.data.cleared??{},pendingResult:journey?.data.pendingResult??null,kind:journey?.currentGame?.kind??null,state:journey?.session?.state??null,moves:journey?.session?.moves??journey?.session?.state?.moves??0,historyLength:journey?.session?.history?.length??journey?.session?.state?.history?.length??0,selected:ui.selected,gesture:gesture?{from:gesture.from,to:gesture.to,mode:gesture.mode}:null,ui:{reference:ui.reference,erase:ui.erase,bridgeLower:ui.bridgeLower,bridgeYaw:ui.bridgeYaw,packingPage:ui.packingPage,cabinPreview:ui.cabinPreview},resources:resources.status(),diagram,coordinates:'Canvas logical size from diagram.width/height; x right, y down; DOM canvasRect converts to screen.',canvasRect:canvas.getBoundingClientRect().toJSON()});
try{journey=await openJourney({storage:{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)},key,ids:routeIds});if(journey.currentGame?.kind==='jigsaw')ui.selected=journey.session.state.selected;if(journey.view==='play'&&journey.currentGame?.kind==='signal')showRestored();await refresh();}
catch{message='开发切片暂时无法打开，请刷新重试。';$('loading-text').textContent=message;}
