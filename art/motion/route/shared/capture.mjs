import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(dir,'../../../..'),origin='http://shared-node.test';
const errors=[],records=[],hashes={},sourceChecks=[];
const legacy=await fs.readFile(path.join(root,'demo/tools/packing-route-recompose/route-preview.js'),'utf8');
// Each needed function ends at its first unindented closing brace in this source.
const functions=['box','circle','line','check','finishGradient','statusLatch','hangingLock'].map(name=>{
 const start=legacy.indexOf('function '+name+'('),end=legacy.indexOf('\n}',start)+2;
 assert(start>=0&&end>start);return legacy.slice(start,end);
}).join('\n');
const browser=await chromium.launch({headless:true});
const cases=[['node_check_reveal',0],['node_check_reveal',5],['node_check_reveal',10],['node_unlock',0],['node_unlock',4],['node_unlock',10],['stable_complete',0],['stable_locked',0],['stable_available',0]];
try{
 for(const width of [390,320]){
  const page=await browser.newPage({viewport:{width,height:width===390?1000:724},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(origin+'/**',async route=>{const relative=new URL(route.request().url()).pathname.slice(1),file=path.resolve(root,relative);assert(file.startsWith(root+path.sep));try{const body=await fs.readFile(file);hashes[relative]=createHash('sha256').update(body).digest('hex');await route.fulfill({body,contentType:file.endsWith('.mjs')?'text/javascript':file.endsWith('.html')?'text/html':file.endsWith('.json')?'application/json':file.endsWith('.png')?'image/png':'text/plain'});}catch{errors.push('Missing '+relative);await route.fulfill({status:404,body:''});}});
  await page.goto(origin+'/art/motion/route/shared/preview.html?width='+width);
  await page.waitForFunction(()=>window.sharedNode?.ready);
  if(width===390){
   const checks=await page.evaluate(async functions=>{
    const {createNodeArtwork}=await import('./source.mjs');
    return ['check','lock'].map(kind=>{
     const pixels=[0,1].map(variant=>{const c=Object.assign(document.createElement('canvas'),{width:64,height:64}),ctx=c.getContext('2d');ctx.translate(32,32);ctx.scale(2,2);ctx.lineCap='round';ctx.lineJoin='round';if(!variant){new Function('ctx',functions+';'+(kind==='check'?'statusLatch':'hangingLock')+'(0,0);')(ctx);}else{const p=createNodeArtwork(ctx);if(kind==='check')p.check(0,0);else{p.lockShadow(0,0);p.lockShackle(0,0);p.lockBody(0,0);}}return ctx.getImageData(0,0,64,64).data;});
     return{kind,changed_channels:pixels[0].reduce((n,v,i)=>n+(v!==pixels[1][i]),0)};
    });
   },functions);
   for(const check of checks)assert.equal(check.changed_channels,0);sourceChecks.push(...checks);
  }
  for(const [animation,frame]of cases){
   const state=await page.evaluate(([animation,frame])=>sharedNode.draw(animation,frame),[animation,frame]);
   const slot=key=>state.slots.find(s=>s.name===key).alpha;
   assert.equal(state.bones.find(b=>b.name==='root').x,0);
   assert.equal(state.bones.find(b=>b.name==='check_anchor').x,45.4);
   assert.equal(state.bones.find(b=>b.name==='check_anchor').y,-40.2);
   if(animation==='node_check_reveal'){assert.equal(slot('check'),1);assert.equal(slot('lockBody'),0);assert(Math.abs(slot('checkLight')-(frame===5?.4:0))<1e-6);}
   if(animation==='node_unlock'){assert.equal(slot('check'),0);assert(Math.abs(slot('lockBody')-(frame===10?0:1))<1e-6);assert(Math.abs(state.bones.find(b=>b.name==='lock_shackle').y-(frame===0?0:2.4))<1e-6);}
   if(animation==='stable_complete')assert.equal(slot('check'),1);
   if(animation==='stable_locked'){assert.equal(slot('lockBody'),1);assert.equal(state.bones.find(b=>b.name==='lock_shackle').y,0);}
   if(animation==='stable_available')assert(state.slots.every(s=>s.alpha===0));
   records.push(state);
  }
  const sheet=await page.evaluate(cases=>{const source=document.querySelector('#stage'),width=source.width/2;const c=Object.assign(document.createElement('canvas'),{width:width*3,height:350*3}),ctx=c.getContext('2d');for(const [i,[name,frame]]of cases.entries()){sharedNode.draw(name,frame);ctx.drawImage(source,0,0,source.width,700,i%3*width,Math.floor(i/3)*350,width,350);}return c.toDataURL();},cases);
  await fs.writeFile(path.join(dir,`evidence/${width}-timeline.png`),Buffer.from(sheet.split(',')[1],'base64'));
  for(const name of ['node_check_reveal','node_unlock']){
   const interrupted=await page.evaluate(name=>{sharedNode.draw(name,4);return sharedNode.cancel();},name);assert.equal(interrupted.animation,name==='node_check_reveal'?'stable_complete':'stable_available');records.push({...interrupted,test:'interruption'});
   await page.emulateMedia({reducedMotion:'reduce'});
   const reduced=await page.evaluate(name=>{sharedNode.play(name);return sharedNode.snapshot();},name);assert.equal(reduced.animation,name==='node_check_reveal'?'stable_complete':'stable_available');records.push({...reduced,test:'reduced-motion'});
   await page.emulateMedia({reducedMotion:'no-preference'});
  }
  // Live rAF playback uses the exported animation, and remains on its stable final frame.
  await page.evaluate(()=>sharedNode.play('node_unlock'));
  await page.waitForFunction(()=>sharedNode.snapshot().frame===10);
  const played=await page.evaluate(()=>sharedNode.snapshot());assert(played.slots.every(s=>s.alpha<1e-6));records.push({...played,test:'live-playback'});
  await page.evaluate(()=>sharedNode.draw('stable_complete',0));
  await page.locator('#stage').screenshot({path:path.join(dir,`evidence/${width}-static.png`)});
  await page.close();
 }
 assert.deepEqual(errors,[]);
 const manifest={git_head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),captured_at:new Date().toISOString(),host:'Chromium '+await browser.version()+' / repository Spine Canvas 4.2.119',production_client:false,native_editor:false,device_verified:false,source_sha256:hashes,sourceChecks,errors,records};
 await fs.writeFile(path.join(dir,'evidence/playback-checks.json'),JSON.stringify(manifest,null,2)+'\n');
 console.log(JSON.stringify({passed:records.length,viewports:[390,320],errors}));
}finally{await browser.close();}
