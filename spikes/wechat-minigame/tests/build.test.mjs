import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {requireFromTest,root} from './runtime-harness.mjs';

const expected=['settings-art.js','settings-panel.js','packing-art.js','packing-hangar.js','packing-plush.js','packing-draw.js','packing-view.js','packing-guidance.js','packing-campaign.js','packing-storage.js','image-resources.js','art-assets.js','resource-loading.js','journal-art.js','journal-atmosphere.js','journal-home.js','journal-home-view.js','journal-ui.js','journal-navigation.js','journal-collections.js','canvas-path.js','controller.js','core.js','levels.js','music.js','render.js','storage.js',
  'production-campaign.js','linked-campaign-data.js','relay-campaign-data.js','transfer-campaign-data.js','linked-ui.js','linked-guide.js','linked-hint.js','linked-feel.js','sound.js','audio.js',
  'linked-dock.js','linked-materials.js','linked-creature.js','linked-clutch.js','linked-hint-ui.js',
  'crew-l-sample.js','crew-family-materials.js','crew-family-data.js','crew-surface.js'].sort();
const before=Object.fromEntries(expected.map(name=>[name,readFileSync(path.join(root,'dist',name),'utf8')]));
execFileSync(process.execPath,[path.join(root,'build.mjs')],{cwd:root});
const after=Object.fromEntries(expected.map(name=>[name,readFileSync(path.join(root,'dist',name),'utf8')]));

test('one deterministic build emits the complete CJS runtime',()=>{
  assert.deepEqual(readFileSync(path.join(root,'LICENSE.txt')),readFileSync(path.join(root,'../../LICENSE')),'the release includes the complete upstream copyright and permission notice');
  const pack=JSON.parse(readFileSync(path.join(root,'project.config.json'))).packOptions;
  assert(pack.include.some(item=>item.type==='file'&&item.value==='LICENSE.txt'),'explicitly retain the notice in the WeChat package');
  assert(!pack.ignore.some(item=>item.value==='LICENSE.txt'));
  assert.deepEqual(readFileSync(path.join(root,'assets/xingji-pinke-icon.png')),readFileSync(path.join(root,'../../assets/art/p1/icon.png')),'the offline package includes the approved icon');
  for(const name of ['loading-plate','loading-button'])assert.deepEqual(readFileSync(path.join(root,'assets/art/p1',name+'.png')),readFileSync(path.join(root,'../../assets/art/p1',name+'.png')));
  const boarding='linked-materials/boarding-console.png';
  assert.deepEqual(readFileSync(path.join(root,'linked-assets/assets',boarding)),readFileSync(path.join(root,'../../assets/art/linked-native',boarding)));
  assert.deepEqual(readdirSync(path.join(root,'linked-assets/assets')),['linked-materials']);
  assert.deepEqual(readdirSync(path.join(root,'linked-assets/assets/linked-materials')),['boarding-console.png']);
  assert.deepEqual(readdirSync(path.join(root,'dock-assets')).sort(),['OFL.txt','dock-display.ttf','game.js']);
  assert(!readdirSync(root).some(name=>name.startsWith('dock-motion-')));
  assert.deepEqual(readdirSync(root).filter(name=>name.startsWith('motion-')).sort(),['motion-spine-LICENSE','motion-spine.js']);
  for(const name of ['dock-view.js','dock-layout.js','dock-legacy.js'])assert(!existsSync(path.join(root,name)));
  assert(!JSON.parse(readFileSync(path.join(root,'game.json'))).subpackages.some(({name})=>name.startsWith('dock-motion-')));
  assert(existsSync(path.join(root,'outdoor-assets/settings.png')));
  const journalManifest=JSON.parse(readFileSync(path.join(root,'../../assets/art/journal-native/manifest.json'),'utf8'));
  for(const {file,nativePackage='journal-assets'} of journalManifest.assets)assert.deepEqual(readFileSync(path.join(root,nativePackage,'assets/journal',file)),readFileSync(path.join(root,'../../assets/art/journal-native',file)));
  assert.deepEqual(readFileSync(path.join(root,'assets/audio/star-voyage.mp3')),readFileSync(path.join(root,'../../assets/audio/star-voyage.mp3')));
  for(const file of ['star-journal.ttf','packing-journal.ttf','storybook-display.ttf','storybook-OFL.txt','OFL.txt'])assert.deepEqual(readFileSync(path.join(root,'journey-assets/assets/fonts',file)),readFileSync(path.join(root,'../../assets/fonts',file)));
  assert.deepEqual(after,before);assert.deepEqual(readdirSync(path.join(root,'dist')).sort(),expected);
  for(const [name,source]of Object.entries(after)){assert(!/^\s*(?:import|export)\b/m.test(source),name);assert(!source.includes('import.meta'),name);assert(!source.includes('structuredClone('),name);assert(!source.includes('.at('),name);}
  const levels=requireFromTest(path.join(root,'dist/levels.js')),campaign=requireFromTest(path.join(root,'dist/production-campaign.js')),core=requireFromTest(path.join(root,'dist/core.js')),storage=requireFromTest(path.join(root,'dist/storage.js')),controller=requireFromTest(path.join(root,'dist/controller.js'));
  assert.equal(levels.LEVELS.length,30);assert.equal(levels.LEVELS[17].id,18);assert.equal(typeof core.move,'function');assert.equal(typeof storage.decodeSave,'function');assert.equal(typeof controller.createGame,'function');
  assert.equal(campaign.PRODUCTION_CAMPAIGN.levels.length,60);assert.equal(campaign.PRODUCTION_CAMPAIGN.levels[59].id,60);assert.equal(campaign.PRODUCTION_CAMPAIGN.chapters.length,6);
  const packing=requireFromTest(path.join(root,'dist/packing-campaign.js')).PACKING_CAMPAIGN;
  assert.equal(packing.levels.length,60);assert(packing.packingRuntime);assert(packing.levels.every(level=>!level.challenge));
  assert.notEqual(packing.saveKey,storage.SAVE_KEY);
});

test('built core and save decode run when native structuredClone is absent',()=>{
  const levels=requireFromTest(path.join(root,'dist/levels.js')),core=requireFromTest(path.join(root,'dist/core.js')),storage=requireFromTest(path.join(root,'dist/storage.js')),native=globalThis.structuredClone;
  try{globalThis.structuredClone=undefined;const attempt=core.newAttempt(levels.LEVELS[0]);assert(core.move(levels.LEVELS[0],attempt,'A',levels.LEVELS[0].solution.A));assert(core.undo(attempt));const decoded=storage.decodeSave(JSON.stringify({schema:1,cleared:{},independent:{},hintUsed:{},current:null,pendingResult:null,sound:true,reducedMotion:false}));assert.equal(decoded.save.schema,1);}finally{globalThis.structuredClone=native;}
});
