import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {runInNewContext} from 'node:vm';
import {createFixture,harness,root,requireFromTest,click} from './runtime-harness.mjs';

test('measurement entry disables the phone debug panel and starts without audio diagnostics',()=>{
 const calls=[],canvas={};
 runInNewContext(readFileSync(path.join(root,'game.js'),'utf8'),{
  wx:{setEnableDebug:options=>calls.push(['debug',options.enableDebug]),createCanvas:()=>canvas},
  require:()=>({createWechatGame:options=>calls.push(['start',options])}),
  requestAnimationFrame:()=>{},cancelAnimationFrame:()=>{},
 });
 assert.deepEqual(calls.map(([kind])=>kind),['debug','start']);
 assert.equal(calls[0][1],false);assert.equal(calls[1][1].audioDiagnostics,false);
 assert.equal(calls[1][1].canvas,canvas);
});

test('measurement entry still starts if disabling the debug panel is unsupported or fails',()=>{
 for(const setEnableDebug of [undefined,()=>{throw Error('unsupported');},options=>options.fail({errMsg:'unavailable'})]){
  let started=0;
  runInNewContext(readFileSync(path.join(root,'game.js'),'utf8'),{
   wx:{setEnableDebug,createCanvas:()=>({})},require:()=>({createWechatGame:()=>started++}),
   requestAnimationFrame:()=>{},cancelAnimationFrame:()=>{},
  });
  assert.equal(started,1);
 }
});

test('only develop and trial runtimes expose manual time advancement',()=>{
 for(const envVersion of ['develop','trial','release','unknown',undefined]){
  const {h,game}=createFixture({envVersion});
  try{
   const allowed=['develop','trial'].includes(envVersion);
   assert.equal(typeof game.advanceTime,allowed?'function':'undefined',String(envVersion));
   assert.equal(game.getState().previewAllowed,allowed);
   click(h,game,'home-continue');
   for(let i=0;i<100;i++)h.flushFrame();
   assert.equal(game.getState().mode,'play','normal frames and input still enter the game');
  }finally{game.destroy();}
 }
});

test('missing or throwing account information fails closed',()=>{
 for(const getAccountInfoSync of [undefined,()=>{throw Error('unavailable');}]){
  const h=harness();h.wx.getAccountInfoSync=getAccountInfoSync;
  const game=requireFromTest(path.join(root,'runtime.js')).createWechatGame({...h});
  try{assert.equal('advanceTime' in game,false);assert.equal(game.getState().previewAllowed,false);}finally{game.destroy();}
 }
});

test('release packaging excludes the development browser harness',()=>{
 const config=JSON.parse(readFileSync(path.join(root,'project.config.json')));
 assert(config.packOptions.ignore.some(entry=>entry.type==='folder'&&entry.value==='tests'));
});

test('audio diagnostics require explicit opt-in and a development environment',()=>{
 const original=console.info,logs=[];console.info=(...args)=>logs.push(args);
 try{
  for(const [envVersion,audioDiagnostics,expected]of [['develop',true,true],['trial',true,true],['release',true,false],[undefined,true,false],['develop',false,false]]){
   logs.length=0;const h=harness({envVersion});
   const game=requireFromTest(path.join(root,'runtime.js')).createWechatGame({...h,audioDiagnostics});
   h.event('TouchStart',{changed:[{id:1,x:0,y:0}]});
   game.destroy();assert.equal(logs.some(args=>args[0]==='[music]'),expected);
  }
 }finally{console.info=original;}
});

test('phone debug panel is requested only for opted-in development and trial builds',()=>{
 const original=console.info;console.info=()=>{};
 try{
  for(const [envVersion,audioDiagnostics,expected]of [['develop',true,1],['trial',true,1],['release',true,0],['unknown',true,0],[undefined,true,0],['develop',false,0]]){
   const h=harness({envVersion}),requests=[];
   h.wx.setEnableDebug=options=>requests.push(options);
   const game=requireFromTest(path.join(root,'runtime.js')).createWechatGame({...h,audioDiagnostics});
   try{assert.equal(requests.length,expected,String(envVersion));if(expected)assert.equal(requests[0].enableDebug,true);}finally{game.destroy();}
  }
 }finally{console.info=original;}
});

test('phone debug panel failure or absence never blocks startup',()=>{
 const info=console.info,warn=console.warn;console.info=console.warn=()=>{};
 try{
  for(const setEnableDebug of [undefined,()=>{throw Error('unsupported');},options=>options.fail({errMsg:'not available'})]){
   const h=harness({envVersion:'develop'});h.wx.setEnableDebug=setEnableDebug;
   const game=requireFromTest(path.join(root,'runtime.js')).createWechatGame({...h,audioDiagnostics:true});
   try{assert.equal(game.getState().mode,'home');}finally{game.destroy();}
  }
 }finally{console.info=info;console.warn=warn;}
});
