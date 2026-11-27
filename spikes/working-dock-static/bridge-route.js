const {BRIDGE_LEVELS}=require('./bridge-levels.js');
const {createBridge}=require('./bridge-model.js');
const {render}=require('./bridge-presentation.js');
const {project,unproject,contains}=require('./bridge-geometry.js');
const {pane,label,toolButton}=require('./bridge-art.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const fresh=game=>({key:game.level.id,rulesVersion:game.level.rulesVersion,revision:game.level.revision,session:game.createSession()});
const names={back:'map',exit:'map',trial:'run','layer-down':'layer-0','layer-up':'layer-1'};
const reasonText={bounds:'伸出工作台 · 原位保留',overlap:'构件重叠 · 原位保留',layer:'这层放不下 · 原位保留',thick:'构件过厚 · 换个方向',unchanged:'位置未改变'};
function createBridgeRoute(journey,{wx,image}){
 let assets=null,loading=false,redraw=()=>{},page='map',game=null,board=null,replay=false,status='',selected=null,layer=0,observe='overall';
 let painted=null,transform=null,grid=null,gesture=null,controls=[],hint=null;
 const ui={exitLabel:'返回地图',orientationHelp:'选中后点落点 · 点构件表面转向',screen:'play',panel:null,guidePage:0,cut:0,view:0,drag:null,candidate:null,teachDismissed:false};
 const target=()=>BRIDGE_LEVELS[journey.bridge.finished.length]?.number??null;
 async function load(){
  await new Promise((resolve,reject)=>wx.loadSubpackage({name:'bridge-assets',success:resolve,fail:reject}));
  const files=[['sky','sky.jpg'],['paper','paper.jpg'],['emblem','bridge-emblem.png']];
  for(const n of ['leather-base','leather-tool','leather-tool-disabled','leather-tool-pressed','tool-hint','tool-rotate','tool-undo'])files.push([n,n+'.png']);
  for(const size of [320,390])for(let i=1;i<=3;i++)files.push([`guide-0${i}-${size}`,`guide-0${i}-${size}.png`]);
  const next=new Map(await Promise.all(files.map(async([k,f])=>[k,await image(f,'bridge-assets')])));
  for(const [key,file]of [['bodyFont','bridge-journal.ttf'],['displayFont','bridge-display.ttf']]){const font=wx.loadFont?.('bridge-assets/'+file);if(font)next.set(key,font);}
  return next;
 }
 function open(paint){redraw=paint;page='map';cancel();status=journey.issue||'';if(assets||loading)return;loading=true;load().then(value=>{assets=value;status=journey.issue||'';}).catch(()=>{status='立交素材加载失败，请重试';}).finally(()=>{loading=false;redraw();});}
 function write(value){try{journey.saveBridge(value);return true;}catch{status='保存未确认，已保留上次进度，请重试';return false;}}
 function start(number){
  const definition=BRIDGE_LEVELS.find(l=>l.number===number),record=journey.bridge;
  if(!assets||!definition||journey.issue||number>record.finished.length+1)return;
  const nextGame=createBridge(definition),done=record.finished.includes(definition.id),next=done?fresh(nextGame):record.draft?.key===definition.id?clone(record.draft):fresh(nextGame);
  if(!done&&!write({...record,order:journey.nextOrder(),draft:next}))return;
  game=nextGame;board=next;replay=done;page='play';selected=null;layer=0;observe='overall';status='';hint=null;gesture=null;
  Object.assign(ui,{panel:null,cut:0,view:0,candidate:null,drag:null,teachDismissed:false});
 }
 function change(session){
  const next={...board,session};
  if(!replay&&!write({...journey.bridge,draft:next}))return false;
  board=next;status='';hint=null;return true;
 }
 function edit(action){
  if(page!=='play'||game.complete(board.session.state))return false;
  const result=game.applyAction(board.session,action);
  if(result.session===board.session){status=reasonText[result.reason]||'操作未改变盘面';return false;}
  return change(result.session);
 }
 function trial(){
  const session=game.applyAction(board.session,{type:'trial'}).session,report=session.state.report;
  if(!report.ok){if(change(session))status=[report.upper.ok?'上层通':'上层未通',report.lower.ok?'下层通':'下层未通',report.count===game.IDS.length?'构件齐':'构件未齐'].join(' · ');return;}
  const record=journey.bridge;
  if(!replay&&!record.finished.includes(game.level.id)&&!write({...record,finished:[...record.finished,game.level.id],draft:null}))return;
  board={...board,session};page='result';status='';selected=null;hint=null;
 }
 function action(command){
  if(command==='dock-home'){cancel();return 'home';}
  if(command==='bridge-retry'){open(redraw);return;}
  if(command==='bridge-map'){cancel();page='map';status=journey.issue||'';ui.panel=null;return;}
  if(page==='map'&&command.startsWith('bridge-start-')){start(Number(command.slice(13)));return;}
  if(!game||page==='map')return;
  const id=command.replace(/^bridge-/,'');
  if(id==='continue'||id==='guide-close'){ui.panel=null;return;}
  if(id==='rules'||id==='settings-rules'){cancel();ui.panel='guide';ui.guidePage=0;return;}
  if(id==='observe'){ui.cut=Math.round(ui.cut);observe=['overall','upper','lower'][ui.cut];return;}
  if(id==='guide-next'||id==='guide-swipe'){ui.guidePage=(ui.guidePage+1)%3;return;}
  if(page==='result'){if(id==='reset')start(game.level.number);return;}
  if(id.startsWith('piece-')&&game.IDS.includes(id.slice(6))){selected=id.slice(6);return;}
  if(id.startsWith('rotate-')&&selected){edit({type:'rotate',id:selected,axis:id.slice(7)});return;}
  if(id==='return'&&selected){edit({type:'return',id:selected});return;}
  if(id==='layer-0'||id==='layer-1'){layer=Number(id.slice(-1));return;}
  if(id==='run'){cancel();trial();return;}
  if(id==='undo'){const next=game.undoSession(board.session);if(next!==board.session&&change(next))selected=null;return;}
  if(id==='reset'||id==='settings-restart'){cancel();if(edit({type:'reset'})){selected=null;layer=0;observe='overall';ui.cut=0;ui.view=0;}ui.panel=null;return;}
  if(id==='straighten'&&selected){
   const state=board.session.state,turn=game.level.initial.turns[selected],pose=state.poses[selected];
   if(state.turns[selected]===turn)return;
   if(pose&&!game.fits(state,selected,pose,turn)){status='转正后重叠 · 原位保留';return;}
   const session=board.session,history=[...session.history,clone(state)],drop=Math.max(0,history.length-200);
   change({...session,state:{...state,turns:{...state.turns,[selected]:turn},report:null},history:history.slice(-200),moves:session.moves+1,dropped:(session.dropped||0)+drop});return;
  }
  if(id==='hint'){hint={level:'observe',copy:game.level.observation};return;}
  if(id==='hint-more'&&hint?.level==='observe'){hint={level:'relation',copy:game.level.relation,last:true};return;}
  if(id==='hint-close'){hint=null;return;}
  if(id==='clear-teach'){ui.teachDismissed=true;return;}
  if(id==='clear-selection'){selected=null;return;}
 }
 const local=p=>({x:(p.x-transform.x)/transform.scale,y:(p.y-transform.y)/transform.scale});
 function cellAt(p){
  const q=unproject(p,layer,painted.layout.grid,ui.view);
  const x=Math.floor(q.x),y=Math.floor(q.y);
  return x>=0&&x<3&&y>=0&&y<3?{x,y,z:layer}:null;
 }
 function candidate(id,pose){
  if(!pose)return null;const state=board.session.state,cells=game.ORIENTATIONS[id][state.turns[id]].map(c=>c.map((n,i)=>n+[pose.x,pose.y,pose.z][i]));
  const used=new Set(cells.map(c=>c.join(','))),conflicts=[];
  for(const other of game.IDS)if(other!==id)for(const cell of game.cells(state,other))if(used.has(cell.join(',')))conflicts.push({id:other,cell});
  return {id,pose,cells,conflicts,valid:game.fits(state,id,pose),reason:game.reduce(state,{type:'place',id,...pose}).reason};
 }
 function down(point){
  if(page!=='play'||!painted||!transform)return false;const p=local(point);
  const hit=[...painted.hits].reverse().find(r=>p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h);
  if(hit?.id==='observe'){gesture={type:'observe'};move(point);return true;}
  if(hit?.id==='guide-swipe'){gesture={type:'guide',start:p};return true;}
  if(ui.panel)return false;
  const face=[...painted.surfaces].reverse().find(f=>contains(p,f.points));
  if(hit?.id?.startsWith('piece-')||face?.location==='tray'){
   const id=hit?.id?.startsWith('piece-')?hit.id.slice(6):face.id,wasSelected=selected===id;selected=id;gesture={type:'piece',id:selected,start:p,moved:false,axis:face?.axis??'Z',wasSelected};return true;
  }
  if(hit)return false;
  if(selected&&cellAt(p)){gesture={type:'place',id:selected,start:p,moved:false};ui.candidate=candidate(selected,cellAt(p));return true;}
  if(face){selected=face.id;gesture={type:'piece',id:selected,start:p,moved:false,axis:face.axis,wasSelected:false};return true;}
  const r=painted.layout.board;
  if(p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h){gesture={type:'orbit',start:p,last:p};return true;}
  return false;
 }
 function move(point){
  if(!gesture||!painted)return;const p=local(point);
  if(gesture.type==='observe'){const track=painted.layout.observe.track;ui.cut=Math.max(0,Math.min(2,(p.x-track.x)/track.w*2));return;}
  if(gesture.type==='orbit'){ui.view=(ui.view+(p.x-gesture.last.x)*.5+360)%360;gesture.last=p;return;}
  if(gesture.type==='piece'||gesture.type==='place'){gesture.moved ||=Math.hypot(p.x-gesture.start.x,p.y-gesture.start.y)>7;ui.candidate=candidate(gesture.id,cellAt(p));if(gesture.moved&&gesture.type==='piece'){const cs=game.ORIENTATIONS[gesture.id][board.session.state.turns[gesture.id]],grab=[0,1,2].map(i=>(Math.max(...cs.map(c=>c[i]))+1)/2);ui.drag={id:gesture.id,start:gesture.start,last:p,grab,z:layer,pickup:{y:gesture.start.y,u:painted.layout.compact?14:20}};}}
 }
 function up(point){
  if(!gesture)return;move(point);const p=local(point),g=gesture;gesture=null;
  if(g.type==='observe'){ui.cut=Math.round(ui.cut);observe=['overall','upper','lower'][ui.cut];}
  if(g.type==='guide'){if(Math.abs(p.x-g.start.x)>30)ui.guidePage=Math.max(0,Math.min(2,ui.guidePage+(p.x<g.start.x?1:-1)));else ui.guidePage=(ui.guidePage+1)%3;}
  if(g.type==='orbit')ui.view=Math.round(ui.view/90)*90%360;
  if(g.type==='piece'||g.type==='place'){
   if(g.type==='piece'&&!g.moved){if(g.wasSelected)edit({type:'rotate',id:g.id,axis:g.axis});}
   else if(ui.candidate){if(edit({type:'place',id:g.id,...ui.candidate.pose}))selected=null;}
   else{const t=painted.layout.tray;if(board.session.state.poses[g.id]&&p.y>=t.y&&p.y<t.y+t.h&&p.x>=t.x&&p.x<t.x+t.w)edit({type:'return',id:g.id});}
  }
  ui.candidate=null;ui.drag=null;
 }
 function cancel(){gesture=null;ui.candidate=null;ui.drag=null;}
 function closeOverlay(){if(!ui.panel)return false;cancel();ui.panel=null;return true;}
 function settingsMenu(){
  if(!assets||loading)return null;
  if(page==='map')return {mode:'browse'};
  return page==='play'&&!ui.panel?{mode:'play',restartLabel:'重玩本关'}:null;
 }
 function draw(ctx,v){
  const compact=v.width<350||v.height<700,designW=compact?320:390,designH=compact?568:844;
  const contentTop=compact?49:80,contentBottom=compact?534:844,safeTop=v.insetTop??0;
  const scale=Math.min((v.width-v.insetLeft-v.insetRight)/designW,(v.height-v.insetBottom)/contentBottom,(v.height-v.insetBottom-safeTop)/(contentBottom-contentTop));
  const ox=v.insetLeft+(v.width-v.insetLeft-v.insetRight-designW*scale)/2,oy=Math.max(0,safeTop-contentTop*scale);
  const navY=(Math.max(v.navigation?.top??0,(v.navigation?.center??22)-22)-oy)/scale;
  transform={x:(ox-v.offsetX)/v.scale,y:(oy-v.offsetY)/v.scale,scale:scale/v.scale};
  const convert=(id,r)=>({id,label:id,action:id==='bridge-menu'?'menu':id,x:transform.x+r.x*transform.scale,y:transform.y+r.y*transform.scale,w:r.w*transform.scale,h:r.h*transform.scale,disabled:!!r.disabled,...((id.startsWith('bridge-piece-')||id==='bridge-observe'||id==='bridge-guide-swipe')?{dockDrag:true,dragThrough:true}:{})});
  ctx.save();ctx.setTransform(v.pixelRatio,0,0,v.pixelRatio,0,0);
  const sky=assets?.get('sky');if(sky)ctx.drawImage(sky,0,0,v.width,v.height);else{ctx.fillStyle='#294a4b';ctx.fillRect(0,0,v.width,v.height);}
  ctx.translate(ox,oy);ctx.scale(scale,scale);controls=[];
  if(page==='map'){
   const a=assets??new Map(),mid=designW/2,top=Math.max(compact?62:108,navY+66/scale);
   label(ctx,'陨石立交',mid,top,{size:compact?26:32,color:'#fff0cf',assets:a,kind:'display'});
   const nav={x:14,y:navY,w:112/scale,h:44/scale};toolButton(ctx,a,{face:nav},'‹ 返回大厅');controls.push(convert('dock-home',nav));
   if(settingsMenu()){const r={x:nav.x+nav.w+8/scale,y:navY,w:44/scale,h:44/scale};toolButton(ctx,a,{face:r},'⚙',{size:22/scale});controls.push(convert('bridge-menu',r));}
   if(assets)for(const [i,l]of BRIDGE_LEVELS.entries()){
    const r={x:24,y:top+35+i*(compact?76:104),w:designW-48,h:compact?64:86},done=journey.bridge.finished.includes(l.id),locked=l.number>journey.bridge.finished.length+1;
    pane(ctx,a,r.x,r.y,r.w,r.h);label(ctx,'B0'+l.number+' · '+l.title,r.x+18,r.y+r.h*.35,{size:compact?17:21,align:'left',width:r.w-30,assets:a,kind:'display'});
    label(ctx,done?'已通行 · 重玩':locked?'待前关通行':journey.bridge.draft?'继续搭建':'开始搭建',r.x+18,r.y+r.h*.73,{size:compact?12:14,align:'left',assets:a});
    controls.push(convert('bridge-start-'+l.number,{...r,disabled:locked||!!journey.issue}));
   }
   label(ctx,status||(loading?'正在打开立交地图':''),mid,compact?440:655,{size:12,width:designW-32,assets:a});
   if(!assets&&!loading){const r={x:mid-65,y:top+75,w:130,h:44};toolButton(ctx,a,{face:r},'重新加载');controls.push(convert('bridge-retry',r));}
   grid=null;
  }else{
   const snap={session:board.session,selected,layer,observe,hint,notice:status||null,preferences:{music:false,sound:false,reducedMotion:true},saveStatus:'ok'};
   painted=render(ctx,{width:designW,height:designH,safeBottom:compact?34:0,navigation:{back:{x:12/scale,y:navY,w:44/scale,h:44/scale},menu:settingsMenu()?{x:64/scale,y:navY,w:44/scale,h:44/scale}:null}},game,snap,ui,assets);
   controls=painted.hits.filter(r=>!r.id.startsWith('toggle-')).map(r=>convert('bridge-'+(names[r.id]||r.id),r));
   const cells=[];for(let z=0;z<2;z++)for(let y=0;y<3;y++)for(let x=0;x<3;x++){const p=project([x+.5,y+.5,z],painted.layout.grid,ui.view);cells.push({x,y,z,px:transform.x+p.x*transform.scale,py:transform.y+p.y*transform.scale});}
   grid={cells};
  }
  ctx.restore();return controls;
 }
 function snapshot(){return {page,level:game?.level.number,target:target(),replay,finished:[...journey.bridge.finished],session:board?.session,state:board?.session.state,selected,layer,observe,grid,status,loading,report:board?.session.state.report,parts:painted?.parts,textIssues:painted?.textIssues,surfaces:painted?.surfaces.map(f=>({...f,points:f.points.map(p=>({x:transform.x+p.x*transform.scale,y:transform.y+p.y*transform.scale}))})),controls};}
 return {open,action,draw,snapshot,down,move,up,cancel,target,settingsMenu,closeOverlay};
}
module.exports={createBridgeRoute};
