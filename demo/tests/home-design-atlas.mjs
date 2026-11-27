// Publish imagegen artwork as a design atlas. Never captures or changes the game.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {escapeHtml as esc} from './current-guide-systems.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const sourceDirectory=path.join(root,'assets/art/reference/home-state-atlas');
const destination=path.join(root,'docs/review/home/design-atlas');
const source=JSON.parse(await fs.readFile(path.join(sourceDirectory,'manifest.json'),'utf8'));
const scenes=['home','home-living','home-progress','home-chapter','home-complete','home-save-protected'];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=value=>JSON.stringify(value,null,2)+'\n';
const boundary='原拼装方向历史设计图册 · imagegen 状态示意';
const stage=await fs.mkdtemp(path.join(os.tmpdir(),'home-design-atlas-'));
const images=[];
let browser;
try{
 const expected=scenes.flatMap(scene=>[390,320].map(w=>`${w}-${scene}.png`));
 if(source.frames.length!==expected.length||new Set(source.frames.map(f=>f.file)).size!==expected.length||expected.some(f=>!source.frames.some(r=>r.file===f)))throw Error('Incomplete design state/size matrix');
 for(const frame of source.frames){
  const bytes=await fs.readFile(path.join(sourceDirectory,frame.file));
  if(sha(bytes)!==frame.sha256)throw Error('Changed source: '+frame.file);
  const [w,h]=frame.viewport,ratio=frame.pixelSize[0]/frame.pixelSize[1];
  if(Math.abs(ratio/(w/h)-1)>.025)throw Error('Wrong source aspect ratio: '+frame.file);
 }
 await fs.mkdir(path.join(stage,'screenshots'));
 browser=await chromium.launch();
 for(const frame of source.frames){
  const [width,height]=frame.viewport;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2});
  const bytes=await fs.readFile(path.join(sourceDirectory,frame.file));
  // A proportional fit trims only the tiny generator aspect-ratio discrepancy.
  // The small-screen artwork is a separate generation, never a squeezed tall frame.
  await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;overflow:hidden}img{display:block;width:100%;height:100%;object-fit:cover;object-position:center}</style><img src="data:image/png;base64,${bytes.toString('base64')}">`);
  await page.locator('img').evaluate(i=>i.decode());
  const out=path.join(stage,'screenshots',frame.file);
  await page.screenshot({path:out});await page.close();
  images.push({file:frame.file,scene:frame.scene,title:frame.title,width,height,pixelSize:[width*2,height*2],kind:'generated-design',sha256:sha(await fs.readFile(out)),source:'../../../../assets/art/reference/home-state-atlas/'+frame.file,sourceSha256:frame.sha256});
 }
 const cover=images.find(r=>r.file==='390-home-chapter.png');
 await fs.copyFile(path.join(stage,'screenshots',cover.file),path.join(stage,'cover.png'));
 await fs.writeFile(path.join(stage,'cover.json'),json({kind:'generated-design',source:'screenshots/'+cover.file,sha256:cover.sha256,viewport:[cover.width,cover.height],pixelSize:cover.pixelSize,note:boundary}));
 const sheetPage=await browser.newPage({viewport:{width:1060,height:900},deviceScaleFactor:1});
 for(const kind of ['states','sizes']){
  const entries=scenes.flatMap(scene=>(kind==='states'?[390]:[390,320]).map(w=>images.find(r=>r.file===`${w}-${scene}.png`)));
  const cards=await Promise.all(entries.map(async r=>{
   const data=(await fs.readFile(path.join(stage,'screenshots',r.file))).toString('base64');
   const scale=kind==='states'?300/390:.66;
   return `<figure><figcaption>${esc(r.title)}<small>${r.width} × ${r.height}</small></figcaption><img src="data:image/png;base64,${data}" width="${r.width*scale}" height="${r.height*scale}"></figure>`;
  }));
  await sheetPage.setContent(`<meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#eee3cd;color:#493c2b;font:15px/1.5 'PingFang SC',sans-serif}main{padding:30px;width:1060px}h1{margin:0 0 8px;font:600 28px/1.4 'Songti SC',serif}p,footer{font-size:13px;color:#77654b}p{margin:0 0 22px}section{display:grid;grid-template-columns:${kind==='states'?'repeat(3,300px)':'repeat(2,257.4px 211.2px)'};gap:24px;justify-content:center}figure{margin:0}figcaption{height:57px;display:flex;flex-direction:column;justify-content:center}small{font-size:12px;color:#77654b}img{display:block;box-shadow:0 3px 10px #32291b30}footer{margin-top:24px}</style><main><h1>大厅 · ${kind==='states'?'六种状态':'标准屏／小屏对照'}</h1><p>${boundary}<br>沿用旧图册状态内容，以新构图重绘；不代表功能、触区或动效验收。</p><section>${cards.join('')}</section><footer>${kind==='states'?'初次进入、待机氛围、旅途中、跨章继续、全部通关、存档保护。':'两种比例使用独立生成图，等比例导出；原图与提示词留存于素材清单。'}<br>历史拼装方向设计图册</footer></main>`);
  await sheetPage.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
  await sheetPage.locator('main').screenshot({path:path.join(stage,kind+'-sheet.png')});
 }
 const manifest={kind:'generated-design',generatedOn:source.generatedOn,tool:source.tool,approvedBase:path.relative(destination,path.resolve(root,source.base)),baseSha256:source.baseSha256,deviceRun:false,note:boundary,sourceManifest:'../../../../assets/art/reference/home-state-atlas/manifest.json',exportMethod:'Independent imagegen compositions for each viewport; proportional browser export at 2x with at most 2.5% edge crop; no stretching.',images};
 await fs.writeFile(path.join(stage,'manifest.json'),json(manifest));
 const gallery=width=>scenes.map(scene=>{
  const r=images.find(r=>r.file===`${width}-${scene}.png`);
  return `<article class="design-card"><a class="design-art" href="screenshots/${r.file}"><img src="screenshots/${r.file}" width="${r.width}" height="${r.height}" alt="${esc(r.title)} · 设计示意" loading="lazy"></a><div class="design-copy"><h3>${esc(r.title)}</h3><p>${r.width} × ${r.height} · 独立生成构图，2倍像素导出</p></div></article>`;
 }).join('');
 await fs.writeFile(path.join(stage,'index.html'),`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>大厅 · 原拼装方向的状态与尺寸图册</title><link rel="stylesheet" href="../../../game-design/shared/overview.css"></head><body><header class="site-header"><a class="brand" href="../../../game-design/home/README.md">← 大厅认可稿</a><nav><a href="#states">六种状态</a><a href="#sizes">小屏</a></nav></header><main class="system-guide"><section class="section"><h1>大厅 · 原拼装方向的状态与尺寸图册</h1><p>${boundary}。</p><p class="section-note">沿用旧图册六种状态及两种视口，以新设计重绘全部12张。本图册归入历史评审。第25关预告为扩充玩法设计示例，未改变正式关卡。</p><div class="design-links"><a href="cover.png">封面 · 跨章继续</a><a href="states-sheet.png">六状态总图</a><a href="sizes-sheet.png">尺寸对照图</a><a href="manifest.json">来源与校验</a></div></section><section class="section" id="states"><h2>标准屏 · 390 × 844</h2><div class="design-grid">${gallery(390)}</div></section><section class="section" id="sizes"><h2>小屏 · 320 × 568</h2><div class="design-grid">${gallery(320)}</div></section></main><footer class="site-footer"><a href="README.md">说明与刷新</a><a href="../../../game-design/index.html">设计总览</a></footer></body></html>\n`);
 await fs.writeFile(path.join(stage,'README.md'),`# 大厅 · 原拼装方向的状态与尺寸图册\n\n${boundary}。\n\n本轮按旧封面、状态图、尺寸图的内容，使用已认可[新大厅稿](../../../../assets/art/journal-source/home/handmade/approved-lobby-reference.png)重绘。原目录为大厅设计目录，现归入历史评审。当前五玩法母版见[大厅美术规范](../../../game-design/home/README.md)。\n\n- [完整图册](index.html)\n- [封面](cover.png)：完成12关，继续第13关。\n- [六状态总图](states-sheet.png)：初次进入、待机氛围、旅途中、跨章继续、全部通关、存档保护。\n- [尺寸对照图](sizes-sheet.png)：390×844及320×568，分别生成，共12张，按2倍像素导出。\n- [全部单图](screenshots/)\n- [来源与校验](manifest.json) · [原始图与提示词](../../../../assets/art/reference/home-state-atlas/README.md)\n\n主视觉、CTA、预告、底部三导航顺序沿用认可稿。全部通关改为旅途回忆；存档保护保留不可保存提醒。待机图是表情关键帧，不证明动效已经实现。第25关陨石立交属于未来扩充的示例，不重新定义正式60关。\n\n小屏为独立生成构图；等比例输出，仅裁去生成器比例误差导致的少量边缘，不拉伸。所有控件均在导出图中核对可见；触区、性能和微信实机尚未验证。新状态扩展图未替代主稿的用户认可记录。\n\n只重排本图册：\n\n\`node demo/tests/home-design-atlas.mjs\`\n\n需要已有Playwright环境。真实游戏采集脚本排除本组，防止旧实装画面覆盖新设计。未修改游戏代码或玩家存档；图片不可作为整屏运行背景。\n`);
 // Publish only after all twelve images and both sheets are ready.
 await fs.mkdir(destination,{recursive:true});
 await fs.cp(stage,destination,{recursive:true});
 console.log(JSON.stringify({output:destination,images:images.length,derived:['cover.png','states-sheet.png','sizes-sheet.png'],kind:'generated-design'}));
}finally{await browser?.close();await fs.rm(stage,{recursive:true,force:true});}
