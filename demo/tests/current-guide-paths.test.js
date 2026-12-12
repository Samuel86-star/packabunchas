import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {LAYOUTS} from '../tools/lobby-idle/motion.js';
import {archiveLink,checkBytes,relocated,retiredFile,retiredMedia,snapshot,snapshotJSON} from './archive-source.mjs';
import {GUIDE_SYSTEMS,RUNTIME_GUIDE_SYSTEMS,guideImagePath,systemRecords} from './current-guide-systems.mjs';
import {renderGuide} from './current-guide-page.mjs';
const root=new URL('../../docs/game-design/',import.meta.url);
const repository=new URL('../../',root);
const shared=new URL('shared/',root);
const manifest=JSON.parse(await fs.readFile(new URL('screenshots.json',shared),'utf8'));

async function retiredManifest(t,path){
 const bytes=await retiredFile(new URL(path,repository));
 if(bytes===null){
  t.diagnostic(`Retired manifest unavailable: ${path}. Checking retained evidence only.`);
  return null;
 }
 const record=JSON.parse(bytes);
 assert(record && typeof record==='object' && !Array.isArray(record),path);
 return record;
}

test('each capture has one owner and matches the original catalogue and retained bytes',async t=>{
 const verifyRetired=retiredMedia(t);
 const {retiredAssetLocations,...catalogue}=manifest;
 assert.deepEqual(catalogue,await snapshotJSON(new URL('screenshots.json',shared)));
 const scenes=RUNTIME_GUIDE_SYSTEMS.flatMap(s=>s.scenes);
 assert.equal(new Set(scenes).size,scenes.length);
 assert.equal(manifest.images.length,scenes.length*2);
 const retired=[];
 for(const system of RUNTIME_GUIDE_SYSTEMS)for(const width of [390,320])for(const record of systemRecords(manifest,system,width)){
  const file=guideImagePath(record.file);
  assert(file.startsWith(system.directory+'/screenshots/'));
  const url=new URL(file,root);
  if(retiredAssetLocations['docs/game-design/'+file]){
   archiveLink(url,retiredAssetLocations,shared);
   retired.push('docs/game-design/'+file);
   await verifyRetired(url,{sha256:record.sha256});
  }else checkBytes(await fs.readFile(url),{sha256:record.sha256},file);
 }
 assert.equal(retired.length,10);
 assert.deepEqual(retired.sort(),Object.keys(retiredAssetLocations).sort());
 assert.throws(()=>guideImagePath('390-unassigned.png'),/Unassigned/);
});
test('coverage pairs match the generator catalogue and link to the correct archive entries',async()=>{
 const coverage=JSON.parse(await fs.readFile(new URL('screen-coverage.json',shared),'utf8'));
 assert.equal(coverage.pathBase,'..');assert.equal(coverage.capturedAt,manifest.capturedAt);
 assert.deepEqual(coverage.groups.map(g=>g.directory),RUNTIME_GUIDE_SYSTEMS.map(s=>s.directory));
 assert.deepEqual(coverage.retiredAssetLocations,manifest.retiredAssetLocations);
 assert.deepEqual(coverage.entries.map(e=>[e.scene,e.directory,e.images]),RUNTIME_GUIDE_SYSTEMS.flatMap(s=>
  s.scenes.map(scene=>[scene,s.directory,[390,320].map(width=>guideImagePath(`${width}-${scene}.png`))])));
 for(const system of RUNTIME_GUIDE_SYSTEMS){
  const page=new URL(system.directory+'/index.html',root);
  const links=[...(await fs.readFile(page,'utf8')).matchAll(/href="([^"]+)"/g)].map(m=>new URL(m[1],page).href);
  for(const path of Object.keys(coverage.retiredAssetLocations)){
   if(path.startsWith('docs/game-design/'+system.directory+'/'))assert(links.includes(archiveLink(new URL(path,repository))),path);
  }
 }
});
test('root gallery displays the current lobby and map art, linking to all five gameplay folders',async()=>{
 const html=renderGuide(manifest);
 const images=[...html.matchAll(/<img src="([^"]+)"/g)].map(m=>m[1]);
 const homeCapture='../review/home/godot/home-open-stations.webp';
 const routeCapture='../review/route/godot/packing-390.png';
 assert.equal(images.length,2);assert(images.includes(homeCapture));assert(images.includes(routeCapture));
 await fs.access(new URL(routeCapture,root));
 assert(html.includes('home/README.md'));
 await fs.access(new URL(homeCapture,root));
 assert.equal(GUIDE_SYSTEMS.find(s=>s.id==='home').directory,'home');
 assert.equal(html,await fs.readFile(new URL('index.html',root),'utf8'));
 assert.match(html,/<img src="\.\.\/review\/home\/godot\/home-open-stations\.webp"[^>]* width="722" height="844">/);
 const homeFiles=await fs.readdir(new URL('home/',root),{withFileTypes:true});
 assert.equal(homeFiles.some(entry=>entry.isDirectory()),false);
 for(const name of ['README.md','lobby-layout-320.png','lobby-layout-390.png','route-mapping.csv']){
  assert(homeFiles.some(entry=>entry.isFile()&&entry.name===name),name);
 }
 for(const file of ['home/README.md','home/README.md#布局与验证','../review/README.md#界面实采与签收']) {
  assert(html.includes(`href="${file}"`));
  await fs.access(new URL(file.split('#')[0],root));
 }
 for(const name of ['packing','bridge-workshop','star-letter-weaving','star-chart-puzzle','starport-convoy'])assert(html.includes(`gameplay/${name}/README.md`));
 assert(!html.includes('href="screens/'));assert(!html.includes('src="screenshots/'));
});
test('legacy lobby approvals and source hashes agree with the retained motion records',async t=>{
 const verifyRetired=retiredMedia(t);
 const homeArt=new URL('../review/home/legacy-art/',root);
 const concepts=['lobby-first-visit.png','lobby-return-visit.png'];
 const guide=(await snapshot(new URL('README.md',homeArt))).toString();
 const art=await snapshotJSON(new URL('manifest.json',homeArt));
 assert.equal(art.deviceRun,false);
 assert.deepEqual(art.frames.map(({file,visit})=>[file,visit]),[[concepts[0],'first'],[concepts[1],'return']]);
 await assert.rejects(fs.access(new URL('index.html',homeArt)),{code:'ENOENT'});
 await assert.rejects(fs.access(new URL('sizes/',homeArt)),{code:'ENOENT'});
 const life=JSON.parse(await fs.readFile(new URL('art/source/home/handmade/working-dock/life/manifest.json',repository)));
 assert.equal(life.master,'docs/review/home/legacy-art/'+concepts[0]);
 assert.equal(life.masterSha256,art.frames[0].sha256);
 assert.deepEqual(art.motionReference.videos.map(v=>v.art),concepts);
 for(const {file,width,height,sha256,kind,userArtApproval} of art.frames) {
  assert.equal(kind,'approved-art-concept',file);
  assert.equal(userArtApproval,true,file);
  assert(height>width,file);
  await verifyRetired(new URL(file,homeArt),{width,height,sha256});
  assert(guide.includes(`](${file})`),file);
 }
});
test('approved three-island sheets match the idle preview crop geometry',async t=>{
 const verifyRetired=retiredMedia(t);
 const archive=new URL('../review/home/concept-archive/',root);
 const archiveManifest=await snapshotJSON(new URL('manifest.json',archive));
 const notes=(await snapshot(new URL('README.md',archive))).toString();
 assert.equal(archiveManifest.deviceRun,false);
 assert.deepEqual(archiveManifest.frames.map(frame=>frame.file),['lobby-first-visit.png','lobby-return-visit.png']);
 const idle=await retiredManifest(t,'assets/art/journal-source/home/handmade/lobby-idle/manifest.json');
 if(idle){
  assert.deepEqual(idle.sources,archiveManifest.frames.map(({file,sha256})=>({file:`docs/review/home/concept-archive/${file}`,sha256})));
 }
 for(const {file,width,height,sha256,sourceMaster,panels,userArtApproval} of archiveManifest.frames){
  assert.equal(userArtApproval,true);
  assert(notes.includes(`](${file})`));
  await verifyRetired(new URL(file,archive),{width,height,sha256});
  assert.deepEqual([width,height],[1220,1004],file);
  assert.deepEqual([sourceMaster.width,sourceMaster.height],[941,1671],file);
  assert.match(sourceMaster.sha256,/^[a-f0-9]{64}$/,file);
  assert.deepEqual(panels.map(panel=>panel.viewport),[[320,568],[390,844],[430,932]],file);
  assert.deepEqual(panels.map(panel=>panel.sheetBox),[[20,52,320,568],[360,52,390,844],[770,52,430,932]],file);
  assert.deepEqual(panels.map(panel=>panel.contentBox),[[0,0,320,568],[0,63,390,693],[0,71,430,764]],file);
  assert.deepEqual(panels.map(panel=>panel.contentBox),Object.values(LAYOUTS).map(l=>[0,l.top,l.width,l.artHeight]));
  for(const panel of panels)assert.match(panel.sourceSha256,/^[a-f0-9]{64}$/,file);
 }
});
test('gameplay UI art retains its provenance hashes',async()=>{
 for(const name of ['bridge-workshop','star-letter-weaving','star-chart-puzzle','starport-convoy']){
  const directory=new URL(`gameplay/${name}/ui-art/`,root);
  const source=JSON.parse(await fs.readFile(new URL('manifest.json',directory),'utf8'));
  for(const frame of source.frames){
   const bytes=await fs.readFile(new URL(frame.file,directory));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),frame.sha256,`${name}/${frame.file}`);
  }
 }
});
test('the archived home atlas keeps six states at two sizes outside current design and runtime captures',async t=>{
 const verifyRetired=retiredMedia(t);
 const home=GUIDE_SYSTEMS.find(s=>s.id==='home');
 assert.equal(home.source,'design-concept');
 assert(!RUNTIME_GUIDE_SYSTEMS.some(s=>s.id==='home'));
 const scenes=['home','home-living','home-progress','home-chapter','home-complete','home-save-protected'];
 assert(!manifest.images.some(r=>scenes.some(s=>r.file===`390-${s}.png`||r.file===`320-${s}.png`)));
 const directory=new URL('../review/home/design-atlas/',root);
 const design=await snapshotJSON(new URL('manifest.json',directory));
 const html=(await snapshot(new URL('index.html',directory),relocated)).toString();
 const links=[...html.matchAll(/href="([^"]+)"/g)].map(m=>new URL(m[1],directory).href);
 async function verifyImage(file,record){
  const url=new URL(file,directory);
  assert(links.includes(archiveLink(url)),file);
  await verifyRetired(url,record);
 }
 assert.equal(design.kind,'generated-design');assert.equal(design.capturedAt,undefined);
 assert.equal(design.images.length,scenes.length*2);
 assert.equal(new Set(design.images.map(r=>r.source)).size,12);
 await verifyRetired(new URL(design.approvedBase,directory),{sha256:design.baseSha256});
 for(const scene of scenes)for(const width of [390,320]){
  const r=design.images.find(r=>r.file===`${width}-${scene}.png`);assert(r);
  assert.deepEqual(r.pixelSize,[width*2,(width===390?844:568)*2]);
  assert.equal(r.source,'../../../../assets/art/reference/home-state-atlas/'+r.file);
  await verifyImage('screenshots/'+r.file,{sha256:r.sha256,width:r.pixelSize[0],height:r.pixelSize[1]});
  await verifyRetired(new URL(r.source,directory),{sha256:r.sourceSha256});
 }
 const cover=await snapshotJSON(new URL('cover.json',directory),relocated);
 assert.equal(cover.source,'screenshots/390-home-chapter.png');assert.equal(cover.kind,'generated-design');
 assert.equal(cover.sha256,design.images.find(r=>'screenshots/'+r.file===cover.source).sha256);
 archiveLink(new URL(cover.source,directory),cover.retiredAssetLocations,directory);
 await verifyImage('cover.png',cover);
 for(const sheet of ['states-sheet.png','sizes-sheet.png'])await verifyImage(sheet,{width:1060});
});

test('route and settings keep their current flows and two sizes at the module root',async()=>{
 const system=GUIDE_SYSTEMS.find(s=>s.id==='route');
 assert.equal(system.source,'design-concept');
 assert.equal(system.directory,'route');
 assert(!RUNTIME_GUIDE_SYSTEMS.some(s=>s.id==='route'));
 assert(!manifest.images.some(r=>/^(390|320)-route-/.test(r.file)));
 const html=renderGuide(manifest);
 for(const file of ['README.md','README.md#百关选关页低保真','README.md#布局与操作']){
  assert(html.includes(`"route/${file}"`),file);
  const route=await fs.readFile(new URL(`route/${file}`,root),'utf8');
  if(file.includes('#'))assert(route.includes('## '+file.split('#')[1]),file);
 }
 for(const [module,prefix,panels] of [['route','shared-selection',5],['settings','settings-context',4]]){
  const directory=new URL(`${module}/`,root);
  const entries=await fs.readdir(directory,{withFileTypes:true});
  assert(!entries.some(entry=>entry.isDirectory()),module);
  for(const [width,height] of [[320,568],[390,844]]){
   const file=`${prefix}-${width}.png`;
   const bytes=await fs.readFile(new URL(file,directory));
   assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[panels*(width+18)+18,height+54],file);
  }
 }
 for(const [module,heading] of [['settings','共用设置组件'],['loading','加载与抵港状态']]){
  const guide=await fs.readFile(new URL(`${module}/README.md`,root),'utf8');
  assert(guide.includes(`## ${heading}`),module);
 }
});

test('departure exports match the four original static references',async t=>{
 const directory=new URL('art/concepts/route/packing/departure/',repository);
 const notes=(await snapshot(new URL('README.md',directory))).toString();
 for(const name of ['320.png','390.png','sizes.png','style.jpg']){
  const file='packing-departure-'+name,url=new URL(file,directory);
  assert(notes.includes(`](${file})`),file);
  checkBytes(await fs.readFile(url),{sha256:createHash('sha256').update(await snapshot(url)).digest('hex')},file);
 }
 const departure=await retiredManifest(t,'assets/art/reference/route-packing-departure/manifest.json');
 if(departure){
  assert(departure.exports.length);
  for(const item of departure.exports){
   assert(item.file.startsWith('art/concepts/route/packing/departure/'));
   checkBytes(await fs.readFile(new URL(item.file,repository)),{sha256:item.sha256},item.file);
  }
 }
});

test('three extension atlases use original art and same-state scale checks outside design folders',async()=>{
 const repo=new URL('../../',root);
 for(const name of ['bridge-workshop','star-letter-weaving','starport-convoy']){
  const design=new URL(`gameplay/${name}/`,root);
  const tool=new URL(`demo/tools/gameplay-art-review/${name}/`,repo);
  const readJSON=async url=>JSON.parse(await fs.readFile(url,'utf8'));
  await assert.rejects(fs.access(new URL('screens/',design)),{code:'ENOENT'});
  await fs.access(new URL('README.md',design));
  await fs.access(new URL('ui-art/manifest.json',design));
  const spec=await readJSON(new URL('spec.json',tool));
  const evidence=await readJSON(new URL(`docs/review/gameplay/${name}/design-atlas-evidence.json`,repo));
  assert.equal(spec.deviceRun,false);
  assert.equal(spec.sizeMode,'same-master-scale-check');
  assert.equal(spec.state,evidence.originalManifest.state);
  assert.equal(evidence.originalManifest.stateAndSizeSheetsCurrentForMaster,false);
  const master=await fs.readFile(new URL(spec.master,repo));
  assert.equal(createHash('sha256').update(master).digest('hex'),evidence.originalManifest.masterSha256);
  for(const region of spec.regions){
   const [x,y,w,h]=region.rect;
   assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=master.readUInt32BE(16)&&y+h<=master.readUInt32BE(20));
   assert(region.states.length);
  }
  const sizes=await fs.readFile(new URL('sizes-sheet.html',tool),'utf8');
  const refs=[...sizes.matchAll(/<img src="([^"]+)"/g)].map(m=>new URL(m[1],tool).href);
  const masterURL=new URL(spec.master,repo).href;
  assert.deepEqual(refs,[masterURL,masterURL]);
 }
});

test('star chart retains independent three-size design evidence with original hashes',async t=>{
 const verifyRetired=retiredMedia(t);
 const designRoot=new URL('gameplay/star-chart-puzzle/',root);
 const repo=new URL('../../',root);
 const archive=new URL('docs/review/gameplay/star-chart-puzzle/design-atlas/',repo);
 const originalPrefix='docs/game-design/gameplay/star-chart-puzzle/screens/';
 const archivePrefix='docs/review/gameplay/star-chart-puzzle/design-atlas/';
 const readJSON=file=>snapshotJSON(new URL(file,archive));
 const design=await readJSON('manifest.json'),spec=await readJSON('spec.json');
 const report=await readJSON('export-report.json'),table=await readJSON('state-table.json');
 await assert.rejects(fs.access(new URL('screens/',designRoot)),{code:'ENOENT'});
 assert.equal(design.kind,'design-atlas-not-game-runtime');assert.equal(design.deviceRun,false);assert.equal(design.capturedAt,undefined);
 assert.equal(spec.kind,'deterministic-responsive-design-specification');assert.equal(spec.deviceRun,false);
 assert.equal(design.sizeMode,'independent-native-layout');assert.equal(design.sizeMode,spec.sizeMode);
 assert.equal(design.state,spec.state);assert.equal(design.master,spec.master);
 assert.deepEqual(design.targets,[[320,568],[390,844],[430,932]]);assert.deepEqual(design.targets,spec.targets);
 const cover=await snapshot(new URL('cover.png',archive));
 checkBytes(cover,{sha256:design.masterSha256},'cover.png');
 checkBytes(await fs.readFile(new URL('ui-art/traditional.png',designRoot)),{sha256:design.masterSha256},'traditional.png');
 assert.equal(design.originalArtifactDirectory,originalPrefix);
 const {retiredAssetLocations,...migrated}=await snapshotJSON(new URL('manifest.json',archive),relocated);
 assert.deepEqual(migrated,design);
 assert.equal(report.images.length,131);
 assert.equal(Object.keys(retiredAssetLocations).length,report.images.length);
 for(const item of design.artifacts){
  assert(item.file.startsWith(archivePrefix));
  const url=new URL(item.file,repo);
  if(!retiredAssetLocations[item.file]){
   checkBytes(await snapshot(url),item,item.file);
   continue;
  }
  archiveLink(url,retiredAssetLocations,archive);
  const image=report.images.find(i=>archivePrefix+i.file===item.file);
  assert(image,item.file);
  assert.deepEqual([item.sha256,item.width,item.height],[image.sha256,image.width,image.height],item.file);
  await verifyRetired(url,item);
 }
 assert.equal(design.stateCount,table.states.length);assert.equal(design.groupCount,table.groups.length);
 assert.equal(report.kind,'design-preview-not-game-runtime');assert.equal(report.deviceRun,false);
 assert.equal(report.states,table.states.length);assert.equal(report.groups,table.groups.length);
 const sizes=(await snapshot(new URL('sizes-sheet.html',archive))).toString();
 const refs=[...sizes.matchAll(/<img[^>]+src="([^"]+)"/g)].map(m=>m[1]);
 for(const state of ['j04-initial','j21-initial','hint-revealed'])for(const [width,height] of spec.targets){
  const image=report.images.find(r=>r.kind==='full'&&r.state===state&&r.canvasWidth===width&&r.canvasHeight===height);
  assert(image,`${state} ${width}×${height}`);
  assert(refs.includes(image.file),image.file);
  assert.deepEqual([image.width,image.height],[width,height]);
  assert.equal(design.artifacts.find(a=>a.file===archivePrefix+image.file)?.sha256,image.sha256);
 }
 assert.equal(design.stateAndSizeSheetsCurrentForMaster,false);assert.equal(design.userArtApproval,false);
 const tool=new URL('demo/tools/star-chart-art-review/',repo);
 for(const file of ['index.html','preview.html','preview.mjs','cut-proof.html','cut-proof.mjs','spec.json','state-table.json'])await fs.access(new URL(file,tool));
});

test('prototype verification captures cannot silently overwrite design folders',async()=>{
 const tests=new URL('./',import.meta.url);
 for(const file of ['bridge-workshop-browser.mjs','fusion-signal-browser.mjs','starport-convoy-browser.mjs','starport-convoy-release-browser.mjs','starport-convoy-layout-browser.mjs']){
  const code=await fs.readFile(new URL(file,tests),'utf8');assert(code.includes('runtimeCaptureDirectory'),file);assert(!/out(?:put)?\s*=.*docs\/game-design/.test(code),file);
 }
});


test('packing sample keeps design art, review evidence and tool templates in separate owners',async t=>{
 const packingRoot=new URL('gameplay/packing/',root);
 const art=new URL('ui-art/',packingRoot);
 const repo=new URL('../../',root);
 const packing=GUIDE_SYSTEMS.find(s=>s.id==='play');
 assert.equal(packing.source,'design-concept');
 assert.equal(packing.directory,'gameplay/packing/ui-art');
 assert(!RUNTIME_GUIDE_SYSTEMS.includes(packing));
 assert.throws(()=>guideImagePath('390-play-4.png'),/Unassigned/);
 for(const legacy of ['screens/','production/'])await assert.rejects(fs.access(new URL(legacy,packingRoot)),{code:'ENOENT'});
 await fs.access(new URL('README.md',packingRoot));

 const design=JSON.parse(await fs.readFile(new URL('manifest.json',art),'utf8'));
 const evidence=JSON.parse(await fs.readFile(new URL('docs/review/gameplay/packing/design-atlas-evidence.json',repo),'utf8'));
 const original=evidence.originalManifest;
 assert.equal(design.source,'assets/art/reference/packing-sample/manifest.json');
 assert.equal(design.source,original.source);
 assert.equal(design.userArtApproval,false);
 assert.equal(original.stateAndSizeSheetsCurrentForMaster,false);
 assert.equal(original.masterSha256,design.frames.find(item=>item.file==='board.png').sha256);
 assert.equal(original.masterSha256,evidence.originalCover.sha256);
 assert.deepEqual(original.artifacts.find(item=>item.role==='regional-state-specification').inputs,
  design.details.map(item=>item.file.replace('docs/game-design/gameplay/packing/','../')));
 for(const [items,base] of [[design.frames,art],[design.details,repo]]){
  for(const item of items){
   checkBytes(await fs.readFile(new URL(item.file,base)),item,item.file);
   if(item.source)await fs.access(new URL(item.source,repo));
  }
 }
 const source=await retiredManifest(t,design.source);
 if(source){
  assert.equal(source.coverSource.sha256,original.masterSha256);
  for(const item of [source.coverSource,...source.artifacts]){
   checkBytes(await retiredFile(new URL(item.file,repo)),item,item.file);
   if(item.source)assert(await retiredFile(new URL(item.source,repo)),item.source);
  }
 }
 const templates=new URL('demo/tools/packing-art-review/',repo);
 for(const file of ['component-states','partner-actions','cabin-motion','guidance','system-overlays','layout-check','sizes-sheet','states-sheet']){
  await fs.access(new URL(file+'.html',templates));
 }
 await fs.access(new URL('godot/scenes/packing/packing_board.gd',repo));
 assert.equal(evidence.kind,'historical-packing-design-atlas');
 assert.equal(evidence.reports['review-supplement/layout-validation.json'].checks.length,8);
 const script=await fs.readFile(new URL('gameplay-design-atlas.mjs',import.meta.url),'utf8');
 assert(!script.includes('replaced-inventory.json'));
 assert(!script.includes("'packing'"),'extension renderer does not regenerate packing');
});
