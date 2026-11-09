// Independent design evidence only. Does not import/build the game or access player saves.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const {chromium} = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(path.resolve(process.env.PLAYWRIGHT_MODULE)).href : 'playwright');

const root = fileURLToPath(new URL('../../', import.meta.url));
const tools = 'demo/tools/star-chart-art-review';
const source = 'assets/art/journal-source/play/star-chart-puzzle';
const args = process.argv.slice(2);
if (args.length !== 1 || !['--probe','--audit'].includes(args[0])) {
  throw new Error('Usage: node demo/tests/star-chart-design-atlas.mjs --probe|--audit');
}
const full = args[0] === '--audit';
const {puzzles, states, groups, projectState} = await import(new URL(`../../${source}/design-data.mjs`, import.meta.url));
const stateMap = new Map(states.map(state => [state.id,state]));
const staging = await fs.mkdtemp(path.join(os.tmpdir(), 'star-chart-design-'));
await fs.mkdir(path.join(staging,'evidence'));
const errors = [], records = [], checks = [], interactionChecks = [], cutChecks = [];
const sizes = [[320,568],[390,844],[430,932]];
const mime = {'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.ttf':'font/ttf','.woff2':'font/woff2','.css':'text/css'};
const server = http.createServer(async (request,response) => {
  try {
    if (!['GET','HEAD'].includes(request.method)) { response.writeHead(405).end(); return; }
    const pathname = decodeURIComponent(new URL(request.url,'http://127.0.0.1').pathname);
    if(pathname==='/favicon.ico') { response.writeHead(204).end(); return; }
    const staged = pathname.startsWith('/__atlas__/');
    const base = await fs.realpath(staged ? staging : root);
    const relative = staged ? pathname.slice('/__atlas__/'.length) : pathname.slice(1);
    if (relative.split('/').some(part => part.startsWith('.'))) { response.writeHead(403).end(); return; }
    const resolved = await fs.realpath(path.resolve(base,relative));
    if (!resolved.startsWith(base.replace(/\/$/,'') + path.sep) || !(await fs.stat(resolved)).isFile()) { response.writeHead(403).end(); return; }
    response.writeHead(200,{'Content-Type':mime[path.extname(resolved)] ?? 'application/octet-stream','Cache-Control':'no-store'});
    response.end(request.method === 'HEAD' ? undefined : await fs.readFile(resolved));
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});
const escape = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const sourceFiles=[`${source}/design-data.mjs`,`${source}/render.mjs`,`${source}/ui/journal.ttf`,`${source}/cut-config.json`,...['j01','j03','j04','j07','j21'].map(id=>`${source}/${id}.png`),`${tools}/preview.html`,`${tools}/preview.mjs`,`${tools}/cut-proof.html`,`${tools}/cut-proof.mjs`,'assets/art/journal-source/play/packing/draw.mjs','assets/art/journal-source/play/handmade/watercolor-sky.png',...['paper-panel','pocket-panel','leather-button'].map(id=>`demo/assets/packing/ui/${id}.png`),'demo/tests/star-chart-design-atlas.mjs'];
async function hashSources() {
  const hashes={};
  for(const file of sourceFiles)try{hashes[file]=sha256(await fs.readFile(path.join(root,file)));}catch(error){if(error.code!=='ENOENT')throw error;}
  return hashes;
}
const title = '拼合星图 · 设计图册';
const css = `*{box-sizing:border-box}body{margin:0;background:#ede3d0;color:#48392d;font:15px/1.55 system-ui,sans-serif}main{padding:26px;max-width:1180px;margin:auto}h1{font-size:27px;margin:0 0 6px}h2{font-size:21px}p{margin:6px 0 16px}.notice{padding:12px 16px;border:1px solid #aa9271;background:#f8f0df}a{color:#69503b}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}.card{margin:0;padding:10px;background:#faf3e4;border:1px solid #c7b596;break-inside:avoid}.card img{display:block;max-width:100%;height:auto;margin:auto}.card figcaption{margin:8px 0 0}.id{font:12px ui-monospace,monospace;color:#725f4b;overflow-wrap:anywhere}.section{margin:25px 0}.compact img{max-height:160px;object-fit:contain}nav{margin:14px 0}nav a{margin-right:16px}@media(max-width:700px){.grid{grid-template-columns:1fr}main{padding:14px}}`;
const previewPage=pathToFileURL(path.join(root,tools,'preview.html')).href;
const cutPage=pathToFileURL(path.join(root,tools,'cut-proof.html')).href;
const documentHTML = (heading, body) => `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(heading)}</title><style>${css}</style><main><h1>${escape(heading)}</h1><p class="notice">设计示意 · 未实装。画布按各手机尺寸重新排版；本图册不证明真实拖放、存档、多指、微信设备或体验已验收。</p><nav><a href="index.html">总览</a><a href="states-sheet.html">状态分镜</a><a href="sizes-sheet.html">尺寸对照</a><a href="${previewPage}">可切换设计预览</a><a href="${cutPage}">同源与切分</a><a href="export-report.json">导出证据</a></nav>${body}</main></html>`;
const previewURL = (id,width=390,height=844) => `preview.html?state=${encodeURIComponent(id)}&w=${width}&h=${height}`;
const card = (record, caption=stateMap.get(record.state)?.title ?? record.state) => `<figure class="card"><a href="${previewURL(record.state,record.canvasWidth,record.canvasHeight)}${record.kind==='touch-map'?'&inspect=1':''}"><img loading="eager" src="${escape(record.file)}" alt="${escape(caption)}"></a><figcaption>${escape(caption)}<div class="id">${escape(record.state)} · ${record.width}×${record.height}${record.kind==='detail'?' · 局部':''}</div>${record.kind==='touch-map'?`<a href="${escape(record.file)}">打开原尺寸触区图</a>`:''}</figcaption></figure>`;
const requiredState = id => { if (!stateMap.has(id)) throw new Error(`Required design state is missing: ${id}`); return id; };
for (const id of ['j04-initial','j21-initial']) requiredState(id);
if (new Set(states.map(s=>s.id)).size !== states.length) throw new Error('Duplicate state IDs');
for (const state of states) if (!/^[a-z0-9-]+$/.test(state.id) || !puzzles[state.puzzle]) throw new Error(`Invalid state contract: ${state.id}`);
for (const group of groups) {
  if (!/^[a-z0-9-]+$/i.test(group.id)) throw new Error(`Invalid group ID: ${group.id}`);
  for (const id of group.stateIds) requiredState(id);
}
await new Promise((resolve,reject) => {server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const origin = `http://127.0.0.1:${server.address().port}`;

function detailRegions(state,metrics,width,height) {
  const layout = metrics.layout ?? {};
  const valid = rect => rect && ['x','y','w','h'].every(key=>Number.isFinite(rect[key])) && rect.w > 0 && rect.h > 0;
  const union = rectangles => {
    rectangles=rectangles.filter(valid);
    if(!rectangles.length)return null;
    const x=Math.min(...rectangles.map(r=>r.x)), y=Math.min(...rectangles.map(r=>r.y));
    return {x,y,w:Math.max(...rectangles.map(r=>r.x+r.w))-x,h:Math.max(...rectangles.map(r=>r.y+r.h))-y};
  };
  const named = (...names) => union(names.flatMap(name=>layout[name]??[]));
  const stateGroup=groups.find(group=>group.stateIds.includes(state.id))?.id;
  const projected=projectState(state), puzzle=puzzles[state.puzzle];
  const regions=[];
  const add=(label,rect,pad=5)=>{
    if(!valid(rect))return;
    const x=Math.max(0,Math.floor(rect.x-pad)), y=Math.max(0,Math.floor(rect.y-pad));
    regions.push({label,x,y,width:Math.min(width,Math.ceil(rect.x+rect.w+pad))-x,height:Math.min(height,Math.ceil(rect.y+rect.h+pad))-y});
  };
  if(state.id==='goal-long-copy') {
    add('完整目标文案',named('goal'));
    add('提示纸签',named('note'));
    return regions;
  }
  const modal=named('modal','overlay');
  if(state.overlay && modal) add('浮层',modal);
  else if(stateGroup==='completion' && state.phase!=='playing') add('完整画与完成出口',union([named('board'),named('note'),named('completion'),named('tools')]));
  else {
    const count=(metrics.texts??[]).find(item=>String(item.text).replaceAll(' ','')===`${projected.count}/${projected.total}`)?.rect;
    if(['j04-placement','j21-pagination','completion','system-recovery','reference'].includes(stateGroup)) add('拼合计数',count??named('count'));
    const predecessor=states.find(candidate=>candidate.transitions?.some(transition=>transition.to===state.id));
    const focusId=state.error==='已固定'?puzzle.preset[0]:state.drag?.id??state.selected??projected.hintMarkerId??(stateGroup==='completion'?projected.candidateIds[0]:null)??state.history?.at(-1)?.selected??predecessor?.drag?.id??predecessor?.selected;
    const focus=puzzle.pieces.find(piece=>piece.id===focusId);
    const board=named('board');
    if(board && (state.drag || (focus && (['j04-placement','completion','drag-errors'].includes(stateGroup)||projected.answerVisible)))) {
      const target=state.drag?.target??focus;
      const cw=board.w/puzzle.cols, ch=board.h/puzzle.rows;
      const targets=state.drag?.candidateTargets??(target?[target]:[]);
      const cells=targets.map(slot=>({x:board.x+(slot.col-.25)*cw,y:board.y+(slot.row-.25)*ch,w:cw*1.5,h:ch*1.5}));
      const focusRect=union([...cells,named('drag','dragPiece')]);
      add('落点与拖片局部',focusRect??board);
    }
    if(stateGroup==='reference') {add('局面关联',named('pocket','tray'));add('操作可用性',named('tools','tool'));}
    else {
      if(projected.hintPaperVisible || state.error || state.teaching || state.note || stateGroup==='system-recovery') add('提示与反馈',named('note','hint','teaching'));
      if(state.save) add('保存状态',named('save','warning','goal'));
      add('候选与分页',named('pocket','tray'));
      add('操作可用性',named('tools','tool'));
    }
  }
  if(!regions.length)throw new Error(`${state.id}: no local evidence rectangles in metrics.layout`);
  return regions;
}
function inspectMetrics(state,metrics,width,height) {
  const issues = [];
  if(metrics.layout?.cell<44)issues.push('board-cell-below-44');
  for (const control of metrics.controls ?? []) {
    if (!['x','y','w','h'].every(k=>Number.isFinite(control[k]))) issues.push(`non-finite-control:${control.id}`);
    else if (control.x < 0 || control.y < 0 || control.x+control.w > width+.1 || control.y+control.h > height+.1) issues.push(`control-outside:${control.id}`);
    if (control.enabled !== false && (control.w < 44 || control.h < 44)) issues.push(`touch-below-44:${control.id}`);
  }
  for (const text of metrics.texts ?? []) if (text.overflow) issues.push(`text-overflow:${text.text}`);
  const projected=projectState(state),controls=metrics.controls??[];
  if(state.overlay==='rules'){const expected={J01:'J01',J03:'J03',J04:'J03',J07:'J07',J21:'J07'}[state.puzzle];if(controls.find(c=>c.id==='teaching-review')?.action?.lesson!==expected)issues.push('tutorial-not-yet-encountered');}
  const intersects=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.1 && Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.1;
  const active=controls.filter(control=>control.enabled!==false);
  for(let i=0;i<active.length;i++) {
    if(metrics.layout?.capsuleReserved && intersects(active[i],metrics.layout.capsuleReserved))issues.push(`control-in-capsule:${active[i].id}`);
    for(let j=i+1;j<active.length;j++)if(intersects(active[i],active[j]))issues.push(`controls-overlap:${active[i].id}/${active[j].id}`);
  }
  const assertControl=(id,enabled,required=true)=>{
    const control=controls.find(item=>item.id===id);
    if(!control) {if(required)issues.push(`missing-control:${id}`);return;}
    if((control.enabled!==false)!==enabled)issues.push(`control-state:${id}:expected-${enabled}`);
  };
  if(state.phase==='playing') {
    for(const id of ['reference','rotate','undo','hint']) assertControl(id,projected.tools[id]);
    assertControl('page-previous',projected.pagePrevious);
    assertControl('page-next',projected.pageNext);
  }
  if(projected.hintPaperVisible) {
    assertControl('hint-hide',true);
    assertControl('hint-next',state.hint.layer<3,state.hint.layer<3);
    const locate=projected.hintNeedsLocate??(state.hint.layer===3&&!projected.answerVisible);
    assertControl('hint-locate',locate,locate);
  } else for(const id of ['hint-next','hint-hide','hint-locate'])assertControl(id,false,false);
  return issues;
}

let browser;
try {
  const inputsAtStart=await hashSources();
  browser = await chromium.launch({headless:true});
  const context = await browser.newContext({viewport:{width:1200,height:1000},deviceScaleFactor:1});
  const page = await context.newPage();
  page.on('pageerror',error=>errors.push(String(error)));
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  await page.goto(`${origin}/${tools}/preview.html?capture=1`,{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.jigsawDesign?.ready || window.jigsawDesign?.error);
  const startupError = await page.evaluate(()=>window.jigsawDesign.error);
  if (startupError) throw new Error(startupError);
  const checked=new Set();
  async function renderAndCheck(id,width,height) {
    const metrics = await page.evaluate(({id,width,height})=>window.jigsawDesign.renderState(id,width,height),{id,width,height});
    const key=`${id}:${width}x${height}`;
    if(!checked.has(key)) {
      checked.add(key);
      checks.push({state:id,width,height,issues:inspectMetrics(stateMap.get(id),metrics,width,height),metrics});
    }
    return metrics;
  }
  async function capture(id,width,height,kind) {
    const metrics=await renderAndCheck(id,width,height);
    const regions=kind==='detail'?detailRegions(stateMap.get(id),metrics,width,height):[{x:0,y:0,width,height,label:'整页'}];
    const image = await page.evaluate(regions=>{
      const source = document.querySelector('#design'), output = document.createElement('canvas');
      output.width=Math.max(...regions.map(region=>region.width));
      output.height=regions.reduce((height,region)=>height+region.height,0)+(regions.length-1)*10;
      const ctx=output.getContext('2d');
      ctx.fillStyle='#ede3d0';ctx.fillRect(0,0,output.width,output.height);
      let y=0;
      for(const region of regions) {
        ctx.drawImage(source,region.x,region.y,region.width,region.height,Math.floor((output.width-region.width)/2),y,region.width,region.height);
        y+=region.height+10;
      }
      return output.toDataURL('image/png').split(',')[1];
    },regions);
    const file = kind==='touch-map'?`evidence/touch-map-${width}.png`:`evidence/${id}-${kind === 'detail' ? 'detail' : width}.png`;
    const bytes = Buffer.from(image,'base64');
    await fs.writeFile(path.join(staging,file),bytes);
    const record = {file,state:id,kind,width:Math.max(...regions.map(region=>region.width)),height:regions.reduce((sum,region)=>sum+region.height,0)+(regions.length-1)*10,canvasWidth:width,canvasHeight:height,regions,sha256:sha256(bytes)};
    records.push(record);
    return record;
  }
  const fullCases = new Map();
  function addFull(id,width,height) { requiredState(id); fullCases.set(`${id}:${width}`,{id,width,height}); }
  for (const id of ['j04-initial','j21-initial']) for (const [width,height] of sizes) addFull(id,width,height);
  if (full) {
    // Every state is rendered independently at all sizes; only selected whole-screen PNGs are retained.
    for(const state of states)for(const [width,height]of sizes)await renderAndCheck(state.id,width,height);
    const clickCases=[
      ['hint-observe','hint-next','hint-relation'],['hint-relation','hint-next','hint-locate'],
      ['hint-locate','hint-locate','hint-revealed'],['hint-revealed','hint-hide','hint-collapsed'],
      ['hint-collapsed','hint','hint-reopened'],['reference-before','reference','reference-open'],
      ['reference-open','close','reference-closed'],['system-before','menu','system-menu'],
      ['j07-rotated','page-next','j07-away'],['j07-away','page-previous','j07-back'],
      ['teaching-j01','teaching-hide','teaching-collapsed'],['teaching-j01','teaching-skip','teaching-skipped'],
      ['save-failed-error','save-retry','save-retrying'],
    ];
    for(const [width,height]of sizes)for(const [id,controlId,target]of clickCases) {
      const metrics=await renderAndCheck(id,width,height),control=metrics.controls.find(item=>item.id===controlId);
      let actual=null;
      if(control && control.enabled!==false) {
        const box=await page.locator('#design').boundingBox();
        await page.mouse.click(box.x+control.x+control.w/2,box.y+control.y+control.h/2);
        actual=await page.evaluate(()=>window.jigsawDesign.current.id);
      }
      interactionChecks.push({state:id,control:controlId,width,height,expected:target,actual,passed:actual===target});
    }
    const complex = requiredState('hint-revealed');
    for (const [width,height] of sizes) addFull(complex,width,height);
    for (const suffix of ['hint-observe','hint-relation','hint-locate','reference-open','system-menu']) {
      const state = states.find(s=>s.puzzle==='J21' && s.id.endsWith(suffix)) ?? states.find(s=>s.id.endsWith(suffix));
      if (!state) throw new Error(`Required small-screen combination is missing: ${suffix}`);
      addFull(state.id,320,568);
    }
    for(const id of ['save-failed-error','teaching-j01','teaching-j03','teaching-j07','goal-long-copy'])addFull(id,320,568);
    for (const state of states) await capture(state.id,390,844,'detail');
  }
  for (const {id,width,height} of fullCases.values()) await capture(id,width,height,'full');
  if(full) {
    await page.evaluate(()=>{document.querySelector('#inspect').checked=true;});
    for(const [width,height]of sizes)await capture('hint-revealed',width,height,'touch-map');
    await page.evaluate(()=>{document.querySelector('#inspect').checked=false;});
  }
  if (errors.length) throw new Error(`Browser errors: ${errors.join('\n')}`);
  if (full) {
    await page.goto(`${origin}/${tools}/cut-proof.html`,{waitUntil:'networkidle'});
    await page.waitForFunction(()=>window.cutProof?.ready);
    cutChecks.push(...await page.evaluate(()=>window.cutProof.checks));
    for(const id of ['J01','J03','J04','J07','J21']) {
      const picture=await page.evaluate(id=>{
        const canvas=document.getElementById(id);
        if(!(canvas instanceof HTMLCanvasElement))throw new Error(`Missing cut proof canvas: ${id}`);
        return {width:canvas.width,height:canvas.height,data:canvas.toDataURL('image/png').split(',')[1]};
      },id);
      const file=`evidence/cut-${id}.png`,bytes=Buffer.from(picture.data,'base64');
      await fs.writeFile(path.join(staging,file),bytes);
      records.push({file,kind:'cut-proof',puzzle:id,width:picture.width,height:picture.height,sha256:sha256(bytes)});
    }
    const detailMap = new Map(records.filter(r=>r.kind==='detail').map(r=>[r.state,r]));
    const groupMarkup = group => `<section class="section" id="${escape(group.id)}"><h2>${escape(group.title)}</h2><p>${escape((group.issueIds??[]).join(' / '))} · <a href="evidence/group-${escape(group.id)}.png">本组分镜 PNG</a></p><div class="grid">${group.stateIds.map(id=>card(detailMap.get(id))).join('')}</div></section>`;
    await fs.writeFile(path.join(staging,'states-sheet.html'),documentHTML(`${title} · 连续状态`,groups.map(groupMarkup).join('')));
    const fullRecords = records.filter(r=>r.kind==='full');
    const sizeBody = ['j04-initial','j21-initial','hint-revealed'].map(id=>`<section class="section"><h2>${escape(stateMap.get(id).title)} · 同状态三尺寸</h2><div class="grid">${fullRecords.filter(r=>r.state===id).map(r=>card(r,`${r.canvasWidth} × ${r.canvasHeight}`)).join('')}</div></section>`).join('') + `<section class="section"><h2>小屏组合</h2><div class="grid">${fullRecords.filter(r=>!['j04-initial','j21-initial','hint-revealed'].includes(r.state)).map(r=>card(r)).join('')}</div></section><section class="section"><h2>触区与安全区证据</h2><p>独立检查叠层：标出实际控件尺寸、44px触区下限、微信胶囊保留范围及底部安全区，不覆盖设计母版。</p><div class="grid">${records.filter(r=>r.kind==='touch-map').map(r=>card(r,`${r.canvasWidth} × ${r.canvasHeight} · 触区与安全区`)).join('')}</div></section>`;
    await fs.writeFile(path.join(staging,'sizes-sheet.html'),documentHTML(`${title} · 尺寸对照`,sizeBody));
    const compact = `<p>${states.length} 个可切换设计状态；${groups.length} 组局部连续分镜；${fullRecords.length} 个必要整页组合。每张画布独立重排，以下是索引缩略图。</p><div class="grid compact">${groups.map(group=>`<figure class="card"><a href="states-sheet.html#${escape(group.id)}"><img src="${detailMap.get(group.stateIds[0]).file}" alt="${escape(group.title)}"></a><figcaption>${escape(group.title)}<div>${group.stateIds.length} 帧 · ${escape((group.issueIds??[]).join(' / '))}</div></figcaption></figure>`).join('')}</div>`;
    await fs.writeFile(path.join(staging,'index.html'),documentHTML(title,compact));
    async function sheet(file,html) {
      await page.setViewportSize({width:1140,height:900});
      await page.setContent(html.replace('<meta charset=',`<base href="${origin}/__atlas__/"><meta charset=`),{waitUntil:'networkidle'});
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(image=>image.decode()));});
      const height = await page.evaluate(()=>document.documentElement.scrollHeight);
      if (height > 14000) throw new Error(`${file} is too tall (${height}px); split its group rather than export an unreadable long image`);
      const bytes = await page.screenshot({path:path.join(staging,file),fullPage:true});
      records.push({file,kind:'sheet',width:1140,height,sha256:sha256(bytes)});
    }
    await sheet('states-sheet.png',documentHTML(`${title} · 状态索引`,compact));
    await sheet('sizes-sheet.png',documentHTML(`${title} · 尺寸对照`,sizeBody));
    for (const group of groups) await sheet(`evidence/group-${group.id}.png`,documentHTML(`${title} · ${group.title}`,groupMarkup(group)));

  }
  const sourceHashes=await hashSources();
  const changedInputs=sourceFiles.filter(file=>inputsAtStart[file]!==sourceHashes[file]);
  const report = {schemaVersion:1,kind:'design-preview-not-game-runtime',mode:args[0].slice(2),generatedAt:new Date().toISOString(),deviceRun:false,manualVisualReview:false,sourceHashes,changedInputs,states:states.length,groups:groups.length,browserErrors:errors,checks,interactionChecks,cutChecks,images:records,issues:checks.filter(check=>check.issues.length).map(({state,width,height,issues})=>({state,width,height,issues}))};
  await fs.writeFile(path.join(staging,'export-report.json'),JSON.stringify(report,null,2)+'\n');
  if (errors.length) throw new Error(`Browser errors: ${errors.join('\n')}`);
  if(changedInputs.length)throw new Error(`Audit failed: inputs changed during capture: ${changedInputs.join(', ')}`);
  if(full && (report.issues.length || interactionChecks.some(check=>!check.passed)))throw new Error(`Audit failed: ${report.issues.length} metric issue states; ${interactionChecks.filter(check=>!check.passed).length} failed storyboard click checks. See export-report.json in staging.`);
  if(full && (cutChecks.length!==5 || cutChecks.some(check=>!Number.isFinite(check.meanChannelDifference)||check.meanChannelDifference>=2)))throw new Error('Audit failed: cut-proof comparison failed the meanChannelDifference < 2 bound. See export-report.json in staging.');
  console.log(JSON.stringify({output:staging,images:records.length,checks:checks.length,browserErrors:errors.length,metricIssueStates:report.issues.length}));
} catch (error) {
  await fs.writeFile(path.join(staging,'failure.json'),JSON.stringify({error:String(error.stack??error),browserErrors:errors,checks,interactionChecks,cutChecks,images:records},null,2));
  console.error(`Design export failed; retained evidence at ${staging}`);
  throw error;
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
