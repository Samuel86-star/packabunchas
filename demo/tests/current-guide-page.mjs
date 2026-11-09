// Root gallery shows the lobby and route; other systems have their own directories.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {GUIDE_SYSTEMS,escapeHtml as esc,guideImagePath} from './current-guide-systems.mjs';
export function renderGuide(manifest){
 if(!manifest.images?.length)throw Error('A valid current screenshot manifest is required');
 const cards=GUIDE_SYSTEMS.filter(s=>['home','route'].includes(s.id)).map(s=>{
  if(s.id==='home')return `<article class="design-card"><a class="design-art" href="home/index.html"><img src="home/concepts/clean-lobby.png" alt="用户认可的大厅视觉母版" width="854" height="1842"></a><div class="design-copy"><p class="art-caption">用户已认可 · 母版与实装分开</p><h2>大厅</h2><p>无框星岛、当前关卡主按钮与次级奇遇预告。</p><div class="design-links"><a href="home/implementation/index.html">真实运行图册</a><a href="home/index.html">认可稿</a><a href="home/concepts/README.md">设计说明</a><a href="home/runtime/index.html">新视觉状态与尺寸</a></div></div></article>`;
  return `<article class="design-card"><a class="design-art" href="route/index.html"><img src="route/cover.png" alt="关卡地图共用母版设计示意，尚未实装" width="390" height="844"></a><div class="design-copy"><p class="art-caption">共用母版 · 设计示意，尚未实装</p><h2>关卡地图</h2><p>固定背景、导航和节点槽位，只替换玩法岛屿与进度状态。</p><div class="design-links"><a href="route/index.html">完整图册</a><a href="route/states-sheet.png">状态图</a><a href="route/sizes-sheet.png">尺寸图</a><a href="route/gameplays-sheet.png">五类玩法</a></div></div></article>`;
 }).join('');
 const modes=[['packing','原有1–60关','船舱拼装、联动与锁定：正式60题已接生产界面与慢想规则。'],['bridge-workshop','陨石立交','双层空间拼搭：独立原型可玩，开局UI已确认。'],['star-letter-weaving','星讯编织','九选七、双接点配对：独立原型可玩，UI已确认。'],['star-chart-puzzle','拼合星图','图像拼图：已选定扩充方向，具体机制与接入待定。'],['starport-convoy','星港编队','铺轨与顺序归队：24关网页版本，正式主线接入待定。']];
 const systems=GUIDE_SYSTEMS.filter(s=>!['home','route','play'].includes(s.id));
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>星际拼客 · 大厅与关卡地图</title><link rel="stylesheet" href="shared/overview.css"></head><body>
<header class="site-header"><a class="brand" href="#top">✦ 星际拼客</a><nav><a href="#main">大厅与地图</a><a href="#gameplay">玩法</a><a href="#systems">系统</a></nav></header>
<main id="top"><section class="intro"><div class="intro-copy"><h1>一条旅程，<br>多种解谜。</h1><p>保留原有1–60关，扩充陨石立交、星讯编织、拼合星图和星港编队。</p><a class="leather-link" href="../../demo/">体验当前游戏</a></div><aside class="project-note"><h2>目录与运行状态</h2><p>这里是设计资料导航，不是新增游戏入口。四项扩充方向已经选定，不代表已并入正式主线，也不重新编号现有60关。</p><a href="README.md">目录说明与维护规则</a></aside></section>
<section class="section" id="main"><div class="section-heading"><h2>大厅与关卡地图</h2></div><p class="section-note">运行图册采集时间：${esc(manifest.capturedAt)}。大厅拼装变体已接入，见<a href="home/implementation/index.html">真实运行图册</a>；关卡地图新稿尚未实装；船舱已接入生产界面，另见<a href="../review/gameplay/packing/runtime/index.html">三尺寸运行图册</a>。五组共用系统运行图册为本次采集，来自隔离存档的微信构建浏览器适配层，不等同于微信实机。</p><div class="design-grid">${cards}</div><p><a href="route/concepts/README.md">扩充玩法在航线中的示意</a></p></section>
<section class="section" id="gameplay"><div class="section-heading"><h2>玩法资料</h2></div><div class="document-grid">${modes.map(([dir,title,note])=>`<a href="gameplay/${dir}/README.md"><h3>${title}</h3><p>${note}</p></a>`).join('')}</div></section>
<section class="section" id="systems"><div class="section-heading"><h2>系统资料</h2></div><div class="document-grid">${systems.map(s=>`<a href="${s.directory}/index.html"><h3>${s.title}</h3><p>当前运行图册与说明</p></a>`).join('')}</div></section>
</main><footer class="site-footer"><a href="product/README.md">产品约束</a><a href="shared/README.md">共用规范与采集</a><a href="research/README.md">研究与实验</a><a href="../art-direction/README.md">美术规范</a></footer></body></html>\n`;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=fileURLToPath(new URL('../../docs/game-design/',import.meta.url));
 const manifest=JSON.parse(await readFile(dir+'shared/screenshots.json','utf8'));
 await writeFile(dir+'index.html',renderGuide(manifest));
 console.log('Updated lobby/route documentation index; screenshot timestamps unchanged.');
}
