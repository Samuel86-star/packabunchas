import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRenderer} from '../render.js';
import {createGame} from '../controller.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {freshSave,SAVE_KEY} from '../storage.js';
import {harness,loadRendererArt} from '../../spikes/wechat-minigame/tests/runtime-harness.mjs';

function fixture(width,height,previewAllowed=true){
  const h=harness(),storage=new Map([[SAVE_KEY,JSON.stringify(freshSave(catalog))]]);
  const renderer=makeRenderer(h.canvas,{catalog,touchOnly:true,viewport:()=>({width,height,pixelRatio:2,insetTop:54,insetBottom:21,navigation:{top:20,center:36,height:32}})});
  loadRendererArt(renderer);
  const game=createGame({catalog,renderer,storage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},platform:{previewAllowed,now:()=>0,requestFrame:()=>1,cancelFrame(){},setTimer:()=>1,clearTimer(){}}});
  const action=game.action;game.action=command=>{action(command);game.advanceTime(0);};game.advanceTime(0);
  return {game,renderer,storage};
}
function checkTargets(s,ids){
  const v=s.renderer.getViewport(),bs=s.game.getState().buttons.filter(b=>ids.includes(b.id));
  assert.equal(bs.length,ids.length);
  for(const b of bs){
    assert(b.w*v.scale>=44-1e-6,`${b.id} width`);assert(b.h*v.scale>=44-1e-6,`${b.id} height`);
    assert(b.x>=0&&b.x+b.w<=390,`${b.id} horizontal bound`);
    assert(b.y>=0&&b.y+b.h<=v.logicalHeight+.01,`${b.id} vertical bound`);
  }
  for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){
    const a=bs[i],b=bs[j],overlap=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>0&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>0;
    assert(!overlap,`${a.id} overlaps ${b.id}`);
  }
}
for(const [w,h]of [[320,480],[320,568],[375,667],[390,844],[428,926]])test(`${w}×${h}: six destinations, two album pages and preview have distinct touch targets`,()=>{
  const s=fixture(w,h);try{
    const before=s.storage.get(SAVE_KEY);s.game.action('chapter');
    for(let id=1;id<=6;id++){
      s.game.action('chapter:'+id);
      checkTargets(s,[id>1?'chapter-'+(id-1):'chapter-edge--1',id<6?'chapter-'+(id+1):'chapter-edge-1']);
    }
    s.game.action('menu');checkTargets(s,['modal-sound','modal-motion','modal-dismiss']);assert(!s.game.getState().buttons.some(b=>['preview-route','modal-home'].includes(b.id)));
    s.game.action('preview-route');assert.equal(s.game.getState().mode,'chapter','settings blocks hidden navigation');
    s.game.action('close');s.game.action('preview-route');assert.equal(s.game.getState().mode,'preview-route');
    s.game.action('preview-exit');s.game.action('close');
    s.game.action('chapter:2');assert(!s.game.getState().buttons.find(b=>b.id==='chapter-3').disabled);
    s.game.action('chapter:6');assert(s.game.getState().buttons.find(b=>b.id==='level-51').disabled);assert(!s.game.getState().buttons.find(b=>b.id==='postcard').disabled);
    s.game.action('album');checkTargets(s,['album-card-1','album-card-2','album-card-3','album-prev','album-next','album-return']);
    s.game.action('album-next');checkTargets(s,['album-card-4','album-card-5','album-card-6','album-prev','album-next','album-return']);
    s.game.action('postcard:6');assert.equal(s.game.getState().mode,'postcard');s.game.action('scene-back');assert.equal(s.game.getState().albumPage,1);
    s.game.action('preview-route');s.game.action('preview-chapter:6');assert(s.game.getState().buttons.filter(b=>b.id.startsWith('level-')).every(b=>!b.disabled));
    s.game.action('preview-level:60');assert.equal(s.game.getState().previewing,true);assert.equal(s.game.getState().buttons.find(b=>b.id==='back').label,'返回航线');
    s.game.action('preview-exit');s.game.action('preview-exit');assert.equal(s.storage.get(SAVE_KEY),before);
  }finally{s.game.destroy();}
});
test('release route settings never expose developer preview',()=>{
 const s=fixture(320,568,false);try{s.game.action('chapter');s.game.action('menu');assert(!s.game.getState().buttons.some(b=>b.id==='preview-route'));}finally{s.game.destroy();}
});
