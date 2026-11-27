import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {IDLE_START} from '../tools/working-dock-motion/motion.js';
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
const destination=process.env.DOCK_MOTION_CAPTURE??'/tmp/dock-motion-review';
await mkdir(destination,{recursive:true});
try{
  const page=await browser.newPage({viewport:{width:500,height:1000},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const runtime=process.env.DOCK_SPINE_RUNTIME;
  if(runtime)await page.route('https://cdn.jsdelivr.net/npm/@esotericsoftware/spine-canvas@4.2.119/dist/esm/spine-canvas.mjs',r=>r.fulfill({contentType:'text/javascript',path:runtime}));
  const session=await page.context().newCDPSession(page);await session.send('Network.enable');await session.send('Network.setCacheDisabled',{cacheDisabled:true});
  await page.goto('http://127.0.0.1:8774/demo/tools/working-dock-motion/?view=stage&size=320&at=0');
  await page.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true'||document.querySelector('#error').textContent.includes('失败'),{timeout:60000});
  assert.equal(await page.locator('#stage').getAttribute('data-ready'),'true',JSON.stringify(errors));
  const canvas=page.locator('canvas');
  for(const [state,seconds,name]of [['first',0,'first-rest'],['first',.98,'first-response'],['first',1.65,'first-contact'],['return',.9,'return-cart-side'],['return',1.5,'return-cart'],['return',1.95,'return-cart-near'],['return',2.3,'return-cart-occlusion'],['return',2.95,'return-edge'],['return',3.9,'return-early-arm'],['return',13.2,'idle-assembly'],['return',25.2,'idle-assembly-repeat']]){
    await page.evaluate(([seconds,state])=>dockMotion.seek(seconds,state),[seconds,state]);await canvas.screenshot({path:resolve(destination,name+'-320.png')});
  }
  const target=page.locator('[data-entry="convoy"]');
  const bounds=await target.boundingBox();await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2);await page.mouse.down();await page.waitForTimeout(100);
  assert.equal(await page.locator('#stage').getAttribute('data-pressed'),'convoy');await canvas.screenshot({path:resolve(destination,'convoy-pressed-320.png')});
  await page.mouse.move(2,560);await page.mouse.up();assert.equal(await page.locator('#veil').isVisible(),false);
  for(const entry of ['signal','chart','bridge','packing','convoy']){
    await page.locator(`[data-entry="${entry}"]`).click();assert.ok(await page.locator('#veil').isVisible());await page.locator('#back').click();
  }
  await page.evaluate(()=>{dockMotion.seek(1.2,'return');dockMotion.play();});await page.locator('[data-entry="settings"]').click();
  const stopped=await page.locator('#stage').getAttribute('data-time'),parked=await page.evaluate(()=>JSON.stringify(dockMotionCart));await page.waitForTimeout(160);assert.equal(await page.locator('#stage').getAttribute('data-time'),stopped);assert.equal(await page.evaluate(()=>JSON.stringify(dockMotionCart)),parked);
  await page.locator('#settings-reduce').check();await page.locator('#back').click();
  const calm=await canvas.evaluate(c=>c.toDataURL());await page.evaluate(()=>dockMotion.seek(49,'return'));assert.equal(await canvas.evaluate(c=>c.toDataURL()),calm);
  await page.locator('[data-entry="settings"]').click();await page.locator('#settings-reduce').uncheck();await page.locator('#back').click();
  for(const width of [390,430]){
    await page.locator('#viewport').selectOption(String(width),{force:true});
    await page.evaluate(()=>dockMotion.seek(1.65,'first'));await canvas.screenshot({path:resolve(destination,`first-contact-${width}.png`)});
    await page.evaluate(()=>dockMotion.seek(1.95,'return'));await canvas.screenshot({path:resolve(destination,`return-cart-near-${width}.png`)});
    await page.evaluate(()=>dockMotion.seek(3.9,'return'));await canvas.screenshot({path:resolve(destination,`return-early-arm-${width}.png`)});
  }
  await page.locator('#viewport').selectOption('320',{force:true});
  const resources=await page.evaluate(()=>dockMotionResources);assert.ok(resources.decodedBytes<25*1024*1024);assert.equal(resources.cartMode,'continuous-steering');
  const steering=await page.evaluate(()=>{
    const headings=[];let mid;
    for(const seconds of [.52,.9,1.4,1.9,2.35]){
      dockMotion.seek(seconds,'return');const cart=dockMotionCart;
      if(seconds===1.4)mid=cart;
      headings.push(cart.bodyAngle);
    }
    dockMotion.seek(7.6,'return');const idle=dockMotionCart;
    dockMotion.seek(1.4,'first');const firstHasCart=dockMotionCart!==null;
    dockMotion.seek(2.501,'return');const lateHasCart=dockMotionCart!==null;
    return {headings,mid,idle,firstHasCart,lateHasCart};
  });
  assert.ok(Math.abs(steering.mid.inputProgress-.5)<1e-10,'Uses the original 2.2-second lobby interval');
  assert.ok(Math.max(...steering.headings)-Math.min(...steering.headings)>1);
  assert.ok(Math.abs(steering.idle.inputProgress-steering.mid.inputProgress)<1e-10);
  assert.ok(Math.abs(steering.idle.bodyAngle-steering.mid.bodyAngle)<1e-10);
  assert.equal(steering.firstHasCart,false);assert.equal(steering.lateHasCart,false);
  const continuous=await page.evaluate(()=>{
    const c=document.querySelector('canvas'),ctx=c.getContext('2d'),width=c.width;
    function crop([x,y,w,h]){return ctx.getImageData(x,y,w,h).data;}
    function changed(a,b){let n=0;for(let i=0;i<a.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])))>8)n++;return n;}
    const moments=[2,14,26].map(t=>{dockMotion.seek(t,'return');return {sky:crop([135,10,70,65]),water:crop([73,521,120,38])};});
    const environment={sky:[changed(moments[0].sky,moments[1].sky),changed(moments[1].sky,moments[2].sky)],water:[changed(moments[0].water,moments[1].water),changed(moments[1].water,moments[2].water)]};
    const arms=[12.9,24.9,36.9].map(t=>{dockMotion.seek(t,'return');return Number(document.querySelector('#stage').dataset.arm);});
    const carts=[7.6,19.6,31.6].map(t=>{dockMotion.seek(t,'return');return dockMotionCart.inputProgress;});
    dockMotion.seek(3.2,'return');const rest=crop([144,276,60,39]);
    dockMotion.seek(3.98,'return');const earlyArm=changed(rest,crop([144,276,60,39]));
    dockMotion.seek(241.2,'return');const range=Number(document.querySelector('#time').max),time=Number(document.querySelector('#stage').dataset.time),lateArm=Number(document.querySelector('#stage').dataset.arm);
    return {environment,arms,carts,earlyArm,range,time,lateArm};
  });
  assert.ok(continuous.environment.sky.every(n=>n>20),'Sky keeps advancing across life-action cycles');
  assert.ok(continuous.environment.water.every(n=>n>10),'Water shimmer keeps advancing across life-action cycles');
  assert.ok(continuous.arms.every(n=>n>.2));assert.ok(Math.max(...continuous.arms)-Math.min(...continuous.arms)<.002);
  assert.ok(continuous.carts.every(n=>Math.abs(n-.5)<1e-10));assert.ok(continuous.earlyArm>20);
  assert.ok(continuous.range>=241.2);assert.equal(continuous.time,241.2);assert.ok(continuous.lateArm>.2);
  const companionExport=await page.evaluate(async()=>{
    const spine=await import('https://cdn.jsdelivr.net/npm/@esotericsoftware/spine-canvas@4.2.119/dist/esm/spine-canvas.mjs');
    const root='/assets/art/journal-source/home/handmade/working-dock/life/';
    const [json,atlasText]=await Promise.all([fetch(root+'companions.json').then(r=>r.json()),fetch(root+'companions.atlas').then(r=>r.text())]);
    const image=new Image();image.src=root+'companions.png';await image.decode();
    const atlas=new spine.TextureAtlas(atlasText);atlas.pages[0].setTexture(new spine.CanvasTexture(image));
    const reader=new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas));
    const data=reader.readSkeletonData(json),skeleton=new spine.Skeleton(data);
    const response=data.findAnimation('respond'),blink=data.findAnimation('blink');
    response.apply(skeleton,0,.28,false,[],1,spine.MixBlend.setup,spine.MixDirection.mixIn);
    const angle=skeleton.findBone('mint').rotation;
    blink.apply(skeleton,0,.06,false,[],1,spine.MixBlend.setup,spine.MixDirection.mixIn);
    const closed=!!skeleton.findSlot('mint-eyes').getAttachment();
    blink.apply(skeleton,.06,.2,false,[],1,spine.MixBlend.setup,spine.MixDirection.mixIn);
    return {angle,closed,opened:!skeleton.findSlot('mint-eyes').getAttachment(),duration:response.duration};
  });
  assert.ok(Math.abs(companionExport.angle-4.87)<.01);assert.ok(companionExport.closed&&companionExport.opened);assert.ok(companionExport.duration>1);
  // Asset isolation: fixed hull and face identity are verified on real rendered
  // frames, while moving parts must produce visible differences at phone size.
  const metrics=await page.evaluate(()=>{
    const c=document.querySelector('canvas'),ctx=c.getContext('2d');const read=t=>{dockMotion.seek(t,'first');return ctx.getImageData(0,0,c.width,c.height).data;};
    const a=read(0),b=read(.98),w=c.width;
    function delta(x,y,width,height){let n=0;for(let yy=y;yy<y+height;yy++)for(let xx=x;xx<x+width;xx++){const i=(yy*w+xx)*4;if(Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])))>12)n++;}return n;}
    return {hull:delta(33,280,60,22),crew:delta(108,326,30,29),arm:delta(144,276,60,39)};
  });
  assert.equal(metrics.hull,0);assert.ok(metrics.crew>15);assert.ok(metrics.arm>20);
  const frames=Number(process.env.DOCK_MOTION_FRAMES??0);
  if(frames){
    for(const state of ['first','return','idle']){
      const dir=resolve(destination,state);await mkdir(dir,{recursive:true});
      const count=state==='idle'?Number(process.env.DOCK_MOTION_IDLE_FRAMES??frames):frames;
      for(let frame=0;frame<count;frame++){
        const base=state==='idle'?IDLE_START:0;
        const png=await page.evaluate(([time,state])=>{dockMotion.seek(time,state==='first'?'first':'return');return document.querySelector('canvas').toDataURL().split(',')[1];},[base+frame/24,state]);
        await writeFile(resolve(dir,`${String(frame).padStart(4,'0')}.png`),Buffer.from(png,'base64'));
      }
    }
  }
  const fps=await page.evaluate(async()=>{
    dockMotion.seek(.3,'return');dockMotion.play();let count=0;const start=performance.now();
    await new Promise(resolve=>{function tick(now){count++;if(now-start>=3000)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});
    dockMotion.seek(9,'return');return Math.round(count*1000/(performance.now()-start));
  });
  const moduleFrames=Number(process.env.DOCK_MOTION_MODULE_FRAMES??0);
  if(moduleFrames)for(const module of ['crew','cart','plates']){
    await page.goto(`http://127.0.0.1:8774/demo/tools/working-dock-motion/?view=stage&size=320&at=0&module=${module}`);
    await page.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true');
    const dir=resolve(destination,module);await mkdir(dir,{recursive:true});
    for(let frame=0;frame<moduleFrames;frame++){
      const png=await page.evaluate(([time,state])=>{dockMotion.seek(time,state);return document.querySelector('canvas').toDataURL().split(',')[1];},[frame/24,module==='cart'?'return':'first']);
      await writeFile(resolve(dir,`${String(frame).padStart(4,'0')}.png`),Buffer.from(png,'base64'));
    }
  }
  if(process.env.DOCK_MOTION_PRESS_CAPTURE){
    await page.clock.install();
    await page.goto('http://127.0.0.1:8774/demo/tools/working-dock-motion/?view=stage&size=320&at=3.83&module=plates');
    await page.waitForFunction(()=>document.querySelector('#stage').dataset.ready==='true');
    await page.clock.pauseAt(await page.evaluate(()=>Date.now()+100));
    const initial=await canvas.evaluate(c=>c.toDataURL());
    const packing=await page.locator('[data-entry="packing"]').boundingBox();
    const convoy=await page.locator('[data-entry="convoy"]').boundingBox();
    const dir=resolve(destination,'press');await mkdir(dir,{recursive:true});
    for(let frame=0;frame<144;frame++){
      if(frame===12||frame===78){const box=frame===12?packing:convoy;await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();}
      if(frame===48||frame===108){await page.mouse.move(2,560);await page.mouse.up();}
      await page.clock.runFor(1000/24);
      const png=await canvas.evaluate(c=>c.toDataURL().split(',')[1]);
      await writeFile(resolve(dir,`${String(frame).padStart(4,'0')}.png`),Buffer.from(png,'base64'));
    }
    assert.equal(await canvas.evaluate(c=>c.toDataURL()),initial,'Cancelled presses return to the same steady frame');
    assert.equal(await page.locator('#veil').isVisible(),false);
    await page.clock.resume();
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({metrics,resources,companionExport,steering,continuous,frames,fps,captures:destination}));
}finally{await browser.close();}
