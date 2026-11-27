// Real touch checks against the generated formal client. Each browser context has
// isolated localStorage; neither application actions nor board state are injected.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {waitForResources} from '../../demo/tests/resource-ready.mjs';
import {driver} from './convoy-check.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../wechat-minigame'),dest=process.argv[2];
assert(dest,'Supply a temporary evidence directory');await mkdir(dest,{recursive:true});
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const server=createServer(async(req,res)=>{try{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));assert(file.startsWith(root+path.sep));const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.ttf':'font/ttf','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg'})[path.extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404);res.end();}});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
function committed(name,s){if(name==='bridge')return {state:s.state,history:s.session.history};if(name==='chart')return {placed:s.state.placed,turns:s.state.turns,history:s.state.history.map(({placed,turns,page,selected})=>({placed,turns,page,selected}))};return {tracks:s.tracks,history:s.history};}
function context(name,s){return {...committed(name,s),selected:s.selected??s.state?.selected,tool:s.tool,layer:s.layer,observe:s.observe};}
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.DOCK_CHROME_PATH});const results=[];
 for(const [width,height]of [[320,568],[390,844]]){
  const browserContext=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true}),page=await browserContext.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const d=driver(page,dest),{read,control,tap,flush}=d,shots=[];
  async function shot(name){const file=width+'-'+name+'.png';await page.screenshot({path:path.join(dest,file)});shots.push(file);}
  async function route(name){await control('dock-'+name);await page.waitForFunction(name=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id===name+'-start-1'),name);}
  async function drag(points){const client=await browserContext.newCDPSession(page);try{for(const [i,p]of points.entries()){await client.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{...p,id:7}]});await page.waitForTimeout(25);}await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}finally{await client.detach();}await flush();}
  try{
   await page.goto('http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html?production');await waitForResources(page);await flush();
   await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='dock-bridge'),null,{timeout:15000});
   const routeResults=[];
   for(const name of ['bridge','chart','convoy']){
    await route(name);const initialAudio=(await read()).audio.music;
    await shot(name+'-map');await control(name+'-menu');assert.equal((await read()).modal,'menu');assert((await read()).buttons.some(b=>b.id==='modal-dismiss'));assert(!(await read()).buttons.some(b=>b.id==='modal-resume'));
    await shot(name+'-map-settings');await control('modal-music');assert.equal((await read()).audio.music,!initialAudio);await control('modal-music');assert.equal((await read()).audio.music,initialAudio);
    await tap(3,height-3);assert.equal((await read()).modal,null);assert.equal((await read()).dockRoute.page,'map');await control(name+'-start-1');
    await page.waitForFunction(()=>JSON.parse(render_game_to_text()).dockRoute?.page==='play');await shot(name+'-play');
    if(name==='bridge'){
     await control('bridge-piece-B');const state=(await read()).dockRoute,face=[...state.surfaces].reverse().find(f=>f.id==='B'&&f.location==='tray'&&f.axis==='X'),v=await page.evaluate(()=>wechatViewport());assert(face);
     const p={x:face.points.reduce((sum,p)=>sum+p.x,0)/face.points.length,y:face.points.reduce((sum,p)=>sum+p.y,0)/face.points.length};await tap(v.offsetX+p.x*v.scale,v.offsetY+p.y*v.scale);
    }else if(name==='chart'){
     const state=(await read()).dockRoute,piece=state.pieces.find(p=>p.zone==='tray'),v=await page.evaluate(()=>wechatViewport()),target=state.grid.cells.find(c=>c.id===piece.id);assert(piece&&target);
     await drag(Array.from({length:9},(_,i)=>({x:v.offsetX+(piece.center.x+(target.px-piece.center.x)*i/8)*v.scale,y:v.offsetY+(piece.center.y+(target.py-piece.center.y)*i/8)*v.scale})));
     const next=(await read()).dockRoute.pieces.find(p=>p.zone==='tray');await tap(v.offsetX+next.center.x*v.scale,v.offsetY+next.center.y*v.scale);await control('chart-rotate');
    }else await d.swipe([[1,2],[1,3]]);
    const before=(await read()).dockRoute,saved=context(name,before);assert.deepEqual(before.textIssues??[],[],name+' text bounds');assert(committed(name,before).history.length>0,'real edit should create history');
    await control(name+'-menu');assert.equal((await read()).modal,'menu');assert((await read()).buttons.some(b=>b.id==='modal-resume'));assert(!(await read()).buttons.some(b=>b.id==='modal-dismiss'));
    await shot(name+'-menu');await tap(3,height-3);assert.equal((await read()).modal,'menu');assert.deepEqual(context(name,(await read()).dockRoute),saved);
    const audio=(await read()).audio.sfx;await control('modal-sound');assert.equal((await read()).audio.sfx,!audio);await control('modal-sound');await control('modal-resume');assert.deepEqual(context(name,(await read()).dockRoute),saved);
    await control(name+'-menu');await control('modal-rules');assert.equal((await read()).modal,null);await shot(name+'-guide');
    if(name==='convoy'){
     await drag([{x:width*.72,y:height*.47},{x:width*.55,y:height*.47},{x:width*.28,y:height*.47}]);assert.equal((await read()).dockRoute.guidePage,1);await shot(name+'-guide-2');
     await drag([{x:width*.72,y:height*.47},{x:width*.55,y:height*.47},{x:width*.28,y:height*.47}]);assert.equal((await read()).dockRoute.guidePage,2);await shot(name+'-guide-3');
    }
    await page.keyboard.press('Escape');await flush();assert.deepEqual(context(name,(await read()).dockRoute),saved);assert.equal((await read()).modal,null);
    await control(name+'-menu');await control('modal-restart-confirm');assert.equal((await read()).modal,null);assert.equal((await read()).dockRoute.page,'play');assert.notDeepEqual(committed(name,(await read()).dockRoute),committed(name,before));await shot(name+'-restarted');
    await control(name+'-undo');assert.deepEqual(committed(name,(await read()).dockRoute),committed(name,before));await shot(name+'-undo');
    await page.keyboard.press('Escape');await flush();assert.equal((await read()).modal,'menu');await page.keyboard.press('Escape');await flush();assert.equal((await read()).modal,null);
    const controls=(await read()).buttons,v=await page.evaluate(()=>wechatViewport()),menu=controls.find(b=>b.id===name+'-menu'),back=controls.find(b=>b.id===name+'-map');assert(menu&&back);assert(menu.w*v.scale>=44-.01&&menu.h*v.scale>=44-.01);assert((menu.x-back.x-back.w)*v.scale>=8-.01);assert(v.offsetY+menu.y*v.scale>=v.navigation.top-.01);assert(v.offsetX+(menu.x+menu.w)*v.scale<=v.navigation.right+.01);
    routeResults.push({name,editHistory:committed(name,before).history.length,menuHit:menu,guide:true,restartUndo:true,escape:true});
    await control(name+'-map');await control('dock-home');
   }
   assert.deepEqual(errors,[]);results.push({width,height,routes:routeResults,shots,errors});await Promise.all(['-failure.png','-failure-state.json'].map(suffix=>rm(path.join(dest,width+suffix),{force:true}))); 
  }catch(error){await page.screenshot({path:path.join(dest,width+'-failure.png')});await writeFile(path.join(dest,width+'-failure-state.json'),await page.evaluate(()=>window.render_game_to_text?.()??'{}'));throw error;}
  finally{await browserContext.close();}
 }
 const files=['dist/controller.js','dist/render.js','dist/settings-panel.js','bridge-route.js','bridge-layout.js','bridge-presentation.js','chart-route.js','chart-layout.js','chart-presentation.js','convoy-route.js','convoy-view.js'];
 const builtHashes=Object.fromEntries(await Promise.all(files.map(async file=>[file,createHash('sha256').update(await readFile(path.join(root,file))).digest('hex')])));
 await writeFile(path.join(dest,'checks.json'),JSON.stringify({host:'generated formal WeChat client in Chromium browser adapter; not physical WeChat',results,builtHashes},null,2));
 console.log('Formal Bridge/Chart/Convoy settings: real touch, 320/390, help, reset/undo and Escape PASS');
}finally{await browser?.close();server.close();}
