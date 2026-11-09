import test from 'node:test';
import assert from 'node:assert/strict';
import {homeLobbyState,homeLobbyLayout} from '../journal-home.js';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {continuationLevel} from '../storage.js';
import {newAttempt} from '../core.js';
import {createGame} from '../controller.js';
import {packingLayout} from '../packing-view.js';

const emptyStorage={getItem:()=>null,setItem(){}};
const fresh=()=>catalog.loadSave(emptyStorage,catalog).save;
const clearThrough=(save,last)=>{for(let id=1;id<=last;id++)save.cleared[id]=true;return save;};
const state=(save,extra={})=>homeLobbyState({save,...extra},catalog);
const close=(actual,expected,message)=>assert(Math.abs(actual-expected)<.0001,message??`${actual} ~= ${expected}`);

test('fresh controller attempt does not turn the first entry into a false resume',()=>{
 const save=fresh();save.current=newAttempt(catalog.levels[0]);
 const before=structuredClone(save),home=state(save,{hasStarted:false});
 assert.equal(home.fresh,true);assert.equal(home.target,1);assert.equal(home.primary.label,'开始救援');
 assert.equal(home.primary.action,'continue');assert.equal(home.currentTitle,catalog.levels[0].title);
 assert.equal(home.chapter.name,'薄荷星');assert.equal(home.nextLevel.id,2);
 assert.equal(home.primary.subtitle,'船舱拼装');
 assert.equal(homeLobbyState({save,hasStarted:false},{...catalog,packingRuntime:false}).primary.subtitle,catalog.levels[0].title);
 assert.deepEqual(save,before,'presentation never mutates the save');
});

test('resume and teaser follow the actual replay destination, not the frontier',()=>{
 const save=clearThrough(fresh(),24);save.current=newAttempt(catalog.levels[7]);
 const home=state(save,{hasStarted:true});
 assert.equal(home.target,8);assert.equal(home.nextLevel.id,9);assert.equal(home.chapter.id,1);
 assert.equal(home.completedLevel,24);assert.equal(home.primary.label,'继续第 08 关');
 assert.equal(home.progress,true);assert.equal(home.teaser.interactive,false);assert.equal(home.teaser.action,undefined);
 assert.equal(home.nextTitle,catalog.levels[8].title);
 assert.deepEqual(home.nav.map(item=>item.action),['chapter','friends','album']);
});

test('chapter boundary reads the production catalog rather than the concept example',()=>{
 const save=clearThrough(fresh(),24),home=state(save,{hasStarted:true});
 assert.equal(home.target,25);assert.equal(home.chapter.name,'星环星');
 assert.equal(home.primary.subtitle,'船舱拼装');
 assert.equal(home.currentLevel,catalog.levels[24]);assert.equal(home.nextLevel,catalog.levels[25]);
 assert(!home.primary.subtitle.includes('铺轨'));assert(!home.teaser.title.includes('陨石立交'));
 assert.equal(home.nav[0].note,'6 章 · 60 关');assert.equal(home.nav[2].note,'8 / 24 块');
 assert.equal(home.teaser.title,'第 26 关 · 船舱拼装');assert.equal(home.teaser.gameplayIndex,0);
});

test('pending result advances, while an unpresented packing completion resumes its own source',()=>{
 const save=clearThrough(fresh(),12);save.current=newAttempt(catalog.levels[11]);
 save.current.placements=structuredClone(catalog.levels[11].solution);
 save.pendingResult={levelId:12,first:true,independent:true};
 assert.equal(state(save).target,13);assert.equal(state(save).chapter.id,2);
 save.packing.awaitingCompletion=12;
 assert.equal(state(save).target,12);assert.equal(state(save).chapter.id,1);
 assert.equal(state(save).nextLevel.id,13);assert.equal(state(save).nextChapter.id,2);
});

test('completed journey offers existing review action, but an active replay remains playable',()=>{
 const save=clearThrough(fresh(),60),home=state(save,{hasStarted:true});
 assert.equal(home.target,null);assert.equal(home.completed,true);assert.equal(home.chapter.id,6);
 assert.equal(home.primary.label,'回看救援旅途');assert.equal(home.primary.action,'continue');
 assert.equal(home.nextLevel,null);assert.equal(home.teaser.label,'旅途回忆');
 assert.equal(home.teaser.gameplayIndex,null,'completed journeys do not claim another gameplay is next');
 save.current=newAttempt(catalog.levels[3]);
 assert.equal(state(save).target,4);assert.equal(state(save).completed,false);
});

test('warning is retained verbatim without changing the continuation or creating an action',()=>{
 const save=fresh(),warning='本次进度暂未保存，原存档未覆盖',home=state(save,{hasStarted:false,saveWarning:warning});
 assert.equal(home.saveWarning,warning);assert.equal(home.target,continuationLevel(save,catalog));
 assert.equal(home.primary.action,'continue');assert.equal(home.teaser.interactive,false);
});

function controllerSession(save){
 let ui;
 const v={width:390,height:844,scale:1,offsetX:0,offsetY:0,logicalHeight:844};
 const runtimeCatalog={...catalog,loadSave:()=>({save,warning:'',persist:()=>true})};
 const game=createGame({catalog:runtimeCatalog,storage:emptyStorage,
  renderer:{getLayout:(level,a,page)=>packingLayout(level,a,v,page),draw:value=>(ui=value,[])},
  platform:{now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){}}});
 game.advanceTime(0);return {game,get ui(){return ui;}};
}

for(const scenario of ['fresh','progress','replay','pending','completed'])test(`home label agrees with the actual controller continue action: ${scenario}`,()=>{
 const save=fresh();
 if(scenario==='progress')clearThrough(save,24);
 if(scenario==='replay'){clearThrough(save,24);save.current=newAttempt(catalog.levels[7]);}
 if(scenario==='pending'){
  clearThrough(save,3);save.current=newAttempt(catalog.levels[2]);save.current.placements=structuredClone(catalog.levels[2].solution);
  save.pendingResult={levelId:3,first:true,independent:true};
 }
 if(scenario==='completed')clearThrough(save,60);
 const h=controllerSession(save);
 try{
  // Recovery may resolve a pending result before the home is presented.
  h.game.action('home');h.game.advanceTime(0);const home=homeLobbyState(h.ui,catalog);
  if(scenario==='fresh')assert.equal(home.fresh,true);
  h.game.action(home.primary.action);
  if(home.target===null){assert.equal(h.game.getState().mode,'chapter');assert.equal(h.game.getState().journey.chapterId,6);}
  else{assert.equal(h.game.getState().mode,'play');assert.equal(h.game.getState().level.id,home.target);}
 }finally{h.game.destroy();}
});

// These are render.resize's transforms for native touch and browser fit modes.
function viewport(width,height,{top=0,bottom=0,left=0,right=0,navigation,touch=true}={}){
 const aw=width-left-right,ah=height-top-bottom,scale=touch?Math.min(aw/390,ah/(catalog.ui.minHeight??660),1.4):Math.min(aw/390,ah/844);
 const logicalHeight=touch?Math.min(1000,ah/scale):844;
 return {width,height,scale,logicalHeight,offsetX:left+(aw-390*scale)/2,offsetY:top+(ah-logicalHeight*scale)/2,insetTop:top,insetBottom:bottom,insetLeft:left,insetRight:right,...(navigation?{navigation}:{})};
}
const profiles=[
 [390,844,{}],[320,568,{}],[320,480,{}],[430,932,{}],
 [320,568,{top:64,navigation:{top:20,center:42,height:32,right:224}}],
 [390,844,{top:91,bottom:34,navigation:{top:47,center:67,height:32,right:294}}],
 [428,926,{top:91,bottom:34,navigation:{top:47,center:60,height:32,right:332}}],
 [430,932,{top:103,bottom:34,left:7,right:7,navigation:{top:59,center:79,height:32,right:322}}],
 [320,568,{top:64,navigation:{top:20,center:42,height:32,right:50}}],
 [320,568,{touch:false}],[390,844,{touch:false}],[768,1024,{top:24,bottom:20}],
];
for(const [width,height,options] of profiles)test(`layout keeps hierarchy and physical controls at ${width}×${height} ${JSON.stringify(options)}`,()=>{
 const v=viewport(width,height,options),g=homeLobbyLayout(v),p=g.physical;
 const rows=['title','hero','primary','teaser','nav'];
 for(const [i,name] of rows.entries()){
  const r=p[name],logical=g[name];assert(r.w>0&&r.h>0,name+' remains visible');
  assert(r.x>v.insetLeft&&r.x+r.w<width-v.insetRight,name+' retains side margins');
  close(logical.x+logical.w/2,195,name+' shares the canvas content axis');
  close(logical.y*v.scale+v.offsetY,r.y);close(logical.w*v.scale,r.w);
  if(i)assert(p[rows[i-1]].y+p[rows[i-1]].h<r.y,name+' does not overlap the prior row');
 }
 assert(p.title.y>=Math.max(v.insetTop,p.menu.y+44)+7.99);
 close(p.menu.w,44);close(p.menu.h,44);close(p.menu.visual.w,38);close(p.menu.visual.h,38);
 close(p.menu.visual.y+p.menu.visual.h/2,p.menu.centerY);
 if(options.navigation)assert(p.menu.y>=options.navigation.top,'touch target stays below the status bar');
 if(options.navigation&&!p.menu.relocated)close(p.menu.centerY,options.navigation.center,'capsule and menu share exactly one center line');
 assert(p.primary.h>=60);assert(p.teaser.h>=64);assert(p.nav.h>=68);
 assert(p.primary.w<=343&&p.teaser.w<=243&&p.nav.w<=338,'containers have distinct physical width caps');
 close(p.hero.w/p.hero.h,750/520,'island uses uniform scale');close(p.title.w/p.title.h,560/180);
 close(height-v.insetBottom-p.nav.y-p.nav.h,12,'bottom navigation is anchored to the actual safe bottom');
 for(const r of p.nav.items){assert(r.w>=44&&r.h>=44);assert(r.x>=p.nav.x&&r.x+r.w<=p.nav.x+p.nav.w);assert(r.y>=p.nav.y&&r.y+r.h<=p.nav.y+p.nav.h);}
 for(let i=1;i<p.nav.items.length;i++)assert(p.nav.items[i].x-p.nav.items[i-1].x-p.nav.items[i-1].w>=7.9999,'navigation touch areas retain at least 8 physical pixels between them');
});

test('capsule collision is an explicit relocation and reserves space below the new menu',()=>{
 const g=homeLobbyLayout(viewport(320,568,{top:64,navigation:{top:20,center:42,height:32,right:50}}));
 assert.equal(g.menu.relocated,true);assert.equal(g.menu.reason,'capsule-overlap');
 assert(g.physical.menu.y>=64);assert(g.physical.title.y>=g.physical.menu.y+52);
});

test('standard view retains the approved composition with only safe-bottom whitespace adjustment',()=>{
 const p=homeLobbyLayout(viewport(390,844)).physical,k=390/854;
 for(const [name,x,y,w,h] of [['title',145,216,560,180],['hero',50,535,750,520],['primary',50,1160,750,175],['teaser',160,1390,530,180],['nav',55,1587,740,200]]){
  close(p[name].w,w*k);close(p[name].h,h*k);
  assert(Math.abs(p[name].x-x*k)<2,'horizontal master crop stays centered');
  assert(Math.abs(p[name].y-y*k)<18,'vertical master rhythm remains recognizable');
 }
});
