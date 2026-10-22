import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {root,requireFromTest} from './runtime-harness.mjs';
const {LEVELS}=requireFromTest(path.join(root,'dist/levels.js'));
const {newAttempt}=requireFromTest(path.join(root,'dist/core.js'));
const {freshSave}=requireFromTest(path.join(root,'dist/storage.js'));
function fixture(){
  // Expose private cache sizes only in this isolated test module, never the game API.
  const source=readFileSync(path.join(root,'dist/render.js'),'utf8')+'\nmodule.exports.cacheSizes=()=>[pathCache.size,contourCache.size];';
  const box={module:{exports:{}},require:p=>requireFromTest(path.join(root,'dist',p))};vm.runInNewContext(source,box);
  const {makeRenderer,layout,cacheSizes,cellContourCommands}=box.module.exports;
  const noop=()=>{},context=new Proxy({createLinearGradient:()=>({addColorStop:noop}),measureText:()=>({width:10})},{get:(o,k)=>k in o?o[k]:noop,set:(o,k,v)=>(o[k]=v,true)});
  let height=844;
  const renderer=makeRenderer({getContext:()=>context},{touchOnly:true,viewport:()=>({width:390,height,pixelRatio:2})});
  renderer.setArtAsset('hull',{width:1254,height:1254});
  const level=LEVELS[0],a=newAttempt(level);a.placements=structuredClone(level.solution);
  const ui={mode:'launch',level,a,geometry:layout(level,a),save:freshSave(),modal:null,selected:null,drag:null,preview:null,returning:null,landing:null,time:0,launchTime:0,pops:{},notice:null,reduced:false};
  return {renderer,ui,cacheSizes,cellContourCommands,resize:h=>{height=h;renderer.resize();ui.geometry=renderer.getLayout(level,a);}};
}
test('repeated departures with varied frame times do not retain flame paths',()=>{
  const f=fixture();let warmed;
  for(let cycle=1;cycle<=40;cycle++){
    for(let t=cycle%16;t<1500;t+=16+(cycle+t)%4){f.ui.launchTime=t;f.ui.time=t;f.renderer.draw(f.ui);}
    if(cycle===1)warmed=f.cacheSizes()[0];else assert.equal(f.cacheSizes()[0],warmed,'only reusable geometry remains cached');
  }
});
test('resizing and differing character sizes cannot grow either cache beyond its bound',()=>{
  const f=fixture();
  for(let i=0;i<700;i++){
    f.resize(660+i/2);f.ui.launchTime=800;f.renderer.draw(f.ui);
    f.cellContourCommands([[0,0],[1,0]],10+i/100);
  }
  const [paths,contours]=f.cacheSizes();assert(paths>0&&paths<=256);assert(contours>0&&contours<=256);
});
