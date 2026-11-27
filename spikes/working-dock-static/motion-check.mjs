// Capture the built client, not the independent art preview. The manual host
// clock only replaces RAF scheduling; every frame uses the actual client draw.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {driver} from './convoy-check.mjs';
import {waitForResources} from '../../demo/tests/resource-ready.mjs';

assert(!process.argv.includes('--production'),'Use outdoor-check.mjs for the current production lobby');
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'preview');
const dest=process.argv[2];assert(dest,'Supply a capture directory');
await mkdir(dest,{recursive:true});
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const seconds=Number(process.env.DOCK_CLIENT_SECONDS??80),fps=24;
assert(Number.isInteger(seconds)&&seconds>0);
const checks=[],errors=[],requests=[];
const server=createServer(async(req,res)=>{
 try{
  const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  assert(file.startsWith(root+path.sep));
  const data=await readFile(file);
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.json':'application/json','.ttf':'font/ttf','.jpg':'image/jpeg','.png':'image/png','.mp3':'audio/mpeg'})[path.extname(file)]??'application/octet-stream');
  res.end(data);
 }catch{res.writeHead(404);res.end();}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const url='http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html';
const browser=await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
const read=page=>page.evaluate(()=>JSON.parse(render_game_to_text()));
async function ready(page){
 await waitForResources(page);
 await page.waitForFunction(()=>{
  advanceTime(0);
  const ui=JSON.parse(render_game_to_text());
  return ui.homeLobby?.motion?.ready&&ui.buttons.some(button=>button.id==='dock-convoy');
 },null,{polling:50,timeout:60000});
}
async function open(width=320,height=568,scenario='first',manual=true,deviceScaleFactor=1){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor,hasTouch:true,isMobile:true});
 const page=await context.newPage();
 // Exercise the Canvas 2D subset from the handset where a landing frame
 // used to throw before either lower sign had finished painting.
 await page.addInitScript(()=>{delete CanvasRenderingContext2D.prototype.roundRect;});
 page.on('pageerror',e=>errors.push(String(e)));
 page.on('requestfailed',r=>requests.push({url:r.url(),error:r.failure()?.errorText}));
 await page.goto(url+'?dock='+scenario+(manual?'&clock=manual':''));await ready(page);
 return {context,page};
}
function probe(file){return JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','format=duration:stream=width,height,r_frame_rate,codec_type,nb_frames','-of','json',file],{encoding:'utf8'}));}
function ffmpeg(args){execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...args]);}
async function capture(state){
 const {context,page}=await open();
 try{
  if(state==='return'){
   await driver(page,dest).completeFirst();
   await page.reload();await ready(page);
  }
  const initial=await read(page),motion=initial.homeLobby.motion;
  assert.equal(motion.visit,state);assert.equal(initial.homeLobby.focus,state==='first'?'packing':'convoy');
  assert.equal(initial.homeLobby.level,state==='first'?null:2);
  assert(Math.abs(motion.seconds)<.001,'Capture begins at scene time zero');
  const frames=await mkdtemp(path.join(tmpdir(),'dock-client-'+state+'-'));
  const samples=[],hashes=[];
  try{
   for(let frame=0;frame<seconds*fps;frame++){
    const png=await page.evaluate(ms=>{
     advanceTime(ms);
     return document.querySelector('#canvas').toDataURL('image/png').split(',')[1];
    },frame===0?0:1000/fps);
    const bytes=Buffer.from(png,'base64');
    await writeFile(path.join(frames,String(frame).padStart(4,'0')+'.png'),bytes);
    if(frame%fps===0)hashes.push(createHash('sha256').update(bytes).digest('hex'));
    if(frame%(fps*10)===0){
     const current=await read(page);
     assert.deepEqual(current.buttons,initial.buttons,'Moving artwork never changes stable logical targets');
     assert.equal(current.homeLobby.focus,initial.homeLobby.focus);
    }
    if([0,40,84,187,432,744,1248,1896].includes(frame)){
     const time=frame/fps,name=state+'-'+time.toFixed(2)+'s.png';
     await writeFile(path.join(dest,name),bytes);samples.push({time,file:name,motion:(await read(page)).homeLobby.motion});
    }
    if(frame%240===0)console.log(state+' '+frame+'/'+seconds*fps+' frames');
   }
   assert(new Set(hashes).size>=Math.min(seconds,10),'Client must keep visibly animating');
   const end=(await read(page)).homeLobby.motion.seconds;
   assert(Math.abs(end-(seconds-1/fps))<.02,'Exact fixed-step clock: '+end);
   const output=path.join(dest,'client-'+state+'.mp4');
   ffmpeg(['-framerate',String(fps),'-i',path.join(frames,'%04d.png'),'-an','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',output]);
   const metadata=probe(output),stream=metadata.streams[0];
   assert.equal(metadata.streams.length,1);assert.equal(stream.codec_type,'video');
   assert.equal(stream.width,320);assert.equal(stream.height,568);assert.equal(stream.r_frame_rate,'24/1');
   assert.equal(Number(stream.nb_frames),seconds*fps);assert.equal(Number(metadata.format.duration),seconds);
   const reference=path.resolve(here,'../../docs/review/home/legacy-art/lobby-'+state+'-visit.mp4');
   const referenceMeta=probe(reference);assert.equal(Number(referenceMeta.format.duration),80);
   ffmpeg(['-i',reference,'-i',output,'-filter_complex','[0:v][1:v]hstack=inputs=2[v]','-map','[v]','-t',String(seconds),'-an','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',path.join(dest,'compare-'+state+'.mp4')]);
   for(const s of samples)ffmpeg(['-ss',String(s.time),'-i',path.join(dest,'compare-'+state+'.mp4'),'-frames:v','1','-update','1',path.join(dest,'compare-'+state+'-'+s.time.toFixed(2)+'s.png')]);
   if(samples.length===8){
    const inputs=samples.flatMap(s=>['-i',path.join(dest,'compare-'+state+'-'+s.time.toFixed(2)+'s.png')]);
    ffmpeg([...inputs,'-filter_complex','xstack=inputs=8:layout=0_0|640_0|1280_0|1920_0|0_568|640_568|1280_568|1920_568','-frames:v','1','-update','1',path.join(dest,'contact-'+state+'.png')]);
   }
   checks.push({kind:'capture',state,source:'built isolated WeChat adapter / real client canvas / deterministic RAF clock',focus:initial.homeLobby.focus,level:initial.homeLobby.level,metadata,reference,referenceSha256:createHash('sha256').update(await readFile(reference)).digest('hex'),uniqueSecondFrames:new Set(hashes).size,samples});
  }finally{await rm(frames,{recursive:true,force:true});}
 }finally{await context.close();}
}
async function verify(width,height,scenario){
 const {context,page}=await open(width,height,scenario);
 try{
  const d=driver(page,dest);
  if(scenario==='convoy'){await d.completeFirst();await page.reload();await ready(page);}
  const initial=await read(page),m=initial.homeLobby,v=await page.evaluate(()=>wechatViewport());
  assert.equal(m.focus,scenario==='convoy'?'convoy':'packing');assert.equal(m.level,scenario==='first'?null:scenario==='convoy'?2:24);
  assert.equal(m.motion.choreography,scenario==='convoy'?'return':'first');
  if(scenario==='packing'){
   assert.equal(m.motion.visit,'return');assert.equal(m.recommended,false);
   assert(initial.buttons.find(b=>b.id==='dock-packing').label.includes('续玩第 24 关'));
  }
  const physical=b=>({id:b.id,x:v.offsetX+b.x*v.scale,y:v.offsetY+b.y*v.scale,w:b.w*v.scale,h:b.h*v.scale});
  const boxes=initial.buttons.map(physical);
  for(const [i,a]of boxes.entries()){
   assert(a.w>=43.999&&a.h>=43.999&&a.x>=0&&a.y>=0&&a.x+a.w<=width+.01&&a.y+a.h<=height+.01,JSON.stringify(a));
   for(const b of boxes.slice(i+1))if(![a.id,b.id].every(id=>['dock-packing','dock-recommend'].includes(id)))assert(Math.max(a.x-b.x-b.w,b.x-a.x-a.w,a.y-b.y-b.h,b.y-a.y-a.h)>=7.99,'Touch separation '+a.id+' '+b.id);
  }
  await page.screenshot({path:path.join(dest,`${width}-${scenario}.png`)});
  // These points are on station artwork outside the previous touch bounds.
  await d.sign(42,434);assert.equal((await read(page)).notice,'星讯编织 · 第 1 关 · 地图待接入');
  assert.equal((await read(page)).mode,'home');
  await d.sign(897,284);assert.equal((await read(page)).dockRouteId,'chart');
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='chart-start-1'));
  await d.control('dock-home');
  await d.sign(868,908);assert.equal((await read(page)).dockRouteId,'bridge');
  await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='bridge-start-1'));
  await d.control('dock-home');
  await d.sign(719,1445);await d.map();assert.equal((await read(page)).dockRoute.target,scenario==='convoy'?2:1);await d.control('dock-home');
  await d.sign(...(scenario==='packing'?[288,1331]:scenario==='first'?[517,1089]:[275,1168]));
  assert.equal((await read(page)).mode,'chapter');
  assert((await read(page)).buttons.some(b=>b.id==='level-'+(scenario==='packing'?24:1)&&!b.disabled));
  await d.control('page-home');assert.equal((await read(page)).homeLobby.focus,m.focus);
  await d.sign(230,814);assert.equal((await read(page)).mode,'chapter');
  await d.control('page-home');assert.equal((await read(page)).homeLobby.focus,m.focus);
  // Settings freeze the actual scene clock; disabling motion produces a stable
  // whole canvas. This checks runtime behavior in addition to diagnostic flags.
  const before=(await read(page)).homeLobby.motion.seconds;
  await d.control('menu');assert.equal((await read(page)).modal,'menu');
  await page.evaluate(()=>advanceTime(5000));await d.control('modal-dismiss');
  const after=(await read(page)).homeLobby.motion.seconds;
  assert(after-before<1.2,'Modal time must not advance scene');
  await d.control('menu');await d.control('modal-motion');await d.control('modal-dismiss');
  assert.equal((await read(page)).ambient.reduced,true);
  const still=await page.screenshot();await page.evaluate(()=>advanceTime(3000));assert(still.equals(await page.screenshot()),'Reduced motion is visually still');
  await d.control('menu');await d.control('modal-motion');await d.control('modal-dismiss');
  assert.equal((await read(page)).ambient.reduced,false);
  for(const id of ['bridge','chart']){
   await d.sign(...(id==='bridge'?[785,703]:[730,420]));
   await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id+'-start-1'),id);
   await d.control(id+'-start-1');await d.control(id+'-map');await d.control('dock-home');
   const focus=(await read(page)).homeLobby;assert.equal(focus.focus,id);assert.equal(focus.level,1);
   await page.screenshot({path:path.join(dest,`${width}-${scenario}-${id}-focus.png`)});
  }
  const keys=await page.evaluate(()=>Object.keys(localStorage));
  assert(keys.every(k=>k.startsWith('internal.static-dock.')));
  checks.push({kind:'interaction',width,height,scenario,focus:m.focus,level:m.level,motion:m.motion,boxes,checks:['five entries','signal pending notice','real return C02','P24 selectable with first choreography and return label','exit restores focus','menu pauses','reduced motion still','bridge and chart genuine visit focus','isolated storage']});
  console.log(width+' '+scenario+' interaction OK');
 }finally{await context.close();}
}
async function verifyLandingFault(){
 const {context,page}=await open(390,844);
 try{
  const before=await read(page);
  await page.evaluate(()=>{
   const original=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
    if(image.src?.endsWith('hero-packing-partner.png'))throw Error('test landing texture failure');
    return original.call(this,image,...args);
   };
   advanceTime(3450);
  });
  const landing=await read(page);
  assert.match(landing.homeLobby.motion.error,/packing-preview.*test landing texture failure/);
  assert.deepEqual(landing.buttons,before.buttons);
  await page.screenshot({path:path.join(dest,'390-landing-fault.png')});
  await page.evaluate(()=>advanceTime(22000));
  assert((await read(page)).homeLobby.motion.seconds>25);
  const d=driver(page,dest);await d.sign(719,1323);await d.map();
  assert.equal((await read(page)).dockRouteId,'convoy');
  checks.push({kind:'recoverable-landing-texture-fault',seconds:landing.homeLobby.motion.seconds});
 }finally{await context.close();}
}
async function verifyTallBackground(){
 const {context,page}=await open(420,907,'first',true,3);
 try{
  const driverForPage=driver(page,dest);
  for(const visit of ['first','return']){
   if(visit==='return'){await driverForPage.completeFirst();await page.reload();await ready(page);}
   const samples=await page.evaluate(async visit=>{
    const stage=new Image();stage.src='../dock-assets/stage.jpg';await stage.decode();
    const main=document.querySelector('#canvas'),v=wechatViewport();
    const ref=document.createElement('canvas');ref.width=main.width;ref.height=main.height;
    const b=ref.getContext('2d'),c=main.getContext('2d');
    const {left,top,scale}=JSON.parse(render_game_to_text()).homeLobby.scene;
    b.setTransform(v.pixelRatio*scale,0,0,v.pixelRatio*scale,v.pixelRatio*left,v.pixelRatio*top);b.drawImage(stage,0,0);
    const samples=[];let previous=0;
    for(const t of (visit==='first'?[3.45,25.45,47.45]:[31.23,75.23])){
     advanceTime((t-previous)*1000);previous=t;
     const ui=JSON.parse(render_game_to_text());
     // Workshop wall and gantry above, bank and rail below. These painted
     // patches must survive every effect, including the long-screen margins.
     const differences=[[50,320],[90,422],[904,270],[710,1110],[862,1395],[55,1335]].map(([x,y])=>{
      const px=Math.round(v.pixelRatio*(left+x*scale))-5,py=Math.round(v.pixelRatio*(top+y*scale))-5;
      const expected=b.getImageData(px,py,10,10).data,actual=c.getImageData(px,py,10,10).data;
      let diff=0;for(let i=0;i<expected.length;i++)if(i%4!==3)diff+=Math.abs(expected[i]-actual[i]);
      return diff/300;
     });
     samples.push({t,differences,error:ui.homeLobby.motion.error,controls:ui.buttons.map(btn=>btn.id)});
    }
    return samples;
   },visit);
   for(const sample of samples){
    assert.equal(sample.error,null);assert(Math.max(...sample.differences)<18,JSON.stringify(sample));
    for(const id of ['signal','chart','bridge','packing','convoy'])assert(sample.controls.includes('dock-'+id));
   }
   await page.screenshot({path:path.join(dest,'mate-proportion-'+visit+'.png')});
   checks.push({kind:'tall-screen-fixed-scenery',visit,width:420,height:907,dpr:3,samples});
  }
 }finally{await context.close();}
}
try{
 if(!process.env.DOCK_CLIENT_SKIP_CHECKS){
  await verifyTallBackground();
  await verifyLandingFault();
  for(const [width,height]of [[320,568],[390,844],[430,932]])for(const scenario of ['first','convoy','packing'])await verify(width,height,scenario);
 }
 if(!process.env.DOCK_CLIENT_SKIP_CAPTURE)for(const state of ['first','return'])await capture(state);
 const {context,page}=await open(320,568,'first',false);
 try{
  const a=(await read(page)).homeLobby.motion.seconds;await page.waitForTimeout(800);
  const b=(await read(page)).homeLobby.motion.seconds;assert(b-a>.4,'Default client must animate without manual clock');
  checks.push({kind:'normal-raf',elapsed:b-a});
 }finally{await context.close();}
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
 const modules=JSON.parse(await readFile(path.join(root,'tests/dock-modules.json'),'utf8'));
 const packages=JSON.parse(await readFile(path.join(root,'game.json'),'utf8')).subpackages;
 const files=['dock-view.js','dock-boot.js','runtime.js','journey.js','dist/controller.js','dist/render.js','dist/audio.js',
  'game.js','game.json','tests/browser-harness.html','tests/play.html',...modules.filter(name=>name.startsWith('motion-')),
  ...packages.filter(p=>p.name.startsWith('dock-motion-')).map(p=>p.root+'/manifest.json')];
 const hashes=Object.fromEntries(await Promise.all(files.map(async f=>[f,createHash('sha256').update(await readFile(path.join(root,f))).digest('hex')])));
 await writeFile(path.join(dest,'checks.json'),JSON.stringify({createdAt:new Date().toISOString(),git:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),buildHashes:hashes,entry:'isolated',host:'Chromium Canvas WeChat browser adapter; physical WeChat not tested',checks,errors,requests},null,2));
 console.log('Client motion evidence: '+dest);
}finally{await browser.close();server.close();}
