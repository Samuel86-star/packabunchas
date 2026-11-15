import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {STAR_CHART_ART} from '../../demo/star-chart-puzzle/art.js';
import {fontCodepoints} from '../../assets/art/resource-budget.mjs';

const root=new URL('../../',import.meta.url).pathname,preview=join(root,'spikes/wechat-jigsaw/preview');
const bytes=path=>readFileSync(join(root,path)),hash=path=>createHash('sha256').update(bytes(path)).digest('hex');
const production=JSON.parse(bytes('assets/art/journal-source/play/star-chart-puzzle/production-manifest.json'));
const productionById=new Map(production.assets.map(asset=>[asset.id,asset]));
execFileSync(process.execPath,[join(root,'spikes/wechat-jigsaw/build.mjs')],{cwd:root,stdio:'pipe'});

test('every runtime asset maps to its approved production source and exact hash',()=>{
 for(const [id,asset]of Object.entries(STAR_CHART_ART)){
  const source=productionById.get(id);assert.ok(source,`missing production manifest id ${id}`);assert.equal(asset.source,source.file,id);
  assert.equal(hash(asset.source),source.sha256,id);const output=join(preview,asset.target);assert.ok(existsSync(output),asset.target);assert.equal(createHash('sha256').update(readFileSync(output)).digest('hex'),source.sha256,id);
 }
 for(const [source,target] of [['assets/fonts/OFL.txt','assets/OFL.txt'],['assets/fonts/storybook-OFL.txt','assets/storybook-OFL.txt']]){
  const license=join(preview,target);assert.ok(existsSync(license));assert.equal(createHash('sha256').update(readFileSync(license)).digest('hex'),hash(source));
 }
});

test('build emits real CommonJS runtime, portrait configuration and reproducible asset manifest',()=>{
 for(const file of ['game.js','runtime.js','build-manifest.json','dist/demo/star-chart-puzzle/session.js','dist/demo/star-chart-puzzle/presentation.js'])assert.ok(existsSync(join(preview,file)),file);
 const manifest=JSON.parse(readFileSync(join(preview,'build-manifest.json'),'utf8'));assert.equal(manifest.entry,'game.js');assert.deepEqual(manifest.levels,['J01','J04','J07','J21']);assert.ok(manifest.assets.every(asset=>asset.source&&asset.target&&asset.sha256&&asset.bytes>0));assert.ok(manifest.assets.every(asset=>!asset.source.includes('/approved/')));
 for(const [file,expected]of Object.entries(manifest.modules))assert.equal(createHash('sha256').update(readFileSync(join(preview,file))).digest('hex'),expected,file);
 assert.equal(JSON.parse(readFileSync(join(preview,'game.json'),'utf8')).deviceOrientation,'portrait');
 const runtime=readFileSync(join(preview,'dist/demo/star-chart-puzzle/session.js'),'utf8');assert.ok(!/^\s*(import|export)\b/m.test(runtime));assert.ok(runtime.includes('module.exports'));
});

test('bundled LXGW subset covers every Han glyph in runtime source and authored clues',()=>{
 const cmap=fontCodepoints(bytes('assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf')),directory='demo/star-chart-puzzle';
 const files=[...readdirSync(join(root,directory)).filter(file=>file.endsWith('.js')).map(file=>`${directory}/${file}`),'spikes/wechat-jigsaw/runtime.js','assets/art/journal-source/play/star-chart-puzzle/design-data.mjs','assets/art/journal-source/play/star-chart-puzzle/production-copy.json'];
 const missing=new Set();for(const file of files)for(const char of readFileSync(join(root,file),'utf8'))if(/\p{Script=Han}/u.test(char)&&!cmap.has(char.codePointAt(0)))missing.add(char);
 assert.deepEqual([...missing],[]);
 const countCmap=fontCodepoints(bytes(STAR_CHART_ART['count-font'].source));
 for(const char of '已拼合0123456789/')assert.ok(countCmap.has(char.codePointAt(0)),char);
});

test('representative preview stays inside the declared 20 MiB development package budget',()=>{
 let total=0;const walk=path=>{for(const entry of readdirSync(path,{withFileTypes:true})){const file=join(path,entry.name);if(entry.isDirectory())walk(file);else if(entry.name!=='project.private.config.json')total+=statSync(file).size;}};walk(preview);
 console.log(`wechat-jigsaw representative package: ${total} B / 20971520 B`);assert.ok(total<=20*1024*1024,`package too large: ${total}`);
});
