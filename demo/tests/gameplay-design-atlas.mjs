// Documentation only: preserve concept masters, explain regional states and compare one state at two sizes.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {runtimeCaptureDirectory} from './runtime-capture-output.mjs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../../',import.meta.url));
// Jigsaw has deterministic cuts/responsive state evidence; never overwrite it with this legacy scale-only exporter.
const supportedNames=['bridge-workshop','star-letter-weaving','starport-convoy'];
const selectedName=process.argv.find(arg=>arg.startsWith('--game='))?.slice('--game='.length);
if(selectedName!==undefined)assert(supportedNames.includes(selectedName), 'Unknown gameplay art review');
const names=selectedName===undefined?supportedNames:[selectedName];
const hash=b=>createHash('sha256').update(b).digest('hex');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const css=font=>`@font-face{font-family:journal;src:url('${font}')}*{box-sizing:border-box}body{margin:0;background:#f3e7d0;color:#503923;font:18px/1.6 journal,serif}main{width:1120px;max-width:100%;padding:36px;margin:auto}h1{font-size:32px;margin:0 0 10px}h2{font-size:24px;margin:0 0 12px}p{margin:8px 0 18px}a{color:#785230}.notice{padding:14px 18px;border-left:4px solid #a07e4e;background:#e8d9bb}section{margin:30px 0;padding-top:24px;border-top:1px solid #cbb695}.region{display:grid;grid-template-columns:350px 1fr;gap:26px;align-items:start}.crop{overflow:hidden;position:relative;max-width:100%;background-repeat:no-repeat}.caption{font-size:14px;color:#7c654a;margin-top:8px}table{border-collapse:collapse;width:100%;font-size:17px}td,th{border-bottom:1px solid #d2bea0;text-align:left;vertical-align:top;padding:12px 10px}td:first-child{width:145px}figure{margin:0}.pair{display:flex;align-items:flex-end;justify-content:center;gap:50px;margin:28px 0}.phone{background:#e4d5bc;display:flex;align-items:center;justify-content:center;overflow:hidden;outline:1px solid #b8a385}.phone img{display:block;max-width:100%;max-height:100%;width:auto;height:auto}figcaption{font-size:16px;padding-top:12px}.cover{display:block;width:390px;max-width:100%;height:auto;margin:28px auto}footer{font-size:15px;margin-top:25px;padding-top:14px;border-top:1px solid #cbb695}@media(max-width:750px){main{padding:20px}.region{grid-template-columns:1fr}.pair{flex-direction:column;align-items:center}.phone{max-width:100%}}`;
function page(title,body,font){return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${css(font)}</style><main>${body}<footer>设计参考 · 旧区域取景与等比缩放。</footer></main></html>`;}
const htmlOnly=process.argv.includes('--html-only');
const output=htmlOnly?null:fileURLToPath(await runtimeCaptureDirectory('gameplay-art-review'));
const browser=htmlOnly?null:await (await import('playwright')).chromium.launch({headless:true});
try{
 for(const name of names){
  const toolDir=path.join(root,'demo/tools/gameplay-art-review',name);
  const dir=htmlOnly?toolDir:path.join(output,name);
  await fs.mkdir(dir,{recursive:true});
  const spec=JSON.parse(await fs.readFile(path.join(toolDir,'spec.json'),'utf8'));
  const sourcePath=path.join(root,spec.master);
  const source=await fs.readFile(sourcePath),masterHash=hash(source);
  const width=source.readUInt32BE(16),height=source.readUInt32BE(20);
  assert.equal(spec.deviceRun,false);assert.equal(spec.kind,'regional-design-specification');
  const fromPage=file=>htmlOnly?path.relative(dir,path.join(root,file)):pathToFileURL(path.join(root,file)).href;
  const master=fromPage(spec.master);
  const font=fromPage('assets/art/reference/gameplay-state-atlas/journal.ttf');
  const art=fromPage(`docs/game-design/gameplay/${name}/ui-art/README.md`);
  const planning=fromPage(`docs/game-design/gameplay/${name}/planning/ui-states.md`);
  let states=`<h1>${esc(spec.title)} · 局部状态说明</h1><p>基准局面：${esc(spec.state)}。</p><p class="notice">左侧只展示母版对应区域，右侧定义状态变化。没有图示的状态明确以文字说明，不重复整屏，也不声称已完成全部变体美术。</p>`;
  for(const region of spec.regions){
   const [x,y,w,h]=region.rect;assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=width&&y+h<=height,`${name}: region outside master`);
   const scale=350/w;
   states+=`<section><h2>${esc(region.title)}</h2><div class="region"><figure><div class="crop" role="img" aria-label="${esc(region.title)}母版取景" style="width:350px;height:${h*scale}px;background-image:url('${master}');background-size:${width*scale}px ${height*scale}px;background-position:${-x*scale}px ${-y*scale}px"></div><figcaption class="caption">原图区域 (${x}, ${y}, ${w}, ${h})<br>同屏规格固定边界；取景不改源图。</figcaption></figure><table><thead><tr><th>状态</th><th>变化及不变项</th></tr></thead><tbody>${region.states.map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.rule)}</td></tr>`).join('')}</tbody></table></div></section>`;
  }
  states+=`<section><h2>复用约束与缺口</h2>${[...spec.notes,...spec.limits].map(x=>`<p>${esc(x)}</p>`).join('')}</section>`;
  const sizes=`<h1>${esc(spec.title)} · 同状态尺寸检查</h1><p>${esc(spec.state)}。两侧引用同一母版，构件、卡片、片数、伙伴和进度完全相同。</p><p class="notice">仅为等比缩放基线：完整源图放入指定视口，不裁掉工具、不压扁字形；小屏因此可能出现侧边余量和内容偏小。此图不代表已完成响应式重排或触区验收。</p><div class="pair">${spec.targets.map(([w,h])=>`<figure><div class="phone" style="width:${w}px;height:${h}px"><img src="${master}" alt="${w}×${h}同状态缩放检查"></div><figcaption>${w}×${h} 目标视口 · 等比完整显示</figcaption></figure>`).join('')}</div><section><h2>适配要求</h2><p>顶部导航与微信安全区、目标栏、核心操作区、候选区和底部动作分别保留空间。实装优先收紧装饰与间距；数量变化不改变容器外框，候选超量在容器内部翻页。图中文字和按钮轮廓不能作为44px触区证据。</p>${spec.limits.map(x=>`<p>${esc(x)}</p>`).join('')}</section>`;
  const index=`<h1>${esc(spec.title)} · 设计取景工具</h1><p class="notice">沿用原图册区域坐标。缩放页只比较同一局面。界面规则和交付范围以设计资料为准。</p><p><a href="states-sheet.html">局部状态</a> · <a href="sizes-sheet.html">同状态尺寸</a> · <a href="${planning}">界面状态规格</a> · <a href="${art}">美术交付</a></p><img class="cover" src="${master}" alt="${esc(spec.title)}母版">`;
  for(const [file,body] of [['index',index],['states-sheet',states],['sizes-sheet',sizes]]){
   await fs.writeFile(path.join(dir,file+'.html'),page(spec.title,body,font));
  }
  if(!browser)continue;
  const tab=await browser.newPage({viewport:{width:1120,height:1000},deviceScaleFactor:1});
  try{
   const errors=[];
   tab.on('pageerror',e=>errors.push(e.message));
   for(const filename of ['states-sheet','sizes-sheet']){
    await tab.goto(pathToFileURL(path.join(dir,filename+'.html')).href);
    await tab.evaluate(async src=>{
     await document.fonts.ready;
     await Promise.all([...document.images].map(i=>i.decode()));
     const image=new Image();image.src=src;await image.decode();
    },master);
    assert.deepEqual(errors,[]);
    assert.equal(await tab.evaluate(()=>document.documentElement.scrollWidth),1120);
    await tab.screenshot({path:path.join(dir,filename+'.png'),fullPage:true});
   }
  }finally{await tab.close();}
  assert.equal(hash(await fs.readFile(sourcePath)),masterHash,'never mutate the source');
  console.log(name,dir);
 }
}finally{await browser?.close();}
