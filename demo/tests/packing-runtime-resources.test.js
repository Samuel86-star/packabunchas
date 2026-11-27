import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {PACKING_ART_ASSETS,PACKING_DRAWING_SPECS} from '../packing-art.js';
import {JOURNAL_ART_ASSETS} from '../journal-art.js';
import {pageResourceIds} from '../resource-loading.js';
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
import {inspectProductionJournalArt,inspectProductionFonts,fontCodepoints} from '../../assets/art/resource-budget.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const read=file=>fs.readFileSync(path.join(root,file));
const json=file=>JSON.parse(read(file));
const hash=data=>createHash('sha256').update(data).digest('hex');
const retired=['play-single.png','cabin-tall.png','cabin-complete.png'];

test('six production packing exports retain exact bytes in their declared source and shared runtime resources',()=>{
 const delivered=json('demo/assets/packing/manifest.json').resources.filter(r=>r.category==='B'&&r.format==='png');
 assert.equal(delivered.length,6);assert.equal(PACKING_ART_ASSETS.length,6);
 for(const spec of PACKING_ART_ASSETS){
  const resource=delivered.find(r=>r.id===spec.id);assert(resource);
  assert.equal(JOURNAL_ART_ASSETS.filter(a=>a.id===spec.id).length,1);
  assert.equal(spec.source,resource.path);
  for(const file of [spec.source,'assets/art/journal-native/'+spec.file])assert.equal(hash(read(file)),resource.sha256,file);
  assert.deepEqual(PACKING_DRAWING_SPECS.resources.find(r=>r.id===spec.id),{id:resource.id,width:resource.width,height:resource.height,spec:resource.spec});
 }
 for(const file of retired){
  assert(!JOURNAL_ART_ASSETS.some(a=>a.file===file));
  assert(!fs.existsSync(path.join(root,'assets/art/journal-native',file)),file);
 }
 inspectProductionJournalArt(path.join(root,'assets/art/journal-native'));
 // WeChat duplicate-byte and package-budget assertions retired with the host;
 // preserved at archive-before-godot-only-cleanup.
});

test('real runtime font cmap covers packing copy and retains its source license',()=>{
 const manifest=json('assets/fonts/manifest.json'),family=manifest.additionalFamilies.find(f=>f.family==='Packing Journal');assert(family);
 const font=read('assets/fonts/packing-journal.ttf'),cmap=fontCodepoints(font);
 assert.deepEqual([...cmap].sort((a,b)=>a-b),family.codepoints);
 for(const file of family.runtimeModules){
  const missing=[...new Set([...read(file).toString()].filter(ch=>/[\u4e00-\u9fff]/.test(ch)&&!cmap.has(ch.codePointAt(0))))];
  assert.deepEqual(missing,[],file);
 }
 assert.match(read('assets/fonts/OFL.txt').toString(),/SIL OPEN FONT LICENSE/);
 inspectProductionFonts(path.join(root,'assets/fonts'));
});

test('page resource demand includes shared replacement paper and every packing layer',()=>{
 const home=pageResourceIds({mode:'home'},PRODUCTION_CAMPAIGN),route=pageResourceIds({mode:'chapter',chapterId:1},PRODUCTION_CAMPAIGN);
 assert(home.includes('pk-paper-panel'));assert(route.includes('pk-paper-panel'));
 assert(pageResourceIds({mode:'home',saveWarning:'存档无法安全迁移'},PRODUCTION_CAMPAIGN).includes('packing-font'));
 for(const mode of ['play','launch']){
  const ids=pageResourceIds({mode,level:PRODUCTION_CAMPAIGN.levels[0]},PRODUCTION_CAMPAIGN);
  for(const resource of [...PACKING_ART_ASSETS.map(a=>a.id),'packing-font','journal-crumpled-paper'])assert(ids.includes(resource),resource);
  assert(!ids.some(id=>['journal-play-single','journal-cabin-tall','journal-cabin-complete'].includes(id)));
 }
 const album=pageResourceIds({mode:'album'},PRODUCTION_CAMPAIGN);
 assert(!album.includes('pk-cabin-single'));assert(!album.includes('packing-font'));
});
