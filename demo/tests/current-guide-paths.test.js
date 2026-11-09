import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {GUIDE_SYSTEMS,RUNTIME_GUIDE_SYSTEMS,guideImagePath,systemRecords} from './current-guide-systems.mjs';
import {renderGuide} from './current-guide-page.mjs';
const root=new URL('../../docs/game-design/',import.meta.url);
const manifest=JSON.parse(await fs.readFile(new URL('shared/screenshots.json',root),'utf8'));
test('every captured state has one owner and preserves the recorded image bytes',async()=>{
 const scenes=RUNTIME_GUIDE_SYSTEMS.flatMap(s=>s.scenes);
 assert.equal(new Set(scenes).size,scenes.length);
 assert.equal(manifest.images.length,scenes.length*2);
 for(const system of RUNTIME_GUIDE_SYSTEMS)for(const width of [390,320])for(const record of systemRecords(manifest,system,width)){
  const file=guideImagePath(record.file);
  assert(file.startsWith(system.directory+'/screenshots/'));
  const bytes=await fs.readFile(new URL(file,root));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),record.sha256,file);
 }
 assert.throws(()=>guideImagePath('390-unassigned.png'),/Unassigned/);
});
test('coverage paths resolve from the documented base and match the generator catalogue',async()=>{
 const coverage=JSON.parse(await fs.readFile(new URL('shared/screen-coverage.json',root),'utf8'));
 assert.equal(coverage.pathBase,'..');assert.equal(coverage.capturedAt,manifest.capturedAt);
 assert.deepEqual(coverage.groups.map(g=>g.directory),RUNTIME_GUIDE_SYSTEMS.map(s=>s.directory));
 for(const entry of coverage.entries)for(const image of entry.images)await fs.access(new URL(image,root));
});
test('root gallery displays only lobby and map screenshots, linking to all five gameplay folders',()=>{
 const html=renderGuide(manifest);
 const images=[...html.matchAll(/<img src="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(images.length,2);assert(images.some(p=>p.startsWith('home/')));assert(images.some(p=>p.startsWith('route/')));
 assert(images.includes('home/concepts/clean-lobby.png'));assert(html.includes('home/runtime/index.html'));
 assert.equal(GUIDE_SYSTEMS.find(s=>s.id==='home').directory,'home/runtime');
 for(const name of ['packing','bridge-workshop','star-letter-weaving','star-chart-puzzle','starport-convoy'])assert(html.includes(`gameplay/${name}/README.md`));
 assert(!html.includes('href="screens/'));assert(!html.includes('src="screenshots/'));
});
test('gameplay UI art and moved route concepts retain their provenance hashes',async()=>{
 for(const name of ['bridge-workshop','star-letter-weaving','star-chart-puzzle','starport-convoy']){
  const directory=new URL(`gameplay/${name}/ui-art/`,root);
  const source=JSON.parse(await fs.readFile(new URL('manifest.json',directory),'utf8'));
  for(const frame of source.frames){
   const bytes=await fs.readFile(new URL(frame.file,directory));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),frame.sha256,`${name}/${frame.file}`);
  }
 }
});
test('home atlas keeps six states at two sizes, with generated sources separate from runtime captures',async()=>{
 const home=GUIDE_SYSTEMS.find(s=>s.id==='home');
 assert.equal(home.source,'design-concept');
 assert(!RUNTIME_GUIDE_SYSTEMS.some(s=>s.id==='home'));
 assert(!manifest.images.some(r=>home.scenes.some(s=>r.file===`390-${s}.png`||r.file===`320-${s}.png`)));
 const directory=new URL('home/runtime/',root);
 const design=JSON.parse(await fs.readFile(new URL('manifest.json',directory),'utf8'));
 assert.equal(design.kind,'generated-design');assert.equal(design.capturedAt,undefined);
 assert.equal(design.images.length,home.scenes.length*2);
 assert.equal(new Set(design.images.map(r=>r.source)).size,12);
 const base=await fs.readFile(new URL(design.approvedBase,directory));
 assert.equal(createHash('sha256').update(base).digest('hex'),design.baseSha256);
 for(const scene of home.scenes)for(const width of [390,320]){
  const r=design.images.find(r=>r.file===`${width}-${scene}.png`);assert(r);
  const bytes=await fs.readFile(new URL('screenshots/'+r.file,directory));
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[width*2,(width===390?844:568)*2]);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),r.sha256);
  const source=await fs.readFile(new URL(r.source,directory));
  assert.equal(createHash('sha256').update(source).digest('hex'),r.sourceSha256);
 }
 const cover=JSON.parse(await fs.readFile(new URL('cover.json',directory),'utf8'));
 assert.equal(cover.source,'screenshots/390-home-chapter.png');assert.equal(cover.kind,'generated-design');
 assert.deepEqual(await fs.readFile(new URL('cover.png',directory)),await fs.readFile(new URL(cover.source,directory)));
 for(const sheet of ['states-sheet.png','sizes-sheet.png']){
  const bytes=await fs.readFile(new URL(sheet,directory));assert.equal(bytes.readUInt32BE(16),1060);
 }
});

test('route atlas replaces old states without changing the shared master or runtime provenance',async()=>{
 const system=GUIDE_SYSTEMS.find(s=>s.id==='route');
 assert.equal(system.source,'design-concept');
 assert(!RUNTIME_GUIDE_SYSTEMS.some(s=>s.id==='route'));
 assert(!manifest.images.some(r=>/^(390|320)-route-/.test(r.file)));
 const directory=new URL('route/',root);
 const design=JSON.parse(await fs.readFile(new URL('manifest.json',directory),'utf8'));
 assert.equal(design.kind,'composed-design');assert.equal(design.deviceRun,false);assert.equal(design.capturedAt,undefined);
 assert.equal(design.images.length,32);
 for(const scene of system.scenes)for(const w of [390,320])assert(design.images.some(r=>r.file===`${w}-${scene}.png`));
 const repo=new URL('../../',root);
 for(const [file,hash]of Object.entries(design.assetHashes))assert.equal(createHash('sha256').update(await fs.readFile(new URL(file,repo))).digest('hex'),hash,file);
 for(const r of design.images){
  const bytes=await fs.readFile(new URL('screenshots/'+r.file,directory));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),r.sha256);
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[r.width*2,r.height*2]);
 }
 for(const width of [390,320]){
  const checks=design.geometryChecks.filter(c=>c.width===width);
  for(const check of checks){assert.deepEqual(check.fixed,checks[0].fixed);assert.equal(check.fixed.return[1]+22,check.fixed.capsule[1]+16);}
  const variants=checks.filter(c=>c.scene.endsWith('-selected'));
  assert.equal(variants.length,5);
  for(const variant of variants)assert.deepEqual(variant.slots,variants[0].slots,'Gameplay must not change island slots');
 }
 const cover=JSON.parse(await fs.readFile(new URL('cover.json',directory),'utf8'));
 assert.equal(cover.kind,'composed-design');
 assert.deepEqual(await fs.readFile(new URL('cover.png',directory)),await fs.readFile(new URL(cover.source,directory)));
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
  const bytes=await fs.readFile(new URL(item.file,repo));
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
  assert(refs.includes(image.file));assert.deepEqual([image.width,image.height],[width,height]);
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
