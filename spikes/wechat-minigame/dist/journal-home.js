// Generated from demo/journal-home.js by build.mjs. Do not edit.
const {continuationLevel}=require('./storage.js');

// Presentation only: the controller owns continuation, settlement and persistence.
function homeLobbyState(ui,catalog){
 const save=ui.save,target=continuationLevel(save,catalog),levels=catalog.levels;
 const index=levels.findIndex(level=>level.id===target),currentLevel=index<0?null:levels[index];
 const chapter=catalog.chapterFor(target??levels[levels.length-1].id);
 const nextLevel=currentLevel?levels[index+1]??null:null,nextChapter=nextLevel?catalog.chapterFor(nextLevel.id):null;
 const completedCount=levels.filter(level=>save.cleared[level.id]).length;
 let completedLevel=0;for(const level of levels){if(!save.cleared[level.id])break;completedLevel=level.id;}
 // A new controller has already allocated its first attempt before first paint.
 const hasStarted=ui.hasStarted??(!!save.current||completedCount>0),completed=target===null,fresh=!hasStarted&&!completed;
 const currentTitle=currentLevel?.title??'满载而归',nextTitle=nextLevel?.title??'';
 const settling=catalog.packingRuntime&&save.packing?.pendingCompletion!=null;
 const registered=catalog.packingRuntime&&save.pendingResult?.completionId!=null&&!save.packing?.awaitingCompletion;
 const met=catalog.friends.filter(friend=>save.cleared[friend.level]).length;
 const fragments=catalog.chapters.map(ch=>catalog.postcardProgress(save,ch.id));
 const collected=fragments.reduce((n,p)=>n+(p?.count??0),0),total=fragments.reduce((n,p)=>n+(p?.total??0),0);
 return {
  target,currentLevel,chapter,nextLevel,nextChapter,currentTitle,nextTitle,
  fresh,progress:!fresh&&!completed,completed,saveWarning:ui.saveWarning??'',completedLevel,completedCount,
  status:completed?'旅途已全部完成':completedLevel?`已完成第 ${String(completedLevel).padStart(2,'0')} 关`:'旅途即将启程',
  primary:{action:'continue',label:settling?'继续保存本次成果':registered?'继续本次旅程':completed?'回看救援旅途':fresh?'开始救援':`继续第 ${String(target).padStart(2,'0')} 关`,subtitle:settling?`P${String(target).padStart(2,'0')} · ${ui.packing?.completion?.checkpointSaved?'盘面已保存':'盘面暂留'}`:registered?`P${String(save.pendingResult.levelId).padStart(2,'0')} · 成果已保存`:completed?'满载而归':catalog.packingRuntime?'船舱拼装':currentTitle},
  teaser:{interactive:false,label:completed?'旅途回忆':nextLevel?'下一站奇遇':'即将满载而归',title:nextLevel?`第 ${String(nextLevel.id).padStart(2,'0')} 关 · ${catalog.packingRuntime?'船舱拼装':nextTitle}`:completed?'每一站都有我们的故事':'最后一站，伙伴在等你',subtitle:nextChapter?.name??chapter.name,gameplayIndex:nextLevel&&catalog.packingRuntime?0:null},
  nav:[
   {id:'home-route',label:'航线',action:'chapter',note:`${catalog.chapters.length} 章 · ${levels.length} 关`},
   {id:'home-friends',label:'伙伴',action:'friends',note:`${met} / ${catalog.friends.length} 位`,unread:catalog.friends.some(friend=>save.unreadFriends?.[friend.level])},
   {id:'home-album',label:'相册',action:'album',note:`${collected} / ${total} 块`},
  ],
 };
}

// Layout is solved in physical pixels, then converted to the renderer's 390-wide
// coordinate space. Text and touch sizes therefore survive its height-based scale.
function homeLobbyLayout(v){
 const s=v.scale,ox=v.offsetX??0,oy=v.offsetY??0;
 const width=v.width??390*s,height=v.height??oy+v.logicalHeight*s+(v.insetBottom??0);
 const left=v.insetLeft??0,right=width-(v.insetRight??0),safeTop=v.insetTop??oy,bottom=height-(v.insetBottom??0)-12;
 const cx=ox+195*s,availableWidth=right-left,k=Math.min(1,availableWidth/390),n=v.navigation;
 const menuX=left+12,requestedCenterY=n?.center??30;
 let menuY=Math.max(n?.top??0,requestedCenterY-22),visualCenterY=requestedCenterY,relocated=false,reason=null;
 if(n&&menuX+44+12>(n.right??right)){
  // A wide capsule wins its entire reserved row; move the game menu beneath it.
  menuY=Math.max(safeTop,requestedCenterY+(n.height??32)/2)+8;visualCenterY=menuY+22;relocated=true;reason='capsule-overlap';
 }
 const menu={x:menuX,y:menuY,w:44,h:44};
 const titleW=560/854*390*k,titleH=titleW*180/560;
 let heroW=750/854*390*k,heroH=heroW*520/750;
 const primaryW=750/854*390*k,primaryH=Math.max(60,175/854*390*k);
 const teaserW=Math.max(230*k,530/854*390*k),teaserH=Math.max(64,180/854*390*k);
 const navW=740/854*390*k,navH=Math.max(68,200/854*390*k);
 const minTop=Math.max(safeTop+8,menuY+44+8),preferredTop=Math.max(minTop,216/854*390*k);
 let top=preferredTop;
 // The four gaps follow the approved composition. On short phones, spend the
 // decorative spacing first and then uniformly scale the island illustration.
 const preferred=[139,105,55,17].map(value=>value/854*390*k),minimum=[10,12,8,8];
 const gaps=[...preferred];
 const used=()=>top+titleH+heroH+primaryH+teaserH+navH+gaps.reduce((sum,gap)=>sum+gap,0);
 let shortage=Math.max(0,used()-bottom);
 const topReduction=Math.min(shortage,top-minTop);top-=topReduction;shortage-=topReduction;
 const gapCapacity=gaps.reduce((sum,gap,i)=>sum+Math.max(0,gap-minimum[i]),0);
 const gapReduction=Math.min(shortage,gapCapacity);
 if(gapCapacity)for(let i=0;i<gaps.length;i++)gaps[i]-=gapReduction*Math.max(0,gaps[i]-minimum[i])/gapCapacity;
 shortage-=gapReduction;
 if(shortage>0){heroH=Math.max(0,heroH-shortage);heroW=heroH*750/520;}
 const spare=Math.max(0,bottom-used());
 // Extra vertical room belongs to whitespace, never stretched characters.
 gaps[0]+=spare*.45;gaps[1]+=spare*.4;gaps[3]+=spare*.15;
 const centered=(w,y,h)=>({x:cx-w/2,y,w,h});
 const title=centered(titleW,top,titleH),hero=centered(heroW,title.y+title.h+gaps[0],heroH);
 const primary=centered(primaryW,hero.y+hero.h+gaps[1],primaryH);
 const teaser=centered(teaserW,primary.y+primary.h+gaps[2],teaserH);
 const nav=centered(navW,bottom-navH,navH),navPadding=8,navGap=8;
 nav.items=Array.from({length:3},(_,i)=>({x:nav.x+navPadding+i*(nav.w-2*navPadding+navGap)/3,y:nav.y+4,w:(nav.w-2*navPadding-2*navGap)/3,h:nav.h-8}));
 const logical=r=>({x:(r.x-ox)/s,y:(r.y-oy)/s,w:r.w/s,h:r.h/s});
 const visual={x:menu.x+3,y:visualCenterY-19,w:38,h:38};
 return {
  scale:s,compact:height-(v.insetBottom??0)-safeTop<650,
  menu:{...logical(menu),visual:logical(visual),centerY:(visualCenterY-oy)/s,requestedCenterY:(requestedCenterY-oy)/s,relocated,reason},
  title:logical(title),hero:logical(hero),primary:logical(primary),teaser:logical(teaser),nav:{...logical(nav),items:nav.items.map(logical)},
  gaps:{titleHero:gaps[0]/s,heroPrimary:gaps[1]/s,primaryTeaser:gaps[2]/s,teaserNav:(nav.y-teaser.y-teaser.h)/s,bottom:12/s},
  physical:{menu:{...menu,visual,centerY:visualCenterY,requestedCenterY,relocated,reason},title,hero,primary,teaser,nav,bottomMargin:12},
 };
}

module.exports={homeLobbyState,homeLobbyLayout};
