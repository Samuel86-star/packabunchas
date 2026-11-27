const {createSettingsPanel,settingsPanelPosition}=require('./dist/settings-panel.js');
const {settingsPanelArt,settingsResourceIds}=require('./dist/settings-art.js');
const {SIGNAL_LEVELS,SIGNAL_HINTS}=require('./dist/phase-one/signal-levels.js');
const {signalGroups,createSignalRules}=require('./dist/fusion-lab/signal-rules.js');
const {createSignalLayout}=require('./layout.js');
const {drawSignalBoard}=require('./board.js');
const {ink,teal,rounded,font,label,lines,pane,finishSlice,finishIconMetrics,finishIcon,glyph,drawSignalCard,copperClip,icon}=require('./art.js');

const HEIGHT=568,LEVELS=new Map(SIGNAL_LEVELS.map(level=>[level.id,level]));
const LETTERS=[
 ['第一道缝','守望台来信',['两枚相同的印记在纸边相遇。','失散的讯号已接上，守望台亮起灯。']],
 ['旋转读信','转角来信',['沿着转弯的讯号，我们收到了回音。','下一座灯塔已为你照亮。']],
 ['七张成组','星港来信',['寄给接上这封信的人。','谢谢你把散落的星讯接好。','今晚的灯，给归航的人留着。']],
 ['分支的选择','群星来信',['支线都找到了归处。','这封星讯已经送达，星灯为你保留。']],
 ['相同第一格','双面来信',['第一枚印记相同，第二枚却不是。','再看一眼第二枚，路就清楚了。']],
 ['留在手里的两张','余量来信',['两张留在手里，也是一种选择。','九张之中，七张上路。']],
 ['一条长链','长线来信',['一环扣一环，末端也留了位置。','长线那头，灯已经亮了。']],
 ['双枝争边','双枝来信',['两条枝都够得着同一处边。','先接哪一支，决定了后面留谁。']],
 ['桥接两组','合流来信',['两段航线，隔着一段空白的夜。','桥接卡落下，两边同时认出了你。']],
 ['三格不是好缝','贴边来信',['贴得再近也不是接缝。','恰好两格，才是真正的相遇。']],
 ['交叉的余边','交叉来信',['同一处中心，牵着好几条边。','一端先定，另一端才有位置。']],
 ['近似替身','替身来信',['两个几乎一样的替身。','差的不是脸，是后面那张卡。']],
 ['意外的侧缝','侧缝来信',['接对了目标，却碰到了旁人。','多出来的那条旁接也要算清。']],
 ['闭环还是树','环与树来信',['围成环，或者长成树。','两种收信方式，都算数。']],
 ['换掉中枢','换位来信',['中枢换人，路也换了。','拆开再装上，未必更差。']],
 ['两头同时延长','两端来信',['两头都想要同一张卡。','一头让出，另一头才有信。']],
 ['接得上却走不远','尽头来信',['接上了，却走不远。','退回一步，路才重新打开。']],
 ['分组合流','双群来信',['两群之间，桥也压到了旁人。','让开那一处，两边才真的合流。']],
 ['稀有符号','稀有印记来信',['最少的印记，只有一种配法。','把它留给唯一认得它的地方。']],
 ['对称陷阱','倒影来信',['同样的格子，反过来的顺序。','转向不等于翻面，看清左右。']],
 ['三路合流','三路来信',['三条路从同一张卡分出。','每一路都要避开多余的触碰。']],
 ['星讯终章','终章来信',['两种拓扑，同一套牌。','织到这里，星讯已经全部送达。']],
];
const GUIDE_TITLES={first:'上手 · 接一张',five:'上手 · 继续接',six:'上手 · 最后一张',seven:'上手 · 译读',turn:'上手 · 转向'};
const GUIDE_RULES=createSignalRules({deck:{
 A:[2,3,4,5,0,1],B:[0,1,2,4,3,5],C:[3,5,1,2,0,4],D:[0,4,2,3,1,5],E:[1,5,0,2,4,3],F:[4,3,1,0,2,5],G:[2,5,3,1,0,4],H:[1,2,3,4,5,0],I:[5,4,3,2,1,0],
}});
function makeGuideSample(ids){
 const base=GUIDE_RULES.create(),state={...base,poses:Object.fromEntries(ids.map((id,index)=>[id,{x:0,y:index*3,r:0}]))};
 return {id:'guide-independent',game:{rules:GUIDE_RULES},state,report:GUIDE_RULES.inspect(state)};
}
const GUIDE_TWO=makeGuideSample(['A','B']),GUIDE_SEVEN=makeGuideSample(['A','B','C','D','E','F','G']);
function guideSample(page){return [null,GUIDE_TWO,GUIDE_SEVEN][page]??null;}

function readProblem(game,state){
 const report=state.report;if(!report||report.ok)return null;
 const feedback=game.rules.readFeedback(report);
 if(report.count!==7)return {copy:feedback.message};
 if(report.bad.length)return {copy:feedback.message,point:feedback.contacts[0]};
 return {copy:feedback.message,groups:signalGroups(report,Object.keys(state.poses))};
}
function selectHint(game,state,phase){
 const report=game.rules.inspect(state);
 if(report.ok)return {copy:'现在可以译读。',ready:true};
 const {initialPoses,localId}=game.level,poses=state.poses,hints=SIGNAL_HINTS[localId];
 const good=report.edges.filter(edge=>edge.ok),degree=id=>good.filter(edge=>edge.a===id||edge.b===id).length;
 const groups=hints.mode==='groups'?signalGroups(report,Object.keys(poses)):[];
 if(localId==='S03'&&groups.length>=2)return {copy:'组内接缝都对\n七张还要连成一组。'};
 const presetMatches=id=>{const actual=poses[id],initial=initialPoses[id];return actual&&actual.x===initial.x&&actual.y===initial.y&&actual.r===initial.r;};
 const chain=report.connected&&!report.bad.length&&report.count>1&&good.length===report.count-1&&Object.keys(poses).every(id=>degree(id)<=2);
 const applicable=(hints.mode!=='chain'||chain)&&(hints.mode!=='groups'||groups.length>=2)&&(hints.mode!=='seams'||good.length>0)&&
  (!hints.preset||hints.preset.every(presetMatches))&&(!hints.tray||hints.tray.every(id=>!poses[id]))&&(!hints.placed||hints.placed.every(id=>poses[id]))&&
  (!hints.branch||degree(hints.branch)>=3)&&(!hints.seam||good.some(({a,b})=>a===hints.seam[0]&&b===hints.seam[1]));
 if(applicable){
  const card=hints.target??(hints.mode==='chain'?Object.keys(poses).findLast(id=>degree(id)===1):hints.mode==='groups'?groups.at(-1)[0]:undefined);
  return {copy:hints[phase].replace('{n}',groups.length),card,tray:hints.tray};
 }
 if(localId==='S03')return {copy:phase==='observe'?'先接一张，对齐两对图案':'新接缝要对上两对图案'};
 if(report.count>7)return {copy:'收回多出的纸卡'};
 if(!report.count)return {copy:'先拖一张纸卡到纸面'};
 if(report.bad.length)return {copy:'看看纸卡相贴的两格'};
 return {copy:phase==='observe'?'找纸卡还能接的边':'选张卡，对上两对图案'};
}
function specificStep(game,session,step){
 if(!step)return null;
 const pose=session.state.poses.F;
 if(game.id==='signal:01'&&step.id==='G'&&step.preview?.x===0&&step.preview?.y===18&&pose?.x===0&&pose?.y===15)
  return '把 G 卡接到 F 卡下方。\n对齐星形和月牙。';
 return step.text;
}
function drawTarget(c,layout,game,count,feedback,assets){
 const compact=layout.compact,target=layout.target;
 pane(c,assets,target.x,target.y,target.w,target.h,{radius:compact?9:13});
 const badge={x:target.x+(compact?4:12),y:target.y+(compact?3:7),w:compact?36:64,h:compact?32:56},emblem=assets.get('emblem');
 c.save();rounded(c,badge.x,badge.y,badge.w,badge.h,6);c.fillStyle='#f4e2bd';c.shadowColor='#3b241b40';c.shadowBlur=3;c.shadowOffsetY=1;c.fill();c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;c.clip();
 if(emblem){if(compact){const sh=Math.round(615*badge.h/badge.w),sy=Math.round((615-sh)/2);c.drawImage(emblem,0,sy,615,sh,badge.x,badge.y,badge.w,badge.h);}else c.drawImage(emblem,0,0,615,615,badge.x,badge.y,badge.w,badge.w);}else glyph(c,2,badge.x+badge.w/2,badge.y+badge.h/2,Math.min(badge.w,badge.h)*.5);c.restore();
 rounded(c,badge.x+.4,badge.y+.4,badge.w-.8,badge.h-.8,5.6);c.strokeStyle='#8b6845';c.lineWidth=.8;c.stroke();
 if(!compact){
  for(const side of [-1,1]){
   c.save();c.translate(badge.x+badge.w/2+side*29,badge.y+46);c.scale(-side,1);c.rotate(-.85);
   c.shadowColor='#503d2955';c.shadowBlur=1.5;c.shadowOffsetY=1;
   finishIcon(c,'symbol-4-leaf',0,0,19,assets);c.restore();
  }
 }
 const tab={x:badge.x+badge.w/2-(compact?14:25.5),y:target.y+target.h-(compact?10:17),w:compact?28:51,h:compact?8:13,copy:'星讯'},tabRivets=[tab.x+5,tab.x+tab.w-5].map(x=>({x,y:tab.y+tab.h/2}));
 tab.rivets=tabRivets;pane(c,assets,tab.x,tab.y,tab.w,tab.h,{radius:compact?4:6.5,shadow:!compact});
 for(const rivet of tabRivets){c.beginPath();c.arc(rivet.x,rivet.y,compact?.8:1.2,0,Math.PI*2);c.fillStyle='#8a5a33';c.fill();c.beginPath();c.arc(rivet.x-.3,rivet.y-.3,compact?.4:.6,0,Math.PI*2);c.fillStyle='#e6c58f';c.fill();}
 label(c,tab.copy,tab.x+tab.w/2,tab.y+tab.h/2,{size:compact?6:9,width:tab.w-14,assets});
 const progressW=compact?65:96,divider=target.x+target.w-progressW,progressCenter=divider+progressW/2;
 c.beginPath();c.moveTo(divider,target.y+8);c.lineTo(divider,target.y+target.h-8);c.strokeStyle='#a5825570';c.lineWidth=.8;c.stroke();
 const textX=target.x+(compact?53:91),levelX=compact?target.x+157:textX,goal=feedback?.copy==='已找回上次排布'?'已找回上次排布':'九选七，接成一份星讯';
 label(c,'星讯编织台',textX,target.y+(compact?14:22),{size:compact?14:18,align:'left',width:divider-textX-8,assets,kind:'display'});
 label(c,goal,textX,target.y+(compact?27:43),{size:compact?7.5:12,align:'left',width:compact?levelX-textX-6:divider-textX-8,assets});
 label(c,`${game.level.localId} · ${game.level.title}`,levelX,target.y+(compact?27:56),{size:compact?6.5:11,align:'left',width:compact?Math.max(80,divider-levelX-6):divider-levelX-6,assets});
 label(c,'已接入',progressCenter,target.y+(compact?10:19),{size:compact?8:13,width:progressW-12,assets});
 label(c,`${count} / 7`,progressCenter,target.y+(compact?28:46),{size:compact?17:22,width:progressW-10,assets,kind:'display',style:'bold',color:'#382b1d'});
 return {badge,tab,divider,title:'星讯编织台',goal,level:`${game.level.localId} · ${game.level.title}`,progress:`${count} / 7`};
}
function render(c,frame,journey,ui,assets,enterable,settings={}){
 const {width,height,ratio}=frame,scale=frame.scale??1,x=frame.x??0,y=frame.y??0;
 c.setTransform(ratio,0,0,ratio,0,0);c.fillStyle='#294a4b';c.fillRect(0,0,width,height);
 const sky=assets.get('sky');if(sky?.width&&sky.height){const crop=Math.max(width/sky.width,height/sky.height);c.drawImage(sky,(width-sky.width*crop)/2,(height-sky.height*crop)/2,sky.width*crop,sky.height*crop);}
 c.setTransform(scale*ratio,0,0,scale*ratio,x*ratio,y*ratio);
 const topNote=!!(ui.hint||ui.guide),layout=createSignalLayout(frame,{noteOpen:topNote}),hits=[];
 const hit=(id,rect)=>{if(rect)hits.push({id,...rect});};
 function button(id,copy,rect,{disabled=false,accent=false,icon:name=null,size=null,face=null,skin=null,stack=false}={}){
  const visible=face??{x:rect.x,y:rect.y+3,w:rect.w,h:rect.h-6};
  const faceId=skin?`leather-${skin}${disabled&&skin!=='tool'?'-disabled':ui.pressed===id?'-pressed':''}`:null;
  c.save();if(!faceId||!finishSlice(c,faceId,visible.x,visible.y,visible.w,visible.h,assets))pane(c,assets,visible.x,visible.y,visible.w,visible.h,{dark:true,radius:Math.min(9,visible.h/3),shadow:false});
  if(stack&&!layout.compact){
   rounded(c,visible.x+3,visible.y+3,visible.w-6,visible.h-7,10);c.fillStyle='#793b2238';c.fill();
  }
  c.restore();
  if(accent){rounded(c,visible.x+1,visible.y+1,visible.w-2,visible.h-2,Math.min(8,visible.h/3));c.strokeStyle='#e2b96e';c.lineWidth=1.2;c.stroke();}
  c.save();if(disabled)c.globalAlpha=.74;
  const fontSize=size??(layout.compact?13:16);font(c,fontSize,assets,'body');const textWidth=c.measureText(copy).width,iconSize=name?fontSize*1.1:0,iconId={rotate:'tool-rotate',undo:'tool-undo',hint:'tool-hint',envelope:'tool-read'}[name],color=disabled?'#e2cda9':'#ffedc7';
  if(stack){
   const centerX=visible.x+visible.w/2,stackIconSize=layout.compact?16:26,iconCenter={x:centerX,y:visible.y+visible.h*.31},textCenter={x:centerX,y:visible.y+visible.h*.75};
   if(name&&(!iconId||!finishIcon(c,iconId,iconCenter.x,iconCenter.y,stackIconSize,assets)))icon(c,name,iconCenter.x,iconCenter.y,stackIconSize,color);
   label(c,copy,textCenter.x,textCenter.y,{size:fontSize,width:visible.w-10,assets,color});c.restore();if(!disabled)hit(id,rect);
   return {touch:rect,face:visible,iconCenter,textCenter};
  }
  const iconBox=iconId?finishIconMetrics(iconId,iconSize):{w:iconSize,h:iconSize},group=textWidth+(name?iconBox.w+5:0),start=visible.x+(visible.w-group)/2,centerY=visible.y+visible.h/2;
  if(name&&(!iconId||!finishIcon(c,iconId,start+iconBox.w/2,centerY,iconSize,assets)))icon(c,name,start+iconBox.w/2,centerY,iconSize,color);
  label(c,copy,start+(name?iconBox.w+5:0)+textWidth/2,centerY,{size:fontSize,width:rect.w-(name?iconBox.w+10:8),assets,color});c.restore();
  if(!disabled)hit(id,rect);
  return {touch:rect,face:visible};
 }
 if(journey.view==='route'){
  const panel={x:layout.x,y:Math.max(72,layout.target.y),w:layout.w,h:Math.min(430,height-layout.target.y-34)};
  pane(c,assets,panel.x,panel.y,panel.w,panel.h,{radius:13});
  label(c,'星讯编织台',width/2,panel.y+38,{size:layout.compact?24:30,width:panel.w-30,assets,kind:'display'});
  label(c,'S01–S22 独立微信试玩',width/2,panel.y+66,{size:layout.compact?12:15,width:panel.w-30,assets});
  const perPage=4,pages=Math.max(1,Math.ceil(journey.data.ids.length/perPage)),page=Math.max(0,Math.min(ui.routePage??0,pages-1));
  journey.data.ids.slice(page*perPage,page*perPage+perPage).forEach((id,i)=>{
   const level=LEVELS.get(id),status=journey.data.cleared[id]?'回看':journey.data.sessions[id]?'续局':enterable(id)?'开始':'待开启';
   const rect={x:panel.x+16,y:panel.y+88+i*64,w:panel.w-32,h:52};
   button(id,'',rect,{disabled:!enterable(id),accent:enterable(id)&&!journey.data.cleared[id]});
   label(c,level?`${level.localId} · ${level.title}`:id,rect.x+12,rect.y+26,{align:'left',size:layout.compact?14:17,width:rect.w-76,assets,kind:'display',color:'#ffedc7'});
   label(c,status,rect.x+rect.w-12,rect.y+26,{align:'right',size:12,width:48,assets,color:'#ffedc7'});
  });
  label(c,'九选七 · 找到两对相同的图案',width/2,panel.y+panel.h-54,{size:13,width:panel.w-30,assets});
  if(pages>1){
   button('route-previous','‹',{x:panel.x+8,y:panel.y+panel.h-44,w:44,h:40},{disabled:page===0,size:22});
   label(c,`${page+1} / ${pages}`,width/2,panel.y+panel.h-24,{size:12,assets});
   button('route-next','›',{x:panel.x+panel.w-52,y:panel.y+panel.h-44,w:44,h:40},{disabled:page>=pages-1,size:22});
  }
  return {hits,layout};
 }
 const game=journey.currentGame,session=journey.session,state=session.state,pending=journey.data.pendingResult;
 if(pending&&(ui.resultPhase??'letter')==='letter')return renderLetter(c,frame,layout,game,session,ui,assets,hits,button);
 const problem=readProblem(game,state),count=Object.keys(state.poses).length;
 const hint=ui.hint?selectHint(game,state,ui.hint==='observe'?'observe':'relation'):null;
 const step=ui.offer?.status==='done'?ui.step:hint?.ready?null:ui.step,guide=ui.hint?null:ui.guide;
 const camera=state.camera;
 const displayed=ui.pan?{...session,state:{...state,camera:{x:camera.x+ui.pan.dx,y:camera.y+ui.pan.dy}}}:session;
 for(const [id,rect,name]of [['back',layout.nav.back,'back'],['menu',layout.nav.menu,'menu']]){
  hit(id,rect);icon(c,name,rect.x+rect.w/2,rect.y+rect.h/2,layout.compact?20:24,'#f8e6bd');
 }
 const targetArt=drawTarget(c,layout,game,count,ui.feedback,assets);
 const placementNote=ui.feedback?.id?ui.feedback:null;
 const board=drawSignalBoard(c,{game,session:displayed,assets,layout,ui:{selected:ui.selected,signalStep:step,signalPreview:ui.preview,draggedId:ui.dragCard?.id,guide:guide??{id:hint?.card},placementNote,guideContacts:ui.feedback?.contacts,groups:problem?.groups,focusGroup:ui.focusGroup,noteOpen:topNote,trayOffset:ui.trayOffset,seamLabel:ui.feedback?.seamLabel}});
 const offscreenMarkers=drawOffscreen(c,board,layout,displayed,problem,assets);
 const diagnosis=drawDiagnosis(c,layout,problem,assets);
 const tools=layout.tools;if(!finishSlice(c,'leather-base',tools.x,tools.y,tools.w,tools.h,assets))pane(c,assets,tools.x,tools.y,tools.w,tools.h,{dark:true,radius:10});
 const compact=layout.compact,controls={tools:[],read:null},faceW=compact?74:97,faceH=compact?41:59,gap=compact?12.5:18,pad=(tools.w-faceW*3-gap*2)/2;
 ['rotate','undo','hint'].forEach((id,i)=>{
  const face={x:tools.x+pad+i*(faceW+gap),y:tools.y+(compact?5:11),w:faceW,h:faceH},touchHeight=Math.max(44,face.h);
  const rect={x:face.x,y:face.y+face.h-touchHeight,w:face.w,h:touchHeight};
  controls.tools.push(button(id,{rotate:'转向',undo:'撤销',hint:'提示'}[id],rect,{icon:{rotate:'rotate',undo:'undo',hint:'hint'}[id],disabled:id==='rotate'?!ui.selected:id==='undo'?!session.moves:false,accent:guide?.node==='turn'&&id==='rotate',skin:'tool',size:compact?11:14,stack:true,face}));
 });
 const readW=compact?217:281,readTouch={x:tools.x+(tools.w-readW)/2,y:tools.y+(compact?47:75),w:readW,h:44},readFace={x:readTouch.x,y:tools.y+(compact?54:74),w:readW,h:compact?34:37};
 controls.read=button('read','译读星讯',readTouch,{icon:'envelope',accent:count===7,size:compact?13:16,skin:'primary',face:readFace});
 const dragCard=ui.dragCard?{id:ui.dragCard.id,...drawSignalCard(c,game,state,ui.dragCard.id,ui.dragCard,assets,{selected:true})}:null;
 if(ui.replayAvailable){
  const rect={x:layout.paper.x+43,y:layout.paper.y+layout.paper.h-50,w:194,h:44};pane(c,assets,rect.x,rect.y,rect.w,rect.h,{radius:8});
  label(c,'已重玩',rect.x+57,rect.y+22,{size:13,width:82,assets});
  button('restore','恢复',{x:rect.x+129,y:rect.y,w:65,h:44},{size:12,face:{x:rect.x+130,y:rect.y+7,w:62,h:29}});
 }
 if(ui.feedback?.copy&&!placementNote&&ui.feedback.copy!=='已找回上次排布'){
  const rows=lines(c,ui.feedback.copy,160,11,assets),rect={x:layout.paper.x+50,y:layout.paper.y+layout.paper.h-(ui.replayAvailable?98:46),w:180,h:Math.max(28,rows.length*15+10)};
  pane(c,assets,rect.x,rect.y,rect.w,rect.h,{radius:6,shadow:false});rows.forEach((row,i)=>label(c,row,rect.x+rect.w/2,rect.y+12+i*15,{size:11,width:160,assets}));
 }
 if((problem?.point||problem?.groups)&&layout.locator){const rect=layout.locator;button('locate','定位问题',rect,{icon:'locate',size:11,face:{x:rect.x+7,y:rect.y+8,w:82,h:27}});}
 const note=topNote?drawNote(c,layout,game,session,ui,guide,hint,step,assets,hits,button):null;
 if(ui.readPhase&&ui.readPhase!=='settled')drawResultCard(c,layout,ui.readPhase,problem,assets);
 if(ui.panel==='menu')return renderMenu(c,frame,layout,ui,assets,hits,button,!!(problem?.point||problem?.groups)&&!layout.locator,settings);
 if(ui.panel==='rules')return renderRules(c,frame,layout,ui,assets,hits,button);
 return {hits,board,layout,diagnosis,note,offscreenMarkers,targetArt,controls,dragCard};
}
function noteText(c,value,x,y,options){
 const drawn=label(c,value,x,y,options),size=options.size??14;
 font(c,size,options.assets,options.kind??'body',options.style??'');
 const metrics=c.measureText(drawn),ascent=metrics.actualBoundingBoxAscent??size*.8,descent=metrics.actualBoundingBoxDescent??size*.2,baseline=y+(ascent-descent)/2;
 return {copy:drawn,left:x-(metrics.actualBoundingBoxLeft??0),right:x+(metrics.actualBoundingBoxRight??metrics.width),top:baseline-ascent,bottom:baseline+descent};
}
function drawNote(c,layout,game,session,ui,guide,hint,step,assets,hits,button){
 const compact=layout.compact,rect=layout.note;
 pane(c,assets,rect.x,rect.y,rect.w,rect.h,{radius:8,alpha:.94});
 const more=ui.hint&&!hint.ready&&(ui.hint==='observe'?'再给一点':ui.hint==='relation'&&({available:'看一步',replay:'回看指引',timeout:'再试一次'})[ui.offer?.status]);
 const titleCopy=ui.hint?(ui.hint==='observe'?'观察 1/3':ui.hint==='relation'?'关系 2/3':'具体一步 3/3'):GUIDE_TITLES[guide.node]??'上手';
 const close=ui.hint?'hint-close':'guide-close',closeX=rect.x+rect.w-(compact?52:58),centerX=closeX+(compact?26:29),centerY=rect.y+rect.h/2,box=compact?26:32;
 const closeHit={id:close,x:closeX,y:rect.y,w:compact?52:58,h:rect.h},closeBox={x:centerX-box/2,y:centerY-box/2,w:box,h:box};
 const moreRect=more?{x:closeX-16-(compact?76:90),y:rect.y,w:compact?76:90,h:compact?52:64}:null;
 const titleX=rect.x+10,titleY=rect.y+(compact?13:18),titleSize=compact?11:12,placed=Object.keys(session.state.poses).length,countCopy=ui.hint?`${placed}/7`:`九选七 · ${placed}/7`,countSize=compact?9:11;
 font(c,countSize,assets,'body');const countWidth=c.measureText(countCopy).width;
 const titleRight=(moreRect?moreRect.x:closeBox.x)-12,titleWidth=Math.max(20,titleRight-titleX-countWidth-12);
 const title=noteText(c,titleCopy,titleX,titleY,{size:titleSize,align:'left',width:titleWidth,assets});
 const progress=noteText(c,countCopy,title.right+12,titleY,{size:countSize,align:'left',width:countWidth+1,assets});
 const copy=ui.offer?.status==='done'?'这一步已接好。\n可以译读星讯。':step?specificStep(game,session,step):hint?.ready?hint.copy:guide?.copy??({timeout:'刚才没算出来\n再试一次看看'})[ui.offer?.status]??hint?.copy??'';
 const bodyX=rect.x+10,bodyRight=(moreRect?moreRect.x:closeHit.x)-12,bodyWidth=Math.min(more?(compact?116:180):(compact?174:240),bodyRight-bodyX);
 const rows=lines(c,copy,bodyWidth,compact?12:14,assets).slice(0,2);
 const body=rows.map((row,i)=>noteText(c,row,bodyX,rect.y+(compact?31:40)+i*(compact?15:17),{size:compact?12:14,align:'left',width:bodyWidth,assets}));
 if(more)button('hint-more',more,moreRect,{size:compact?10:13,face:{x:moreRect.x+4,y:rect.y+(compact?12:15),w:compact?68:82,h:compact?29:34}});
 pane(c,assets,closeBox.x,closeBox.y,box,box,{radius:4,shadow:false});icon(c,'close',centerX,centerY,compact?18:20,ink);
 hits.push(closeHit);
 return {copy,title,progress,body,more:moreRect,close:closeBox,closeHit};
}
function drawOffscreen(c,board,layout,session,problem,assets){
 const paper=layout.paper,state=session.state,drawn=[];
 const markers=problem?.groups?problem.groups.map((ids,i)=>({pose:state.poses[ids[0]],copy:`第 ${i+1} 组 · ${ids.length} 张`})):
  problem?.point?[{pose:{x:(problem.point.a.x+problem.point.b.x)/2,y:(problem.point.a.y+problem.point.b.y)/2},copy:'接缝'}]:[];
 if(!markers.length&&board.offscreen.length){
  const counts={};for(const id of board.offscreen){const p=state.poses[id.id],dx=p.x-board.grid.camera.x,dy=p.y-board.grid.camera.y,dir=dy<0?'上':dy>=board.grid.rows?'下':dx<0?'左':'右';counts[dir]=(counts[dir]??0)+1;}
  for(const [dir,n]of Object.entries(counts)){const p=dir==='上'?{x:state.camera.x+board.grid.cols/2,y:state.camera.y-1}:dir==='下'?{x:state.camera.x+board.grid.cols/2,y:state.camera.y+board.grid.rows+1}:dir==='左'?{x:state.camera.x-1,y:state.camera.y+board.grid.rows/2}:{x:state.camera.x+board.grid.cols+1,y:state.camera.y+board.grid.rows/2};markers.push({pose:p,copy:`${dir}方还有 ${n} 张`});}
 }
 for(const marker of markers){
  if(!marker.pose)continue;const x=paper.x+(marker.pose.x+.5-board.grid.camera.x)*board.grid.u,y=paper.y+(marker.pose.y+.5-board.grid.camera.y)*board.grid.u;
  const arrow=x<paper.x?'←':x>paper.x+paper.w?'→':y<paper.y?'↑':y>paper.y+paper.h?'↓':'';if(!arrow)continue;
  const w=layout.compact?92:120,h=layout.compact?20:26,cx=Math.max(paper.x+w/2+4,Math.min(paper.x+paper.w-w/2-4,x)),bottomInset=problem?(layout.compact?49:56):18,cy=Math.max(paper.y+18,Math.min(paper.y+paper.h-bottomInset,y)),rect={x:cx-w/2,y:cy-h/2,w,h};
  pane(c,assets,rect.x,rect.y,w,h,{radius:6,shadow:false});label(c,`${arrow==='↑'||arrow==='↓'?arrow+' ':''}${marker.copy}${arrow==='←'||arrow==='→'?' '+arrow:''}`,cx,cy,{size:layout.compact?9:12,width:w-8,assets,color:teal});drawn.push({copy:marker.copy,rect,direction:arrow});
 }
 return drawn;
}
function drawDiagnosis(c,layout,problem,assets){
 if(!problem)return null;
 const size=layout.compact?10:13;let w=layout.compact?112:150;const h=layout.compact?20:26;
 font(c,size,assets,'body');w=Math.min(layout.paper.w-24,Math.max(w,c.measureText(problem.copy).width+20));
 const rect={x:layout.paper.x+(layout.paper.w-w)/2,y:layout.paper.y+layout.paper.h-(layout.compact?29:36),w,h};
 pane(c,assets,rect.x,rect.y,w,h,{radius:6,shadow:false});label(c,problem.copy,rect.x+w/2,rect.y+h/2,{size,width:w-10,assets});
 return {copy:problem.copy,rect};
}
function drawResultCard(c,layout,phase,problem,assets){
 const paper=layout.paper;c.save();c.fillStyle='#372d2466';c.fillRect(paper.x,paper.y,paper.w,paper.h);
 const w=phase==='side'?8:105,h=150,x=paper.x+paper.w/2-w/2,y=paper.y+paper.h/2-h/2;
 if(phase==='back'){pane(c,assets,x,y,w,h,{dark:true,radius:8});const image=assets.get('cardBack');if(image){c.save();rounded(c,x+4,y+4,w-8,h-8,5);c.clip();c.drawImage(image,x+4,y+4,w-8,h-8);c.restore();}const emblem=assets.get('emblem');if(emblem)c.drawImage(emblem,x+19,y+42,67,67);}
 else if(phase==='side'){pane(c,assets,x,y,w,h,{radius:3});}
 else{pane(c,assets,x,y,w,h,{radius:8});label(c,'译读结果',x+w/2,y+36,{size:12,width:90,assets});label(c,problem?.copy??'七张已经连成一组',x+w/2,y+72,{size:problem?12:11,width:92,assets,kind:'display'});if(problem?.point||problem?.groups)label(c,'纸面已标出',x+w/2,y+108,{size:11,width:90,assets});}
 c.restore();
}
function renderMenu(c,frame,layout,ui,assets,hits,button,showLocator=false,settings={}){
 hits.length=0;
 const scale=frame.scale??1,viewport={width:frame.width,height:frame.height,insetLeft:frame.safeLeft??0,insetRight:frame.safeRight??0,insetTop:frame.safeTop??0,insetBottom:frame.safeBottom??0,navigation:{bottom:Math.max(frame.capsuleBottom??48,(layout.nav.menu.y+44)*scale)}};
 const panel=createSettingsPanel(viewport.width-viewport.insetLeft-viewport.insetRight,{mode:'play',restartLabel:'重玩',preferences:settings.preferences??{read:()=>ui.preferences,toggle:()=>{}},onAction:settings.onAction??(()=>{})});
 const position=settingsPanelPosition({...panel.layout,h:panel.layout.h+(showLocator?52:0)},viewport),rect={...position,w:panel.layout.w,h:panel.layout.h};
 c.save();c.setTransform(frame.ratio,0,0,frame.ratio,0,0);c.fillStyle='#241a1670';c.fillRect(0,0,frame.width,frame.height);
 const ready=settingsResourceIds('play').filter(id=>id.startsWith('journal-settings-')).every(id=>assets.has(id));
 const nativeButton=(...args)=>{const start=hits.length;button(...args);for(const hit of hits.slice(start)){hit.x=(hit.x-(frame.x??0))/scale;hit.y=(hit.y-(frame.y??0))/scale;hit.w/=scale;hit.h/=scale;}};
 const ids={music:'toggle-music',sound:'toggle-sound',reducedMotion:'toggle-motion',rules:'rules',restart:'reset',resume:'continue'};
 if(ready){
  c.save();c.translate(rect.x,rect.y);
  const face=key=>JSON.stringify(String(assets.get(key)??'serif').replace(/^(['"])(.*)\1$/,'$2'));
  panel.paint(c,settingsPanelArt(Object.fromEntries(assets)),{body:face('bodyFont'),title:face('displayFont')});c.restore();
  for(const control of panel.layout.controls)hits.push({...control,id:ids[control.id],settingsId:control.id,x:(rect.x+control.x-(frame.x??0))/scale,y:(rect.y+control.y-(frame.y??0))/scale,w:control.w/scale,h:control.h/scale});
 }else{
  pane(c,assets,rect.x,rect.y,rect.w,rect.h,{radius:13});
  label(c,ui.settingsFailed?'菜单暂未载入':'菜单载入中',rect.x+rect.w/2,rect.y+rect.h/2,{size:17,width:rect.w-30,assets});
  const resume=panel.layout.controls.find(control=>control.id==='resume');
  nativeButton('continue','继续游戏',{x:rect.x+resume.x,y:rect.y+resume.y,w:resume.w,h:resume.h},{accent:true,size:16});hits[hits.length-1].settingsId='resume';
 }
 if(showLocator){const w=Math.min(194,rect.w-30);nativeButton('locate','定位问题',{x:rect.x+(rect.w-w)/2,y:rect.y+rect.h+8,w,h:44},{icon:'locate',size:13});}
 c.restore();
 return {hits,layout,panelRect:rect,settingsPanel:panel,settingsReady:ready};
}
function renderRules(c,frame,layout,ui,assets,hits,button){
 hits.length=0;c.fillStyle='#241a1670';c.fillRect(0,0,frame.width,frame.height);
 const rect=layout.compact?{x:20,y:59,w:280,h:473}:{x:(frame.width-340)/2,y:90,w:340,h:Math.min(650,frame.height-160)};pane(c,assets,rect.x,rect.y,rect.w,rect.h,{radius:12});
 label(c,'玩法说明',rect.x+rect.w/2,rect.y+28,{size:20,width:180,assets,kind:'display'});
 const page=Math.max(0,Math.min(2,ui.rulesPage??0)),titles=['第 1 步 · 选卡与摆放','第 2 步 · 对齐接缝','第 3 步 · 连通后译读'],copy=['九张选七张，拖入后可转向','接缝贴两格，两对图案相同','七张连成一组，再点译读星讯'];
 label(c,titles[page],rect.x+rect.w/2,rect.y+58,{size:13,width:rect.w-42,assets,kind:'display'});
 const sample={x:rect.x+14,y:rect.y+90,w:rect.w-28,h:layout.compact?230:330};pane(c,assets,sample.x,sample.y,sample.w,sample.h,{radius:7,shadow:false});
 label(c,'独立样例',sample.x+sample.w-10,sample.y+15,{size:9,align:'right',width:60,assets});drawGuideSample(c,sample,page,assets);
 label(c,copy[page],rect.x+rect.w/2,sample.y+sample.h+(layout.compact?31:42),{size:12,width:rect.w-28,assets});
 const footer=rect.y+rect.h-(layout.compact?91:110);label(c,'滑动切换',rect.x+22,footer,{size:9,align:'left',width:58,assets});
 for(let i=0;i<3;i++){c.beginPath();c.arc(rect.x+rect.w/2-14+i*14,footer,3,0,Math.PI*2);c.fillStyle=i===page?teal:'#b8aa8b';c.fill();}
 label(c,`${page+1} / 3`,rect.x+rect.w-22,footer,{size:11,align:'right',width:42,assets});
 const close={x:rect.x+rect.w-52,y:rect.y+6,w:44,h:44};icon(c,'close',close.x+22,close.y+22,17,ink);hits.push({id:'rules-close',...close});
 button('continue','继续游戏',{x:rect.x+17,y:rect.y+rect.h-63,w:rect.w-34,h:44},{accent:true,size:16});
 return {hits,layout,panelRect:rect,rulesPage:page,sample:guideSample(page)};
}
function drawGuideSample(c,rect,page,assets){
 if(page===0){
  label(c,'纸面',rect.x+10,rect.y+32,{size:9,align:'left',width:40,assets});
  const x=rect.x+35,y=rect.y+48,u=20;pane(c,assets,x,y,u*2,u*3,{radius:3,shadow:false});
  [[0,1],[2,3],[4,5]].forEach((values,row)=>values.forEach((v,col)=>glyph(c,v,x+(col+.5)*u,y+(row+.5)*u,u*.66)));
  c.save();c.setLineDash([4,3]);c.strokeStyle=teal;c.strokeRect(rect.x+140,y,40,60);c.restore();label(c,'转向',rect.x+193,y+100,{size:11,width:50,assets});
  label(c,'待选',rect.x+10,rect.y+158,{size:9,align:'left',width:40,assets});
  for(let i=0;i<3;i++){const x=rect.x+55+i*45,y=rect.y+148;pane(c,assets,x,y,24,36,{radius:3,shadow:false});glyph(c,(i*2)%6,x+12,y+11,9);glyph(c,(i*2+1)%6,x+12,y+26,9);}
  c.save();c.strokeStyle=teal;c.lineWidth=1.4;c.beginPath();c.moveTo(rect.x+120,rect.y+155);c.lineTo(rect.x+157,rect.y+112);c.moveTo(rect.x+157,rect.y+112);c.lineTo(rect.x+150,rect.y+117);c.moveTo(rect.x+157,rect.y+112);c.lineTo(rect.x+160,rect.y+121);c.stroke();c.restore();
 }else if(page===1){
  const sample=guideSample(1),u=24,x=rect.x+rect.w/2-u,y=rect.y+34;
  ['A','B'].forEach((id,index)=>{const pose=sample.state.poses[id];drawSignalCard(c,sample.game,sample.state,id,{x:x+pose.x*u,y:y+pose.y*u,u},assets);label(c,index?'乙':'甲',x-16,y+index*3*u+1.5*u,{size:11,width:24,assets});});
  for(const {a,b}of sample.report.edges[0].contacts)copperClip(c,x+((a.x+b.x)/2+.5)*u,y+((a.y+b.y)/2+.5)*u,u,a.x!==b.x,assets);
  const seamY=y+3*u;c.beginPath();c.moveTo(x+2*u+7,seamY-u);c.lineTo(x+2*u+13,seamY-u);c.lineTo(x+2*u+13,seamY+u);c.lineTo(x+2*u+7,seamY+u);c.strokeStyle=ink;c.lineWidth=1;c.stroke();label(c,'两格',x+2*u+31,seamY,{size:10,width:38,assets});
 }else{
  const sample=guideSample(2),u=9,x=rect.x+28,y=rect.y+18;
  for(const id of Object.keys(sample.state.poses)){const pose=sample.state.poses[id];drawSignalCard(c,sample.game,sample.state,id,{x:x+pose.x*u,y:y+pose.y*u,u},assets);}
  for(const edge of sample.report.edges)for(const {a,b}of edge.contacts)copperClip(c,x+((a.x+b.x)/2+.5)*u,y+((a.y+b.y)/2+.5)*u,u,a.x!==b.x,assets);
  label(c,'7 / 7',x+82,y+50,{size:18,width:70,assets,kind:'display'});label(c,'七张连通',x+82,y+86,{size:10,width:76,assets});pane(c,assets,x+45,y+112,128,36,{dark:true,radius:8});label(c,'译读星讯',x+109,y+130,{size:13,width:112,assets,color:'#ffedc7'});
  c.save();c.strokeStyle=teal;c.lineWidth=1.4;c.beginPath();c.moveTo(x+25,y+111);c.lineTo(x+42,y+124);c.lineTo(x+36,y+115);c.moveTo(x+42,y+124);c.lineTo(x+32,y+126);c.stroke();c.restore();
 }
}
function renderLetter(c,frame,layout,game,session,ui,assets,hits,button){
 const index=Number(game.id.slice(-2))-1,[,title,body]=LETTERS[index],compact=layout.compact;
 label(c,'译读星讯',frame.width/2,compact?57:72,{size:compact?15:21,width:220,assets,color:'#f7e5bd',kind:'display'});
 const rect=compact?{x:20,y:69,w:280,h:402}:{x:layout.x,y:96,w:layout.w,h:Math.min(650,frame.height-190)};pane(c,assets,rect.x,rect.y,rect.w,rect.h,{radius:12});
 const emblem=assets.get('emblem'),badge=compact?30:44;if(emblem)c.drawImage(emblem,rect.x+rect.w/2-badge/2,rect.y+12,badge,badge);
 label(c,'译读完成',rect.x+rect.w/2,rect.y+(compact?52:70),{size:compact?11:14,width:120,assets});
 label(c,title,rect.x+rect.w/2,rect.y+(compact?82:110),{size:compact?23:30,width:rect.w-30,assets,kind:'display'});
 body.forEach((row,i)=>label(c,row,rect.x+rect.w/2,rect.y+(compact?113:145)+i*(compact?17:23),{size:compact?11:15,width:rect.w-26,assets}));
 label(c,game.id==='signal:03'?'星港信使':'星讯编织台',rect.x+rect.w-18,rect.y+(compact?113:145)+body.length*(compact?17:23)+3,{size:compact?9:12,align:'right',width:100,assets});
 const mini=compact?{x:rect.x+30,y:rect.y+190,w:220,h:154}:{x:rect.x+30,y:rect.y+245,w:rect.w-60,h:220};pane(c,assets,mini.x,mini.y,mini.w,mini.h,{radius:5,shadow:false});
 const cells=Object.keys(session.state.poses).flatMap(id=>game.rules.cells(session.state,id)),minX=Math.min(...cells.map(cell=>cell.x)),minY=Math.min(...cells.map(cell=>cell.y)),maxX=Math.max(...cells.map(cell=>cell.x)),maxY=Math.max(...cells.map(cell=>cell.y));
 const u=Math.min(compact?14:15,(mini.w-12)/(maxX-minX+1),(mini.h-12)/(maxY-minY+1)),w=(maxX-minX+1)*u,h=(maxY-minY+1)*u,ox=mini.x+(mini.w-w)/2-minX*u,oy=mini.y+(mini.h-h)/2-minY*u,cards=[];
 for(const id of Object.keys(game.level.deck)){
  const pose=session.state.poses[id];if(!pose)continue;const card=drawSignalCard(c,game,session.state,id,{x:ox+pose.x*u,y:oy+pose.y*u,u},assets);cards.push({id,...card});
 }
 for(const edge of game.rules.inspect(session.state).edges.filter(edge=>edge.ok))for(const contact of edge.contacts)copperClip(c,ox+((contact.a.x+contact.b.x)/2+.5)*u,oy+((contact.a.y+contact.b.y)/2+.5)*u,u,contact.a.x!==contact.b.x,assets);
 const captionY=mini.y+mini.h+(compact?15:20);
 label(c,'你的七张纸卡已连成一组',mini.x+mini.w/2,captionY,{size:compact?9:12,width:mini.w-12,assets});
 button('result-exit','返回选关',compact?{x:57,y:486,w:206,h:44}:{x:frame.width/2-120,y:frame.height-72,w:240,h:46},{icon:'envelope',accent:true,size:16});
 return {hits,layout,letter:{rect,mini,cards,unit:u,content:{w,h},captionY}};
}
module.exports={render,readProblem,selectHint,guideSample,HEIGHT};
