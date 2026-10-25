import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRenderer} from '../render.js';
import {createGame} from '../controller.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {newAttempt,move} from '../core.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {harness} from '../../spikes/wechat-minigame/tests/runtime-harness.mjs';

function formalSave(){
  const save=freshSave(catalog);
  for(let id=1;id<5;id++)save.cleared[id]=save.independent[id]=true;
  const attempt=newAttempt(catalog.levels[4]);
  move(catalog.levels[4],attempt,'A',catalog.levels[4].solution.A);
  save.current=attempt;
  return save;
}

function fixture({width=390,height=844,native=true,previewAllowed=true,seed=formalSave()}={}){
  const h=harness(),storage=new Map([[SAVE_KEY,JSON.stringify(seed)]]);
  const renderer=makeRenderer(h.canvas,{catalog,touchOnly:true,viewport:()=>({
    width,height,pixelRatio:2,insetTop:native?62:0,insetBottom:native?21:0,
    ...(native?{navigation:{top:22,center:38,height:32}}:{}),
  })});
  const game=createGame({catalog,renderer,storage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},platform:{previewAllowed,now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){}}});
  const action=game.action;game.action=command=>{action(command);game.advanceTime(0);};game.advanceTime(0);
  return {game,h,renderer,storage};
}

function button(state,id){
  const found=state.buttons.find(item=>item.id===id);
  assert(found,`${id} should be visible in ${state.mode}`);
  return found;
}

function rawButton(game,id){
  const found=game.getButtons().find(item=>item.id===id);
  assert(found,`${id} should expose a control action`);
  return found;
}

function overlap(a,b){
  return Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)
    &&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y);
}

function assertPageHome(s,mode){
  const state=s.game.getState();
  assert.equal(state.mode,mode);
  const home=button(state,'page-home'),menu=button(state,'menu');
  assert.equal(rawButton(s.game,'page-home').action,'home');
  assert.match(home.label,/首页/);
  assert.equal(rawButton(s.game,'menu').action,'menu');
  assert.equal(overlap(home,menu),false,'首页与设置入口不能重叠');
  const viewport=s.renderer.getViewport();
  for(const control of [home,menu]){
    assert(control.x>=0&&control.x+control.w<=390,'顶部入口不能超出逻辑画布');
    const screenTop=viewport.offsetY+control.y*viewport.scale,screenBottom=screenTop+control.h*viewport.scale;
    if(viewport.navigation){
      assert(screenTop>=viewport.navigation.top-.01,'微信顶部入口不能侵入导航安全区上沿');
      assert(screenBottom<=viewport.insetTop+.01,'微信顶部入口不能侵入页面内容');
    }else{
      assert(screenTop>=-.01&&screenBottom<=viewport.height+.01,'网页顶部入口不能超出可视高度');
    }
  }
}

for(const [name,width,height,native] of [
  ['微信小屏',320,480,true],
  ['微信长屏',390,844,true],
  ['网页窄屏',320,568,false],
])test(`${name}：航线、伙伴和相册同时保留首页、设置与上下文返回`,()=>{
  const s=fixture({width,height,native});
  try{
    s.game.action('chapter');assertPageHome(s,'chapter');
    assert.equal(s.game.getState().buttons.some(b=>b.id==='all-stars'),false);
    const routeText=s.h.context.calls.filter(call=>call[0]==='fillText').map(call=>call[1]);
    assert.equal(routeText.some(text=>text.includes('全部星球')),false);

    s.game.action('friends');assertPageHome(s,'friends');
    assert.equal(rawButton(s.game,'return').action,'chapter','伙伴上下文返回仍回航线');
    s.game.action('chapter');s.game.action('album');assertPageHome(s,'album');
    assert.equal(rawButton(s.game,'album-return').action,'album-back','相册上下文返回仍走原返回栈');
    s.game.action('album-back');assert.equal(s.game.getState().mode,'chapter');
  }finally{s.game.destroy();}
});

test('航线设置提供星图入口，并能从设置回到航线',()=>{
  const s=fixture();
  try{
    s.game.action('chapter');s.game.action('menu');
    assert.equal(rawButton(s.game,'modal-galaxy').action,'galaxy');
    s.game.action('galaxy');assert.equal(s.game.getState().mode,'galaxy');
    s.game.action('galaxy-return');assert.equal(s.game.getState().mode,'chapter');
    s.game.action('menu');s.game.action('close');s.game.action('home');s.game.action('continue');s.game.action('menu');
    assert.equal(rawButton(s.game,'modal-chapter').action,'chapter');
    s.game.action('chapter');assert.equal(s.game.getState().mode,'chapter');
  }finally{s.game.destroy();}
});

test('正式关卡不显示选关；三个页面的首页入口不改动当前局面、撤销与正式存档',()=>{
  const s=fixture();
  try{
    s.game.action('continue');
    assert.equal(s.game.getState().mode,'play');
    assert.equal(s.game.getState().buttons.some(b=>b.id==='sample-route'),false);
    const before=s.storage.get(SAVE_KEY);
    const verifyFormal=()=>{
      const state=s.game.getState();
      assert.equal(state.mode,'home');assert.equal(state.level.id,5);assert.equal(state.undoCount,1);
      assert.deepEqual(state.pieces.find(piece=>piece.id==='A').placed,catalog.levels[4].solution.A);
      assert.equal(s.storage.get(SAVE_KEY),before);
    };
    for(const enter of [
      game=>game.action('chapter'),
      game=>game.action('friends'),
      game=>game.action('album'),
    ]){
      enter(s.game);button(s.game.getState(),'page-home');s.game.action('home');verifyFormal();
    }
  }finally{s.game.destroy();}
});

test('试玩可保留退出选关入口，首页退出会恢复正式局面和存档',()=>{
  const s=fixture({previewAllowed:true});
  try{
    const before=s.storage.get(SAVE_KEY);
    s.game.action('preview-level:60');
    assert.equal(s.game.getState().previewing,true);
    assert.equal(rawButton(s.game,'sample-route').action,'preview-exit');
    s.game.action('home');
    const state=s.game.getState();
    assert.equal(state.mode,'home');assert.equal(state.previewing,false);assert.equal(state.level.id,5);assert.equal(state.undoCount,1);
    assert.deepEqual(state.pieces.find(piece=>piece.id==='A').placed,catalog.levels[4].solution.A);
    assert.equal(s.storage.get(SAVE_KEY),before);
  }finally{s.game.destroy();}
});
