import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const destination=process.env.DOCK_HERO_CAPTURE??'/tmp/dock-hero-review';await mkdir(destination,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
try{
 const page=await browser.newPage({viewport:{width:500,height:1000},deviceScaleFactor:1}),errors=[];
 await page.addInitScript(()=>{
  const NativeImage=window.Image;window.dockBitmapLoads=[];
  window.Image=function(...args){const image=new NativeImage(...args);image.addEventListener('load',()=>dockBitmapLoads.push({url:image.src,width:image.naturalWidth,height:image.naturalHeight}));return image;};
  window.Image.prototype=NativeImage.prototype;
 });
 page.on('pageerror',e=>errors.push(e.message));
 if(process.env.DOCK_SPINE_RUNTIME)await page.route('https://cdn.jsdelivr.net/npm/@esotericsoftware/spine-canvas@4.2.119/dist/esm/spine-canvas.mjs',r=>r.fulfill({contentType:'text/javascript',path:process.env.DOCK_SPINE_RUNTIME}));
 const session=await page.context().newCDPSession(page);await session.send('Network.enable');await session.send('Network.setCacheDisabled',{cacheDisabled:true});
 await page.goto('http://127.0.0.1:8774/demo/tools/working-dock-hero/?view=stage&size=320&at=0');
 await page.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true'||document.querySelector('#error').textContent.includes('失败'),{timeout:60000});
 assert.equal(await page.locator('#stage').getAttribute('data-ready'),'true',errors.join('\n'));
 const canvas=page.locator('canvas');
 for(const [state,seconds,name]of [['first',0,'rest'],['first',1.2,'look'],['first',2.2,'contact'],['first',3,'wave'],['first',3.5,'preview-fit'],['return',0,'return-rest'],['return',2.25,'return-tag'],['return',3.2,'return-quiet'],['return',7.5,'return-work'],['first',25.2,'friend-wave']]){
  await page.evaluate(([s,v])=>dockMotion.seek(s,v),[seconds,state]);await canvas.screenshot({path:resolve(destination,name+'-320.png')});
 }
 const metrics=await page.evaluate(()=>{
  const c=document.querySelector('canvas'),b=c.getContext('2d');
  const read=(t,v,x,y,w,h)=>{dockMotion.seek(t,v);return b.getImageData(x,y,w,h).data;};
  const delta=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])))>8)n++;return n;};
  const quiet=delta(read(0,'return',108,327,57,29),read(5.8,'return',108,327,57,29));
  const crew=delta(read(0,'first',105,320,67,37),read(3,'first',105,320,67,37));
  const hull=delta(read(0,'first',33,280,60,22),read(1.2,'first',33,280,60,22));
  const sky=delta(read(2,'return',135,10,70,65),read(20,'return',135,10,70,65));
  const water=delta(read(2,'return',73,521,120,38),read(20,'return',73,521,120,38));
  const tag=delta(read(0,'return',188,478,106,29),read(2.25,'return',188,478,106,29));
  const preview=delta(read(0,'first',45,393,111,33),read(3.5,'first',45,393,111,33));
  const returnPreview=delta(read(0,'return',45,393,111,33),read(3.5,'return',45,393,111,33));
  dockMotion.seek(2.2,'first');const sourceContact=Number(document.querySelector('#stage').dataset.arm);
  const join=delta(read(3.999,'first',145,265,67,63),read(4.001,'first',145,265,67,63));
  const sourceBitmapsRgbaBytesEstimate=dockBitmapLoads.reduce((sum,i)=>sum+i.width*i.height*4,0);
  const resources=dockMotionResources;return {quiet,crew,hull,sky,water,tag,preview,returnPreview,sourceContact,join,sourceBitmapsRgbaBytesEstimate,resources};
 });
 assert.equal(metrics.quiet,0,'Left-hand companions remain still during return guidance');
 assert.equal(metrics.hull,0,'Fixed hull does not warp');assert.ok(metrics.crew>100);assert.ok(metrics.sky>20);assert.ok(metrics.water>10);assert.ok(metrics.tag>40);
 assert.ok(metrics.preview>500,'First-visit partner fits a slot in the real phone render');assert.equal(metrics.returnPreview,0);
 assert.equal(metrics.join,0,'End of assembly returns to the same idle pose without a jump');
 for(const entry of ['signal','chart','bridge','packing','convoy']){await page.locator(`[data-entry="${entry}"]`).click();assert.ok(await page.locator('#veil').isVisible());await page.locator('#back').click();}
 await page.evaluate(()=>dockMotion.seek(2.25,'return'));
 const target=page.locator('[data-entry="convoy"]'),box=await target.boundingBox();assert.ok(box.width>=44&&box.height>=44);
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.waitForTimeout(100);await canvas.screenshot({path:resolve(destination,'pressed-320.png')});
 await page.mouse.move(2,560);await page.mouse.up();assert.equal(await page.locator('#veil').isVisible(),false);
 await page.evaluate(()=>{dockMotion.seek(1.4,'return');dockMotion.play();});await page.locator('[data-entry="settings"]').click();
 const time=await page.locator('#stage').getAttribute('data-time');await page.waitForTimeout(160);assert.equal(await page.locator('#stage').getAttribute('data-time'),time);
 await page.locator('#settings-sound').check();await page.locator('#settings-reduce').check();await page.locator('#back').click();
 const calm=await canvas.evaluate(c=>c.toDataURL());await page.evaluate(()=>dockMotion.seek(89,'return'));assert.equal(await canvas.evaluate(c=>c.toDataURL()),calm);
 await page.locator('[data-entry="settings"]').click();await page.locator('#settings-reduce').uncheck();await page.locator('#back').click();
 for(const w of [390,430]){
  await page.locator('#viewport').selectOption(String(w),{force:true});
  for(const [state,t]of [['first',3],['return',2.25]]){await page.evaluate(([t,state])=>dockMotion.seek(t,state),[t,state]);await canvas.screenshot({path:resolve(destination,`${state}-${w}.png`)});}
 }
 await page.locator('#viewport').selectOption('320',{force:true});
 // Validate the actual exported animations, rather than just JSON structure.
 const spine=await page.evaluate(async()=>{
  const runtime=await import('https://cdn.jsdelivr.net/npm/@esotericsoftware/spine-canvas@4.2.119/dist/esm/spine-canvas.mjs'),root='/assets/art/journal-source/home/handmade/working-dock/hero/';
  const [json,text]=await Promise.all([fetch(root+'companions.json').then(r=>r.json()),fetch(root+'companions.atlas').then(r=>r.text())]);
  const i=new Image();i.src=root+'companions.png';await i.decode();const atlas=new runtime.TextureAtlas(text);atlas.pages[0].setTexture(new runtime.CanvasTexture(i));
  const data=new runtime.SkeletonJson(new runtime.AtlasAttachmentLoader(atlas)).readSkeletonData(json),s=new runtime.Skeleton(data);
  const results={};for(const a of data.animations){s.setToSetupPose();a.apply(s,0,a.name==='work-response'?2.45: .7,false,[],1,runtime.MixBlend.setup,runtime.MixDirection.mixIn);s.updateWorldTransform(runtime.Physics.none);results[a.name]={duration:a.duration,angle:s.findBone('mint-hand').rotation,y:s.findBone('mint').y};}return results;
 });
 assert.ok(spine['work-response'].y>-1030);assert.ok(spine['work-response'].angle>-30);assert.ok(spine['friend-wave'].duration>=2);
 // Load the real self-contained page at phone pixel density with all external
 // network access blocked. No test CDN interception is needed by this page.
 const retina=await browser.newPage({viewport:{width:500,height:1000},deviceScaleFactor:2});
 retina.on('pageerror',e=>errors.push(e.message));
 const external=[];await retina.route('**/*',route=>{
  const url=new URL(route.request().url());if(url.protocol.startsWith('http')&&url.origin!=='http://127.0.0.1:8774'){external.push(url.origin);return route.abort();}return route.continue();
 });
 await retina.goto('http://127.0.0.1:8774/demo/tools/working-dock-hero/?view=stage&size=390&at=3.5');
 await retina.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true',{timeout:60000});
 await retina.locator('canvas').screenshot({path:resolve(destination,'first-390-dpr2.png')});
 await retina.evaluate(()=>dockMotion.seek(2.25,'return'));await retina.locator('canvas').screenshot({path:resolve(destination,'return-390-dpr2.png')});
 assert.deepEqual(external,[],'The preview runs entirely from local assets, including Spine');
 await retina.close();
 const frames=Number(process.env.DOCK_HERO_FRAMES??0);
 if(frames)for(const state of ['first','return']){
  await mkdir(resolve(destination,state),{recursive:true});
  for(let frame=0;frame<frames;frame++){
   await page.evaluate(([t,v])=>dockMotion.seek(t,v),[frame/24,state]);
   const png=await canvas.evaluate(c=>c.toDataURL().split(',')[1]);await writeFile(resolve(destination,state,String(frame).padStart(4,'0')+'.png'),Buffer.from(png,'base64'));
  }
 }
 assert.deepEqual(errors,[]);
 const report={metrics,spine,frames,browser:'headless Chrome; official Spine 4.2.119; WebGL2 environment; Canvas cart',screens:[320,390,430],dpr:[1,2],externalRequests:external,formalIntegration:false};
 await writeFile(resolve(destination,'verification.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
