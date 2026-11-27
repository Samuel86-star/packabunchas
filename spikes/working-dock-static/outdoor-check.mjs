// Exercise the formal game.js through the WeChat browser host with isolated saves.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {waitForResources} from '../../demo/tests/resource-ready.mjs';
import {driver} from './convoy-check.mjs';

const root=fileURLToPath(new URL('../wechat-minigame/',import.meta.url));
const dest=process.argv[2];
assert(dest,'Supply an output directory');
await mkdir(dest,{recursive:true});
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json',
  '.ttf':'font/ttf','.jpg':'image/jpeg','.png':'image/png','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{
  try{
    const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(!file.startsWith(root))throw Error('Outside client');
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream'}).end(data);
  }catch{
    res.writeHead(404).end();
  }
});
await new Promise((resolve,reject)=>{
  server.once('error',reject);
  server.listen(0,'127.0.0.1',resolve);
});
const url='http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html?production&clock=manual';
let browser;
const errors=[],checks=[];
const stem=(width,height)=>width+'x'+height;
const reviewTimeMs=1100;
const reviewRandom=.45;
const firstFrameMs=16;
const firstTrolleyMoveMs=90;
const settledFrameMs=360;
async function ready(page){
  await waitForResources(page);
  await page.waitForFunction(()=>{
    advanceTime(0);
    const ui=JSON.parse(render_game_to_text());
    return ui.homeLobby?.motion?.ready&&ui.buttons.some(b=>b.id==='dock-convoy');
  },null,{polling:50,timeout:30000});
}

async function checkColdHandoff(page){
  let releaseMotion,releaseUpper;
  const motionGate=new Promise(resolve=>{releaseMotion=resolve;});
  const upperGate=new Promise(resolve=>{releaseUpper=resolve;});
  await page.route('**/outdoor-motion/cloud-1.png',async route=>{await motionGate;await route.continue();});
  await page.route('**/outdoor-motion/sky-extension-opening.png',async route=>{await upperGate;await route.continue();});
  const frame=()=>page.evaluate(()=>document.querySelector('canvas').toDataURL());
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='dock-packing'));
    const staticFrame=await frame();
    assert.equal(await page.evaluate(()=>JSON.parse(render_game_to_text()).homeLobby.motion.ready),false);
    releaseMotion();
    await ready(page);
    assert.equal(await frame(),staticFrame,'Attaching motion must keep the exposed frame unchanged');
    const initial=await page.evaluate(()=>JSON.parse(render_game_to_text()));
    const delta=await page.evaluate(ms=>{
      const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
      const read=()=>ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const before=read();
      advanceTime(ms);
      const after=read();
      let delta=0;
      for(let i=0;i<after.length;i++)delta=Math.max(delta,Math.abs(after[i]-before[i]));
      return delta;
    },firstFrameMs);
    assert(delta<=8,'First moving frame should blend in. Largest pixel delta: '+delta);
    if(initial.homeLobby.scene.top>1){
      const waiting=await frame();
      const response=page.waitForResponse(response=>response.url().endsWith('/sky-extension-opening.png'));
      releaseUpper();
      await (await response).finished();
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.equal(await frame(),waiting,'A late upper-sky mask must begin at zero opacity');
    }
    const actorDeltas=await page.evaluate(({scene,toTrolley,toSettled})=>{
      const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
      const dpr=canvas.width/innerWidth;
      const regions=[[500,1012,190,65],[145,980,166,92]].map(([x,y,w,h])=>[
        Math.round((scene.left+x*scene.scale)*dpr),Math.round((scene.top+y*scene.scale)*dpr),
        Math.round(w*scene.scale*dpr),Math.round(h*scene.scale*dpr),
      ]);
      const read=index=>ctx.getImageData(...regions[index]).data;
      const before=regions.map((_,index)=>read(index));
      const maxDelta=(after,start)=>{
        let max=0;
        for(let i=0;i<after.length;i++)max=Math.max(max,Math.abs(after[i]-start[i]));
        return max;
      };
      advanceTime(toTrolley);
      const cabin=maxDelta(read(1),before[1]);
      advanceTime(toSettled);
      return {cabin,freight:maxDelta(read(0),before[0])};
    },{scene:initial.homeLobby.scene,toTrolley:firstTrolleyMoveMs-firstFrameMs,toSettled:settledFrameMs-firstTrolleyMoveMs});
    assert.deepEqual(actorDeltas,{cabin:0,freight:0},'The parked actors must hold their setup pose until their authored movement');
    return initial;
  }finally{
    releaseMotion();
    releaseUpper();
  }
}

async function record(page,width,height){
  const temp=await mkdtemp(path.join(dest,'frames-'));
  const fps=24,frameCount=16*fps;
  try {
    for(let first=0;first<frameCount;first+=12){
      const pictures=await page.evaluate(({first,fps})=>{
        const canvas=document.querySelector('canvas');
        return Array.from({length:12},(_,i)=>{
          if(first+i)advanceTime(1000/fps);
          return canvas.toDataURL('image/jpeg',.93).split(',')[1];
        });
      },{first,fps});
      await Promise.all(pictures.map((jpeg,i)=>writeFile(path.join(temp,String(first+i).padStart(4,'0')+'.jpg'),Buffer.from(jpeg,'base64'))));
    }
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate',String(fps),
      '-i',path.join(temp,'%04d.jpg'),'-an','-vf','format=yuv420p','-c:v','libx264','-crf','18',
      '-movflags','+faststart',path.join(dest,stem(width,height)+'.mp4')]);
  }finally{
    await rm(temp,{recursive:true});
  }
}

async function firstVisit(width,height){
  const context=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  try {
    const page=await context.newPage();
    await page.addInitScript(random=>{Math.random=()=>random;},reviewRandom);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{if(response.status()>=400)errors.push(response.status()+' '+response.url());});
    const initial=await checkColdHandoff(page);
    const d=driver(page,dest);
    const elapsed=()=>d.read().then(ui=>ui.homeLobby.motion.seconds);
    assert.equal(initial.homeLobby.focus,'packing');
    assert.equal(initial.homeLobby.recommended,true);
    assert.equal(initial.homeLobby.motion.error,null);
    for(const id of ['signal','chart','bridge','packing','convoy','recommend']){
      assert(initial.buttons.some(b=>b.id==='dock-'+id&&!b.disabled),id);
    }
    const filename=stem(width,height);
    await page.evaluate(milliseconds=>advanceTime(milliseconds),reviewTimeMs-settledFrameMs);
    const captured=await d.read();
    const capture={visit:captured.homeLobby.motion.visit,focus:captured.homeLobby.focus,
      seconds:captured.homeLobby.motion.seconds,random:reviewRandom};
    assert.deepEqual(capture,{visit:'first',focus:'packing',seconds:reviewTimeMs/1000,random:reviewRandom});
    await page.screenshot({path:path.join(dest,filename+'.png')});
    await page.evaluate(()=>advanceTime(5600));
    await page.screenshot({path:path.join(dest,filename+'-freight.png')});
    const before=await elapsed();

    // Use actual touch events and the current response rectangles.
    await d.control('menu');
    assert.equal((await d.read()).modal,'menu');
    await page.evaluate(()=>advanceTime(5000));
    await d.control('modal-dismiss');
    assert((await elapsed())-before<1.2,'Settings advanced the scene clock');
    await d.control('menu');
    await d.control('modal-motion');
    await d.control('modal-dismiss');
    assert.equal((await d.read()).ambient.reduced,true);
    const still=await page.screenshot();
    await page.evaluate(()=>advanceTime(3000));
    assert(still.equals(await page.screenshot()),'Reduced motion must be visually still');
    await d.control('menu');
    await d.control('modal-motion');
    await d.control('modal-dismiss');

    await d.control('dock-signal');
    const signal=await d.read();
    assert.equal(signal.mode,'home');
    assert.match(signal.notice,/待接入/);
    for(const id of ['chart','bridge','convoy']){
      await d.control('dock-'+id);
      await page.waitForFunction(id=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===id+'-start-1'),id);
      assert.equal((await d.read()).dockRouteId,id);
      await d.control('dock-home');
    }
    await d.control('dock-recommend');
    assert.equal((await d.read()).mode,'chapter');
    assert((await d.read()).buttons.some(b=>b.id==='level-1'&&!b.disabled));
    await d.control('page-home');
    assert.equal((await d.read()).homeLobby.focus,'packing');
    assert.equal((await d.read()).homeLobby.motion.error,null);
    checks.push({width,height,initial:initial.homeLobby,capture,
      actions:'all five plaques, recommendation, settings pause, reduced motion'});

    if(process.argv.includes('--motion')){
      await page.reload();
      await ready(page);
      await record(page,width,height);
    }

    await d.control('dock-convoy');
    await d.map();
    await d.control('convoy-start-1');
    await d.swipe([[0,2],[1,2],[1,3],[2,3],[3,3],[4,3],[4,2]]);
    await d.control('convoy-run');
    assert.equal((await d.read()).dockRoute.report.status,'success');
    await d.control('dock-home');
    await page.reload();
    await ready(page);
    const returned=await d.read();
    assert.equal(returned.homeLobby.focus,'convoy');
    assert.equal(returned.homeLobby.level,2);
    assert.match(returned.buttons.find(b=>b.id==='dock-convoy').label,/续玩第 2 关/);
    await page.screenshot({path:path.join(dest,filename+'-return.png')});
    await d.control('dock-convoy');
    await d.map();
    await d.control('convoy-start-2');
    assert.equal((await d.read()).dockRoute.level,2);
    checks.at(-1).continuedAfterReload='C02';
  }finally{
    await context.close();
  }
}
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
  for(const [width,height]of [[320,568],[390,844]])await firstVisit(width,height);
  const context=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,isMobile:true});
  try{
    const {PACKING_CAMPAIGN:catalog}=await import('../../demo/packing-campaign.js');
    const {newAttempt}=await import('../../demo/core.js');
    const record=catalog.loadSave({getItem:()=>null},catalog).save;
    for(const level of catalog.levels.slice(0,23))record.cleared[level.id]=true;
    record.current=newAttempt(catalog.levels[23]);
    const prior={key:catalog.saveKey,raw:JSON.stringify(record)};
    const page=await context.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(({key,raw})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,raw);},prior);
    await page.goto(url);
    await ready(page);
    const d=driver(page,dest);
    const saved=await d.read();
    assert.equal(saved.homeLobby.focus,'packing');
    assert.equal(saved.homeLobby.level,24);
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),prior.key),prior.raw);
    await d.control('dock-packing');
    assert((await d.read()).buttons.some(b=>b.id==='level-24'&&!b.disabled));
    checks.push({width:320,height:568,continuedOldSave:'P24'});
  }finally{
    await context.close();
  }
  assert.deepEqual(errors,[]);
  const files=['game.js','dock-boot.js','outdoor-painter.js','outdoor-view.js','outdoor-assets.js'];
  const buildHashes=Object.fromEntries(await Promise.all(files.map(async file=>
    [file,createHash('sha256').update(await readFile(path.join(root,file))).digest('hex')])));
  await writeFile(path.join(dest,'checks.json'),JSON.stringify({
    host:'Chromium Canvas WeChat browser adapter',entry:'formal game.js',checks,buildHashes,errors,
  },null,2)+'\n');
  console.log('Formal game.js: 320×568 and 390×844 screenshots and interaction checks passed.');
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
