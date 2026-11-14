import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {createSignalGame}=require('./preview/dist/phase-one/signal.js');
const {drawSignalCard,copperClip,font}=require('./art.js');

function context(){
 const calls=[],stack=[];let alpha=1;
 const target={
  measureText:value=>({width:String(value).length*7,actualBoundingBoxAscent:7,actualBoundingBoxDescent:2}),
  fillText:value=>calls.push({type:'text',value:String(value),alpha}),
  fill:()=>calls.push({type:'fill',alpha,shadowBlur:target.shadowBlur??0,shadowOffsetY:target.shadowOffsetY??0}),
  drawImage:(image,...args)=>calls.push({type:'image',id:image.id,args,alpha}),
  save:()=>stack.push(alpha),restore:()=>{alpha=stack.pop()??alpha;},
  stroke:()=>calls.push({type:'stroke',alpha,lineWidth:target.lineWidth}),
 };
 const ctx=new Proxy(target,{get:(object,key)=>key==='globalAlpha'?alpha:object[key]??(()=>{}),set:(object,key,value)=>{if(key==='globalAlpha')alpha=value;else object[key]=value;return true;}});
 return {calls,ctx};
}
function images(ids){return new Map(ids.map(id=>[id,{id,width:48,height:48}]));}
function cardFixture(){
 const game=createSignalGame('signal:01');game.rules=game;
 return {game,state:game.createSession().state};
}

test('quoted host font families still produce a valid Canvas font declaration',()=>{
 const ctx={};font(ctx,25,new Map([['displayFont','"Storybook Display"']]),'display');
 assert.equal(ctx.font,'25px "Storybook Display"');
 font(ctx,14,new Map([['bodyFont',"'Star Journal'"]]));
 assert.equal(ctx.font,'14px "Star Journal"');
});

test('paper texture alpha does not fade grid lines or the six real card symbols',()=>{
 const {ctx,calls}=context(),{game,state}=cardFixture();
 const assets=images(['paper','symbol-0-moon','symbol-1-sun','symbol-2-star','symbol-3-waves','symbol-4-leaf','symbol-5-diamond']);
 drawSignalCard(ctx,game,state,'A',{x:10,y:20,u:16},assets);
 for(const id of Object.keys(game.level.deck).slice(1))drawSignalCard(ctx,game,state,id,{x:10,y:20,u:16},assets);
 const symbols=calls.filter(call=>call.type==='image'&&call.id.startsWith('symbol-'));
 assert.deepEqual([...new Set(symbols.map(call=>call.id))].sort(),['symbol-0-moon','symbol-1-sun','symbol-2-star','symbol-3-waves','symbol-4-leaf','symbol-5-diamond']);
 for(const symbol of symbols){
  assert.equal(symbol.alpha,1);
  assert.ok(Math.abs(symbol.args.at(-2)-16*.7)<1e-9);
  assert.ok(Math.abs(symbol.args.at(-1)-16*.7)<1e-9);
 }
 assert.ok(calls.filter(call=>call.type==='stroke'&&call.lineWidth===.55).every(call=>call.alpha===1),'grid strokes use their own full contrast');
 const contact=calls.find(call=>call.type==='fill'&&call.shadowBlur>0);assert.ok(contact,'card has a contact shadow');assert.ok(contact.shadowBlur>=3.5&&contact.shadowOffsetY>=1.9,'bottom contact remains visible at 320');
});

test('copper clips use the approved transparent PNG at the manifest cell size and rotate across vertical seams',()=>{
 const {ctx,calls}=context(),assets=images(['copper-clip']);
 copperClip(ctx,40,60,16,false,assets);
 copperClip(ctx,80,60,16,true,assets);
 const clips=calls.filter(call=>call.type==='image'&&call.id==='copper-clip');
 assert.equal(clips.length,2);
 for(const clip of clips){
  assert.ok(Math.abs(clip.args.at(-2)-16*.38)<1e-9);
  assert.ok(Math.abs(clip.args.at(-1)-16*.506667)<1e-6);
 }
});
