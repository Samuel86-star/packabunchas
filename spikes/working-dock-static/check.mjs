import {driver,verifySwitch} from './convoy-check.mjs';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {PACKING_CAMPAIGN} from '../../demo/packing-campaign.js';
import {waitForResources} from '../../demo/tests/resource-ready.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.join(here,'preview');
const dest=process.argv[2];assert(dest,'Supply a capture directory');
await mkdir(dest,{recursive:true});
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const server=createServer(async(req,res)=>{
  try{
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(root,'.'+name);assert(file.startsWith(root+path.sep));
    const data=await readFile(file);
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.ttf':'font/ttf','.jpg':'image/jpeg','.png':'image/png','.mp3':'audio/mpeg'})[path.extname(file)]??'application/octet-stream');
    res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const browser=await chromium.launch({executablePath:process.env.DOCK_CHROME_PATH});
const errors=[],checks=[];
try{
 const capture=await browser.newContext({viewport:{width:320,height:568},deviceScaleFactor:1,hasTouch:true,isMobile:true});
 try{
   const page=await capture.newPage();page.on('pageerror',e=>{errors.push(String(e));console.error(e);});
   await page.goto('http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html?dock=packing');
   await waitForResources(page);
   const cdp=await capture.newCDPSession(page),frames=[],writes=[],dir=await mkdtemp(path.join(tmpdir(),'dock-screen-'));
   cdp.on('Page.screencastFrame',f=>{
     const name='frame-'+frames.length+'.jpg';
     frames.push({name,time:f.metadata.timestamp});writes.push(writeFile(path.join(dir,name),Buffer.from(f.data,'base64')));
     void cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});
   });
   try{
     await cdp.send('Page.startScreencast',{format:'jpeg',quality:95});
     checks.push(await verifySwitch(page,dest));
     await cdp.send('Page.stopScreencast');await Promise.all(writes);assert(frames.length>12);
     const sequence=frames.map((f,i)=>`file '${f.name}'\nduration ${Math.max(.016,(frames[i+1]?.time??f.time+1)-f.time)}`).join('\n');
     await writeFile(path.join(dir,'frames.txt'),sequence+"\nfile '"+frames.at(-1).name+"'\n");
     execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',path.join(dir,'frames.txt'),'-an','-r','25','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',path.join(dest,'route-resume.mp4')]);
   }finally{await rm(dir,{recursive:true,force:true});}
   console.log('Cross-route saves and restarts OK');
 }finally{await capture.close();}
 for(const [width,height] of [[320,568],[390,844],[430,932]])for(const scenario of ['first','convoy','packing']){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  try{
   const page=await context.newPage();
   page.on('pageerror',e=>{errors.push(String(e));console.error(e);});
   await page.goto('http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html?dock='+scenario);
   await waitForResources(page);
   const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
   if(scenario==='convoy')await driver(page,dest).completeFirst();
   await page.waitForFunction(()=>{advanceTime(0);return JSON.parse(render_game_to_text()).homeLobby?.motion?.ready;});
   const state=await read(),m=state.homeLobby,v=await page.evaluate(()=>wechatViewport());
   assert.equal(m.focus,scenario==='convoy'?'convoy':'packing');assert.equal(m.recommended,scenario==='first');
   assert.equal(m.level,scenario==='first'?null:scenario==='convoy'?2:24);
   assert.equal(state.ambient.active,true);assert.equal(state.homeArrival,null);
   const name=width+'-'+scenario;
   const still=await page.screenshot({path:path.join(dest,name+'.png')});
   await page.evaluate(()=>advanceTime(2200));
   assert(!still.equals(await page.screenshot()),'Dock clock must change the visible scene');
   const physical=b=>({x:v.offsetX+b.x*v.scale,y:v.offsetY+b.y*v.scale,w:b.w*v.scale,h:b.h*v.scale});
   const boxes=state.buttons.map(b=>({...physical(b),id:b.id}));
   assert.equal(boxes.length,scenario==='first'?7:6);
   for(const [i,a] of boxes.entries()){
    assert(a.w>=43.999&&a.h>=43.999&&a.x>=0&&a.y>=0&&a.x+a.w<=width+.01&&a.y+a.h<=height+.01,JSON.stringify(a));
    for(const b of boxes.slice(i+1))if(![a.id,b.id].every(id=>['dock-packing','dock-recommend'].includes(id)))assert(Math.max(a.x-b.x-b.w,b.x-a.x-a.w,a.y-b.y-b.h,b.y-a.y-a.h)>=7.99,'Touch separation '+a.id+' '+b.id);
   }
   const tap=async(x,y)=>{await page.touchscreen.tap(x,y);await waitForResources(page);await page.evaluate(()=>advanceTime(400));};
   const tapControl=async id=>{const b=physical((await read()).buttons.find(b=>b.id===id));await tap(b.x+b.w/2,b.y+b.h/2);};
   const artTap=async(x,y)=>tap(m.scene.left+x*m.scene.scale,m.scene.top+y*m.scene.scale);
   // Authored locations, independent of returned hit boxes; exercise real pointer events.
   await artTap(242,390);const signal=m.routes.find(r=>r.id==='signal');
   assert.equal((await read()).notice,signal.label+' · 第 '+signal.level+' 关 · 地图待接入');
   await artTap(730,420);assert.equal((await read()).dockRouteId,'chart');await tapControl('dock-home');
   await artTap(785,703);assert.equal((await read()).dockRouteId,'bridge');await tapControl('dock-home');
   if(scenario==='convoy'){await artTap(719,1447);const d=driver(page,dest);await d.map();assert.equal((await read()).dockRoute.target,2);await d.control('dock-home');}
   await tapControl('menu');assert.equal((await read()).modal,'menu');await tapControl('modal-dismiss');
   const point=scenario==='first'?[517,1089]:scenario==='packing'?[288,1331]:[275,1168];
   await artTap(...point);assert.equal((await read()).mode,'chapter');assert.equal((await read()).journey.chapterId,PACKING_CAMPAIGN.chapterFor(scenario==='packing'?24:1).id);
   const target=scenario==='packing'?24:1;
   assert((await read()).buttons.some(b=>b.id==='level-'+target&&!b.disabled),'Target node must be on screen and selectable');
   await tapControl('page-home');assert.equal((await read()).homeLobby.focus,m.focus);
   const keys=await page.evaluate(()=>Object.keys(localStorage));assert(keys.every(k=>k.startsWith('internal.static-dock.')));
   checks.push({name,width,height,focus:m.focus,level:m.level,boxes});console.log(name+' OK');
  }finally{await context.close();}
 }
 assert.deepEqual(errors,[]);await writeFile(path.join(dest,'checks.json'),JSON.stringify(checks,null,2));
}finally{await browser.close();server.close();}
