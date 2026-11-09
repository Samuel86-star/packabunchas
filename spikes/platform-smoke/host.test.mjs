import test from 'node:test';import assert from 'node:assert/strict';
import {startSmoke,SMOKE_KEY} from './smoke.mjs';import {ttHost} from './tt-host.mjs';
function fakeApi({corrupt=false,failWrite=false}={}){
 const events={},store=new Map([['packabunchas.rescue.stage-a.v1','untouched'],...(corrupt?[[SMOKE_KEY,'{broken']]:[])]),audio={playCount:0,pauseCount:0,play(){this.playCount++;},pause(){this.pauseCount++;},destroy(){}};
 const api={createCanvas:()=>({getContext:()=>({scale(){},fillRect(){},fillText(){}})}),getSystemInfoSync:()=>({windowWidth:320,windowHeight:480,pixelRatio:2}),getStorageSync:key=>store.get(key),setStorageSync:(key,v)=>{if(failWrite)throw Error('full');store.set(key,v);},createInnerAudioContext:()=>audio};
 for(const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show']){api['on'+name]=fn=>events[name]=fn;api['off'+name]=()=>delete events[name];}
 return {api,events,store,audio,touch:(name,x=100,y=200,id=1)=>events[name]({changedTouches:[{clientX:x,clientY:y,identifier:id}]})};
}
test('same Canvas program normalizes tt touch, saves only isolated key and reloads',async()=>{
 const f=fakeApi(),g=startSmoke(ttHost(f.api));f.touch('TouchStart');f.touch('TouchMove',160,260);f.touch('TouchEnd',160,260);await Promise.resolve();
 assert.equal(g.inspect().commits,1);assert.equal(g.inspect().audio,'requested');assert.equal(f.audio.playCount,1);
 assert.equal(f.store.get('packabunchas.rescue.stage-a.v1'),'untouched');
 const next=startSmoke(ttHost(f.api));assert.equal(next.inspect().x,140);assert.equal(next.inspect().commits,1);
});
test('background cancels drag, suspends audio and stale release cannot commit after return',()=>{
 const f=fakeApi(),g=startSmoke(ttHost(f.api));f.touch('TouchStart');f.touch('TouchMove',160,260);f.events.Hide();f.events.Show();f.touch('TouchEnd',160,260);
 assert.equal(g.inspect().drag,null);assert.equal(g.inspect().commits,0);assert.equal(f.audio.pauseCount,1);assert(!f.store.has(SMOKE_KEY));
 f.touch('TouchStart');f.touch('TouchEnd',150,250);assert.equal(g.inspect().commits,1);
});
test('multitouch and cancel never produce a phantom placement',()=>{
 const f=fakeApi(),g=startSmoke(ttHost(f.api));f.touch('TouchStart');f.touch('TouchStart',110,210,2);f.touch('TouchEnd',180,300,1);assert.equal(g.inspect().commits,0);
 f.touch('TouchStart');f.events.TouchCancel();f.touch('TouchEnd',180,300);assert.equal(g.inspect().commits,0);
});
test('invalid smoke save is preserved and write failure remains observable',()=>{
 for(const options of [{corrupt:true},{failWrite:true}]){const f=fakeApi(options),g=startSmoke(ttHost(f.api));f.touch('TouchStart');f.touch('TouchEnd',160,260);assert.equal(g.inspect().storage,options.corrupt?'read-blocked':'write-failed');if(options.corrupt)assert.equal(f.store.get(SMOKE_KEY),'{broken');}
});
test('missing audio capability is reported and listeners detach',async()=>{
 const f=fakeApi();delete f.api.createInnerAudioContext;const g=startSmoke(ttHost(f.api));f.touch('TouchStart');await Promise.resolve();assert.equal(g.inspect().audio,'unavailable');g.dispose();assert.equal(Object.keys(f.events).length,0);
});
