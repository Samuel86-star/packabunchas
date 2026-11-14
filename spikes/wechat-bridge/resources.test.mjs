import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {fontCodepoints} from '../../assets/art/resource-budget.mjs';

const root=new URL('../../',import.meta.url).pathname,preview=join(root,'spikes/wechat-bridge/preview');
const bytes=path=>readFileSync(join(root,path)),hash=path=>createHash('sha256').update(bytes(path)).digest('hex');
const manifest=JSON.parse(bytes('assets/art/journal-source/play/bridge-workshop/manifest.json'));
const finish=JSON.parse(bytes('assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json'));
const usedFinish=new Set(['leather-base','leather-tool-disabled','leather-tool-pressed','leather-tool','tool-hint','tool-rotate','tool-undo']);
function actual(path){return readFileSync(join(preview,path));}

test('build ships every approved bridge PNG, font and license with exact hashes',()=>{
 for(const asset of [...manifest.art,...manifest.fonts]){
  const target='assets/'+asset.path.split('/').at(-1);assert.ok(statSync(join(preview,target),{throwIfNoEntry:false}),target);
  assert.equal(createHash('sha256').update(actual(target)).digest('hex'),asset.sha256,target);
 }
 for(const font of manifest.fonts){const target='assets/'+font.licenseFile.path.split('/').at(-1);assert.equal(createHash('sha256').update(actual(target)).digest('hex'),font.licenseFile.sha256);}
});

test('build reuses exact paper, derived watercolor, tool states, icons and audio',()=>{
 const mappings=[
  ['demo/assets/star-letter-weaving/warm-paper.jpg','assets/warm-paper.jpg'],
  ['assets/art/journal-native/play-sky.jpg','assets/play-sky.jpg'],
  ['assets/audio/star-voyage.mp3','assets/audio/star-voyage.mp3'],['assets/audio/quiet-orbit.mp3','assets/audio/quiet-orbit.mp3'],['assets/audio/level-complete.mp3','assets/audio/level-complete.mp3'],
 ];
 for(const asset of finish.assets)if(usedFinish.has(asset.id))mappings.push([`assets/art/journal-source/play/star-letter-weaving/finish-components/${asset.file}`,`assets/finish-components/${asset.file}`]);
 for(const [source,target]of mappings)assert.equal(createHash('sha256').update(actual(target)).digest('hex'),hash(source),target);
 const mapping=JSON.parse(actual('build-manifest.json').toString());
 assert.ok(mapping.assets.every(entry=>entry.source&&entry.target&&entry.sha256&&entry.bytes>0));
 assert.ok(!mapping.assets.some(entry=>entry.source.includes('/approved/')));
});

test('registered Bridge fonts cover all dynamic copy and blueprint titles',()=>{
 const copy=JSON.parse(bytes('assets/art/journal-source/play/bridge-workshop/copy.json'));
 for(const font of manifest.fonts){
  const cmap=fontCodepoints(bytes(font.path));
  for(const field of font.copyFields)for(const char of copy[field].join(''))if(/\S/.test(char))assert.ok(cmap.has(char.codePointAt(0)),`${font.family} missing ${char} U+${char.codePointAt(0).toString(16)}`);
  assert.ok(['Bridge Journal','Bridge Display'].includes(font.family));
 }
});

test('actual standalone main package stays inside 2 MiB and keeps portrait config',()=>{
 let total=0;const walk=path=>{for(const entry of readdirSync(path,{withFileTypes:true})){const file=join(path,entry.name);if(entry.isDirectory())walk(file);else if(entry.name!=='project.private.config.json')total+=statSync(file).size;}};walk(preview);
 console.log(`wechat-bridge main package: ${total} B / 2097152 B`);assert.ok(total<=2*1024*1024,`package too large: ${total}`);
 assert.equal(JSON.parse(actual('game.json').toString()).deviceOrientation,'portrait');
 assert.ok(statSync(join(preview,'game.js'),{throwIfNoEntry:false}));
});
