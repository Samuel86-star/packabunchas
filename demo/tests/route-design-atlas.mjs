// Documentation-only compositor: one map master, reusable imagegen islands, data-driven labels.
// Does not load game code or read/write player saves.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const root=fileURLToPath(new URL('../../',import.meta.url));
const out=path.join(root,'docs/game-design/route');
const src=path.join(root,'assets/art/reference/route-state-atlas');
const sha=b=>createHash('sha256').update(b).digest('hex');
const json=o=>JSON.stringify(o,null,2)+'\n';
const modes={packing:['船舱拼装','将伙伴拼入船舱'], 'bridge-workshop':['陨石立交','接通上下两条路'],'star-letter-weaving':['星讯编织','让相邻接缝配对'],'star-chart-puzzle':['拼合星图','拼回完整航图'],'starport-convoy':['星港编队','让伙伴依序归队']};
const modeAt=n=>({15:'bridge-workshop',16:'star-letter-weaving',17:'star-chart-puzzle',18:'starport-convoy'}[n]||'packing');
const node=(n,status,mode=modeAt(n))=>({n,status,mode});
// Slots always bottom-left -> center-right -> top-left; scrolling changes the visible node data only.
const scenes=[
 {key:'route-fresh',title:'初次出发',chapter:'薄荷星',progress:'已完成 0 / 12',nodes:[null,node(1,'current'),node(2,'locked')],first:true},
 {key:'route-progress',title:'旅途中',chapter:'薄荷星',progress:'已完成 5 / 12',nodes:[node(5,'done'),node(6,'current'),node(7,'locked')],first:true},
 {key:'route-hierarchy',title:'当前17关与未来关卡',chapter:'回声星',progress:'已完成 4 / 12',nodes:[node(17,'current'),node(18,'locked'),node(19,'locked')]},
 {key:'route-status',title:'已通关、当前与未解锁',chapter:'回声星',progress:'已完成 4 / 12',nodes:[node(16,'done'),node(17,'current'),node(18,'locked')]},
 {key:'route-spacing',title:'15与16关岛屿间距',chapter:'回声星',progress:'已完成 4 / 12',nodes:[node(15,'done'),node(16,'done'),node(17,'current')]},
 {key:'route-focus',title:'出发镜头关键帧',chapter:'薄荷星',progress:'已完成 5 / 12',nodes:[node(5,'done'),node(6,'departing'),node(7,'locked')],first:true,focus:true},
 {key:'route-locked',title:'章节未解锁',chapter:'转盘星',progress:'完成第30关后解锁',nodes:[node(31,'locked'),node(32,'locked'),node(33,'locked')]},
 {key:'route-ring',title:'星环章节终点',chapter:'星环星',progress:'已完成 2 / 6',nodes:[node(28,'locked'),node(29,'locked'),node(30,'locked')],end:'本章终点'},
 {key:'route-1',title:'薄荷星 · 本章完成',chapter:'薄荷星',progress:'本章完成 12 / 12',nodes:[node(10,'done'),node(11,'done'),node(12,'replay')],first:true},
 {key:'route-5',title:'双子星 · 本章完成',chapter:'双子星',progress:'本章完成 10 / 10',nodes:[node(48,'done'),node(49,'done'),node(50,'replay')]},
 {key:'route-6',title:'晨光星 · 本章完成',chapter:'晨光星',progress:'本章完成 10 / 10',nodes:[node(58,'done'),node(59,'done'),node(60,'replay')],last:true,end:'旅程已完成'},
];
const variants=Object.keys(modes).map((mode,i)=>({key:mode+'-selected',title:modes[mode][0],chapter:'回声星',progress:`已完成 ${i+1} / 12`,nodes:[node(13+i,'done'),node(14+i,'current',mode),node(15+i,'locked')]}));
const sourceManifest=JSON.parse(await fs.readFile(path.join(src,'manifest.json'),'utf8'));
for(const f of sourceManifest.frames)assert.equal(sha(await fs.readFile(path.join(src,f.file))),f.sha256);
const files={sky:'assets/art/journal-source/play/handmade/watercolor-sky.png',kit:'assets/art/reference/route-state-atlas/ui-kit.png',font:'assets/art/reference/route-state-atlas/route-journal.ttf'};
for(const mode of Object.keys(modes))files[mode]=`assets/art/reference/route-state-atlas/${mode}.png`;
const assets={};for(const [key,file]of Object.entries(files)){const b=await fs.readFile(path.join(root,file));assets[key]=`data:${key==='font'?'font/ttf':'image/png'};base64,${b.toString('base64')}`;}
const crops={banner:[45,115,1450,310],nav:[89,603,263,264],badge:[436,588,301,300],cta:[815,630,635,218]};
const sprite=name=>`<svg class="skin" viewBox="${crops[name].join(' ')}" preserveAspectRatio="xMidYMid meet"><image href="${assets.kit}" width="1536" height="1024"/></svg>`;
const lock='<svg width="10" height="12" viewBox="0 0 12 14"><path d="M3 6V4a3 3 0 016 0v2M2 6h8v7H2z" fill="#806037" stroke="#806037" stroke-width="1.5"/><path d="M6 9v2" stroke="#fff0cc"/></svg>';
const chevron=dir=>`<svg width="17" height="24" viewBox="0 0 17 24"><path d="${dir==='left'?'M13 3L4 12l9 9':'M4 3l9 9-9 9'}" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function geometry(w,h){const small=w===320;return small?{navY:28,banner:[30,64,260,55],slots:[{x:8,y:381,w:162,h:130,bx:85,by:472},{x:73,y:228,w:237,h:190,bx:213,by:373},{x:8,y:121,w:166,h:134,bx:90,by:224}]}:{navY:42,banner:[45,91,300,65],slots:[{x:8,y:610,w:215,h:173,bx:115,by:734},{x:83,y:335,w:300,h:242,bx:245,by:530},{x:8,y:169,w:221,h:178,bx:115,by:311}]};}
function render(scene,w,h){const g=geometry(w,h),small=w===320;
const parts=scene.nodes.map((n,i)=>{if(!n)return '';const q=g.slots[i],active=['current','departing','replay'].includes(n.status),main=i===1,bs=small?38:48;
 const labelTop=i===0&&active?q.by+4:q.by+bs/2+(active?(small?40:48):(n.status==='done'?23:9));
 const labelX=i===0&&active?(small?174:225):main?(small?143:175):q.x;
 return `<section class="node ${n.status} slot${i}" data-slot="${i}" data-mode="${n.mode}"><img class="island" style="left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px;${scene.focus&&main?'transform:scale(1.06)':''}" src="${assets[n.mode]}" alt="${modes[n.mode][0]}"><div class="badge" style="left:${q.bx-bs/2}px;top:${q.by-bs/2}px;width:${bs}px;height:${bs}px">${sprite('badge')}<span>${n.n}</span>${n.status==='locked'?lock:''}</div>${active?`<div class="action" style="left:${q.bx-(small?48:66)}px;top:${q.by+bs/2-8}px;width:${small?96:132}px;height:${small?37:46}px">${sprite('cta')}<span>${n.status==='replay'?'重玩':n.status==='departing'?'出发中':'出发'}</span></div>`:n.status==='done'?`<div class="stamp" style="left:${q.bx-48}px;top:${q.by+bs/2-4}px;width:96px">✓ 已通关</div>`:''}<div class="label" style="left:${labelX}px;top:${labelTop}px;width:${i===0&&active?(small?140:155):main?(small?166:200):q.w}px;font-size:${main?(small?19:23):(small?14:17)}px">${modes[n.mode][0]}</div>${main&&active&&!small?`<div class="description" style="left:${labelX}px;top:${labelTop+31}px;width:200px">${modes[n.mode][1]}</div>`:''}</section>`;
 }).join('');
const [x,y,bw,bh]=g.banner;
return `<!doctype html><html><meta charset="utf-8"><style>@font-face{font-family:Journal;src:url('${assets.font}')}*{box-sizing:border-box}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}body{font-family:Journal,serif;color:#634324;background:#efdab5 url('${assets.sky}') center/cover}.skin{position:absolute;inset:0;width:100%;height:100%;overflow:hidden}span{position:relative}.nav,.chapter,.badge,.action,.capsule{position:absolute;display:flex;align-items:center;justify-content:center}.nav{width:44px;height:44px;top:${g.navY-22}px;color:#86582c}.nav .skin{inset:6px;width:32px;height:32px}.nav svg:not(.skin){position:relative}.capsule{right:12px;top:${g.navY-16}px;width:87px;height:32px;border-radius:24px;border:1px solid #9ab4ab88;background:#0c2833a6;color:white;gap:9px}.dots{letter-spacing:3px;font:18px Arial;margin-top:-6px}.separator{width:1px;height:20px;background:#b3c2b0aa}.circle{border:2px solid #fff;border-radius:50%;width:17px;height:17px}.chapter{left:${x}px;top:${y}px;width:${bw}px;height:${bh}px}.chapter .copy{text-align:center;position:relative;display:flex;flex-direction:column;gap:1px}.chapter h1{font-size:${small?27:32}px;font-weight:400;line-height:1.05;margin:0}.chapter p{font-size:${small?13:15}px;margin:0;line-height:1.25}.chapter .arrow{position:absolute;top:50%;transform:translateY(-50%);display:flex}.island{position:absolute;object-fit:contain;transform-origin:center}.locked .island{filter:saturate(.78)}.badge{flex-direction:column}.badge>span{font-size:${small?25:31}px;line-height:1}.badge>svg:not(.skin){position:relative;margin-top:0}.locked .badge>span{font-size:${small?22:28}px}.action{font-size:${small?22:28}px;color:#fff3d6;line-height:1}.departing .action{opacity:.78}.stamp{position:absolute;text-align:center;background:#f5dfb8e8;border:1px solid #b99561;border-radius:4px;color:#687b4e;font-size:${small?12:14}px;line-height:19px}.label,.description{position:absolute;text-align:center;white-space:nowrap;line-height:1.25;text-shadow:0 1px 1px #fff4d8}.description{font-size:14px}.scroll{position:absolute;bottom:12px;width:${w}px;text-align:center;font-size:${small?12:14}px}.end{position:absolute;right:20px;top:${small?142:192}px;width:${small?105:120}px;text-align:center;font-size:${small?13:15}px;color:#634324;height:34px;display:flex;align-items:center;justify-content:center}svg.route{position:absolute;inset:0;width:${w}px;height:${h}px}</style><body><svg class="route" viewBox="0 0 ${w} ${h}"><path d="${scene.nodes[0]?`M${g.slots[0].bx} ${g.slots[0].by-22} C${w*.12} ${h*.68},${w*.80} ${h*.65},${g.slots[1].bx} ${g.slots[1].by-50}`:`M${g.slots[1].bx} ${g.slots[1].by-50}`} S${w*.14} ${h*.43},${g.slots[2].bx} ${g.slots[2].by-35}" stroke="#987342" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 8" fill="none"/></svg>${parts}<div class="nav" data-fixed="return" style="left:14px">${sprite('nav')}${chevron('left')}</div><div class="nav" data-fixed="settings" style="left:62px">${sprite('nav')}<svg width="20" height="21" viewBox="0 0 20 21"><path d="M2 3h16M2 10.5h16M2 18h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></div><div class="capsule" data-fixed="capsule"><i class="dots">•••</i><i class="separator"></i><i class="circle"></i></div><header class="chapter" data-fixed="chapter">${sprite('banner')}<div class="arrow" style="left:18px;opacity:${scene.first?.3:1}">${chevron('left')}</div><div class="copy"><h1>${scene.chapter}</h1><p>${scene.progress}</p></div><div class="arrow" style="right:18px;opacity:${scene.last?.3:1}">${chevron('right')}</div></header>${scene.end?`<div class="end">${sprite('banner')}<span>${scene.end}</span></div>`:''}<div class="scroll" data-fixed="scroll">上下滑动，继续探索</div></body></html>`;
}
const stage=await fs.mkdtemp(path.join(os.tmpdir(),'route-atlas-'));
let browser;
try{
 await fs.mkdir(path.join(stage,'screenshots'));
 browser=await chromium.launch();
 const records=[];const fixedByWidth={};const geometryChecks=[];
 const onlyPreview=process.argv.includes('--preview');
 const work=onlyPreview?[scenes[3],variants[0],variants[4]]:[...scenes,...variants];
 for(const scene of work)for(const [width,height]of [[390,844],[320,568]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:2});
  await page.setContent(render(scene,width,height));
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
  const fixed=await page.locator('[data-fixed]').evaluateAll(els=>Object.fromEntries(els.map(e=>{const r=e.getBoundingClientRect();return[e.dataset.fixed,[r.x,r.y,r.width,r.height]];})));
  if(fixedByWidth[width])assert.deepEqual(fixed,fixedByWidth[width]);else fixedByWidth[width]=fixed;
  assert.equal(fixed.return[1]+22,fixed.capsule[1]+16);assert.equal(fixed.settings[1]+22,fixed.capsule[1]+16);
  const filename=`${width}-${scene.key}.png`,target=path.join(stage,'screenshots',filename);
  await page.screenshot({path:target});
  records.push({file:filename,scene:scene.key,title:scene.title,width,height,kind:'composed-design',sha256:sha(await fs.readFile(target)),nodes:scene.nodes,chapter:scene.chapter,progress:scene.progress});
  const slots=await page.locator('.island').evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {slot:e.parentElement.dataset.slot,rect:[r.x,r.y,r.width,r.height]};}));
  geometryChecks.push({scene:scene.key,width,fixed,slots});await page.close();
 }
 if(onlyPreview){await fs.mkdir('/tmp/route-atlas-preview',{recursive:true});await fs.cp(path.join(stage,'screenshots'),'/tmp/route-atlas-preview',{recursive:true});console.log('Preview: /tmp/route-atlas-preview');}
 else{
 const data=async file=>'data:image/png;base64,'+(await fs.readFile(path.join(stage,'screenshots',file))).toString('base64');
 const allIds=scenes.map(s=>s.key);
 const sheetPage=await browser.newPage({viewport:{width:1060,height:900}});
 for(const kind of ['states','sizes','gameplays']){
  const entries=(kind==='gameplays'?variants:scenes).flatMap(s=>(kind==='sizes'?[390,320]:[390]).map(w=>records.find(r=>r.file===`${w}-${s.key}.png`)));
  let cards='';for(const r of entries){const scale=kind==='sizes'?.66:300/390;cards+=`<figure><figcaption>${r.title}<small>${r.width} × ${r.height}</small></figcaption><img src="${await data(r.file)}" width="${r.width*scale}" height="${r.height*scale}"></figure>`;}
  await sheetPage.setContent(`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#eee3cd;color:#493c2b;font:15px/1.5 sans-serif}main{width:1060px;padding:30px}h1{margin:0 0 10px;font-size:26px}p{font-size:13px;margin-bottom:22px}.grid{display:grid;grid-template-columns:${kind==='sizes'?'repeat(2,257.4px 211.2px)':'repeat(3,300px)'};gap:24px;justify-content:center}figure{margin:0}figcaption{height:55px}small{display:block;font-size:12px}img{display:block}footer{margin-top:24px;font-size:12px}</style><main><h1>关卡地图 · ${kind==='states'?'11种状态':kind==='sizes'?'标准屏／小屏对照':'五类玩法 · 同一母版'}</h1><p>同一界面，仅替换玩法岛屿和进度状态。imagegen图层＋固定排版；设计示意，未实装。</p><div class="grid">${cards}</div><footer>返回→设置 · 无伙伴／相册／底部返回 · 实装文字、触区与微信安全区仍需验证</footer></main>`);
  await sheetPage.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  await sheetPage.locator('main').screenshot({path:path.join(stage,kind+'-sheet.png')});
 }
 const cover=records.find(r=>r.file==='390-route-status.png');await fs.copyFile(path.join(stage,'screenshots',cover.file),path.join(stage,'cover.png'));
 await fs.writeFile(path.join(stage,'cover.json'),json({kind:'composed-design',source:'screenshots/'+cover.file,sha256:cover.sha256,viewport:[390,844],deviceRun:false}));
 const assetHashes={};for(const [key,file]of Object.entries(files))assetHashes[file]=sha(await fs.readFile(path.join(root,file)));
 await fs.writeFile(path.join(stage,'manifest.json'),json({kind:'composed-design',deviceRun:false,sourceManifest:'../../../assets/art/reference/route-state-atlas/manifest.json',master:'one shared renderer; fixed geometry at each viewport; only node data/art changes',assetHashes,images:records,geometryChecks,limits:['11种旧状态及5种玩法选中状态，每种两尺寸，共32张；不是32套界面。','第14–18关玩法映射仅为设计示例，不修改正式关卡。','出发镜头为静态关键帧；未验证动效、触控、微信实机。']}));
 const cards=w=>records.filter(r=>r.width===w).map(r=>`<figure><a href="screenshots/${r.file}"><img src="screenshots/${r.file}" width="${r.width}" height="${r.height}" loading="lazy"></a><figcaption>${r.title} · ${r.width}×${r.height}</figcaption></figure>`).join('');
 await fs.writeFile(path.join(stage,'index.html'),`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>关卡地图 · 共用母版图册</title><style>body{margin:24px;background:#eee3cd;color:#493c2b;font-family:system-ui}a{color:#80532e}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px}figure{margin:0}img{max-width:100%;height:auto}figcaption{padding:10px 0}</style><h1>同一个地图，五类玩法岛屿</h1><p>左上返回→设置；底部空间归岛屿。固定背景、导航、章节栏与节点槽位，仅替换岛屿内容和状态。</p><p>设计示意，尚未实装；screenshots仅沿用文件路径，不是当前游戏截图。</p><p><a href="README.md">说明</a> · <a href="cover.png">封面</a> · <a href="states-sheet.png">11状态</a> · <a href="sizes-sheet.png">尺寸对照</a> · <a href="gameplays-sheet.png">五类玩法</a> · <a href="manifest.json">来源与校验</a></p><h2>390×844</h2><div class="grid">${cards(390)}</div><h2>320×568</h2><div class="grid">${cards(320)}</div></html>`);
 await fs.mkdir(out,{recursive:true});await fs.cp(stage,out,{recursive:true});console.log(JSON.stringify({output:out,images:records.length,fixedGeometryVerified:true}));
 }
}finally{await browser?.close();await fs.rm(stage,{recursive:true,force:true});}
