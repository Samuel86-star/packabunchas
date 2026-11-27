// Real touch verification against the built isolated WeChat browser harness.
// Authoring witnesses determine taps; no app actions or success state are injected.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {driver} from './convoy-check.mjs';
import {BRIDGE_LEVELS} from '../../demo/phase-one/bridge-levels.js';
import {createBridge} from '../../demo/phase-one/bridge.js';
import {prepareDrafts,packingSnapshot} from './draft-fixtures.mjs';
import {waitForResources} from '../../demo/tests/resource-ready.mjs';

const here=path.dirname(fileURLToPath(import.meta.url)),root=path.join(here,'preview');
const dest=process.argv[2];assert(dest,'Supply a capture directory');
await mkdir(dest,{recursive:true});

async function verifyBridge(page,seed,record=false){
  const d=driver(page,dest,record),{read,control,sign,shot}=d;
  const savedOther=await page.evaluate(()=>{
    const raw=Object.entries(localStorage).find(([key])=>key.endsWith('working-dock.journey.v1'));
    const x=JSON.parse(raw[1]);return {packing:x.packing,convoy:x.convoy};
  });
  const bridge=async()=>{await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='bridge-start-1'));};
  const enter=async n=>{await control('bridge-start-'+n);assert.equal((await read()).dockRoute.level,n);};
  const restart=async()=>{await page.reload();await waitForResources(page);assert.equal((await read()).mode,'home');};
  const place=async(action,drag=false)=>{
    if((await read()).dockRoute.selected!==action.id)await control('bridge-piece-'+action.id);
    let state=(await read()).dockRoute;
    if(state.layer!==action.z)await control('bridge-layer-'+action.z);
    state=(await read()).dockRoute;
    const cell=state.grid.cells.find(c=>c.x===action.x&&c.y===action.y&&c.z===action.z);
    assert(cell,'Projected cell for '+JSON.stringify(action));
    const v=await page.evaluate(()=>wechatViewport());
    if(drag){
      const face=[...state.surfaces].reverse().find(f=>f.id===action.id&&f.axis==='Z'&&f.location==='tray');
      assert(face,'Visible tray face for real bridge drag');
      const start={x:face.points.reduce((n,p)=>n+p.x,0)/face.points.length,y:face.points.reduce((n,p)=>n+p.y,0)/face.points.length};
      const client=await page.context().newCDPSession(page);
      try{
        for(let i=0;i<=16;i++){
          const x=v.offsetX+(start.x+(cell.px-start.x)*i/16)*v.scale,y=v.offsetY+(start.y+(cell.py-start.y)*i/16)*v.scale;
          await client.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y,id:3}]});
          await page.evaluate(()=>advanceTime(0));await page.waitForTimeout(65);
        }
        await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }finally{await client.detach();}
      await d.flush();
    }else await d.tap(v.offsetX+cell.px*v.scale,v.offsetY+cell.py*v.scale);
  };
  await sign(785,703);await bridge();
  assert((await read()).buttons.find(b=>b.id==='bridge-start-2').disabled);
  const levels=[];
  for(const [i,level] of BRIDGE_LEVELS.entries()){
    if(record)await page.waitForTimeout(i<=1?950:450);
    await enter(i+1);const game=createBridge(level);let expected=game.createSession();
    if(i===0){
      await control('bridge-run');assert.equal((await read()).dockRoute.report.ok,false);
      assert.deepEqual((await read()).dockRoute.finished,[]);
      await control('bridge-undo');
      assert.deepEqual((await read()).dockRoute.session,expected);
      await shot('01-b01-before');
    }
    for(const action of level.witness){
      if(action.type==='place')await place(action,i===0);
      if(action.type==='rotate'){
        if((await read()).dockRoute.selected!==action.id)await control('bridge-piece-'+action.id);
        const faces=(await read()).dockRoute.surfaces;
        const inside=(p,poly)=>{let hit=false;for(let a=0,b=poly.length-1;a<poly.length;b=a++)if(((poly[a].y>p.y)!==(poly[b].y>p.y))&&(p.x<(poly[b].x-poly[a].x)*(p.y-poly[a].y)/(poly[b].y-poly[a].y)+poly[a].x))hit=!hit;return hit;};
        const face=[...faces].reverse().filter(f=>f.id===action.id&&f.axis===action.axis&&f.location==='tray').map(f=>({face:f,p:{x:f.points.reduce((n,p)=>n+p.x,0)/f.points.length,y:f.points.reduce((n,p)=>n+p.y,0)/f.points.length}})).find(({face,p})=>[...faces].reverse().find(f=>inside(p,f.points))===face);
        assert(face,'Visible '+action.axis+' surface for '+action.id);
        const v=await page.evaluate(()=>wechatViewport());
        await d.tap(v.offsetX+face.p.x*v.scale,v.offsetY+face.p.y*v.scale);
      }
      if(action.type==='trial'){
        if(i===0)await shot('02-b01-laid');
        await control('bridge-run');
      }
      expected=game.applyAction(expected,action).session;
      assert.deepEqual((await read()).dockRoute.session,expected,'Touch action '+level.id+' '+JSON.stringify(action));
      if(i===1&&action.type==='place'&&action.id==='A'){
        await restart();assert.equal((await read()).homeLobby.focus,'bridge');
        assert.equal((await read()).homeLobby.level,2);
        await sign(776,847);await bridge();await enter(2);
        assert.deepEqual((await read()).dockRoute.session,expected,'Bridge draft survives restart');
        await control('bridge-undo');assert.deepEqual((await read()).dockRoute.session,game.createSession());
        await place(action);assert.deepEqual((await read()).dockRoute.session,expected);
        await shot('05-b02-restored');
      }
      if(record)await page.waitForTimeout(action.type==='trial'?1100:350);
    }
    const done=(await read()).dockRoute;
    assert(done.report.ok&&done.report.upper.ok&&done.report.lower.ok);
    assert.deepEqual(done.finished,BRIDGE_LEVELS.slice(0,i+1).map(x=>x.id));
    assert.equal(done.target,i===3?null:i+2);
    if(i===0||i===3)await shot(i===0?'03-b01-success':'06-b04-success');
    levels.push({id:level.id,session:done.session,report:done.report,finished:done.finished});
    if(!(await read()).buttons.some(b=>b.id==='dock-home'))await control('bridge-map');
    await control('dock-home');
    const home=(await read()).homeLobby;
    if(i<3){
      assert.equal(home.focus,'bridge');assert.equal(home.level,i+2);
      assert((await read()).buttons.find(b=>b.id==='dock-bridge').label.includes('续玩第 '+(i+2)+' 关'));
      if(record)await page.waitForTimeout(1050);
      if(i===0){await shot('04-next-b02');await restart();assert.equal((await read()).homeLobby.level,2);}
      // Authored physical continuation tag, independent of runtime hit-box geometry.
      await sign(776,847);await bridge();assert.equal((await read()).dockRoute.target,i+2);
    }else{
      assert.equal(home.focus,'packing');assert.equal(home.level,24);
      assert(!(await read()).buttons.some(b=>b.id==='bridge-start-5'));
      await shot('07-complete-home');
    }
  }
  const untouched=await page.evaluate(()=>{
    const raw=Object.entries(localStorage).find(([key])=>key.endsWith('working-dock.journey.v1'));
    const x=JSON.parse(raw[1]);return {packing:x.packing,convoy:x.convoy};
  });
  assert.deepEqual(untouched,savedOther,'Bridge edits preserve complete convoy and packing payloads');
  await restart();
  await sign(719,1323);await d.map();await control('convoy-start-2');
  let restored=(await read()).dockRoute;
  assert.deepEqual({tracks:restored.tracks,history:restored.history},seed.convoy);
  await shot('08-c02-restored');await control('convoy-undo');
  assert.equal((await read()).dockRoute.history.length,0);
  await control('convoy-map');await control('dock-home');
  await sign(275,1168);await control('level-24');
  assert.deepEqual(packingSnapshot(await read()),seed.packing);await shot('09-p24-restored');
  await control('undo');assert.deepEqual(packingSnapshot(await read()),seed.packingUndo);
  await control('back');if((await read()).mode==='chapter')await control('page-home');
  await sign(785,703);await bridge();
  assert.equal((await read()).dockRoute.target,null);
  assert.equal((await read()).buttons.filter(b=>b.id.startsWith('bridge-start-')).length,4);
  return {viewport:{width:320,height:568},levels,seed,payloadsPreserved:true,restarts:3,bridgeUndo:true,convoyUndo:true,packingUndo:true};
}

async function verifyStandard(browser,url){
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  try{
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.goto(url+'?dock=first');await waitForResources(page);
    const d=driver(page,dest),{read,control}=d;
    await d.sign(785,703);await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='bridge-start-1'));
    await control('bridge-start-1');
    await page.screenshot({path:path.join(dest,'390-b01-working.png')});
    await control('bridge-piece-B');
    const cell=(await read()).dockRoute.grid.cells.find(c=>c.x===2&&c.y===1&&c.z===0),v=await page.evaluate(()=>wechatViewport());
    await d.tap(v.offsetX+cell.px*v.scale,v.offsetY+cell.py*v.scale);await control('bridge-run');
    const result=(await read()).dockRoute;assert.equal(result.report.ok,true);
    await page.screenshot({path:path.join(dest,'390-b01-success.png')});
    assert.deepEqual(result.textIssues,[]);assert.deepEqual(errors,[]);
    return {width:390,height:844,success:true,textIssues:result.textIssues};
  }finally{await context.close();}
}

const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const server=createServer(async(req,res)=>{
  try{
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(root,'.'+name);assert(file.startsWith(root+path.sep));
    const data=await readFile(file);
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.ttf':'font/ttf','.jpg':'image/jpeg','.png':'image/png','.mp3':'audio/mpeg'})[path.extname(file)]??'application/octet-stream');res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.DOCK_CHROME_PATH});
  const context=await browser.newContext({viewport:{width:320,height:568},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html?dock=packing');await waitForResources(page);
  const cdp=await context.newCDPSession(page),frames=[],writes=[],dir=await mkdtemp(path.join(tmpdir(),'dock-bridge-screen-'));
  cdp.on('Page.screencastFrame',f=>{
    const name='frame-'+frames.length+'.jpg';frames.push({name,time:f.metadata.timestamp});
    writes.push(writeFile(path.join(dir,name),Buffer.from(f.data,'base64')));
    void cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});
  });
  try{
    const seed=await prepareDrafts(page,driver(page,dest));
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:95});
    const result=await verifyBridge(page,seed,true);
    await cdp.send('Page.stopScreencast');await Promise.all(writes);assert(frames.length>12);
    const sequence=frames.map((f,i)=>`file '${f.name}'\nduration ${Math.max(.016,(frames[i+1]?.time??f.time+1)-f.time)}`).join('\n');
    await writeFile(path.join(dir,'frames.txt'),sequence+"\nfile '"+frames.at(-1).name+"'\n");
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',path.join(dir,'frames.txt'),'-an','-r','25','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',path.join(dest,'bridge-route-resume.mp4')]);
    assert.deepEqual(errors,[]);
    result.standard=await verifyStandard(browser,'http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html');
    result.builtHashes=Object.fromEntries(await Promise.all(['dock-boot.js','dock-view.js','bridge-route.js','journey.js'].map(async f=>[f,createHash('sha256').update(await readFile(path.join(root,f))).digest('hex')])));
    result.video=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_name,codec_type,width,height','-show_entries','format=duration','-of','json',path.join(dest,'bridge-route-resume.mp4')],{encoding:'utf8'}));
    assert.equal(result.video.streams.length,1);assert.equal(result.video.streams[0].codec_name,'h264');
    await writeFile(path.join(dest,'checks.json'),JSON.stringify(result,null,2));
    await Promise.all(['failure.png','failure-state.json'].map(file=>rm(path.join(dest,file),{force:true})));
    console.log('B01–B04 real touch, next signs, C02/P24 restart + undo: PASS');
  }catch(error){
    await page.screenshot({path:path.join(dest,'failure.png')});
    await writeFile(path.join(dest,'failure-state.json'),await page.evaluate(()=>render_game_to_text()));throw error;
  }finally{await cdp.detach();await Promise.all(writes);await rm(dir,{recursive:true,force:true});await context.close();}
}finally{await browser?.close();server.close();}
