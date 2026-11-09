// Packing art documents. No gameplay wiring, player saves or runtime screenshots.
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {runtimeCaptureDirectory} from './runtime-capture-output.mjs';
import {reviewScenes} from './packing-review-scenes.mjs';
import {artCSS,localScene,phone,tray,toolRow,helpBox,modal,partnerArt,esc} from './packing-art-components.mjs';
const repo=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const templates='demo/tools/packing-art-review/';
const art='../../../docs/game-design/gameplay/packing/ui-art/';
const readTemplate=name=>fs.readFile(path.join(repo,templates,name),'utf8');
const pages=new Map();
const motionOnly=process.argv.includes('--motion-only');
const data=await reviewScenes(),R=Object.fromEntries(data.records.map(r=>[r.key,r]));
// The existing fixed-region pocket template consumes exactly the same shapes as the action scenes.
const actual={};for(const key of ['empty-page','return-before','return-page','undo-return','heavy-pocket','heavy-selected']){const r=R[key==='heavy-selected'?'heavy-pocket':key];actual[key]={};for(const p of r.waiting)actual[key][p.id]=partnerArt(p,p.cells,{selected:key==='heavy-selected'&&p.id==='D'}).replace('class="partner-art"',`class="partner-art" style="width:${(Math.max(...p.cells.map(c=>c[0]))+1)*64+10.667}px;height:${(Math.max(...p.cells.map(c=>c[1]))+1)*64+10.667}px"`);}
let component=await readTemplate('component-states.html');component=component.replace(/\/\* ACTUAL-POCKET-START \*\/[\s\S]*?\/\* ACTUAL-POCKET-END \*\//,`/* ACTUAL-POCKET-START */const actualPocketArt=${JSON.stringify(actual)};/* ACTUAL-POCKET-END */`);if(!motionOnly)pages.set('component-states.html',component);
const sheetCSS=`${artCSS}body{margin:0;background:#f4e5c8;color:#503923;font:18px/1.5 journal,serif}main{width:1240px;margin:auto;padding:34px 44px}h1{font-size:32px;letter-spacing:1px;margin:0 0 12px}h2{font-size:25px;margin:26px 0 12px}p{margin:8px 0 18px}a{color:#83542e}.lead{font-size:17px;color:#765435}.state-grid{display:grid;grid-template-columns:1fr 1fr;gap:28px 26px}.state-cell{padding:16px 14px 18px;border:1px solid #bc9968;border-radius:18px;background:linear-gradient(#f7e7cbdd,#f7e7cbdd),url('../../../../../assets/art/journal-native/crumpled-paper.jpg') center/cover;box-shadow:0 2px 4px #59402722;break-inside:avoid}.state-cell h3{font-size:22px;margin:0 0 4px}.state-cell .caption{font-size:15px;line-height:1.5;color:#7d5c3c;margin:0 0 15px}.section-note{margin:22px 0;padding:12px 16px;border-left:3px solid #ae7e46;background:#ead6b3;font-size:17px}.material-sheet{width:100%;height:auto;display:block}.phone-pair{display:flex;gap:50px;justify-content:center;align-items:flex-end;margin:22px 0 38px}.phone-pair figure{margin:0}.phone-pair figcaption{text-align:center;font-size:16px;margin-top:10px}.local-scene .help-box{margin:10px 0}.local-scene .help-box p{margin:0}.reference-pair{display:flex;justify-content:center;align-items:flex-end;gap:50px}.reference-pair img{height:auto}.modal-strip{display:flex;gap:12px;padding:12px;font-size:15px}.modal-strip span{padding:8px;background:#e8d2ac;border-radius:8px}table{border-collapse:collapse;width:100%;font-size:16px}td,th{border-bottom:1px solid #bea579;padding:9px;text-align:left}.revisit-menu{height:340px;position:relative}.system-local .modal-card{max-width:310px}.system-local .scene-message{margin:6px 0}.system-local .tools{margin:6px 0 0}`;
const page=(title,body,extra='')=>`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${sheetCSS}${extra}</style><main>${body}</main></html>`;
function cell(title,key,opt={},caption=''){return `<article class="state-cell" data-key="${key}"><h3>${title}</h3><p class="caption">${R[key].localId} · 全局${R[key].globalNo}　${caption}</p>${localScene(R[key],opt)}</article>`;}
function grid(items){return `<div class="state-grid">${items.join('')}</div>`;}
const notes={partner:'“固”不能单拖，“重”不能普通旋转；两者仍随所属舱移动。符号落在本体已占用格内，不挂出边界。附近旋转与底栏指向同一位伙伴。',motion:'实体为当前局面；虚线半透明形状只表示结果。按住→松手提交与按住→移出取消为两条分支，取消不新增撤销步骤。',guidance:'玩家逐层请求，不自动摆放。所有指向来自已校核状态；收起仅移除纸卡，改变局面才撤销旧目标。',system:'以下是同一个P51已转右舱的当前局面，非开局。打开菜单先取消未提交拖动；取消重开保留原摆放、朝向、页槽和计数。'};
const sections={};
sections.partner=`<h1>伙伴权限 · 操作现场</h1><p class="lead">${notes.partner}</p><h2>特殊身份与拒绝原因</h2>`+grid([
 cell('01　重型在口袋 · 选中D','heavy-pocket',{selected:'D',tray:true,tools:true,message:'请借船舱转向'},'C／D／E原槽不变；旋转禁用，仍可拖动、回袋。'),
 cell('02　尝试拖动固定A · 原位不变','fixed-reject',{targetPartner:'A',message:'这位伙伴不能单独拖动，\n会随船舱移动'},'只指向A，不把整个船舱置灰。'),
 cell('03　密集双舱 · 身份留在身体内','heavy-dual',{tray:true,page:2},'A／B为固定，D／F为重型；口袋第2页显示F。左舱闭锁不妨碍进出。'),
 cell('04　未选中、没有操作历史','four-pocket',{tools:true},'撤销／伙伴旋转禁用。选择不新增撤销步骤。')
])+`<h2>普通伙伴旋转冲突 · P05同一操作链</h2>`+grid([
 cell('05　选中A · 拟转向撞到B','rotation-blocked',{selected:'A',nearby:true,rotationBlocked:true,tools:true,showGhost:true,message:'转向后的格子被占用，先让位'},'冲突格(2,0)。附近与底栏旋转同为受阻。'),
 cell('06　拒绝 · A与B都留在原位','rotation-blocked',{selected:'A',nearby:true,rotationBlocked:true,tools:true,message:'位置未变，可先把黄色伙伴移回口袋'},'拒绝前后位置／朝向／历史完全相同。'),
 cell('07　B回袋 · 两个入口恢复','rotation-unblocked',{selected:'A',nearby:true,tools:true,showGhost:true,message:'空位已让出，现在可以旋转'},'淡轮廓为A的合法转向结果，不是已提交实体。'),
 cell('08　旋转成功 · A到达结果位','rotation-after',{selected:'A',nearby:true,tools:true,message:'转向完成'},'A顺时针90°；全程未满载。')
]);
sections.motion=`<h1>转舱 · 原位、预览与分支</h1><p class="lead">${notes.motion}</p><h2>A　联动P36 · 按住后分两条路径</h2>`+grid([
 cell('01　未按下 · 仅联动转舱','linked-before',{},'两个静止转向图标均为顺时针。'),
 cell('02　按住左舱 · 左顺、右逆预览','linked-preview',{preview:true,message:'按住看结果 · 松手提交'},'当前实体保留；金色虚线为结果位置。'),
 cell('分支A　同触区松手 → 提交','linked-after',{message:'转舱完成'},'结果变为实体，写入一次历史。'),
 cell('分支B　移出／取消 → 原位','linked-cancel',{message:'已取消，船舱保持原位'},'由状态02分支；无位移、无方向变化、不写历史。')
])+`<p class="section-note">P36仅支持齿轮联动：四帧均保留舱名与转向入口，不显示锁图标或锁定触区。P37才引入固定侧；锁控件按题目clutch权限显示，与是否联动分开判断。</p><h2>B　P37 · 固定一侧、直接换侧、解除</h2>`+grid([
 cell('05　锁左 · 左边不转','held-before',{targetLock:0},'闭锁属于舱铭牌，不属于伙伴。'),
 cell('06　右舱转后 · 左伙伴不动','held-after',{},'右舱顺时针；左侧旋转禁用。'),
 cell('07　点右侧开锁 → 直接固定右舱','switch-hold',{targetLock:1,message:'已固定右舱，左舱可转'},'不需要先解除左锁；始终最多固定一侧。'),
 cell('08　再点右侧闭锁 → 两侧联动','release-hold',{message:'已解除固定，恢复联动'},'两侧恢复开锁，地板颜色不变。')
])+`<h2>C　P31 · 跨界受阻到恢复</h2>`+grid([
 cell('09　C跨过铜框 · 该转区受阻','blocked',{blocked:true,selected:'C',message:'伙伴跨过舱框，先移开'},'铜框左边界的具体跨越段标出，不使用闭锁替代。'),
 cell('10　请求转舱被拒绝 · 原位不动','blocked',{blocked:true,selected:'C',message:'伙伴跨过舱框，先移开'},'当前伙伴、舱转角与历史均保持。'),
 cell('11　C回袋 · 标记撤去，恢复可转','unblocked',{tray:true,message:'可以转动船舱了'},'回原槽，不增加永久障碍；无残留冲突轮廓。'),
 cell('12　再次按住 · 合法结果预览','unblocked-preview',{preview:true,message:'按住看结果 · 松手提交'},'规则已允许该转动，结果轮廓来自真实推演。')
]);
function helpScene(key,text,opt={}){return localScene(R[key],opt)+helpBox(text,{next:opt.next??'下一层'});}
function hintCell(title,key,text,opt={},caption=''){return `<article class="state-cell" data-key="${key}"><h3>${title}</h3><p class="caption">${R[key].localId} · 全局${R[key].globalNo}　${caption}</p>${helpScene(key,text,opt)}</article>`;}
sections.guidance=`<h1>提示 · 指向当前真实局面</h1><p class="lead">${notes.guidance}</p><h2>A　P05 · 玩家主动逐层展开</h2>`+grid([
 hintCell('01　观察','hint-placement','先看看紫色伙伴，<br>它需要怎样的空位？',{selected:'C',tray:true},'仅高亮待命C，未显示落点。'),
 hintCell('02　关系','hint-placement','紫色伙伴占相邻两格；<br>船舱中排留着横向空位。',{selected:'C',tray:true},'解释一个关系，不展示全部答案。'),
 hintCell('03　一个合法动作','hint-placement','把紫色伙伴放入<br>船舱中排的虚线空位。',{selected:'C',tray:true,showGhost:true,next:'收起'},'C已转为横向；目标(1,1,r0)，由当前规则求得。'),
 cell('04　收起纸卡 · 有效目标保留','hint-placement',{selected:'C',tray:true,showGhost:true,message:'提示已收起 · 仍可自行摆放'},'伙伴与落点对应仍可见，没有自动执行。')
])+`<h2>B　P37 · 锁扣现场与旧指向清除</h2>`+grid([
 hintCell('05　锁住左舱','hint-lock','点左舱铭牌上的开锁，<br>先固定左边，再调整右边。',{targetLock:0,next:'收起'},'箭头和虚线环落在左锁控件，不是铆钉。'),
 cell('06　执行后 · 撤销旧开锁指向','held-before',{message:'左舱已固定 · 如需下一步，请再点提示'},'局面已变，旧箭头和旧落点均清除。'),
 hintCell('07　重新请求 · 改为固定右舱','held-after','点右侧开锁，<br>直接改为固定右舱。',{targetLock:1,next:'收起'},'hold(1)合法，动作不会移动伙伴。'),
 hintCell('08　重新请求 · 解除右舱固定','switch-hold','再点右侧闭锁，<br>两边恢复联动。',{targetLock:1,next:'收起'},'hold(1)解除，沿用同一控件。')
])+`<h2>C　P39说明 · 收起与回看</h2>`+grid([
 cell('09　收起 · 操作范围仍可见','asymmetric',{message:'说明已收起，可在菜单中回看'},'原位、伙伴、口袋和工具位置均不改变。'),
 `<article class="state-cell"><h3>10　菜单中主动回看</h3><p class="caption">选择「玩法说明」，关闭菜单，回到同一局面。</p><div class="revisit-menu">${modal('menu')}</div></article>`,
 hintCell('11　重新展开原说明','asymmetric','铜框外仍可放置，<br>但不随船舱转动。',{next:'收起'},'与尺寸页两列为同一说明；不新增教学弹窗。')
])+`<p class="section-note">两种尺寸均主动展开同一句说明，见尺寸页。回看复用同一容器；关闭设置子页返回菜单，关闭菜单回到当前局面。</p>`;
function sysCell(title,kind,opt={},caption=''){const r=R[opt.initial?'heavy-dual':'system-current'];return `<article class="state-cell"><h3>${title}</h3><p class="caption">P51 · 全局126　${caption}</p><div class="system-local">${localScene(opt.error?R['system-invalid-drop']:r,{showGhost:opt.error,message:opt.save??'当前摆放继续保留',tray:true,tools:true})}${modal(kind)}</div></article>`;}
sections.system=`<h1>系统覆盖 · 当前局面与恢复</h1><p class="lead">${notes.system}</p>`+grid([
 sysCell('01　菜单覆盖当前局面','menu',{},'背景采用已提交的转后状态，底部不新增返回。'),
 sysCell('02　设置子页 → 返回父菜单','settings',{},'音乐、音效、轻动效；关闭子页仍回菜单。'),
 sysCell('03　重开确认','confirm',{},'点击取消走状态04；确认才恢复初态。'),
 sysCell('04　取消 → 回到原局面',null,{},'D仍为转后位置和朝向；口袋仍为G／E／F原槽。'),
 sysCell('确认分支　确认后才恢复开局',null,{initial:true},'与03分支相连；D恢复初始位置，历史清空。')
])+`<h2>保存状态 · 与短错误并存</h2>`+grid([
 sysCell('05　保存失败',null,{save:'暂未保存，可继续操作'},'持续纸条在口袋上方，不压住分页和工具。'),
 sysCell('06　保存失败 ＋ 一次误放',null,{save:'暂未保存，可继续操作',error:true},'G尝试占A位置，叉与轮廓只指向这次落点。'),
 sysCell('07　短错误消退',null,{save:'暂未保存，可继续操作'},'错误标记撤去，未保存警告继续显示。'),
 sysCell('08　正在重试',null,{save:'正在重试保存'},'三种保存状态互斥；重试不表示成功。'),
 sysCell('09　保存成功',null,{save:'已保存'},'只有实际成功才进入本态。'),
 sysCell('10　成功提示消退',null,{},'回正常说明区；摆放与工具区不跳动。')
])+`<p class="section-note">确认重新开始才回到P51初态（尺寸页P51），取消则回到状态04。以下整页组合与尺寸页共用同一模板，只覆盖菜单这一个代表组合。</p><div class="phone-pair">${[[390,844],[320,568]].map(([w,h])=>`<figure>${phone(R['system-current'],w,h,{modal:'menu'})}<figcaption>${w}×${h} · 菜单覆盖／当前非初态</figcaption></figure>`).join('')}</div>`;
sections.pocket=`<h2>分页恢复 · 两个独立情境</h2><p>情境A从开局只放A／B／C；情境B从开局只放A／B／D。两条序列没有互相连接，所有前缀均未达到4/4。</p>`+grid([
 cell('情境A　当前页空 · D还在第2页','empty-page',{tray:true,notice:'第2页还有1位'},'3/4；第1页三个已登船原槽。'),
 cell('情境B①　跨页回袋前','return-before',{tray:true,notice:'珊瑚伙伴在船内'},'3/4；C仍在第1页第3槽。'),
 cell('情境B②　D回袋后','return-page',{tray:true,notice:'珊瑚伙伴已回第2页'},'2/4；待命C／D，保持第1页。'),
 cell('情境B③　撤销这次回袋','undo-return',{tray:true,notice:'珊瑚伙伴已恢复船内位置'},'3/4；D恢复同坐标／朝向，C原槽不动。')
]);
const mapped=[['partner','partner-actions'],['motion','cabin-motion'],['guidance','guidance'],['system','system-overlays']];
// Local native templates are the source of updated sheets. No per-level full-screen image folder.
for(const[k,name]of mapped.filter(([k])=>!motionOnly||k==='motion'))pages.set(name+'.html',page(name,sections[k]));
let interaction='<h1 id="operation-states">船舱拼装 · 局部操作图册</h1><p>设计示意，未实装。共用材质与真实格位；不把结构图替代最终美术，不保存逐关整屏副本。</p>';
for(const[k,name]of mapped){interaction+=`<section id="${k}"><h2>${name}</h2><a href="${name}.html">打开可检查的局部模板</a><img class="material-sheet" src="${art}details/${name}.png" alt="${name}"></section>`;}
interaction+=sections.pocket+`<h2>已关闭内容 · 保留原图</h2><img class="material-sheet" src="${art}details/placement-flow.png" alt="拖放"><img class="material-sheet" src="${art}details/completion-flow.png" alt="完成收尾">`;
const cases=['four-pocket','asymmetric','heavy-dual'];let sizes=`<h1>船舱拼装 · 同状态尺寸对照</h1><p>原认可开局图保留。以下复杂组合采用同一真实状态、素材与模板，两种尺寸独立排版；均为设计稿，未实装。</p><h2>原开局 · 固定母版</h2><div class="reference-pair"><img width="390" src="${art}board.png"><img width="320" src="${art}initial-small.png"></div>`;
for(const key of cases)sizes+=`<h2>${R[key].localId} · 全局${R[key].globalNo} · ${R[key].title}</h2><div class="phone-pair">${[[390,844],[320,568]].map(([w,h])=>`<figure>${phone(R[key],w,h)}<figcaption>${w}×${h} · ${key==='asymmetric'?'同一句说明主动展开':key==='heavy-dual'?'同一初态 · 口袋均第2页':'同一初态 · 口袋均第1页'}</figcaption></figure>`).join('')}</div>`;
sizes+='<p>可见按钮／触区按至少44×44与同排／同列8px间隔检查；纸卡开合不改目标栏、口袋和底栏坐标。静态设计检查不代替真实手指、设备安全区与运行输入验收。</p>';
if(!motionOnly)pages.set('sizes-sheet.html',page('船舱拼装 · 尺寸',sizes));
const payload=cases.flatMap(key=>[[390,844],[320,568]].map(([w,h])=>({key,w,h,html:phone(R[key],w,h)})));payload.push(...[[390,844],[320,568]].map(([w,h])=>({key:'system-menu',w,h,html:phone(R['system-current'],w,h,{modal:'menu'})})));
if(!motionOnly)pages.set('layout-check.html',`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>${artCSS}body{margin:0}</style><body><script>const entries=${JSON.stringify(payload)};const q=new URLSearchParams(location.search);const item=entries.find(x=>x.key===q.get('scene')&&x.w===Number(q.get('width')))||entries[0];document.body.innerHTML=item.html;window.layoutSpec={width:item.w,height:item.h,scene:item.key,deviceRun:false};</script></body></html>`);
let states=await readTemplate('states-sheet.html');states=states.replace(/<style id="review-art-style">[\s\S]*?<\/style>/,'');states=states.replace('<main>',`<style id="review-art-style">${sheetCSS}</style><main>`);states=states.replace(/<!-- REVIEW-SUPPLEMENT-START -->[\s\S]*?<!-- REVIEW-SUPPLEMENT-END -->/,'');states=states.replace('十二种固定口袋状态，含分页、拖动、空页、回袋与撤销恢复','十五种固定口袋状态，含两个独立P05情境及P33重型');states=states.replace('<footer>',`<!-- REVIEW-SUPPLEMENT-START -->${interaction}<!-- REVIEW-SUPPLEMENT-END --><footer>`);pages.set('states-sheet.html',states);
if(process.argv.includes('--html-only')){
 for(const [file,html] of pages)await fs.writeFile(path.join(repo,templates,file),html);
 console.log('Generated design templates from '+data.count+' verified states.');
 process.exit(0);
}
const output=await runtimeCaptureDirectory('packing-art-review');
const saveReport=(file,data)=>fs.writeFile(new URL(file,output),JSON.stringify(data,null,2)+'\n');
const outputPath=file=>fileURLToPath(new URL(file,output));
const {chromium}=await import('playwright');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.ttf':'font/ttf'};
const server=http.createServer(async(req,res)=>{
 try{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const html=rel.startsWith('/'+templates)?pages.get(rel.slice(templates.length+1)):undefined;
  if(html!==undefined){
   res.writeHead(200,{'Content-Type':'text/html'});
   res.end(html);
   return;
  }
  const file=path.resolve(repo,'.'+rel);
  if(!file.startsWith(repo+path.sep))throw Error('Outside repo');
  const bytes=await fs.readFile(file);
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
  res.end(bytes);
 }catch{res.writeHead(404);res.end();}
});
await new Promise((resolve,reject)=>{
 server.once('error',reject);
 server.listen(0,'127.0.0.1',resolve);
});
const origin=`http://127.0.0.1:${server.address().port}/${templates}`;
let browser;
const checks=[],errors=[];
async function ready(page){assert(await page.locator('body').innerText()||await page.locator('svg').count(),'Empty export document');await page.evaluate(async()=>{await document.fonts.ready;if(window.layoutReady)await window.layoutReady;const srcs=new Set([...document.images].map(i=>i.src));for(const i of document.querySelectorAll('svg image'))srcs.add(new URL(i.getAttribute('href'),location.href).href);for(const e of document.querySelectorAll('*')){const bg=getComputedStyle(e).backgroundImage;for(const m of bg.matchAll(/url\(["']?([^"')]+)["']?\)/g))srcs.add(new URL(m[1],location.href).href);}await Promise.all([...srcs].map(src=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve();im.onerror=()=>reject(Error('Image unavailable '+src));im.src=src;})));await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});}
try{
 browser=await chromium.launch({headless:true});
 const p=await browser.newPage({viewport:{width:1240,height:1000}});p.on('pageerror',e=>errors.push(String(e)));p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
 // Inspect actual rendered controls, including the absence of lock hit targets.
 await p.goto(origin+'cabin-motion.html');await ready(p);
 const motionChecks=await p.locator('.state-cell[data-key]').evaluateAll(es=>es.map(e=>({key:e.dataset.key,locks:e.querySelectorAll('button[data-control^="lock-"]').length,turns:e.querySelectorAll('button[data-control^="turn-"]').length,labels:e.querySelectorAll('.cabin-label').length,closed:e.querySelectorAll('button.closed').length})));
 for(const c of motionChecks){const r=R[c.key];assert.equal(c.locks,r.level.clutch?2:0,c.key);assert.equal(c.turns,r.level.cabins?.length??1,c.key);if(c.key.startsWith('linked-'))assert.equal(c.labels,2,c.key);if(r.level.clutch)assert.equal(c.closed,r.state.heldCabin===null?0:1,c.key);}
 await saveReport('pk04-validation.json',{kind:'art-document-control-check',deviceRun:false,runtimeInputVerified:false,ruleStates:data.count,validatedPrefixes:data.records.reduce((n,r)=>n+r.validation.prefixes.length,0),lockRule:'Boolean(level.clutch); gears alone never supplies locking',checks:motionChecks});
 for(const[k,name]of mapped.filter(([k])=>!motionOnly||k==='motion')){await p.goto(origin+name+'.html');await ready(p);await p.screenshot({path:outputPath(name+'.png'),fullPage:true});}
 if(!motionOnly){
 for(const type of ['goal','pocket']){await p.goto(origin+'component-states.html?view='+type);await ready(p);await p.screenshot({path:outputPath(type+'-states.png'),fullPage:true});}
 for(const[name,goal,pocket]of [['opening',0,2],['capacity',6,12],['empty',5,9]]){await p.setViewportSize({width:853,height:1844});await p.goto(origin+`component-states.html?view=proof&goal=${goal}&pocket=${pocket}`);await ready(p);await p.screenshot({path:outputPath(`packing-fixed-${name}.png`)});}
 }
 await p.setViewportSize({width:1240,height:1000});
 for(const name of (motionOnly?['states-sheet']:['states-sheet','sizes-sheet'])){await p.goto(origin+name+'.html');await ready(p);await p.screenshot({path:outputPath(name+'.png'),fullPage:true});if(name==='sizes-sheet'){const rects=await p.locator('.phone').evaluateAll(es=>es.map(e=>({scene:e.dataset.scene,width:Number(e.dataset.width),rect:e.getBoundingClientRect().toJSON()})));await saveReport('size-export-regions.json',{file:name+'.png',regions:rects,exportMethod:'inline DOM over local HTTP; images and fonts awaited, no iframe'});}}
 if(!motionOnly){
 for(const item of payload){await p.setViewportSize({width:item.w,height:item.h});await p.goto(origin+`layout-check.html?scene=${item.key}&width=${item.w}`);await ready(p);if(!await p.locator('.phone').count())throw Error('Missing phone '+item.key+' errors='+errors.join(';')+' '+(await p.content()).slice(-700));checks.push(await p.evaluate(()=>{const phone=document.querySelector('.phone'),rect=phone.getBoundingClientRect();const modal=phone.querySelector('.modal-shade');const buttons=[...(modal||phone).querySelectorAll('button')].filter(e=>getComputedStyle(e).visibility!=='hidden').map(e=>({label:e.getAttribute('aria-label')||e.textContent.trim(),rect:e.getBoundingClientRect().toJSON()}));const gaps=[];for(let i=0;i<buttons.length;i++)for(let j=i+1;j<buttons.length;j++){const a=buttons[i].rect,b=buttons[j].rect,dx=Math.max(a.x-b.right,b.x-a.right,0),dy=Math.max(a.y-b.bottom,b.y-a.bottom,0);if((dx===0&&dy<7.9)||(dy===0&&dx<7.9))gaps.push([buttons[i].label,buttons[j].label,dx,dy]);}const fixed=Object.fromEntries(['.hud','.dock','.tools'].map(s=>[s,phone.querySelector(s).getBoundingClientRect().toJSON()]));const board=phone.querySelector('.board-window').getBoundingClientRect(),hint=phone.querySelector('.instruction').getBoundingClientRect();const markers=[...phone.querySelectorAll('.identity-tab text')].map(t=>({text:t.textContent,pixels:parseFloat(getComputedStyle(t).fontSize)*t.getScreenCTM().a}));const tagFaceOverlap=[...phone.querySelectorAll('g[data-partner]')].filter(g=>{const t=g.querySelector('.identity-tab'),f=g.querySelector('.buddy-face');if(!t||!f)return false;const a=t.getBoundingClientRect(),b=f.getBoundingClientRect();return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;}).map(g=>g.dataset.partner);const artState={placed:[...phone.querySelectorAll('.art-board g[data-partner]')].map(g=>[g.dataset.partner,g.dataset.cells]),page:phone.querySelector('.page-control span').textContent,count:phone.querySelector('.metric b').textContent,hint:phone.querySelector('.instruction').textContent};return {scene:window.layoutSpec.scene,width:rect.width,height:rect.height,buttons,gaps,fixed,markers,tagFaceOverlap,artState,boardBottom:board.bottom,hintTop:hint.top,tooSmall:buttons.filter(b=>b.rect.width<43.9||b.rect.height<43.9),outside:buttons.filter(b=>b.rect.x<0||b.rect.y<0||b.rect.right>rect.width||b.rect.bottom>rect.height),overflow:document.documentElement.scrollWidth>rect.width,hintExpanded:!!phone.querySelector('.instruction .help-box')};}));await p.screenshot({path:outputPath(`packing-final-${item.key}-${item.w}.png`)});}
 await saveReport('layout-validation.json',{kind:'art-document-layout-check',deviceRun:false,checks,errors});
 assert.equal(errors.length,0,errors.join('\n'));for(const c of checks){assert.equal(c.tooSmall.length,0,JSON.stringify(c));assert.equal(c.outside.length,0,JSON.stringify(c));assert.equal(c.gaps.length,0,JSON.stringify(c));assert(!c.overflow);assert.equal(c.tagFaceOverlap.length,0,'Identity tag covers face');for(const m of c.markers)assert(m.pixels>=9,'Identity text too small '+JSON.stringify(m));assert(c.boardBottom<=c.hintTop,'Hint obscures board');}
 for(const w of [320,390]){const pairs=checks.filter(c=>c.width===w);for(const c of pairs)assert.deepEqual(c.fixed,pairs[0].fixed);assert(pairs.find(c=>c.scene==='asymmetric').hintExpanded);}
 for(const key of cases){const pair=checks.filter(c=>c.scene===key);assert.deepEqual(pair[0].artState,pair[1].artState,'Size pair changed game state');}
 console.log(`Exported 4 corrected local art sheets, 15 pocket states, sizes with 6 inline paintings and 2 menu cases. ${data.count} rule states; ${checks.length} layout checks passed.`);
 }else{console.log('Exported cabin-motion and states-sheet only; temporary review output.');}
 assert.equal(errors.length,0,errors.join('\n'));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
