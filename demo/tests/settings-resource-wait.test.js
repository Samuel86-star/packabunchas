import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../controller.js';
import {makeRenderer} from '../render.js';
import {loadGameArt} from '../art-assets.js';
import {SETTINGS_ART_ASSETS} from '../settings-art.js';
import {harness} from '../../spikes/wechat-minigame/tests/runtime-harness.mjs';

function fixture(){
 const h=harness(),images=[],stored=new Map();let game;
 const homeView={draw(c){c.fillText('EXISTING SCENE',30,30);return [{id:'menu',action:'menu',x:10,y:10,w:44,h:44}];}};
 const renderer=makeRenderer(h.canvas,{homeView,touchOnly:true});
 const loader=loadGameArt({assets:SETTINGS_ART_ASSETS,initialIds:[],createImage(){const image={width:300,height:400};images.push(image);return image;},resolve:file=>file,setTimer:h.setTimer,clearTimer:h.clearTimer,
  onAsset:(id,image)=>renderer.setArtAsset(id,image),onState:status=>{renderer.setArtStatus({...status,'journal-font':'ready','storybook-font':'ready'});game?.redraw();}});
 renderer.setResourceLoader(loader);
 game=createGame({renderer,storage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)},platform:{now:h.now,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,setTimer:h.setTimer,clearTimer:h.clearTimer,retryArt:()=>loader.retry()}});
 h.flushFrame();
 const paint=()=>h.context.calls.filter(call=>call[0]==='fillText').map(call=>call[1]);
 return {h,images,stored,renderer,game,paint,finish(){for(const image of images)image.onload?.();h.flushFrame();},dispose(){game.destroy();renderer.destroy();}};
}

test('opening settings keeps the presented scene while art waits; return cancels pending art without saving',()=>{
 const f=fixture();try{
  const {game,h,stored}=f,before=[...stored];h.context.calls.length=0;
  game.action('menu');h.flushFrame();assert.equal(game.getState().resources.phase,'loading');assert.equal(game.getState().modal,'menu');
  assert(f.paint().includes('EXISTING SCENE'));assert(f.paint().includes('正在打开设置…'));assert(!f.paint().includes('正在准备旅途'));
  assert.deepEqual(game.getState().buttons.map(b=>b.id),['modal-resource-close']);assert(!h.context.calls.some(call=>call[0]==='drawImage'),'unready paper is never presented as a complete panel');
  game.action('music');assert.equal(game.getState().audio.music,true);assert.deepEqual([...stored],before);
  game.action('close');h.flushFrame();assert.equal(game.getState().modal,null);assert.equal(game.getState().resources.phase,'ready');assert.deepEqual(game.getState().buttons.map(b=>b.id),['menu']);assert.deepEqual([...stored],before);
 }finally{f.dispose();}
});

test('failed settings art keeps return and retry local; Escape can leave and retry renders the real complete card',()=>{
 const f=fixture();try{
  const {game,h,images,stored}=f,before=[...stored];game.action('menu');h.flushFrame();
  images.find(image=>image.src==='settings-frame.png').onerror();h.flushFrame();assert.equal(game.getState().resources.phase,'failed');assert.deepEqual(game.getState().buttons.map(b=>b.id),['modal-resource-close','retry-art']);
  assert(f.paint().includes('设置画面暂未加载成功'));assert(!f.paint().includes('正在准备旅途'));assert.deepEqual([...stored],before);
  game.keyDown({key:'Escape'});h.flushFrame();assert.equal(game.getState().modal,null);assert.equal(game.getState().resources.phase,'ready');
  game.action('menu');h.flushFrame();images.findLast(image=>image.src==='settings-frame.png').onerror();h.flushFrame();const count=images.length;
  game.action('retry-art');h.flushFrame();assert.equal(images.length,count+1);assert.equal(game.getState().modal,'menu');
  f.finish();assert.equal(game.getState().resources.phase,'ready');assert(game.getState().buttons.some(b=>b.id==='modal-music'));assert(!game.getState().buttons.some(b=>b.id==='modal-resource-close'));assert.deepEqual([...stored],before);
 }finally{f.dispose();}
});
