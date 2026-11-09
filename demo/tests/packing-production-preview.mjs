/** Exports isolated production-resource previews. Never builds/edits runtime or touches saves. */
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runtimeCaptureDirectory} from './runtime-capture-output.mjs';
import {reviewScenes} from './packing-review-scenes.mjs';
import {LEVELS} from '../levels.js';
import {LINKED_CAMPAIGN_LEVELS} from '../linked-campaign-data.js';
import {RELAY_CAMPAIGN_LEVELS} from '../relay-campaign-data.js';
import {TRANSFER_CAMPAIGN_LEVELS} from '../transfer-campaign-data.js';
import {newAttempt,occupied,orient,validLayout,validCabinState,rotate,move} from '../core.js';
const repo=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const previewPath='demo/tools/packing-production-preview';
const fixtures=await reviewScenes(),records=fixtures.records.map(({validation,...r})=>({...r,ruleValidation:{allPrefixesValid:validation.allPrefixesValid,historyValid:validation.historyValid,rejectionPreservesFullState:validation.rejectionPreservesFullState}}));
const route=(await fs.readFile(path.join(repo,'docs/game-design/gameplay/phase-one-route.csv'),'utf8')).replaceAll('\\r\\n','\n').split(/\r?\n/).slice(1).map(r=>r.split(','));
const level=LEVELS.find(l=>l.id===4),state=newAttempt(level);assert(validLayout(level,state.placements));records.unshift({key:'opening',title:'4×3开局',localId:'P04',globalNo:Number(route.find(r=>r[3]==='P04')[0]),level,state,placed:Object.fromEntries(level.pieces.filter(p=>state.placements[p.id]).map(p=>[p.id,occupied(p,state.placements[p.id])])),waiting:level.pieces.filter(p=>!p.locked&&!state.placements[p.id]).map(p=>({id:p.id,cells:orient(p.cells,state.rotations[p.id]),heavy:!!p.heavy,color:p.color})),slots:level.pieces.filter(p=>!p.locked).map((p,i)=>({id:p.id,page:Math.floor(i/3)+1,slot:i%3}))});
const catalog=[...LEVELS,...LINKED_CAMPAIGN_LEVELS,...RELAY_CAMPAIGN_LEVELS,...TRANSFER_CAMPAIGN_LEVELS].map(level=>{const state=newAttempt(level),localId=`P${String(level.id).padStart(2,'0')}`;assert(validLayout(level,state.placements));assert(validCabinState(level,state));return{key:`catalog-${localId}`,localId,globalNo:Number(route.find(r=>r[3]===localId)[0]),level,state,placed:Object.fromEntries(level.pieces.filter(p=>state.placements[p.id]).map(p=>[p.id,occupied(p,state.placements[p.id])])),waiting:level.pieces.filter(p=>!p.locked&&!state.placements[p.id]).map(p=>({id:p.id,cells:orient(p.cells,state.rotations[p.id]),heavy:!!p.heavy,color:p.color})),slots:level.pieces.filter(p=>!p.locked).map((p,i)=>({id:p.id,page:Math.floor(i/3)+1,slot:i%3}))};});assert.equal(catalog.length,60);
// A real legal placement changes the scene revision; stale hint data must then stop drawing.
const hintSource=records.find(r=>r.key==='hint-placement'),changedHint=structuredClone(hintSource);
changedHint.key='hint-placement-changed';changedHint.selectedId=null;assert(move(changedHint.level,changedHint.state,hintSource.ghost.id,hintSource.ghost.pose));assert(validLayout(changedHint.level,changedHint.state.placements));
changedHint.placed=Object.fromEntries(changedHint.level.pieces.filter(p=>changedHint.state.placements[p.id]).map(p=>[p.id,occupied(p,changedHint.state.placements[p.id])]));changedHint.waiting=changedHint.waiting.filter(p=>p.id!==hintSource.ghost.id);records.push(changedHint);
for(const record of [...records,...catalog]){
 record.revision=createHash('sha256').update(JSON.stringify({level:record.level.id,moves:record.state.moves,placements:record.state.placements,rotations:record.state.rotations,held:record.state.heldCabin,turns:record.state.cabinTurns})).digest('hex');
 record.rotationActions=Object.fromEntries(record.level.pieces.map(p=>{const attempt=structuredClone(record.state),allowed=rotate(record.level,attempt,p.id);return[p.id,{allowed,reason:allowed?null:p.locked?'fixed':p.heavy?'heavy':'occupied',source:'core.rotate on isolated clone'}];}));
}
const cases=[],add=(id,record,title,mode={})=>cases.push({id,record,title,mode});
add('opening','opening','01 开局 · 4×3');add('selected','opening','02 选中普通伙伴',{selectedId:'A'});add('fixed','fixed-reject','03 固定伙伴拒绝单拖',{selectedId:'A'});add('heavy','heavy-pocket','04 重型伙伴选中',{selectedId:'D'});add('page1','four-pocket','05 P35 · 第1页',{page:1});add('page2','four-pocket','06 P35 · 第2页',{page:2});add('drag-paging','four-pocket','07 拖动期间禁止翻页',{page:1,dragging:true,selectedId:'C'});add('linked-before','linked-before','08 P36 · 原位无锁');add('linked-preview','linked-preview','09 P36 · 按下预览',{preview:true});add('linked-after','linked-after','10 P36 · 松手提交');add('linked-cancel','linked-cancel','11 P36 · 取消回原位');add('held','held-before','12 P37 · 固定左侧');add('switch','switch-hold','13 P37 · 直接换侧');add('release','release-hold','14 P37 · 解除固定');add('hint-active','asymmetric','15 P39 · 展开说明',{hint:true});add('heavy-dual','heavy-dual','16 P51 · 第2页重型',{page:2});add('blocked','blocked','17 跨界受阻');add('unblocked','unblocked','18 回袋后恢复');add('unblocked-preview','unblocked-preview','19 恢复后预览',{preview:true});add('empty','empty-page','20 当前页空 · 次页待命');add('return','return-page','21 回到原页原槽');add('undo-return','undo-return','22 撤销回袋');add('overlap','overlap','23 重叠落点拒绝',{ghost:true});add('fixture','fixture','24 非格位铜制设施',{ghost:true});add('rotation-blocked','rotation-blocked','25 普通伙伴旋转受阻',{ghost:true});add('rotation-after','rotation-after','26 伙伴旋转后');add('system-current','system-current','27 已提交局面');add('menu','system-current','28 局内菜单',{modal:'menu'});add('settings','system-current','29 设置子页',{modal:'settings'});add('restart','system-current','30 重开确认',{modal:'restart'});add('restart-cancel','restart-cancel','31 重开取消 · 原位');add('restart-confirm','heavy-dual','32 重开确认 · 初态');add('unsaved','system-invalid-drop','33 未保存与误放共存',{ghost:true});add('hint-placement','hint-placement','34 当前合法提示',{ghost:true,selectedId:'C',note:'把紫色伙伴放入中排的虚线空位。'});add('complete','complete','35 全员满载',{phase:'complete'});add('closing','complete','36 舱门关闭中',{phase:'closing',progress:.55});add('departing','complete','37 整船离场',{phase:'departing',progress:.30});
add('teaching','opening','38 首次教学',{note:'拖动伙伴放入空格；放错可以撤销。'});add('revisit','asymmetric','39 菜单回看说明',{hint:true});add('hint-observe','hint-placement','40 提示一 · 观察伙伴',{selectedId:'C',note:'先看看紫色伙伴，它需要怎样的空位？'});add('hint-relation','hint-placement','41 提示二 · 形状关系',{selectedId:'C',note:'紫色伙伴占相邻两格，中排留着横向空位。'});add('hint-folded','hint-placement','42 收起说明 · 保留目标',{selectedId:'C',ghost:true,note:'提示已收起 · 可继续自行摆放'});add('hint-lock','hint-lock','43 提示 · 固定左侧',{targetLock:0,note:'点左舱铭牌开锁，先固定左边。'});add('hint-cleared','held-before','44 局面改变 · 旧目标清除',{note:'左舱已固定，如需下一步请再点提示。'});add('save-retrying','system-current','45 正在重试保存',{note:'正在重试保存'});add('save-recovered','system-current','46 保存恢复',{note:'已保存'});

add('rotation-unblocked','rotation-unblocked','47 P05 · 移开阻挡，两入口恢复',{ghost:true,note:'空位已让出，现在可以旋转'});
add('hint-lock-folded','hint-lock','48 锁扣提示收起 · 目标保留',{note:'提示已收起 · 仍可自行操作'});
add('hint-placement-cleared','hint-placement-changed','49 摆放改变 · 旧落点清除',{selectedId:null,note:'位置已改变，请重新请求提示'});
add('teaching-folded','opening','50 首教收起',{note:'说明已收起，可在菜单中回看'});
add('teaching-menu','opening','51 同局面菜单回看',{modal:'menu'});
add('teaching-revisit','opening','52 重新展开首教',{note:'拖动伙伴放入空格；放错可以撤销。'});
add('hint-observe-folded','hint-placement','53 观察收起 · 不提前显示落点',{note:'提示已收起 · 仍可自行摆放'});
add('hint-relation-folded','hint-placement','54 关系收起 · 不提前显示落点',{note:'提示已收起 · 仍可自行摆放'});
const byId=Object.fromEntries(cases.map(c=>[c.id,c]));
const hintRevision=records.find(r=>r.key==='hint-placement').revision,lockRevision=records.find(r=>r.key==='hint-lock').revision;
for(const[id,layer,expanded]of[['hint-observe','observe',true],['hint-relation','relation',true],['hint-placement','action',true],['hint-folded','action',false],['hint-observe-folded','observe',false],['hint-relation-folded','relation',false],['hint-placement-cleared','action',false]]){
 const c=byId[id];c.mode.guidance={kind:'hint',layer,expanded,revision:hintRevision,target:{type:layer==='action'?'placement':'partner',id:'C'}};
}
byId['hint-observe'].mode.note='先看紫色伙伴，需要怎样的空位？';byId['hint-relation'].mode.note='紫色伙伴占两格，中排有横向空位。';
for(const[id,expanded]of[['hint-lock',true],['hint-lock-folded',false],['hint-cleared',false]])byId[id].mode.guidance={kind:'hint',layer:'lock',expanded,revision:lockRevision,target:{type:'lock',index:0}};
for(const id of ['teaching','teaching-folded','teaching-revisit','hint-active','revisit'])byId[id].mode.guidance={kind:'tutorial',expanded:id!=='teaching-folded',revision:records.find(r=>r.key===byId[id].record).revision};
const transitions={
 'hint-observe':{'hint-next':'hint-relation','hint-collapse':'hint-observe-folded'},
 'hint-relation':{'hint-next':'hint-placement','hint-collapse':'hint-relation-folded'},
 'hint-placement':{'hint-collapse':'hint-folded'},
 'hint-lock':{'hint-collapse':'hint-lock-folded','hold-0':'hint-cleared'},
 'hint-lock-folded':{'hold-0':'hint-cleared'},
 'teaching':{'teaching-collapse':'teaching-folded'},
 'teaching-folded':{'menu':'teaching-menu'},
 'teaching-menu':{'modal-1':'teaching-revisit','modal-0':'teaching-folded','modal-close':'teaching-folded'},
 'teaching-revisit':{'teaching-collapse':'teaching-folded'},
 'rotation-unblocked':{'rotate-near':'rotation-after','rotate':'rotation-after'},
 'selected':{}
};
for(const[id,map]of Object.entries(transitions))byId[id].transitions=map;

const fixtureJson=JSON.stringify({kind:'production-preview-fixtures',runtimeInputVerified:false,source:'demo/tests/packing-review-scenes.mjs + core.newAttempt(P04)',records,cases,catalog})+'\n';
if(process.argv.includes('--fixtures-only')){
 await fs.writeFile(path.join(repo,previewPath,'scenes.json'),fixtureJson);
 console.log(`Prepared ${cases.length} previews from ${records.length} verified records.`);
 process.exit(0);
}
const output=await runtimeCaptureDirectory('packing-production-preview');
const {chromium}=await import('playwright');
const server=http.createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(pathname===`/${previewPath}/scenes.json`){
   res.writeHead(200,{'Content-Type':'application/json'});
   res.end(fixtureJson);
   return;
  }
  const file=path.resolve(repo,'.'+pathname);
  if(!file.startsWith(repo+path.sep)){res.writeHead(403);res.end();return;}
  const data=await fs.readFile(file);
  const contentTypes={'.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.html':'text/html','.png':'image/png','.jpg':'image/jpeg'};
  res.setHeader('Content-Type',contentTypes[path.extname(file)]??'application/octet-stream');
  res.end(data);
 }catch{res.writeHead(404);res.end('Not found');}
});
await new Promise((resolve,reject)=>{
 server.once('error',reject);
 server.listen(0,'127.0.0.1',resolve);
});
let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:1150,height:1000},deviceScaleFactor:1}),browserErrors=[];
 page.on('pageerror',error=>{browserErrors.push(error.message);console.error('Preview page:',error.message);});
 const url=`http://127.0.0.1:${server.address().port}/${previewPath}/index.html`;
 await page.goto(url);
 await page.waitForFunction(()=>window.packingPreview?.ready,{timeout:30000});
 const report=await page.evaluate(()=>({errors:window.packingPreview.errors,cases:window.packingPreview.validate(),catalogFit:window.packingPreview.validateCatalog()}));
 report.canvasPaths=[];
 for(const[w,h]of[[390,844],[320,568],[430,932]])for(const [start,steps]of[
 ['hint-observe',[['hint-next','hint-relation'],['hint-next','hint-placement'],['hint-collapse','hint-folded']]],
 ['hint-lock',[['hint-collapse','hint-lock-folded'],['hold-0','hint-cleared']]],
 ['teaching',[['teaching-collapse','teaching-folded'],['menu','teaching-menu'],['modal-1','teaching-revisit'],['teaching-collapse','teaching-folded']]],
 ['rotation-unblocked',[['rotate-near','rotation-after']]],['rotation-unblocked',[['rotate','rotation-after']]],['hint-observe',[['hint-collapse','hint-observe-folded']]],['hint-relation',[['hint-collapse','hint-relation-folded']]],['hint-folded',[['hint','hint-observe']]]]){
  await page.evaluate(({start,w,h})=>window.packingPreview.select(start,w,h),{start,w,h});
  for(const[controlId,expected]of steps){const control=await page.evaluate(id=>window.packingPreview.current().metrics.controls.find(c=>c.id===id&&!c.obscured&&c.enabled),controlId);assert(control,`Missing enabled ${controlId} at ${w}`);await page.locator('#phone').click({position:{x:control.x+control.w/2,y:control.y+control.h/2}});const actual=await page.evaluate(()=>window.packingPreview.current().id);assert.equal(actual,expected);report.canvasPaths.push({width:w,height:h,start,controlId,expected,actual,passed:true});}
 }
 report.requiredEntranceNegativeChecks=await page.evaluate(()=>{
 const results=[];for(const[w,h]of[[390,844],[320,568],[430,932]])for(const[id,control,mutation]of[['selected','rotate-near','remove'],['selected','rotate-near','wrong-target'],['selected','rotate-near','disabled'],['hint-observe','hint-next','remove'],['hint-relation','hint-next','remove'],['hint-placement','hint-collapse','remove'],['hint-lock','hint-collapse','remove'],['teaching','teaching-collapse','remove']]){
 const m=structuredClone(window.packingPreview.select(id,w,h));if(mutation==='remove')m.controls=m.controls.filter(c=>c.id!==control);else{const c=m.controls.find(c=>c.id===control);if(mutation==='wrong-target')c.targetId='wrong';else c.enabled=false;}const failures=window.packingPreview.auditCase(id,m);results.push({id,width:w,control,mutation,rejected:failures.length>0,failures});}return results;});
 assert(report.requiredEntranceNegativeChecks.every(r=>r.rejected),'Required-control assertions failed negative check');
 report.browserErrors=browserErrors;
 report.missingGlyphs=[...new Set(report.cases.flatMap(c=>c.missingGlyphs))];
 report.fixedRegionChecks=report.cases.every(c=>{
  const first=report.cases.find(x=>x.width===c.width);
  return ['goal','pocket','tools','note'].every(k=>JSON.stringify(first.layout[k])===JSON.stringify(c.layout[k]));
 });
 report.kind='isolated-production-resource-preview';
 report.runtimeInputVerified=false;
 report.wechatDeviceVerified=false;
 report.sizes=[[390,844],[320,568],[430,932]];
 report.passed=report.catalogFit.every(c=>!c.failures.length)&&report.fixedRegionChecks&&report.errors.length===0&&browserErrors.length===0&&report.cases.every(c=>!c.failures.length);
 await fs.writeFile(new URL('validation.json',output),JSON.stringify(report,null,2)+'\n');
 if(process.argv.includes('--matrix')){
  for(const [w,h] of report.sizes)for(let part=0;part<Math.ceil(cases.length/30);part++){
   await page.goto(url);
   await page.waitForFunction(()=>window.packingPreview?.ready);
   await page.evaluate(({w,h,part})=>window.packingPreview.matrix(w,h,part),{w,h,part});
   await page.screenshot({path:fileURLToPath(new URL(`matrix-${w}-${part+1}.png`,output)),fullPage:true});
  }
  await page.goto(url);
  await page.waitForFunction(()=>window.packingPreview?.ready);
  const visualCases=['selected','rotation-blocked','rotation-unblocked','rotation-after','fixed','heavy','drag-paging','hint-observe','hint-relation','hint-placement','hint-folded','hint-lock','hint-lock-folded','hint-cleared','hint-placement-cleared','teaching','teaching-folded','teaching-menu','teaching-revisit'];
  for(const id of visualCases)for(const [w,h] of report.sizes){
   await page.evaluate(({id,w,h})=>window.packingPreview.select(id,w,h),{id,w,h});
   await page.locator('#phone').screenshot({path:fileURLToPath(new URL(`${id}-${w}.png`,output))});
  }
 }
 console.log(JSON.stringify({passed:report.passed,previews:report.cases.length,catalogFits:report.catalogFit.length,catalogFailures:report.catalogFit.filter(c=>c.failures.length),errors:report.errors,browserErrors,missingGlyphs:report.missingGlyphs,failedCaseCount:report.cases.filter(c=>c.failures.length).length,uniqueFailures:[...new Set(report.cases.flatMap(c=>c.failures))]},null,2));
 assert(report.passed,'Production preview checks failed; see validation.json in the temporary output directory');
}finally{
 await browser?.close();
 await new Promise(resolve=>server.close(resolve));
}
