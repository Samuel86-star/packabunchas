// Derive every final system sheet from the same isolated-save runtime captures.
// No game state is synthesized here, and refreshes never invoke obsolete mockups.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {RUNTIME_GUIDE_SYSTEMS,escapeHtml as esc,systemRecords,guideImagePath} from './current-guide-systems.mjs';
const root=fileURLToPath(new URL('../../docs/game-design/',import.meta.url));
const json=value=>JSON.stringify(value,null,2)+'\n';
const boundary='当前微信工程的浏览器 Canvas 适配层 · 隔离存档 · 非微信手机实机';
function card(record,prefix='screenshots/'){
 return `<article class="design-card"><a class="design-art" href="${prefix}${record.file}"><img src="${prefix}${record.file}" alt="${esc(record.title)}" width="${record.width}" height="${record.height}" loading="lazy"></a><div class="design-copy"><p class="art-caption">${record.width} × ${record.height}</p><h3>${esc(record.title)}</h3><p>${esc(record.scenario)}</p></div></article>`;
}
function systemPage(system,manifest){
 const standard=systemRecords(manifest,system),small=systemRecords(manifest,system,320);
 const toRoot=path.posix.relative(system.directory,'.')+'/';
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${system.title} · 最终界面图册</title><link rel="stylesheet" href="${toRoot}shared/overview.css"></head><body><header class="site-header"><a class="brand" href="${toRoot}index.html">← 星际拼客 · 最终界面</a><nav><a href="#states">状态</a><a href="#sizes">尺寸</a></nav></header><main class="system-guide"><section class="section"><h1>${system.title}</h1><p>${system.note}</p>${system.id==='settings'?'<p><a href="../../../review/settings/README.md">正式船坞与各玩法的共用设置实采</a></p>':''}<p class="section-note">${boundary}。采集时间：${esc(manifest.capturedAt)}。图中计数来自测试存档，游戏内仍动态绘制；静态图不代表动效验证。</p><div class="design-links"><a href="cover.png">封面</a><a href="states-sheet.png">状态图</a><a href="sizes-sheet.png">尺寸图</a><a href="README.md">说明</a></div></section><section class="section" id="states"><div class="section-heading"><h2>当前状态 · 390 × 844</h2></div><div class="design-grid">${standard.map(r=>card(r)).join('')}</div></section><section class="section" id="sizes"><div class="section-heading"><h2>小屏适配 · 320 × 568</h2></div><p class="section-note">每张图均在对应视口重新运行采集；没有把标准屏压缩成小屏。</p><div class="design-grid">${small.map(r=>card(r)).join('')}</div></section></main><footer class="site-footer"><a href="${toRoot}index.html">返回总览</a><a href="${toRoot}shared/screenshots.json">采集记录</a></footer></body></html>\n`;
}
async function sheetHtml(system,records,kind,manifest,imageFile){
 const sizes=kind==='sizes',scale=sizes?.66:300/390;
 const tiles=await Promise.all(records.map(async r=>{
   const data=(await fs.readFile(imageFile(r))).toString('base64');
   return `<figure><figcaption><strong>${esc(r.title)}</strong><span>${r.width} × ${r.height}</span></figcaption><img src="data:image/png;base64,${data}" width="${r.width*scale}" height="${r.height*scale}"></figure>`;
 }));
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#eee3cd;color:#493c2b;font:15px/1.5 'PingFang SC',sans-serif}main{padding:30px;width:1060px}h1{font:600 28px/1.4 'Songti SC',serif;margin:0 0 8px}p{margin:0 0 22px;font-size:13px;color:#77654b}.grid{display:grid;grid-template-columns:${sizes?`repeat(${Math.min(2,records.length/2)},257.4px 211.2px)`:`repeat(${Math.min(3,records.length)},300px)`};gap:24px;justify-content:center}figure{margin:0;align-self:start}figcaption{height:57px;display:flex;flex-direction:column;justify-content:center}strong{font-weight:500;font-size:15px}span{font-size:12px;color:#77654b}img{display:block;box-shadow:0 3px 10px #32291b30}footer{margin-top:24px;font-size:12px;color:#77654b}</style></head><body><main><h1>${system.title} · ${sizes?'尺寸图':'状态图'}</h1><p>${system.note}</p><div class="grid">${tiles.join('')}</div><footer>${boundary}<br>${sizes?'标准屏与小屏按相同比例并排，每个视口独立采集。':'390 × 844 标准屏；各状态与当前 Demo 一致。'}<br>采集：${esc(manifest.capturedAt)} · 最终版本，覆盖更新</footer></main></body></html>`;
}
export async function renderSystemSheets(manifest,{output=root,imagesDirectory=null}={}){
 const imageFile=r=>imagesDirectory?path.join(imagesDirectory,r.file):path.join(output,guideImagePath(r.file));
 // Reject missing, duplicated or stale captures before touching any final sheet.
 const assigned=RUNTIME_GUIDE_SYSTEMS.flatMap(s=>s.scenes);
 if(new Set(assigned).size!==assigned.length)throw Error('Duplicate system scene');
 if(manifest.images.length!==assigned.length*2)throw Error('Update system catalogue for added/removed captures');
 for(const system of RUNTIME_GUIDE_SYSTEMS)for(const width of [390,320])for(const r of systemRecords(manifest,system,width)){
   const bytes=await fs.readFile(imageFile(r));
   if(createHash('sha256').update(bytes).digest('hex')!==r.sha256)throw Error('Stale capture '+r.file);
 }
 const stage=await fs.mkdtemp(path.join(os.tmpdir(),'packabunchas-sheets-'));
 let browser;
 try{
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1060,height:900},deviceScaleFactor:1});
  for(const system of RUNTIME_GUIDE_SYSTEMS){
   const dir=path.join(stage,system.directory);await fs.mkdir(dir,{recursive:true});
   const standard=systemRecords(manifest,system),small=systemRecords(manifest,system,320),cover=manifest.images.find(r=>r.file===`390-${system.cover}.png`);
   if(!cover)throw Error('Missing system cover '+system.id);
   await fs.copyFile(imageFile(cover),path.join(dir,'cover.png'));
   await fs.writeFile(path.join(dir,'cover.json'),json({source:`screenshots/${cover.file}`,sha256:cover.sha256,capturedAt:manifest.capturedAt,viewport:[cover.width,cover.height],host:manifest.host}));
   for(const kind of ['states','sizes']){
    const records=kind==='states'?standard:standard.flatMap((r,i)=>[r,small[i]]);
    await page.setContent(await sheetHtml(system,records,kind,manifest,imageFile));
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
    await page.locator('main').screenshot({path:path.join(dir,kind+'-sheet.png')});
   }
   await fs.writeFile(path.join(dir,'index.html'),systemPage(system,manifest));
   const toRoot=path.posix.relative(system.directory,'.')+'/';
   await fs.writeFile(path.join(dir,'README.md'),`# ${system.title} · 当前最终界面\n\n${system.note}${system.id==='settings'?'\n\n[正式船坞与各玩法的共用设置实采](../../../review/settings/README.md)':''}\n\n${system.id==='loading'?'当前 Godot 暖光舷窗的重试、按下与灰态已完成三尺寸实跑。[启动页](../../loading/README.md) · [正式验收](../../../review/wechat-package-optimization.md)\n\n以下图册记录浏览器适配层的页内状态。':'以用户认可的当前 Demo 为视觉标准。本目录仅交付当前运行画面，封面、状态图、尺寸图与总览共用同一批截图。'}\n\n- [系统图册](index.html)\n- [封面](cover.png)\n- [状态图](states-sheet.png)：${standard.length} 个真实状态，390 × 844。\n- [尺寸图](sizes-sheet.png)：同一批状态在 390 × 844 和 320 × 568 下分别采集。\n- [采集记录与图片校验值](${toRoot}shared/screenshots.json)\n- [玩法与系统规则](${toRoot}shared/systems.md)\n\n${boundary}。采集时间：${manifest.capturedAt}。尚未进行微信实体手机验收。静态图不证明动效或帧率，动态计数不可烘焙进游戏素材。\n\n刷新：在项目根目录运行 \`GAME_URL=http://127.0.0.1:8769 node demo/tests/current-guide-browser.mjs\`，自动构建、采集并更新 ${RUNTIME_GUIDE_SYSTEMS.length} 组运行图册；不会覆盖大厅、关卡地图与船舱设计图册。仅重排现有截图可运行 \`node demo/tests/current-guide-sheets.mjs\`，不会改变采集时间。两者均需要现有 Playwright 环境。\n\n生产源素材、提示词及授权统一见 [素材目录](${toRoot}../../assets/art/journal-source/README.md)，美术参考图见 [参考目录](${toRoot}../../assets/art/reference/README.md)。本目录只交付当前界面；游戏素材入口为 [journal-art.js](${toRoot}../../demo/journal-art.js)。\n`);
  }
  // Publish only after every system sheet has rendered successfully.
  for(const system of RUNTIME_GUIDE_SYSTEMS){const name=system.directory;await fs.mkdir(path.join(output,name),{recursive:true});for(const file of await fs.readdir(path.join(stage,name)))await fs.copyFile(path.join(stage,name,file),path.join(output,name,file));}
  const coverage={scope:'当前认可 Demo 的真实运行状态；不保留原始设计稿覆盖分支。',capturedAt:manifest.capturedAt,host:manifest.host,deviceRun:false,pathBase:'..',sourceManifest:'shared/screenshots.json',sourceImages:manifest.images.length,uniqueScenes:assigned.length,groups:RUNTIME_GUIDE_SYSTEMS.map(s=>({id:s.id,title:s.title,directory:s.directory,scenes:s.scenes,status:'current-runtime-captured',description:s.note})),entries:RUNTIME_GUIDE_SYSTEMS.flatMap(s=>systemRecords(manifest,s).map(r=>({scene:r.file.replace(/^390-|\.png$/g,''),title:r.title,directory:s.directory,status:'current-runtime-captured',images:[guideImagePath(r.file),guideImagePath(r.file.replace(/^390/,'320'))]})))};
  await fs.mkdir(path.join(output,'shared'),{recursive:true});
  await fs.writeFile(path.join(output,'shared/screen-coverage.json'),json(coverage));
  console.log(`Updated ${RUNTIME_GUIDE_SYSTEMS.length} final system galleries, covers and paired-size sheets from ${manifest.images.length} runtime captures.`);
 }finally{await browser?.close();await fs.rm(stage,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){await renderSystemSheets(JSON.parse(await fs.readFile(path.join(root,'shared/screenshots.json'),'utf8')));}
