import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {loadRendererArt} from '../../spikes/wechat-minigame/tests/runtime-harness.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {compilePath,replayPath,roundedRectPath} from '../canvas-path.js';
import {cellContourCommands,layout,makeRenderer,W,H} from '../render.js';
import {LEVELS} from '../levels.js';
import {newAttempt} from '../core.js';
import {freshSave} from '../storage.js';

function recordingContext(){
  const calls=[];
  const context=new Proxy({calls,createLinearGradient(){return {addColorStop(){}};}},{
    get(target,key){
      if(key in target)return target[key];
      return (...args)=>calls.push([key,...args]);
    },
    set(target,key,value){target[key]=value;return true;},
  });
  return context;
}

test('SVG paths replay absolute, relative and smooth quadratic commands',()=>{
  const context=recordingContext();
  replayPath(context,compilePath('M10 10l5 0h5v5q0 5 5 5t5-5z'));
  assert.deepEqual(context.calls,[
    ['moveTo',10,10],['lineTo',15,10],['lineTo',20,10],['lineTo',20,15],
    ['quadraticCurveTo',20,20,25,20],['quadraticCurveTo',30,20,30,15],['closePath'],
  ]);
});

test('SVG parser rejects unsupported commands explicitly',()=>{
  assert.throws(()=>compilePath('M0 0C1 1 2 2 3 3'),/Unsupported SVG path command: C/);
});

test('rounded rectangles use ordinary canvas path operations',()=>{
  const context=recordingContext();
  roundedRectPath(context,2,3,20,10,20);
  assert.deepEqual(context.calls[0],['moveTo',7,3]);
  assert.equal(context.calls.filter(([name])=>name==='quadraticCurveTo').length,4);
  assert.deepEqual(context.calls.at(-1),['closePath']);
});

test('connected cell contours have one rounded outer boundary and no internal edge',()=>{
  const commands=cellContourCommands([[0,0],[1,0]],10);
  assert.equal(commands.filter(command=>command[0]==='M').length,1);
  assert.equal(commands.filter(command=>command[0]==='Z').length,1);
  const coordinates=commands.flatMap(command=>command.slice(1)).filter(Number.isFinite);
  assert(Math.min(...coordinates)>=0);
  assert(Math.max(...coordinates)<=20);
  assert.equal(commands.filter(command=>command[0]==='L').length,3,'two cells must simplify to one rectangle');
  assert.equal(commands.filter(command=>command[0]==='Q').length,4);
});

test('renderer fits the game into safe insets and maps screen points back to game coordinates',()=>{
  const context=recordingContext(),canvas={width:0,height:0,getContext(){return context;}};
  const renderer=makeRenderer(canvas,{viewport:()=>({width:500,height:1000,pixelRatio:3,insetTop:20,insetBottom:30,insetLeft:10,insetRight:20})});
  const viewport=renderer.getViewport();
  assert.equal(canvas.width,1000);assert.equal(canvas.height,2000,'DPR is capped at 2');
  assert.equal(viewport.pixelRatio,2);
  assert.equal(viewport.scale,Math.min((500-10-20)/W,(1000-20-30)/H));
  assert.deepEqual(renderer.screenToGame({x:viewport.offsetX+viewport.scale*195,y:viewport.offsetY+viewport.scale*422}),{x:195,y:422});
});

test('renderer preserves a positive sub-1 pixel ratio while enforcing only the upper cap',()=>{
  const context=recordingContext(),canvas={width:0,height:0,getContext(){return context;}};
  const renderer=makeRenderer(canvas,{viewport:()=>({width:W,height:H,pixelRatio:.75})});
  assert.equal(renderer.getViewport().pixelRatio,.75);
  assert.equal(canvas.width,Math.round(W*.75));assert.equal(canvas.height,Math.round(H*.75));
});

test('draw clears the full backing canvas before applying the content transform',()=>{
  const context=recordingContext(),canvas={width:0,height:0,getContext(){return context;}};
  const renderer=makeRenderer(canvas,{viewport:()=>({width:500,height:1000,pixelRatio:2,insetTop:20,insetBottom:30,insetLeft:10,insetRight:20})});
  loadRendererArt(renderer);
  assert.throws(()=>renderer.draw({mode:'unknown',save:{cleared:{}}}),/Unknown render mode: unknown/);
  assert.deepEqual(context.calls.slice(0,4),[
    ['setTransform',1,0,0,1,0,0],['clearRect',0,0,1000,2000],['save'],
    ['setTransform',1000/W,0,0,2000/H,0,0],
  ],'the landscape must cover the full canvas independently of safe-area content');
  const v=renderer.getViewport();
  assert(context.calls.some(call=>JSON.stringify(call)===JSON.stringify(['setTransform',v.pixelRatio*v.scale,0,0,v.pixelRatio*v.scale,v.pixelRatio*v.offsetX,v.pixelRatio*v.offsetY])));
  assert.deepEqual(context.calls.at(-1),['restore'],'renderer state must be restored even for an unknown mode');
});

test('touch-only rules replace keyboard instructions with phone controls',()=>{
  const context=recordingContext(),canvas={width:0,height:0,getContext(){return context;}},level=LEVELS[0],a=newAttempt(level);
  const renderer=makeRenderer(canvas,{catalog,touchOnly:true});
  loadRendererArt(renderer);renderer.draw({mode:'play',modal:'rules',save:freshSave(),level,a,geometry:renderer.getLayout(level,a),selected:null,drag:null,preview:null,returning:null,landing:null,time:0,launchTime:0,pops:{},notice:null,reduced:true});
  const copy=context.calls.filter(([name])=>name==='fillText').map(([,value])=>value);
  assert(copy.some(value=>value.includes('拖进船舱')));
  assert.equal(copy.some(value=>value.includes('键盘：')),false);
});
