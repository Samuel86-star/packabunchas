import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const destination=process.env.DOCK_TRANSIT_CAPTURE??'/tmp/dock-transit-review';await mkdir(destination,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
try{
 const page=await browser.newPage({viewport:{width:500,height:1000},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const soundRequests=[];
 page.on('request',r=>{if(/\.(wav|mp3|ogg)(?:\?|$)/.test(r.url()))soundRequests.push(r.url());});
 await page.addInitScript(()=>{
  globalThis.audioCreations=0;
  globalThis.AudioContext=class extends AudioContext{constructor(...args){super(...args);globalThis.audioCreations++;}};
 });
 await page.goto('http://127.0.0.1:8774/demo/tools/working-dock-transit/?view=stage&size=320&at=0');
 assert.deepEqual(errors,[],'The preview module must compile before visual readiness is polled');
 await page.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true'||document.querySelector('#error').textContent.includes('失败'),{timeout:60000});
 assert.equal(await page.locator('#stage').getAttribute('data-ready'),'true',errors.join('\n'));
 const canvas=page.locator('canvas');
 for(const t of [0,1,2,3.5,4.44,4.91,5.2,5.46,5.8,9.16,12,25.55,26.91,27.46,48,57]){
  await page.evaluate(t=>dockMotion.seek(t,'first'),t);await canvas.screenshot({path:resolve(destination,'first-'+t+'-320.png')});
 }
 const occlusion=await page.evaluate(async()=>{
  const {createFlight}=await import('/demo/tools/working-dock-transit/flight.js'),{dockFrame}=await import('/demo/tools/working-dock-transit/motion.js');
  const flight=await createFlight(),c=Object.assign(document.createElement('canvas'),{width:941,height:535}),b=c.getContext('2d',{willReadFrequently:true});
  const mask=new Image();mask.src='/assets/art/journal-source/home/handmade/working-dock/transit/window-mask.png';await mask.decode();b.drawImage(mask,0,0);const alpha=b.getImageData(0,0,941,535).data;
  const samples=[];for(const t of [0,12,40,48,53,57,61,66]){
   b.clearRect(0,0,941,535);flight.drawSky(b,dockFrame(t,'first'),t);const a=b.getImageData(0,0,941,535).data;let leaks=0,visible=0;
   for(let i=3;i<a.length;i+=4){if(alpha[i]===0&&a[i]>0)leaks++;if(a[i]>128)visible++;}samples.push({t,leaks,visible});
  }return samples;
 });
 assert.ok(occlusion.every(s=>s.leaks===0));assert.ok(Math.max(...occlusion.map(s=>s.visible))>15000,'The new event has clearly visible silhouette at phone scale');
 // Capture rendered card pixels as well as clock values: an obsolete
 // first-visit-only draw gate previously hid a correctly scheduled replay.
 const replay=await page.evaluate(()=>{
  const b=document.querySelector('canvas').getContext('2d');
  function sample(t,visit){
   dockMotion.seek(t,visit);
   return b.getImageData(45,393,109,34).data;
  }
  const diff=(a,b)=>a.reduce((n,x,i)=>n+Number(Math.abs(x-b[i])>3),0);
  return ['first','return'].map(visit=>{
   const start=visit==='first'?2.63:30.38,gap=visit==='first'?22:44;
   const rest=sample(0,visit),before=sample(start-.15,visit),fit=sample(start+1.2,visit);
   const repeatFit=sample(start+gap+1.2,visit),land=sample(start+3.3,visit);
   return {visit,initial:diff(rest,before),fitted:diff(before,fit),repeat:diff(fit,repeatFit),settled:diff(before,land)};
  });
 });
 for(const card of replay){
  assert.equal(card.initial,0);assert.ok(card.fitted>250);assert.equal(card.repeat,0);assert.equal(card.settled,0);
 }
 const cartCheck=await page.evaluate(async()=>{
  const {createCartLayer}=await import('/demo/tools/working-dock-cart/layer.js');
  const {dockFrame,cartStart,CART_TRAVEL}=await import('/demo/tools/working-dock-transit/motion.js');
  const {freightBody}=await import('/demo/tools/working-dock-transit/draw.js');
  const load=async url=>{const i=new Image();i.src=url;await i.decode();return i;};
  const [oldCart,freight]=await Promise.all([createCartLayer(load),createCartLayer(load,freightBody)]);
  const c=Object.assign(document.createElement('canvas'),{width:941,height:1672});
  const b=c.getContext('2d',{willReadFrequently:true});
  function sample(layer,progress){
   b.clearRect(0,0,c.width,c.height);const state=dockFrame(cartStart('return')+CART_TRAVEL*progress,'return');
   const pose=layer.draw(b,progress,{opacity:layer===freight?state.cartOpacity:1});
   const pixels=b.getImageData(600,800,341,540).data;
   let area=0;for(let i=3;i<pixels.length;i+=4)if(pixels[i]>128)area++;
   return {area,contacts:pose.contacts};
  }
  return [0,.15,.25,.42,.68,.8,.92,1].map(progress=>{
   const base=sample(oldCart,progress),next=sample(freight,progress);
   return {progress,baseArea:base.area,area:next.area,sameContacts:JSON.stringify(base.contacts)===JSON.stringify(next.contacts)};
  });
 });
 assert.ok(cartCheck.every(p=>p.sameContacts),'Four wheel contacts stay on the original rail path');
 assert.ok(cartCheck[2].area>cartCheck[2].baseArea*1.18,'The cargo car has a larger visible silhouette on the first bend');
 assert.equal(cartCheck[0].area,0,'The first visible sliver emerges gradually from the tunnel shadow');
 assert.equal(cartCheck.at(-1).area,0,'The foreground entry fully occludes the enlarged car on exit');
 const titleStability=await page.evaluate(()=>{
  const c=document.querySelector('canvas'),b=c.getContext('2d');
  const crop=()=>[[66,106,52,17],[220,115,66,17],[246,211,60,18],[76,367,71,19],[216,417,79,18]].map(r=>b.getImageData(...r).data);
  dockMotion.seek(8,'first');const a=crop();dockMotion.seek(11,'first');const z=crop();return a.map((x,n)=>x.reduce((sum,v,i)=>sum+Math.abs(v-z[n][i]),0));
 });assert.ok(titleStability.every(n=>n===0),'Five plaque titles remain fixed during the passage');
 for(const entry of ['signal','chart','bridge','packing','convoy']){await page.locator(`[data-entry="${entry}"]`).click();assert.ok(await page.locator('#veil').isVisible());await page.locator('#back').click();}
 await page.locator('[data-entry="settings"]').click();assert.equal(await page.locator('#settings-sound').count(),0);await page.locator('#back').click();
 await page.evaluate(()=>dockMotion.play());await page.waitForTimeout(250);
 assert.equal(await page.evaluate(()=>audioCreations),0);
 const gazeExport=await page.evaluate(async()=>{
  const spine=await import('/demo/tools/working-dock-hero/vendor/spine-canvas.mjs'),root='/assets/art/journal-source/home/handmade/working-dock/transit/';
  const [json,text]=await Promise.all([fetch(root+'companions.json').then(r=>r.json()),fetch(root+'companions.atlas').then(r=>r.text())]);
  const image=new Image();image.src=root+'companions.png';await image.decode();const atlas=new spine.TextureAtlas(text);atlas.pages[0].setTexture(new spine.CanvasTexture(image));
  const data=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas)).readSkeletonData(json),skeleton=new spine.Skeleton(data),animation=data.findAnimation('voyage-look');
  animation.apply(skeleton,0,9,false,[],1,spine.MixBlend.setup,spine.MixDirection.mixIn);skeleton.updateWorldTransform(spine.Physics.none);
  const peak=skeleton.findBone('mint-gaze').y,feet=skeleton.findBone('mint').y;
  animation.apply(skeleton,0,18,false,[],1,spine.MixBlend.setup,spine.MixDirection.mixIn);return {peak,feet,rest:skeleton.findBone('mint-gaze').y,duration:animation.duration};
 });assert.ok(Math.abs(gazeExport.peak-1.6)<.01);assert.equal(gazeExport.feet,-1037);assert.ok(Math.abs(gazeExport.rest)<.01);
 await page.locator('[data-entry="settings"]').click();await page.locator('#settings-reduce').check();await page.locator('#back').click();
 await page.evaluate(()=>dockMotion.seek(9.2,'first'));const still=await canvas.evaluate(c=>c.toDataURL());await page.evaluate(()=>dockMotion.seek(100,'first'));assert.equal(await canvas.evaluate(c=>c.toDataURL()),still);
 await page.locator('[data-entry="settings"]').click();await page.locator('#settings-reduce').uncheck();await page.locator('#back').click();
 for(const width of [390,430]){await page.locator('#viewport').selectOption(String(width),{force:true});for(const [visit,t]of [['first',26.91],['return',32.66]]){await page.evaluate(([v,t])=>dockMotion.seek(t,v),[visit,t]);await canvas.screenshot({path:resolve(destination,visit+'-'+width+'.png')});}}
 await page.locator('#viewport').selectOption('320',{force:true});
 const frames=Number(process.env.DOCK_TRANSIT_FRAMES??0),start=Number(process.env.DOCK_TRANSIT_START??0);
 if(frames)for(const visit of (process.env.DOCK_TRANSIT_STATES??'first,return').split(',')){
  await mkdir(resolve(destination,visit),{recursive:true});for(let n=0;n<frames;n++){
   await page.evaluate(([v,t])=>dockMotion.seek(t,v),[visit,start+n/24]);const png=await canvas.evaluate(c=>c.toDataURL().split(',')[1]);await writeFile(resolve(destination,visit,String(n).padStart(4,'0')+'.png'),Buffer.from(png,'base64'));
  }
 }
 assert.deepEqual(errors,[]);assert.deepEqual(soundRequests,[]);const report={occlusion,replay,cartCheck,titleStability,soundRequests,gazeExport,frames,start,errors,formalIntegration:false};await writeFile(resolve(destination,'verification.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
