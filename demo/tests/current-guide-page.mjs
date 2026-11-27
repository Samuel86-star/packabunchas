// Root gallery shows the lobby and route; other systems have their own directories.
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {GUIDE_SYSTEMS} from './current-guide-systems.mjs';
export function renderGuide(manifest){
 if(!manifest.images?.length)throw Error('A valid current screenshot manifest is required');
 const cards=GUIDE_SYSTEMS.filter(s=>['home','route'].includes(s.id)).map(s=>{
  if(s.id==='home')return `<article class="design-card"><a class="design-art" href="home/README.md"><img src="../review/home/godot/home-390.png" alt="Godot 暖光船坞首页实跑" width="390" height="844"></a><div class="design-copy"><p class="art-caption">Godot · 暖光船坞</p><h2>大厅</h2><p>五处地点分别打开对应的选关页。新到港时显示船舱拼装推荐，也可直接选择其他站点。</p><div class="design-links"><a href="../review/home/godot/README.md">定稿与运行验收</a><a href="home/lobby-flow.md">大厅低保真</a><a href="home/README.md">大厅产品资料</a></div></div></article>`;
  return `<article class="design-card"><a class="design-art" href="route/README.md"><img src="../review/route/godot/packing-390.png" alt="Godot 船舱拼装选关首访实跑" width="390" height="844"></a><div class="design-copy"><p class="art-caption">Godot · 五站独立选关</p><h2>关卡地图</h2><p>每站有独立场景、关牌和路径，设置返回到原滚动位置。</p><div class="design-links"><a href="route/README.md">地图目录</a><a href="route/map-layout.md">五站布局与低保真</a><a href="route/route-flow.md">选关与返回流程</a></div></div></article>`;
 }).join('');
 const modes=[['packing','原有1–60关','船舱拼装、联动与锁定：正式60题已接生产界面与慢想规则。'],['bridge-workshop','陨石立交','双层空间拼搭：B01–B04 已接船坞，地图与局内共用设置。'],['star-letter-weaving','星讯编织','九选七、双接点配对：独立原型可玩，UI已确认。'],['star-chart-puzzle','拼合星图','传统凹凸散片：J01 已接船坞与共用设置，22题生产包仍待制作。'],['starport-convoy','星港编队','铺轨与顺序归队：船坞已有 C01、C02 与共用设置；24关网页版本独立维护。']];
 const systems=GUIDE_SYSTEMS.filter(s=>!['home','route','play'].includes(s.id));
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>星际拼客 · 大厅与关卡地图</title><link rel="stylesheet" href="shared/overview.css"></head><body>
<header class="site-header"><a class="brand" href="#top">✦ 星际拼客</a><nav><a href="#main">大厅与地图</a><a href="#gameplay">玩法</a><a href="#systems">系统</a></nav></header>
<main id="top"><section class="intro"><div class="intro-copy"><h1>一条旅程，<br>多种解谜。</h1><p>保留原有1–60关，扩充陨石立交、星讯编织、拼合星图和星港编队。</p><a class="leather-link" href="../../demo/">体验当前游戏</a></div><aside class="project-note"><h2>目录与运行状态</h2><p>这里是设计资料导航，不是新增游戏入口。四项扩充方向已经选定，不代表已并入正式主线，也不重新编号现有60关。</p><a href="README.md">目录说明与维护规则</a></aside></section>
<section class="section" id="main"><div class="section-heading"><h2>大厅与关卡地图</h2></div><p class="section-note">已确认 Godot 的<a href="loading/README.md">加载</a>、大厅、<a href="settings/README.md">设置</a>及五站选关。P01 已可游玩，其他原生盘面逐站迁移。既有微信运行图册保留各自的采集记录</p><div class="design-grid">${cards}</div></section>
<section class="section" id="gameplay"><div class="section-heading"><h2>玩法资料</h2></div><div class="document-grid">${modes.map(([dir,title,note])=>`<a href="gameplay/${dir}/README.md"><h3>${title}</h3><p>${note}</p></a>`).join('')}</div></section>
<section class="section" id="systems"><div class="section-heading"><h2>系统资料</h2></div><div class="document-grid">${systems.map(s=>`<a href="${s.id==='settings'?'../review/settings/README.md':s.directory+'/index.html'}"><h3>${s.title}</h3><p>${s.id==='settings'?'共用菜单已接入 · 当前构建实采 · 实体手机待验':'当前运行图册与说明'}</p></a>`).join('')}</div><p><a href="settings/README.md">共用设置 · 认可设计与现有运行边界</a></p></section>
</main><footer class="site-footer"><a href="product/README.md">产品约束</a><a href="shared/README.md">共用规范与采集</a><a href="research/README.md">研究与实验</a><a href="../art-direction/README.md">美术规范</a></footer></body></html>\n`;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=fileURLToPath(new URL('../../docs/game-design/',import.meta.url));
 const manifest=JSON.parse(await readFile(dir+'shared/screenshots.json','utf8'));
 await writeFile(dir+'index.html',renderGuide(manifest));
 console.log('Updated lobby/route documentation index; screenshot timestamps unchanged.');
}
