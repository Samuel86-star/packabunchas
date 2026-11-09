// Built WeChat Canvas, isolated browser storage, actual touch navigation.
// Default output is temporary. Publish only by explicitly selecting
// HOME_LOBBY_OUTPUT=docs/game-design/home/implementation after reviewing captures.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {PACKING_SAVE_KEY,PACKING_RULES_VERSION} from '../packing-storage.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
import {homeLobbyLayout} from '../journal-home.js';
import {waitForResources} from './resource-ready.mjs';

const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const output=path.resolve(process.env.HOME_LOBBY_OUTPUT??'/tmp/home-lobby-run');
const design=path.join(root,'docs/game-design/home');
const implementation=path.join(design,'implementation');
assert(!output.startsWith(design+path.sep)||output===implementation,'Only home/implementation may receive runtime captures; design atlases are protected');
const staging=await fs.mkdtemp(path.join(os.tmpdir(),'home-lobby-staging-'));
const sizes=[[320,568],[390,844],[430,932]],checks=[],images=[],states=[],errors=[],networkErrors=[],consoleErrors=[];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const sourceRevision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();

function seed(target,{complete=false}={}){
 const save=freshSave(catalog);save.sound=false;save.music=false;save.reducedMotion=true;
 for(const level of catalog.levels)if(complete||level.id<target)save.cleared[level.id]=true;
 save.current=target?newAttempt(catalog.levels.find(level=>level.id===target)):null;
 save.packing={rulesVersion:PACKING_RULES_VERSION,sourceNamespace:'packing',pages:{},teachingSeen:Object.fromEntries(catalog.levels.map(level=>[level.id,true])),slowIndependent:{}};
 return save;
}
const cases=[
 {id:'new',title:'初次出发',save:seed(null),target:1,cleared:0},
 {id:'progress',title:'完成23关，继续第24关',save:seed(24),target:24,cleared:23},
 {id:'chapter',title:'跨章继续第13关',save:seed(13),target:13,cleared:12},
 {id:'complete',title:'全部完成，回看旅途',save:seed(null,{complete:true}),target:null,cleared:60},
 {id:'protected',title:'损坏存档保留，显示保护提醒',raw:'{"schema":1,"packing":',target:1,cleared:0},
 {id:'warning',title:'真实保存失败提醒',save:seed(24),target:24,cleared:23,failWrite:true},
];
async function digestFiles(files){
 const hashes={};for(const file of [...new Set(files)].sort())hashes[file]=hash(await fs.readFile(path.join(root,file)));return hashes;
}
async function recursiveFiles(directory){
 const files=[];for(const entry of await fs.readdir(path.join(root,directory),{withFileTypes:true})){
  const file=directory+'/'+entry.name;if(entry.isDirectory())files.push(...await recursiveFiles(file));else if(entry.isFile())files.push(file);
 }return files;
}
async function sourceHashes(){
 const sources=(await fs.readdir(path.join(root,'demo'))).filter(file=>file.endsWith('.js')).map(file=>'demo/'+file);
 return digestFiles([...sources,'spikes/wechat-minigame/build.mjs','spikes/wechat-minigame/runtime.js','spikes/wechat-minigame/tests/browser-harness.html','demo/tests/home-lobby-browser.mjs']);
}
async function buildHashes(){
 const files=['spikes/wechat-minigame/runtime.js','spikes/wechat-minigame/tests/browser-harness.html','spikes/wechat-minigame/game.json'];
 for(const directory of ['spikes/wechat-minigame/dist','spikes/wechat-minigame/journal-assets','spikes/wechat-minigame/journey-assets'])files.push(...await recursiveFiles(directory));
 return digestFiles(files);
}
const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const close=(a,b,message)=>assert(Math.abs(a-b)<1e-6,`${message}: ${a} != ${b}`);
const physical=(r,v)=>({x:v.offsetX+r.x*v.scale,y:v.offsetY+r.y*v.scale,w:r.w*v.scale,h:r.h*v.scale});

let browser,server,failed,verifiedBuild,verifiedSource;
try{
 if(process.env.HOME_LOBBY_SKIP_BUILD!=='1')execFileSync(process.execPath,['spikes/wechat-minigame/build.mjs'],{cwd:root,stdio:'inherit'});
 verifiedBuild=await buildHashes();verifiedSource=await sourceHashes();
 server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');
   if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
   const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));assert(file.startsWith(root+path.sep));
   const bytes=await fs.readFile(file),ext=path.extname(file);
   res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.ttf':'font/ttf','.mp3':'audio/mpeg'})[ext]??'application/octet-stream');res.end(bytes);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}`;
 browser=await chromium.launch({headless:true});
 for(const [width,height] of sizes)for(const scenario of cases){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  try{
   const page=await context.newPage(),tag=`${width}-${scenario.id}`;
   page.on('pageerror',error=>errors.push({tag,error:String(error)}));
   page.on('console',message=>{if(message.type()==='error')consoleErrors.push({tag,error:message.text()});});
   page.on('response',response=>{if(response.status()>=400)networkErrors.push({tag,status:response.status(),url:response.url()});});
   page.on('requestfailed',request=>networkErrors.push({tag,url:request.url(),error:request.failure()?.errorText}));
   await page.addInitScript(({key,raw})=>{
    localStorage.clear();localStorage.setItem(key,raw);
    window.__lobbyWrites=[];window.__lobbyFailWrite=false;
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,value){
     window.__lobbyWrites.push({key:k,failed:k===key&&window.__lobbyFailWrite});
     if(k===key&&window.__lobbyFailWrite)throw Error('isolated home save failure');
     return set.call(this,k,value);
    };
    window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};
   },{key:PACKING_SAVE_KEY,raw:scenario.raw??JSON.stringify(scenario.save)});
   const read=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
   async function flush(ms=0){await page.evaluate(ms=>advanceTime(ms),ms);await waitForResources(page);await page.waitForTimeout(20);}
   async function tap(id){
    const state=await read(),b=state.buttons.find(button=>button.id===id);assert(b,`${tag}: missing control ${id}`);assert(!b.disabled,`${tag}: disabled control ${id}`);
    const v=await page.evaluate(()=>wechatViewport()),p=physical(b,v);await page.touchscreen.tap(p.x+p.w/2,p.y+p.h/2);await flush(600);
   }
   const storage=()=>page.evaluate(key=>({raw:localStorage.getItem(key),writes:window.__lobbyWrites.length}),PACKING_SAVE_KEY);
   async function capture(name,title){
    const file=`${width}-${name}.png`,state=await read();await page.screenshot({path:path.join(staging,file)});
    images.push({file,title,width,height,scenario:scenario.id,mode:state.mode,modal:state.modal,sha256:hash(await fs.readFile(path.join(staging,file)))});
    states.push({file,state});
   }
   await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html');await waitForResources(page);await flush(1200);
   if(scenario.failWrite){
    await page.evaluate(()=>{window.__lobbyFailWrite=true;});await tap('menu');await tap('modal-motion');await tap('modal-dismiss');
   }
   const state=await read(),v=await page.evaluate(()=>wechatViewport()),m=state.homeLobby;
   assert.equal(state.mode,'home');assert(m,`${tag}: missing actual home draw metrics`);
   assert.deepEqual(m.layout,homeLobbyLayout(v),`${tag}: renderer and shared layout disagree`);
   const p=m.layout.physical;
   assert.equal(m.state.target,scenario.target);assert.equal(state.progress.cleared.length,scenario.cleared);
   assert.equal(m.state.completed,scenario.target===null);
   assert.equal(m.heroKind,'packing');assert.equal(m.teaserInteractive,false);
   assert.equal(m.state.teaser.interactive,false);
   assert.equal(state.buttons.some(button=>/teaser|preview|next-station/.test(button.id)),false,'Teaser is display only');
   if(scenario.target){
    const level=catalog.levels.find(level=>level.id===scenario.target),chapter=catalog.chapterFor(level.id);
    assert.equal(m.state.currentTitle,level.title);assert.equal(m.state.chapter.id,chapter.id);
    assert.equal(m.state.primary.subtitle,'船舱拼装');
    assert.equal(m.state.nextLevel?.id,catalog.levels[catalog.levels.indexOf(level)+1]?.id);
   }
   assert.equal(state.buttons.find(button=>button.id==='home-continue').label,m.state.primary.label+' · '+m.state.primary.subtitle);
   if(scenario.id==='protected'||scenario.failWrite)assert(state.saveWarning,`${tag}: missing actual save warning`);
   const menu=physical(state.buttons.find(button=>button.id==='menu'),v);
   close(p.menu.visual.y+p.menu.visual.h/2,height<740?40:60,'Menu visual aligns with native capsule centre');
   assert(menu.y>=v.navigation.top-1e-6,'Menu touch target enters status bar');
   assert(menu.x>=v.insetLeft&&menu.x+menu.w<=v.navigation.right,'Menu touch target overlaps native capsule');
   assert(!overlaps(menu,p.title),'Menu touch target overlaps title');
   for(const name of ['title','hero','primary','teaser','nav']){
    const r=p[name];assert(r.w>0&&r.h>0,`${name}: empty rectangle`);
    assert(r.x>v.insetLeft&&r.x+r.w<width-v.insetRight,`${name}: missing horizontal background margin`);
    assert(r.y>=v.insetTop&&r.y+r.h<=height-v.insetBottom+1e-6,`${name}: outside safe content area`);
   }
   for(const [a,b] of [['title','hero'],['hero','primary'],['primary','teaser'],['teaser','nav']])assert(p[a].y+p[a].h<=p[b].y+1e-6,`${a} overlaps ${b}`);
   for(const id of ['home-continue','home-route','home-friends','home-album']){
    const b=state.buttons.find(button=>button.id===id);assert(b);const rect=physical(b,v);assert(rect.w>=44&&rect.h>=44,`${id}: undersized touch target`);
   }
   assert(m.texts.length>0,`${tag}: no measured Canvas text`);
   for(const text of m.texts){
    const box=physical(text,v),container=physical(text.container,v),tolerance=1;
    assert(box.x>=container.x-tolerance&&box.y>=container.y-tolerance&&box.x+box.w<=container.x+container.w+tolerance&&box.y+box.h<=container.y+container.h+tolerance,`${tag}: glyph bounds exceed container: ${text.text}`);
   }
   await capture(scenario.id,scenario.title);
   // The empty teaser area must never navigate or cause a storage write.
   const before=await storage(),progress=structuredClone(state.progress);
   await page.touchscreen.tap(p.teaser.x+p.teaser.w/2,p.teaser.y+p.teaser.h/2);await flush(600);
   assert.equal((await read()).mode,'home');assert.equal((await read()).modal,null);assert.deepEqual((await read()).progress,progress);assert.deepEqual(await storage(),before,'Display-only teaser changed storage');
   await tap('menu');assert.equal((await read()).modal,'menu');
   for(const id of ['modal-music','modal-sound','modal-motion','modal-dismiss'])assert((await read()).buttons.some(button=>button.id===id),`Settings missing ${id}`);
   if(scenario.id==='new')await capture('settings','大厅设置');
   await tap('modal-dismiss');assert.equal((await read()).mode,'home');assert.equal((await read()).modal,null);
   for(const [id,mode] of [['home-route','chapter'],['home-friends','friends'],['home-album','album']]){
    await tap(id);assert.equal((await read()).mode,mode);await tap('page-home');assert.equal((await read()).mode,'home');
   }
   await tap('home-continue');
   if(scenario.target){assert.equal((await read()).mode,'play');assert.equal((await read()).level.id,scenario.target);await tap('back');assert.equal((await read()).mode,'home');}
   else {assert.equal((await read()).mode,'chapter');assert.equal((await read()).journey.chapterId,catalog.chapters.at(-1).id);}
   if(scenario.raw)assert.equal((await storage()).raw,scenario.raw,'Damaged save bytes were overwritten');
   checks.push({width,height,scenario:scenario.id,target:scenario.target,actualContinuation:true,settings:true,threeNavigationReturns:true,teaserNoActionOrWrite:true,nativeCapsuleAlignment:true,safeTargets:true,measuredTextFits:true,saveProtected:scenario.raw?true:undefined});
   console.log(`home lobby ${tag}: continuation, navigation, settings, display-only teaser and safe layout passed`);
  }finally{await context.close();}
 }
 assert.deepEqual(errors,[]);assert.deepEqual(consoleErrors,[]);assert.deepEqual(networkErrors,[]);
 assert.deepEqual(await buildHashes(),verifiedBuild,'Built files changed during capture');
 assert.deepEqual(await sourceHashes(),verifiedSource,'Source files changed during capture');
}catch(error){failed=String(error.stack??error);}
finally{
 await browser?.close();if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
}
const manifest={capturedAt:new Date().toISOString(),host:'built-wechat-canvas-in-chromium',deviceRun:false,sourceRevision,sourceHashes:verifiedSource,buildHashes:verifiedBuild,saveKey:PACKING_SAVE_KEY,sourceRules:PACKING_RULES_VERSION,isolatedStorage:true,source:'Actual built Canvas rendering and touch events; no production player profile, design screenshot or injected renderer state',sizes,checks,images,errors,consoleErrors,networkErrors,passed:!failed,failure:failed??null,visualReview:'pending actual image inspection; functional checks do not establish aesthetic acceptance'};
await fs.writeFile(path.join(staging,'verification.json'),JSON.stringify(manifest,null,2)+'\n');
await fs.writeFile(path.join(staging,'states.json'),JSON.stringify(states,null,2)+'\n');
if(failed){console.error(JSON.stringify({passed:false,staging,failure:failed},null,2));process.exitCode=1;}
else{
 const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>大厅 · 真实运行采集</title><style>body{background:#eee1c5;color:#523b29;font:16px system-ui;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:24px}figure{margin:0}img{width:100%;height:auto}small{display:block}a{color:inherit}</style><h1>大厅 · 真实运行采集</h1><p>当前微信构建的浏览器适配层，隔离存档，非微信实体手机。${escape(manifest.capturedAt)}。功能采集通过不代表视觉或玩家体验已验收。</p><p><a href="verification.json">版本与验证元数据</a> · <a href="states.json">实际运行状态</a></p><main>${images.map(item=>`<figure><a href="${item.file}"><img src="${item.file}" loading="lazy" alt="${escape(item.title)}"></a><figcaption>${escape(item.title)}<small>${item.width}×${item.height}</small></figcaption></figure>`).join('')}</main></html>`;
 await fs.writeFile(path.join(staging,'index.html'),html);await fs.mkdir(output,{recursive:true});
 for(const file of [...images.map(item=>item.file),'verification.json','states.json','index.html'])await fs.copyFile(path.join(staging,file),path.join(output,file));
 console.log(JSON.stringify({passed:true,output,staging,checks:checks.length,images:images.length}));
}
