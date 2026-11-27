// Packing captures from the direct built WeChat adapter, with isolated saves.
// This bypasses game.js dock boot; formal entry validation uses settings-record.mjs.
// This never imports production preview fixtures or overwrites design artwork.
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
import {newAttempt,move,rotate,validLayout,validPlacement,validCabinState} from '../core.js';
import {waitForResources} from './resource-ready.mjs';
const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const output=path.resolve(process.env.PACKING_RUNTIME_OUTPUT??path.join(root,'docs/review/gameplay/packing/runtime'));
const staging=await fs.mkdtemp(path.join(os.tmpdir(),'packing-runtime-'));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const errors=[],networkErrors=[],checks=[],guidanceChecks=[],images=[],states=[];
const reviewOnly=process.env.PACKING_MATERIAL_REVIEW==='1';
if(reviewOnly)assert(process.env.PACKING_RUNTIME_OUTPUT&&!output.startsWith(path.join(root,'docs')),'Material review must use a separate temporary output');
const sizes=reviewOnly?[[390,844],[320,568]]:[[390,844],[320,568],[430,932]];
const labels={opening:'基础开局',basic:'P04基础拼装', 'asymmetric-expanded':'P39异尺寸舱与展开说明','heavy-selected':'重型伙伴选中与旋转禁用',selected:'普通伙伴选中',teaching:'首次教学',fixed:'固定伙伴与单舱',heavy:'重型伙伴',page2:'固定原槽第二页',independent:'P35独立双舱',linked:'P36反向联动，无锁',clutch:'P37锁控',asymmetric:'P39异尺寸舱',held:'P51初始固定侧',preview:'按住舱角的真实预览',locked:'左舱已固定',menu:'局内菜单',settings:'局内菜单 · 偏好已调整',restart:'重开确认',observe:'提示一：观察',relation:'提示二：关系',placement:'提示三：合法一步',folded:'提示收起，目标保留',blocked:'普通旋转受阻',recovered:'移开阻挡，旋转恢复',unsaved:'未保存与短反馈并存',closing:'自动完成后的合舱',departing:'整船起飞'};
labels.inspection='只读放大查看完整船舱';
labels['resumed-hint']='P59可恢复搜索后的合法一步';
const seeds={};
function seed(level,{teaching=false}={}){
 const save=freshSave(catalog);save.sound=false;save.music=false;save.reducedMotion=false;
 for(let n=1;n<level.id;n++)save.cleared[n]=true;
 save.current=newAttempt(level);save.packing={rulesVersion:PACKING_RULES_VERSION,sourceNamespace:'packing',pages:{},teachingSeen:teaching?{}:Object.fromEntries(catalog.levels.map(l=>[l.id,true])),slowIndependent:{}};
 return save;
}
for(const level of catalog.levels)seeds[String(level.id)]=seed(level);
seeds.teaching=seed(catalog.levels[0],{teaching:true});
// Derive an actual legal obstructed rotation using core.move/rotate. No canned
// drawing data or mutable fake game state is passed to the renderer.
const blockedLevel=catalog.levels[4];let blockedPair;
outer:for(let r=0;r<4;r++)for(let y=0;y<blockedLevel.height;y++)for(let x=0;x<blockedLevel.width;x++){
 const a=newAttempt(blockedLevel),pose={x,y,r};if(!move(blockedLevel,a,'A',pose)||!validPlacement(blockedLevel,a.placements,'A',{...pose,r:(r+1)%4}))continue;
 for(let rr=0;rr<4;rr++)for(let yy=0;yy<blockedLevel.height;yy++)for(let xx=0;xx<blockedLevel.width;xx++){
  const b=structuredClone(a);if(move(blockedLevel,b,'B',{x:xx,y:yy,r:rr})&&!rotate(blockedLevel,structuredClone(b),'A')){blockedPair=b;break outer;}
 }
}
assert(blockedPair,'No legal blocked rotation fixture');seeds.blocked=seed(blockedLevel);seeds.blocked.current=blockedPair;
seeds.nearComplete=seed(catalog.levels[0]);assert(move(catalog.levels[0],seeds.nearComplete.current,'A',{x:0,y:0,r:0}));
for(const save of Object.values(seeds)){const l=catalog.levels.find(l=>l.id===save.current.levelId);assert(validLayout(l,save.current.placements));assert(validCabinState(l,save.current));}
const buildFiles=async()=>{
 const files=['spikes/wechat-minigame/runtime.js','spikes/wechat-minigame/tests/browser-harness.html','spikes/wechat-minigame/game.json'];
 for(const dir of ['spikes/wechat-minigame/dist','spikes/wechat-minigame/journal-assets/assets/journal','spikes/wechat-minigame/journey-assets/assets/fonts','spikes/wechat-minigame/journey-assets/assets/journal'])for(const file of await fs.readdir(path.join(root,dir)))if((await fs.stat(path.join(root,dir,file))).isFile())files.push(dir+'/'+file);
 const result={};for(const file of files.sort())result[file]=sha(await fs.readFile(path.join(root,file)));
 return result;
};
if(process.env.PACKING_RUNTIME_SKIP_BUILD!=='1')execFileSync(process.execPath,['spikes/wechat-minigame/build.mjs'],{cwd:root,stdio:'inherit'});
const verifiedBuild=await buildFiles();
const server=createServer(async(req,res)=>{try{const request=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+decodeURIComponent(request.pathname));if(!file.startsWith(root+path.sep))throw Error('outside');const bytes=await fs.readFile(file);res.setHeader('Content-Type',file.endsWith('.html')?'text/html':/\.m?js$/.test(file)?'text/javascript':file.endsWith('.png')?'image/png':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.json')?'application/json':'application/octet-stream');res.end(bytes);}catch{res.writeHead(404);res.end();}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base=`http://127.0.0.1:${server.address().port}`;
let browser,failed;
try{
 browser=await chromium.launch({headless:true});
 for(const [width,height]of sizes){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(String(e)));page.on('response',r=>{if(r.status()>=400)networkErrors.push(`${r.status()} ${r.url()}`);});
  await page.addInitScript(({seeds,key})=>{const id=new URL(location.href).searchParams.get('capture');if(seeds[id]){localStorage.clear();localStorage.setItem(key,JSON.stringify(seeds[id]));}window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};const fillText=CanvasRenderingContext2D.prototype.fillText;window.__packingPaintFonts=[];CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(String(text).includes('船舱拼装'))window.__packingPaintFonts.push(this.font);return fillText.call(this,text,...args);};},{seeds,key:PACKING_SAVE_KEY});
  const state=()=>page.evaluate(()=>JSON.parse(render_game_to_text()));
  const flush=async(ms=0)=>{await page.evaluate(ms=>advanceTime(ms),ms);await waitForResources(page);};
  async function point(id){return page.evaluate(id=>{const s=JSON.parse(render_game_to_text()),b=s.buttons.find(b=>b.id===id);if(!b)throw Error('Missing control '+id);const v=wechatViewport();return{x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};},id);}
  async function tap(id){const p=await point(id);await page.touchscreen.tap(p.x,p.y);await flush();}
  async function enter(id){await page.goto(base+'/spikes/wechat-minigame/tests/browser-harness.html?capture='+id);await waitForResources(page);await tap('home-continue');await flush(600);const s=await state();assert.equal(s.mode,'play');return s;}
  async function shot(name,note){const s=await state(),file=`${width}-${name}.png`;assert(s.packingMetrics,`${name}: no packing draw metrics`);await page.screenshot({path:path.join(staging,file)});images.push({file,title:labels[name]??name,width,height,sourceId:s.packing.context.sourceId,mode:s.mode,scenario:note??'正式入口读取隔离存档；后续通过真实pointer/touch操作',sha256:sha(await fs.readFile(path.join(staging,file)))});states.push({file,packing:s.packing,metrics:s.packingMetrics,saveWarning:s.saveWarning,notice:s.notice,buttons:s.buttons});}
  async function piece(id){const s=await state(),p=s.pieces.find(p=>p.id===id&&p.visible);assert(p,`Invisible ${id}`);const cell=p.cells[0],v=await page.evaluate(()=>wechatViewport());const point={x:v.offsetX+(p.view.x+(cell[0]+.5)*p.view.u)*v.scale,y:v.offsetY+(p.view.y+(cell[1]+.5)*p.view.u)*v.scale};await page.touchscreen.tap(point.x,point.y);await flush();assert.equal((await state()).selected,id);}
  async function dragTo(id,to){const s=await state(),p=s.pieces.find(p=>p.id===id&&p.visible),v=await page.evaluate(()=>wechatViewport());assert(p);const cell=p.cells[0],from={x:v.offsetX+(p.view.x+(cell[0]+.5)*p.view.u)*v.scale,y:v.offsetY+(p.view.y+(cell[1]+.5)*p.view.u)*v.scale};await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(to.x,to.y,{steps:10});await page.mouse.up();await flush();}
  const snapshots=new Set([1,4,31,33,35,36,37,39,51]);
  for(const level of (reviewOnly?catalog.levels.filter(l=>[4,37].includes(l.id)):catalog.levels)){const s=await enter(level.id),m=s.packingMetrics,g=s.level.geometry;
   assert.equal(s.level.id,level.id);assert.deepEqual(s.level.board,level.board);assert.equal(s.challenge,null);assert.equal(m.missingAssets.length,0);assert.equal(m.slots.length,3);assert.equal(s.pieces.length,level.pieces.length);
   assert(m.board.w>0&&m.board.h>0);assert.equal(m.controls.some(c=>c.id==='packing-inspect'&&c.enabled),level.id!==4);if(level.id!==4)assert(m.layout.primary.y>=m.layout.toolRow.y+m.layout.toolRow.h);assert.equal(m.controls.find(c=>c.id==='back').visualCenterY,m.layout.nav.centerY);assert(m.board.x>=0&&m.board.x+m.board.w<=width);assert(m.board.y>=m.layout.goal.y+m.layout.goal.h);assert(m.board.y+m.board.h<=m.layout.note.y);assert.equal(m.controls.filter(c=>c.id.startsWith('hold-')).length,level.clutch?2:0);
   const v=await page.evaluate(()=>wechatViewport());assert(Math.abs(g.u*v.scale-m.board.cell)<1e-6);assert(Math.abs(g.x*v.scale+v.offsetX-m.board.x)<1e-6);assert(Math.abs(g.y*v.scale+v.offsetY-m.board.y)<1e-6);
   assert.deepEqual(Object.fromEntries(s.pieces.filter(p=>p.placed).map(p=>[p.id,p.placed])),level.initialPlacements??{});const fonts=await page.evaluate(()=>window.__packingPaintFonts);assert(fonts.length&&fonts.every(f=>f.includes('Packing Journal')||f.includes('Storybook Display'))&&fonts[fonts.length-1].includes(level.id===4?'Packing Journal':'Storybook Display'),`Actual packing Canvas font fell back: ${fonts}`);
   checks.push({sourceId:s.packing.context.sourceId,width,height,mask:true,initialPlacements:true,squareCells:true,controls:true,slow:true,fonts:[...new Set(fonts)]});
   if(snapshots.has(level.id))await shot(({1:'opening',4:'basic',31:'fixed',33:'heavy',35:'independent',36:'linked',37:'clutch',39:'asymmetric',51:'held'})[level.id]);
  }
  await enter(5);const beforeInspect=await state();await tap('packing-inspect');assert.equal((await state()).modal,'packing-inspect');
  assert.deepEqual((await state()).buttons.map(b=>b.id),['packing-inspect-close']);await shot('inspection');
  await page.touchscreen.tap(width/2,height/2);await flush();assert.equal((await state()).modal,'packing-inspect');
  await tap('packing-inspect-close');assert.equal((await state()).modal,null);assert.deepEqual((await state()).pieces,beforeInspect.pieces);assert.equal((await state()).assisted,beforeInspect.assisted);
  if(reviewOnly){await context.close();continue;}
  for(const n of [1,2,31,32,33,34,35,36,37,39,41]){
   await enter(n);await tap('menu');await tap('modal-rules');let s=await state();guidanceChecks.push({width,sourceNo:n,kind:'review',text:s.packing.guidance.text,texts:s.packingMetrics.texts});if(n===39)await shot('asymmetric-expanded');
   await tap('teaching-collapse');await tap('hint');s=await state();guidanceChecks.push({width,sourceNo:n,kind:'observe',text:s.packing.guidance.text,texts:s.packingMetrics.texts});await tap('hint-next');s=await state();guidanceChecks.push({width,sourceNo:n,kind:'relation',text:s.packing.guidance.text,texts:s.packingMetrics.texts});
  }
  await enter(33);{const heavy=(await state()).pieces.find(p=>p.heavy&&p.visible);await piece(heavy.id);await shot('heavy-selected');}
  await enter('teaching');await shot('teaching');await tap('teaching-collapse');await piece('A');await shot('selected');await tap('menu');await shot('menu');await tap('modal-sound');assert.equal((await state()).modal,'menu');await shot('settings');await tap('modal-sound');await tap('modal-restart-confirm');await shot('restart');await tap('modal-0');assert.equal((await state()).modal,'menu');await tap('modal-resume');
  await tap('hint');await shot('observe');await tap('hint-next');await shot('relation');await tap('hint-next');await page.waitForFunction(()=>JSON.parse(render_game_to_text()).packing.guidance.layer==='placement',undefined,{polling:20});await shot('placement');await tap('hint-collapse');await shot('folded');
  await enter(59);await tap('hint');await tap('hint-next');await tap('hint-next');await page.waitForFunction(()=>!!JSON.parse(render_game_to_text()).packing.guidance?.target,undefined,{polling:20});await flush();await shot('resumed-hint','P59真实第三层请求；可恢复搜索完成后显示合法动作，未预热求解器或注入答案');
  await enter(35);await tap('page-next');await shot('page2');
  await enter(37);const turn=await point('turn-0');await page.mouse.move(turn.x,turn.y);await page.mouse.down();await flush();assert((await state()).packing.cabinPreview);await shot('preview');await page.mouse.up();await flush(600);await tap('hold-0');assert.equal((await state()).heldCabin,0);await shot('locked');
  await enter('blocked');await piece('A');assert.equal((await state()).packingMetrics.rotation.enabled,false);await shot('blocked');const pocket=(await state()).packingMetrics.layout.pocket;await dragTo('B',{x:pocket.x+pocket.w/2,y:pocket.y+pocket.h*.6});await piece('A');assert.equal((await state()).packingMetrics.rotation.enabled,true);await shot('recovered');
  // Fail only writes in this isolated browser context. Actual controller error
  // handling supplies the save warning; no UI/error state is injected.
  await enter(1);await page.evaluate(()=>{window.__realSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('isolated capture write failure');};});await piece('A');await tap('rotate');await piece('B');await tap('rotate');assert((await state()).saveWarning);{const m=(await state()).packingMetrics;await dragTo('B',{x:m.board.x-m.board.cell,y:m.board.y+m.board.cell*.5});}await shot('unsaved');await page.evaluate(()=>Storage.prototype.setItem=window.__realSetItem);await tap('retry-save');assert.equal((await state()).saveWarning,'');
  await enter('nearComplete');let s=await state(),v=await page.evaluate(()=>wechatViewport()),b=s.level.geometry;await dragTo('B',{x:v.offsetX+(b.x+.5*b.u)*v.scale,y:v.offsetY+(b.y+1.5*b.u)*v.scale});assert.equal((await state()).mode,'launch');await flush(500);await shot('closing');await flush(900);await shot('departing');
  await context.close();console.log(`packing runtime ${width}: 60 real initial states and representative captures passed`);
 }
 assert.deepEqual(errors,[]);assert.deepEqual(networkErrors,[]);assert.deepEqual(guidanceChecks.filter(r=>r.texts.some(t=>t.overflow)),[],'Guidance text is clipped');assert.deepEqual(await buildFiles(),verifiedBuild,'Built files changed during capture; do not publish a mixed-version atlas');
}catch(error){failed=String(error.stack??error);}finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
const manifest={scope:reviewOnly?'material-review':'complete-runtime',capturedAt:new Date().toISOString(),host:'built-wechat-canvas-in-chromium',deviceRun:false,source:'direct built-runtime packing controller, historical journal home (not game.js dock boot); isolated saved rule states and actual pointer/touch transitions',sourceRules:PACKING_RULES_VERSION,verifiedBuild,sizes,checks,guidanceChecks,images,errors,networkErrors,passed:!failed,failure:failed??null,visualReview:'pending human/model inspection of actual files; functional capture alone is not aesthetic acceptance'};
await fs.writeFile(path.join(staging,'verification.json'),JSON.stringify(manifest,null,2)+'\n');await fs.writeFile(path.join(staging,'states.json'),JSON.stringify(states,null,2)+'\n');
if(failed){console.error(JSON.stringify({staging,passed:false,failure:failed},null,2));process.exitCode=1;}
else{
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 await fs.mkdir(output,{recursive:true});
 const outputDir=await fs.realpath(output);
 const repoDir=await fs.realpath(root);
 const repoLink=file=>esc(path.relative(outputDir,path.join(repoDir,file)).split(path.sep).join('/'));
 const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>船舱拼装 · 当前真实运行图册</title><style>body{background:#eee1c5;color:#523b29;font:16px system-ui;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:24px}figure{margin:0}img{width:100%;height:auto;border-radius:8px}small{display:block}a{color:inherit}</style><h1>船舱拼装 · 当前真实运行图册</h1><p>当前微信构建的浏览器适配层；隔离存档，非微信实体手机。${esc(manifest.capturedAt)}。图片来自正式控制器，不是生产预览分镜。功能采集通过不代表视觉或真人体验已验收。</p><p><a href="${repoLink('docs/game-design/gameplay/packing/README.md')}">玩法说明</a> · <a href="${repoLink('demo/tools/packing-production-preview/index.html')}">生产设计预览</a> · <a href="verification.json">采集元数据与版本</a></p><main>${images.map(i=>`<figure><a href="${i.file}"><img src="${i.file}" loading="lazy" alt="${esc(i.title)}"></a><figcaption>${esc(i.title)}<small>${i.width}×${i.height} · ${esc(i.sourceId)}</small></figcaption></figure>`).join('')}</main></html>`;
 await fs.writeFile(path.join(staging,'index.html'),html);
 const current=new Set([...images.map(i=>i.file),'verification.json','states.json','index.html']);for(const file of await fs.readdir(output))if((file.endsWith('.png')||['verification.json','states.json','index.html'].includes(file))&&!current.has(file))await fs.unlink(path.join(output,file));
 for(const file of current)await fs.copyFile(path.join(staging,file),path.join(output,file));
 console.log(JSON.stringify({output,staging,passed:true,initialChecks:checks.length,images:images.length}));
}
