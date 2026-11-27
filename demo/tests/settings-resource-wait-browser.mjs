import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../spikes/wechat-minigame'),dest=process.argv[2],observe=process.argv.includes('--observe');
assert(dest,'Provide a temporary output directory');await mkdir(dest,{recursive:true});
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const server=createServer(async(req,res)=>{try{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));assert(file.startsWith(root+path.sep));const data=await readFile(file);res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.ttf':'font/ttf','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg'})[path.extname(file)]??'application/octet-stream');res.end(data);}catch{res.writeHead(404);res.end();}});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});let browser;
try{
 browser=await chromium.launch({executablePath:process.env.DOCK_CHROME_PATH});const checks=[];
 for(const width of observe?[320]:[320,390])for(const scenario of ['home-delay','home-fail','bridge-fail','home-fail-close']){
  const height=width===320?568:844,context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  let behavior=scenario.endsWith('delay')?'delay':'fail',held=[],requests=0;
  await context.route('**/settings-frame.png',async route=>{requests++;if(behavior==='fail')await route.fulfill({status:503,body:'test settings frame unavailable'});else if(behavior==='delay')await new Promise(resolve=>held.push(async()=>{try{await route.continue();}finally{resolve();}}));else await route.continue();});
  const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text())),storage=()=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage))),flush=()=>page.evaluate(()=>advanceTime(0));
  async function tap(id){const s=await read(),v=await page.evaluate(()=>wechatViewport()),b=s.buttons.find(b=>b.id===id);assert(b&&!b.disabled,id+' in '+s.buttons.map(b=>b.id));await page.touchscreen.tap(v.offsetX+(b.x+b.w/2)*v.scale,v.offsetY+(b.y+b.h/2)*v.scale);await flush();}
  async function shot(name){await page.screenshot({path:path.join(dest,`${width}-${scenario}-${name}.png`)});}
  try{
   await page.goto('http://127.0.0.1:'+server.address().port+'/tests/browser-harness.html?production');await page.waitForFunction(()=>window.render_game_to_text&&JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='dock-bridge'));
   let opener='menu';if(scenario==='bridge-fail'){await tap('dock-bridge');await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='bridge-start-1'));await tap('bridge-start-1');opener='bridge-menu';}
   const state=await read(),before=await storage();await shot('before');await tap(opener);
   await page.waitForFunction(failed=>JSON.parse(render_game_to_text()).resources.phase===(failed?'failed':'loading'),scenario.includes('fail'));await shot('pending');
   const pending=await read();assert.equal(pending.modal,'menu');assert.equal(pending.mode,state.mode);assert(!pending.buttons.some(b=>b.id==='modal-music'));assert.deepEqual(await storage(),before);
   if(observe){checks.push({scenario,phase:pending.resources.phase,buttons:pending.buttons.map(b=>b.id)});continue;}
   assert(pending.buttons.some(b=>b.id==='modal-resource-close'),'pending settings must have a visible return action');
   if(behavior==='delay'){
    await tap('modal-resource-close');assert.equal((await read()).modal,null);assert.equal((await read()).resources.phase,'ready');assert.deepEqual(await storage(),before);await shot('closed');
    await Promise.all(held.map(release=>release()));held=[];behavior='ready';await tap(opener);
   }else if(scenario==='home-fail-close'){
    await page.keyboard.press('Escape');await flush();assert.equal((await read()).modal,null);assert.equal((await read()).resources.phase,'ready');assert.deepEqual(await storage(),before);await shot('escape');behavior='ready';await tap(opener);
   }else{
    assert(pending.buttons.some(b=>b.id==='retry-art'));behavior='ready';await tap('retry-art');
   }
   await page.waitForFunction(()=>JSON.parse(render_game_to_text()).buttons.some(b=>b.id==='modal-music'));await shot('ready');assert.equal((await read()).resources.phase,'ready');assert.deepEqual(await storage(),before);
   await page.keyboard.press('Escape');await flush();assert.equal((await read()).modal,null);
   if(scenario==='bridge-fail'){assert.deepEqual((await read()).dockRoute.session,state.dockRoute.session);assert.equal((await read()).dockRoute.page,'play');}
   await Promise.all(['failure.png','failure.json'].map(name=>rm(path.join(dest,`${width}-${scenario}-${name}`),{force:true})));
   assert.deepEqual(errors,[]);checks.push({width,height,scenario,requests,pendingPhase:pending.resources.phase,preservedScene:true,preservedStorage:true,return:true,retry:scenario==='home-fail'||scenario==='bridge-fail',escape:true,errors});
  }catch(error){await shot('failure');await writeFile(path.join(dest,`${width}-${scenario}-failure.json`),JSON.stringify(await read(),null,2));throw error;}
  finally{for(const release of held)await release();await context.close();}
 }
 const hashes=Object.fromEntries(await Promise.all(['dist/render.js','dist/controller.js','runtime.js','tests/browser-harness.html'].map(async file=>[file,createHash('sha256').update(await readFile(path.join(root,file))).digest('hex')])));
 await writeFile(path.join(dest,'checks.json'),JSON.stringify({observe,host:'formal client in Chromium adapter, no physical WeChat',checks,hashes},null,2));console.log(JSON.stringify(checks));
}finally{await browser?.close();server.close();}
