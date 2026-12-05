import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {relative} from 'node:path';
import {promisify} from 'node:util';
import {GUIDE_SYSTEMS,RUNTIME_GUIDE_SYSTEMS,guideImagePath,systemRecords} from './current-guide-systems.mjs';
import {renderGuide} from './current-guide-page.mjs';
const root=new URL('../../docs/game-design/',import.meta.url);
const repository=new URL('../../',root);
const archiveTag='archive-before-godot-only-cleanup';
const archiveIndex=await fs.readFile(new URL('../maintenance/repo-cleanup-audit.md',root),'utf8');
const archiveAnchors=new Map(
 [...archiveIndex.matchAll(/<a id="(archive-\d+)"><\/a>`([^`]+)`/g)].map(([,id,file])=>[file,id])
);
const runGit=promisify(execFile);

function archivePath(url){
 const path=relative(fileURLToPath(repository),fileURLToPath(url));
 return {path,anchor:archiveAnchors.get(path)};
}

async function readSnapshot(path){
 const {stdout}=await runGit('git',['show',archiveTag+':'+path],{
  cwd:fileURLToPath(repository),encoding:'buffer',maxBuffer:16*1024*1024,
 });
 return stdout;
}

async function readArchivedEvidence(url){
 try{
  return await fs.readFile(url);
 }catch(error){
  const {path,anchor}=archivePath(url);
  if(error.code!=='ENOENT'||!anchor)throw error;
  return readSnapshot(path);
 }
}
const manifest=JSON.parse(await fs.readFile(new URL('shared/screenshots.json',root),'utf8'));
test('every captured state has one owner and preserves the recorded image bytes',async()=>{
 const scenes=RUNTIME_GUIDE_SYSTEMS.flatMap(s=>s.scenes);
 assert.equal(new Set(scenes).size,scenes.length);
 assert.equal(manifest.images.length,scenes.length*2);
 for(const system of RUNTIME_GUIDE_SYSTEMS)for(const width of [390,320])for(const record of systemRecords(manifest,system,width)){
  const file=guideImagePath(record.file);
  assert(file.startsWith(system.directory+'/screenshots/'));
  const bytes=await readArchivedEvidence(new URL(file,root));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,file);
 }
 assert.throws(()=>guideImagePath('390-unassigned.png'),/Unassigned/);
});
test('coverage paths resolve from the documented base and match the generator catalogue',async()=>{
 const coverage=JSON.parse(await fs.readFile(new URL('shared/screen-coverage.json',root),'utf8'));
 assert.equal(coverage.pathBase,'..');assert.equal(coverage.capturedAt,manifest.capturedAt);
 assert.deepEqual(coverage.groups.map(g=>g.directory),RUNTIME_GUIDE_SYSTEMS.map(s=>s.directory));
 for(const entry of coverage.entries)for(const image of entry.images)await readArchivedEvidence(new URL(image,root));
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
 const homeArt=new URL('../review/home/legacy-art/',root);
 const concepts=['lobby-first-visit.png','lobby-return-visit.png'];
 const guide=await fs.readFile(new URL('README.md',homeArt),'utf8');
 const art=JSON.parse(await fs.readFile(new URL('manifest.json',homeArt),'utf8'));
 assert.equal(art.deviceRun,false);
 assert.deepEqual(art.frames.map(({file,visit})=>[file,visit]),[[concepts[0],'first'],[concepts[1],'return']]);
 await assert.rejects(fs.access(new URL('index.html',homeArt)),{code:'ENOENT'});
 await assert.rejects(fs.access(new URL('sizes/',homeArt)),{code:'ENOENT'});
 assert.deepEqual((await fs.readdir(homeArt)).filter(file=>file.endsWith('-visit.png')).sort(),concepts);
 for(const {file,width,height,sha256,kind,userArtApproval} of art.frames) {
  assert.equal(kind,'approved-art-concept',file);
  assert.equal(userArtApproval,true,file);
  assert(height>width,file);
  const bytes=await fs.readFile(new URL(file,homeArt));
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height],file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,file);
  assert(guide.includes(`](${file})`),file);
 }
 assert.match(html,/<img src="\.\.\/review\/home\/godot\/home-open-stations\.webp"[^>]* width="722" height="844">/);
 const homeFiles=await fs.readdir(new URL('home/',root),{withFileTypes:true});
 assert.equal(homeFiles.some(entry=>entry.isDirectory()),false);
 for(const name of ['PRD.md','lobby-flow.md','route-migration.md','route-mapping.csv']){
  assert(homeFiles.some(entry=>entry.isFile()&&entry.name===name),name);
 }
 for(const file of ['home/README.md','home/lobby-flow.md','../review/home/godot/README.md']) {
  assert(html.includes(`href="${file}"`));
  await fs.access(new URL(file.split('#')[0],root));
 }
 for(const name of ['packing','bridge-workshop','star-letter-weaving','star-chart-puzzle','starport-convoy'])assert(html.includes(`gameplay/${name}/README.md`));
 assert(!html.includes('href="screens/'));assert(!html.includes('src="screenshots/'));
});
test('the archived three-island sheets preserve crop geometry and idle-preview provenance',async()=>{
 const archive=new URL('../review/home/concept-archive/',root);
 const repo=new URL('../../',root);
 const archiveManifest=JSON.parse(await fs.readFile(new URL('manifest.json',archive),'utf8'));
 const idle=JSON.parse(await fs.readFile(new URL('assets/art/journal-source/home/handmade/lobby-idle/manifest.json',repo),'utf8'));
 assert.deepEqual(archiveManifest.frames.map(frame=>frame.file),['lobby-first-visit.png','lobby-return-visit.png']);
 assert.deepEqual(idle.sources,archiveManifest.frames.map(({file,sha256})=>({file:`docs/review/home/concept-archive/${file}`,sha256})));
 for(const {file,width,height,sha256,sourceMaster,panels} of archiveManifest.frames){
  const bytes=await fs.readFile(new URL(file,archive));
  assert.deepEqual([width,height],[1220,1004],file);
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width,height],file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sha256,file);
  assert.deepEqual([sourceMaster.width,sourceMaster.height],[941,1671],file);
  assert.match(sourceMaster.sha256,/^[a-f0-9]{64}$/,file);
  assert.deepEqual(panels.map(panel=>panel.viewport),[[320,568],[390,844],[430,932]],file);
  assert.deepEqual(panels.map(panel=>panel.sheetBox),[[20,52,320,568],[360,52,390,844],[770,52,430,932]],file);
  assert.deepEqual(panels.map(panel=>panel.contentBox),[[0,0,320,568],[0,63,390,693],[0,71,430,764]],file);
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
test('the archived home atlas keeps six states at two sizes outside current design and runtime captures',async()=>{
 const home=GUIDE_SYSTEMS.find(s=>s.id==='home');
 assert.equal(home.source,'design-concept');
 assert(!RUNTIME_GUIDE_SYSTEMS.some(s=>s.id==='home'));
 const scenes=['home','home-living','home-progress','home-chapter','home-complete','home-save-protected'];
 assert(!manifest.images.some(r=>scenes.some(s=>r.file===`390-${s}.png`||r.file===`320-${s}.png`)));
 const directory=new URL('../review/home/design-atlas/',root);
 const design=JSON.parse(await fs.readFile(new URL('manifest.json',directory),'utf8'));
 assert.equal(design.kind,'generated-design');assert.equal(design.capturedAt,undefined);
 assert.equal(design.images.length,scenes.length*2);
 assert.equal(new Set(design.images.map(r=>r.source)).size,12);
 const base=await fs.readFile(new URL(design.approvedBase,directory));
 assert.equal(createHash('sha256').update(base).digest('hex'),design.baseSha256);
 for(const scene of scenes)for(const width of [390,320]){
  const r=design.images.find(r=>r.file===`${width}-${scene}.png`);assert(r);
  const bytes=await readArchivedEvidence(new URL('screenshots/'+r.file,directory));
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width*2,(width===390?844:568)*2]);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),r.sha256);
  const source=await readArchivedEvidence(new URL(r.source,directory));
  assert.equal(createHash('sha256').update(source).digest('hex'),r.sourceSha256);
 }
 const cover=JSON.parse(await fs.readFile(new URL('cover.json',directory),'utf8'));
 assert.equal(cover.source,'screenshots/390-home-chapter.png');assert.equal(cover.kind,'generated-design');
 assert.deepEqual(await readArchivedEvidence(new URL('cover.png',directory)),await readArchivedEvidence(new URL(cover.source,directory)));
 for(const sheet of ['states-sheet.png','sizes-sheet.png']){
  const bytes=await readArchivedEvidence(new URL(sheet,directory));assert.equal(bytes.readUInt32BE(16),1060);
 }
});

test('route and settings keep their current flows and two sizes at the module root',async()=>{
 const system=GUIDE_SYSTEMS.find(s=>s.id==='route');
 assert.equal(system.source,'design-concept');
 assert.equal(system.directory,'route');
 assert(!RUNTIME_GUIDE_SYSTEMS.some(s=>s.id==='route'));
 assert(!manifest.images.some(r=>/^(390|320)-route-/.test(r.file)));
 const html=renderGuide(manifest);
 for(const file of ['README.md','map-layout.md','route-flow.md']){
  assert(html.includes(`"route/${file}"`),file);
  await fs.access(new URL(`route/${file}`,root));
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
 await fs.access(new URL('settings/flow.md',root));
 const repo=new URL('../../',root);
 const departure=JSON.parse(await fs.readFile(new URL('assets/art/reference/route-packing-departure/manifest.json',repo),'utf8'));
 for(const exportFile of departure.exports){
  assert(exportFile.file.startsWith('art/concepts/route/packing/departure/'));
  const bytes=await fs.readFile(new URL(exportFile.file,repo));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),exportFile.sha256,exportFile.file);
 }
});

test('three extension atlases use original art and same-state scale checks outside design folders',async()=>{
 const repo=new URL('../../',root);
 for(const name of ['bridge-workshop','star-letter-weaving','starport-convoy']){
  const design=new URL(`gameplay/${name}/`,root);
  const tool=new URL(`demo/tools/gameplay-art-review/${name}/`,repo);
  const readJSON=async url=>JSON.parse(await fs.readFile(url,'utf8'));
  await assert.rejects(fs.access(new URL('screens/',design)),{code:'ENOENT'});
  await fs.access(new URL('planning/ui-states.md',design));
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

test('star chart retains independent three-size design evidence with original hashes',async()=>{
 const designRoot=new URL('gameplay/star-chart-puzzle/',root);
 const repo=new URL('../../',root);
 const archive=new URL('docs/review/gameplay/star-chart-puzzle/design-atlas/',repo);
 const originalPrefix='docs/game-design/gameplay/star-chart-puzzle/screens/';
 const archivePrefix='docs/review/gameplay/star-chart-puzzle/design-atlas/';
 const readJSON=async file=>JSON.parse(await fs.readFile(new URL(file,archive),'utf8'));
 const design=await readJSON('manifest.json'),spec=await readJSON('spec.json');
 const report=await readJSON('export-report.json'),table=await readJSON('state-table.json');
 await assert.rejects(fs.access(new URL('screens/',designRoot)),{code:'ENOENT'});
 assert.equal(design.kind,'design-atlas-not-game-runtime');assert.equal(design.deviceRun,false);assert.equal(design.capturedAt,undefined);
 assert.equal(spec.kind,'deterministic-responsive-design-specification');assert.equal(spec.deviceRun,false);
 assert.equal(design.sizeMode,'independent-native-layout');assert.equal(design.sizeMode,spec.sizeMode);
 assert.equal(design.state,spec.state);assert.equal(design.master,spec.master);
 assert.deepEqual(design.targets,[[320,568],[390,844],[430,932]]);assert.deepEqual(design.targets,spec.targets);
 const cover=await fs.readFile(new URL('cover.png',archive));
 assert.equal(createHash('sha256').update(cover).digest('hex'),design.masterSha256);
 assert.equal(design.originalArtifactDirectory,originalPrefix);
 for(const item of design.artifacts){
  assert(item.file.startsWith(archivePrefix));
  const bytes=/\.(?:html|json)$/.test(item.file)
   ?await readSnapshot(item.file)
   :await readArchivedEvidence(new URL(item.file,repo));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256,item.file);
  assert.equal(bytes.length,item.bytes,item.file);
  if(item.file.endsWith('.png'))assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[item.width,item.height],item.file);
 }
 assert.equal(design.stateCount,table.states.length);assert.equal(design.groupCount,table.groups.length);
 assert.equal(report.kind,'design-preview-not-game-runtime');assert.equal(report.deviceRun,false);
 assert.equal(report.states,table.states.length);assert.equal(report.groups,table.groups.length);
 const sizes=await fs.readFile(new URL('sizes-sheet.html',archive),'utf8');
 const refs=[...sizes.matchAll(/<img[^>]+src="([^"]+)"/g)].map(m=>m[1]);
 for(const state of ['j04-initial','j21-initial','hint-revealed'])for(const [width,height] of spec.targets){
  const image=report.images.find(r=>r.kind==='full'&&r.state===state&&r.canvasWidth===width&&r.canvasHeight===height);
  assert(image,`${state} ${width}×${height}`);
  const {anchor}=archivePath(new URL(image.file,archive));
  assert(refs.includes(image.file)||(anchor&&sizes.includes('#'+anchor)),image.file);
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


test('packing sample keeps design art, review evidence and tool templates in separate owners',async()=>{
 const packingRoot=new URL('gameplay/packing/',root);
 const art=new URL('ui-art/',packingRoot);
 const repo=new URL('../../',root);
 const packing=GUIDE_SYSTEMS.find(s=>s.id==='play');
 assert.equal(packing.source,'design-concept');
 assert.equal(packing.directory,'gameplay/packing/ui-art');
 assert(!RUNTIME_GUIDE_SYSTEMS.includes(packing));
 assert.throws(()=>guideImagePath('390-play-4.png'),/Unassigned/);
 for(const legacy of ['screens/','production/'])await assert.rejects(fs.access(new URL(legacy,packingRoot)),{code:'ENOENT'});
 await fs.access(new URL('planning/PRD.md',packingRoot));

 const design=JSON.parse(await fs.readFile(new URL('manifest.json',art),'utf8'));
 const source=JSON.parse(await fs.readFile(new URL('assets/art/reference/packing-sample/manifest.json',repo),'utf8'));
 for(const [items,base] of [[design.frames,art],[[source.coverSource,...source.artifacts],repo]]){
  for(const item of items){
   const bytes=await fs.readFile(new URL(item.file,base));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256,item.file);
   assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[item.width,item.height],item.file);
  }
 }
 assert.equal(source.coverSource.sha256,design.frames.find(item=>item.file==='board.png').sha256);
 for(const item of source.artifacts.filter(item=>item.source))await fs.access(new URL(item.source,repo));
 const templates=new URL('demo/tools/packing-art-review/',repo);
 for(const file of ['component-states','partner-actions','cabin-motion','guidance','system-overlays','layout-check','sizes-sheet','states-sheet']){
  await fs.access(new URL(file+'.html',templates));
 }
 await fs.access(new URL('docs/dev/gameplay/packing/README.md',repo));
 const evidence=JSON.parse(await fs.readFile(new URL('docs/review/gameplay/packing/design-atlas-evidence.json',repo),'utf8'));
 assert.equal(evidence.kind,'historical-packing-design-atlas');
 assert.equal(evidence.reports['review-supplement/layout-validation.json'].checks.length,8);
 const script=await fs.readFile(new URL('gameplay-design-atlas.mjs',import.meta.url),'utf8');
 assert(!script.includes('replaced-inventory.json'));
 assert(!script.includes("'packing'"),'extension renderer does not regenerate packing');
});
