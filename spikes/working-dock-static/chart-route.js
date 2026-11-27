const {createStarChartSession}=require('./chart-session.js');
const {getStarChartLevel}=require('./chart-levels.js');
const {render,rectContains}=require('./chart-presentation.js');
const {STAR_CHART_ART}=require('./chart-art.js');
const {CHART_KEY}=require('./chart-save.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const level=getStarChartLevel('J01');
function createChartRoute(journey,{wx,image}){
 let assets=null,loading=false,page='map',session=null,replay=false,status='',redraw=()=>{},painted=null,transform=null,gesture=null,controls=[];
 const ui={pressed:null,drag:null,trayOffset:0,finishVisual:null,levelTitle:'星图第1关 · '+level.title,completionExitLabel:'返回大厅'};
 const target=()=>journey.chart.finished.length?null:1;
 async function load(){
  for(const name of ['chart-assets','chart-guides'])await new Promise((resolve,reject)=>wx.loadSubpackage({name,success:resolve,fail:reject}));
  const next=new Map();
  await Promise.all(Object.entries(STAR_CHART_ART).filter(([,a])=>a.kind!=='font').map(async([id,a])=>{const [pkg,file]=a.target.split('/');next.set(id,await image(file,pkg));}));
  for(const [id,key]of [['journal','fontFamily'],['count-font','countFontFamily']]){const font=wx.loadFont?.(STAR_CHART_ART[id].target);if(font)next.set(key,font.replace(/^["']|["']$/g,''));}
  return next;
 }
 function open(paint){redraw=paint;cancel();page='map';status=journey.issue||'';if(assets||loading)return;loading=true;load().then(value=>{assets=value;status=journey.issue||'';}).catch(()=>{status='星图素材加载失败，请重试';}).finally(()=>{loading=false;redraw();});}
 function start(){
  if(!assets||journey.issue)return;
  const record=journey.chart,done=record.finished.includes(CHART_KEY),draft=done?null:record.draft;
  const key='dock.chart.session',memory=new Map([[key+'.preferences',JSON.stringify({music:false,sound:false,reducedMotion:true})]]);
  if(draft){memory.set(key,JSON.stringify({...draft.session,recovery:'confirmed'}));if(draft.hints)memory.set(key+'.hints',JSON.stringify(draft.hints));}
  const order=done?record.order:journey.nextOrder();let started=false;
  const storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
  const next=createStarChartSession({level,storage,key,host:{write(request){
   if(!done){
    const current=journey.chart,complete=request.envelope.board.placed.length===level.pieces.length;
    if(!current.finished.includes(CHART_KEY)){
     const nextDraft={key:CHART_KEY,version:1,session:clone(request.envelope)},hints=memory.get(key+'.hints');
     if(hints)nextDraft.hints=JSON.parse(hints);
     journey.saveChart({...current,order:started?current.order:order,finished:complete?[CHART_KEY]:current.finished,draft:complete?null:nextDraft});
    }
   }
   memory.set(key,request.value);
   return {status:'confirmed',attemptId:request.attemptId,completionId:request.completionId,sequence:request.sequence};
  }}});
  if(!done&&!next.flush()){status='保存未确认，已保留上次进度，请重试';return;}
  started=true;session=next;replay=done;page='play';status='';cancel();
 }
 function action(command){
  if(command==='dock-home'){cancel();return 'home';}
  if(command==='chart-retry-assets'){open(redraw);return;}
  if(command==='chart-map'){cancel();page='map';status=journey.issue||'';return;}
  if(command==='chart-start-1'){start();return;}
  if(!session||page==='map')return;
  const id=command.replace(/^chart-/,'');
  if(id==='reference'||id==='guide'||id==='settings-rules'){cancel();session.dispatch({type:'open',overlay:id==='settings-rules'?'guide':id,page:1});return;}
  if(id==='continue'||id==='close'){session.dispatch({type:'close'});return;}
  if(id==='restart'||id==='settings-restart'){cancel();session.dispatch({type:'restart'});page='play';return;}
  if(id.startsWith('guide-page-')){session.dispatch({type:'guide-page',page:Number(id.slice(11))});return;}
  if(id.startsWith('piece-')){session.dispatch({type:'select',id:id.slice(6)});return;}
  if(id==='teaching-skip'){session.dispatch({type:'teaching-hide',skip:true});return;}
  if(['rotate','undo','hint','hint-next','hint-hide','hint-reveal','teaching-hide','retry','restore-old'].includes(id)){session.dispatch({type:id});return;}
 }
 const local=p=>({x:(p.x-transform.x)/transform.scale,y:(p.y-transform.y)/transform.scale});
 const hostPoint=p=>({x:transform.x+p.x*transform.scale,y:transform.y+p.y*transform.scale});
 function down(point){
  if(page!=='play'||!painted||!transform)return false;
  const p=local(point),hit=[...painted.hits].reverse().find(r=>rectContains(p,r));
  if(hit?.id==='guide-swipe'){gesture={mode:'guide',start:p};return true;}
  if(session.snapshot().state.overlay)return false;
  if(hit?.kind==='piece'&&!hit.disabled){
   const piece=painted.drawnPieces.find(r=>r.id===hit.pieceId&&r.zone==='tray'),slot=painted.layout.slots[piece.slot];
   gesture={mode:'pending',id:hit.pieceId,start:p,grab:{x:(p.x-slot.center.x)/slot.unit,y:(p.y-slot.center.y)/slot.unit}};return true;
  }
  if(hit?.id.startsWith('fixed-')){session.dispatch({type:'select',id:hit.id.slice(6)});return true;}
  return false;
 }
 function frame(){const b=painted.layout.board;return {x:b.x,y:b.y,width:b.w,height:b.h};}
 function move(point){
  if(!gesture||!painted)return;
  const p=local(point),g=gesture;
  if(g.mode==='pending'&&Math.hypot(p.x-g.start.x,p.y-g.start.y)>=8){session.dispatch({type:'lift',id:g.id});g.mode='piece';}
  if(g.mode==='piece'){
   ui.drag={id:g.id,center:{x:p.x-g.grab.x*painted.layout.cell,y:p.y-g.grab.y*painted.layout.cell}};
   session.previewDrag(ui.drag.center,frame());
  }
 }
 function up(point){
  if(!gesture)return;move(point);const g=gesture,p=local(point);gesture=null;
  if(g.mode==='guide'){if(Math.abs(p.x-g.start.x)>=30)session.dispatch({type:'guide-page',page:Math.max(1,Math.min(5,(session.snapshot().state.guidePage??1)+(p.x<g.start.x?1:-1)))});return;}
  if(g.mode==='pending')session.dispatch({type:'select',id:g.id});
  if(g.mode==='piece'){
   const result=session.dropDrag(ui.drag.center,frame());
   if(result.complete){session.dispatch({type:'skip-animation'});page='result';}
  }
  ui.drag=null;
 }
 function cancel(){session?.cancelDrag();gesture=null;ui.drag=null;ui.pressed=null;}
 function closeOverlay(){if(!session?.snapshot().state.overlay)return false;cancel();session.dispatch({type:'close'});return true;}
 function settingsMenu(){
  if(!assets||loading)return null;
  if(page==='map')return {mode:'browse'};
  const state=session?.snapshot().state;
  return page==='play'&&state?.phase==='playing'&&!state.overlay?{mode:'play',restartLabel:'重玩本关'}:null;
 }
 function draw(c,v){
  const compact=v.width<350||v.height<700,w=compact?320:390,h=compact?568:844;
  const contentTop=compact?44:70,contentBottom=compact?534:844,safeTop=v.insetTop??0;
  const scale=Math.min((v.width-v.insetLeft-v.insetRight)/w,(v.height-v.insetBottom)/contentBottom,(v.height-v.insetBottom-safeTop)/(contentBottom-contentTop));
  const ox=v.insetLeft+(v.width-v.insetLeft-v.insetRight-w*scale)/2,oy=Math.max(0,safeTop-contentTop*scale);
  const navY=(Math.max(v.navigation?.top??0,(v.navigation?.center??22)-22)-oy)/scale;
  transform={x:(ox-v.offsetX)/v.scale,y:(oy-v.offsetY)/v.scale,scale:scale/v.scale};
  const convert=(id,r)=>({id,action:id==='chart-menu'?'menu':id,label:id,x:transform.x+r.x*transform.scale,y:transform.y+r.y*transform.scale,w:r.w*transform.scale,h:r.h*transform.scale,disabled:!!r.disabled,...(r.kind==='piece'||r.id==='guide-swipe'?{dockDrag:true,dragThrough:true}:{})});
  controls=[];c.save();c.setTransform(v.pixelRatio,0,0,v.pixelRatio,0,0);
  c.fillStyle='#294a4b';c.fillRect(0,0,v.width,v.height);
  const sky=assets?.get('background');if(sky)c.drawImage(sky,0,0,v.width,v.height);
  c.translate(ox,oy);c.scale(scale,scale);
  if(page==='map'){
   const font=assets?.get('fontFamily')||'serif';
   function text(value,r,size=16,color='#543821',face=font){c.font=size+'px "'+face+'"';c.fillStyle=color;c.textAlign='center';c.textBaseline='alphabetic';const m=c.measureText(value);c.fillText(value,r.x+r.w/2,r.y+r.h/2+((m.actualBoundingBoxAscent??size*.8)-(m.actualBoundingBoxDescent??size*.2))/2);}
   function button(id,r,label,disabled=false){const paper=assets?.get('warm-paper-panel');if(paper)c.drawImage(paper,r.x,r.y,r.w,r.h);else{c.fillStyle='#efdbb5';c.fillRect(r.x,r.y,r.w,r.h);}text(label,r,label==='⚙'?24:compact?15:18,'#543821',label==='⚙'?'serif':font);controls.push(convert(id,{...r,disabled}));}
   const top=Math.max(compact?80:130,navY+66/scale);
   text('拼合星图',{x:20,y:top,w:w-40,h:45},compact?26:32,'#fff0cf');
   button('dock-home',{x:16,y:navY,w:112/scale,h:44/scale},'‹ 返回大厅');
   if(settingsMenu())button('chart-menu',{x:16+120/scale,y:navY,w:44/scale,h:44/scale},'⚙');
   if(assets){
    button('chart-start-1',{x:24,y:top+70,w:w-48,h:compact?88:108},'J01 · 窗边第一颗星',!!journey.issue);
    text(journey.chart.finished.length?'已拼合 · 重玩':journey.chart.draft?'继续拼合':'开始拼合',{x:24,y:top+165,w:w-48,h:32},14);
   }else if(!loading)button('chart-retry-assets',{x:w/2-65,y:top+90,w:130,h:44},'重新加载');
   text(status||(loading?'正在打开星图':''),{x:16,y:compact?440:655,w:w-32,h:30},12);painted=null;
  }else{
   c.textAlign='left';c.textBaseline='alphabetic';
   painted=render(c,{width:w,height:h,safeBottom:compact?34:0,navigation:{back:{x:12/scale,y:navY,w:44/scale,h:44/scale},menu:settingsMenu()?{x:64/scale,y:navY,w:44/scale,h:44/scale}:null}},level,session.snapshot(),ui,assets);
   controls=[...painted.hits].reverse().filter(r=>r.id!=='tray-swipe').map(r=>convert(r.id==='back'?'chart-map':r.id==='leave'?'dock-home':'chart-'+r.id,r));
  }
  c.restore();return controls;
 }
 function snapshot(){
  const snap=session?.snapshot(),b=painted?.layout.board,cell=painted?.layout.cell;
  const cells=b?level.pieces.map(p=>{const q=hostPoint({x:b.x+(p.col+.5)*cell,y:b.y+(p.row+.5)*cell});return {id:p.id,row:p.row,col:p.col,px:q.x,py:q.y};}):[];
  return {page,level:1,levelId:'J01',target:target(),replay,finished:[...journey.chart.finished],session:snap,state:snap?.state,saveStatus:snap?.saveStatus,resultStatus:snap?.resultStatus,grid:{cells},pieces:painted?.drawnPieces.map(p=>({...p,...(p.center?{center:hostPoint(p.center)}:{})})),status,loading,controls,parts:painted?.parts,textIssues:painted?.textIssues};
 }
 return {open,action,draw,snapshot,down,move,up,cancel,target,settingsMenu,closeOverlay};
}
module.exports={createChartRoute};
