// Root gallery shows the lobby and route; other systems have their own directories.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {GUIDE_SYSTEMS} from './current-guide-systems.mjs';
export function renderGuide(manifest){
 if(!manifest.images?.length)throw Error('A valid current screenshot manifest is required');
 const cards=GUIDE_SYSTEMS.filter(s=>['home','route'].includes(s.id)).map(s=>{
  if(s.id==='home')return `<article class="design-card"><a class="design-art" href="home/README.md"><img src="../review/home/godot/home-open-stations.webp" alt="Godot 暖光船坞四个开放入口实跑" width="722" height="844"></a><div class="design-copy"><p class="art-caption">Godot · 暖光船坞</p><h2>大厅</h2><p>本期开放四个入口：船舱拼装、星讯编织、拼合星图、星港编队；陨石立交实现与数据保留，但大厅入口暂隐藏。</p><div class="design-links"><a href="../review/README.md#界面实采与签收">定稿与运行验收</a><a href="home/README.md#布局与验证">大厅低保真</a><a href="home/README.md">大厅产品资料</a></div></div></article>`;
  return `<article class="design-card"><a class="design-art" href="route/README.md"><img src="../review/route/godot/packing-390.png" alt="Godot 船舱拼装选关首访实跑" width="390" height="844"></a><div class="design-copy"><p class="art-caption">Godot · 四个开放入口的独立选关</p><h2>关卡地图</h2><p>四个开放入口有独立场景、关牌和路径；底层五套玩法数据仍保留，设置返回到原滚动位置。</p><div class="design-links"><a href="route/README.md">地图目录</a><a href="route/README.md#百关选关页低保真">四个开放入口布局与低保真</a><a href="route/README.md#布局与操作">选关与返回流程</a></div></div></article>`;
 }).join('');
 const modes=[['packing','船舱拼装','P01–P30 按章推进，包含联动与锁定。'],['bridge-workshop','陨石立交','B01–B30 保留存档与试跑，大厅入口暂隐藏。'],['star-letter-weaving','星讯编织','S01–S30 各自保存译读与返航进度。'],['star-chart-puzzle','拼合星图','J01–J30 使用 30 幅独立净图，共 368 片。'],['starport-convoy','星港编队','C01–C60 可铺轨并逐拍试运行。']];
 const systems=GUIDE_SYSTEMS.filter(s=>!['home','route','play'].includes(s.id));
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>星际拼客 · 大厅与关卡地图</title><link rel="stylesheet" href="shared/overview.css"></head><body>
<header class="site-header"><a class="brand" href="#top">✦ 星际拼客</a><nav><a href="#main">大厅与地图</a><a href="#gameplay">玩法</a><a href="#systems">系统</a></nav></header>
<main id="top"><section class="intro"><div class="intro-copy"><h1>一条旅程，<br>多种解谜。</h1><p>本期大厅开放四个入口，底层保留五套玩法数据，从星际船坞进入。</p><a class="leather-link" href="../../godot/README.md">运行 Godot 客户端</a></div><aside class="project-note"><h2>目录与运行状态</h2><p>大厅开放四站共 150 关，另保留陨石立交 30 关。各端实测范围和待验项见验收记录。</p><a href="README.md">目录说明与维护规则</a></aside></section>
<section class="section" id="main"><div class="section-heading"><h2>大厅与关卡地图</h2></div><p class="section-note">已确认 Godot 的<a href="loading/README.md">加载</a>、大厅、<a href="settings/README.md">设置</a>及四个开放入口选关；陨石立交入口暂隐藏但底层实现与数据保留。既有微信运行图册作为历史证据归档。</p><div class="design-grid">${cards}</div></section>
<section class="section" id="gameplay"><div class="section-heading"><h2>玩法资料</h2></div><div class="document-grid">${modes.map(([dir,title,note])=>`<a href="gameplay/${dir}/README.md"><h3>${title}</h3><p>${note}</p></a>`).join('')}</div></section>
<section class="section" id="systems"><div class="section-heading"><h2>系统资料</h2></div><div class="document-grid">${systems.map(s=>`<a href="${s.id==='settings'?'../review/README.md#界面实采与签收':s.directory+'/index.html'}"><h3>${s.title}</h3><p>${s.id==='settings'?'共用菜单已接入 · 当前构建实采 · 实体手机待验':'设计说明与历史证据'}</p></a>`).join('')}</div><p><a href="settings/README.md">共用设置 · 认可设计与现有运行边界</a></p></section>
</main><footer class="site-footer"><a href="product/brainstorm/product-manifesto.md">产品约束</a><a href="shared/README.md">共用规范与采集</a><a href="product/brainstorm/README.md#研究与实验">研究与实验</a><a href="../art-direction/README.md">美术规范</a></footer></body></html>\n`;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=fileURLToPath(new URL('../../docs/game-design/',import.meta.url));
 const manifest=JSON.parse(await readFile(dir+'shared/screenshots.json','utf8'));
 await writeFile(dir+'index.html',renderGuide(manifest));
 console.log('Updated lobby/route documentation index; screenshot timestamps unchanged.');
}
