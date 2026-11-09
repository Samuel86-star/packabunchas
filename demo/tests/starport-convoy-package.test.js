import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {LEVELS} from '../starport-convoy/levels.js';
import {initialTracks,applyStroke,simulate} from '../starport-convoy/model.js';
const root=new URL('../../',import.meta.url),dist=new URL('../validation/starport-convoy-web/',import.meta.url);
execFileSync(process.execPath,[fileURLToPath(new URL('../tools/build-starport-convoy.mjs',import.meta.url))]);
test('release package is self-contained, hash checked and within its 2 MiB budget',async()=>{
 const manifest=JSON.parse(await readFile(new URL('release-manifest.json',dist),'utf8'));
 assert.ok(manifest.bytes<=2*1024*1024);let bytes=0;
 for(const item of manifest.files){const data=await readFile(new URL(item.file,dist));assert.equal(data.length,item.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),item.sha256);bytes+=item.bytes;}
 assert.equal(bytes,manifest.bytes);
 for(const file of manifest.files.filter(f=>/\.(js|css|html)$/.test(f.file))){const content=await readFile(new URL(file.file,dist),'utf8');assert.doesNotMatch(content,/\.\.\/\.\.\/assets\//);const refs=[...content.matchAll(/(?:src|href)="([^"#?][^"]*)"|url\(['"]?([^'"\)]+)|from ['"](\.\/[^'"]+)['"]|import\(['"](\.\/[^'"]+)['"]\)/g)].map(m=>m[1]||m[2]||m[3]||m[4]);for(const ref of refs){if(ref.includes('://')||ref.startsWith('${'))continue;await readFile(new URL(ref,new URL(file.file,dist)));}}
});
test('packaged runtime art matches its export manifest and original sources',async()=>{
 const source=await readFile(new URL('../starport-convoy/art.js',import.meta.url),'utf8');
 const packaged=await readFile(new URL('art.js',dist),'utf8');
 const runtime=new URL('assets/art/journal-source/starport-convoy/runtime/',root);
 const manifestBytes=await readFile(new URL('manifest.json',runtime));
 assert.deepEqual(await readFile(new URL('assets/runtime-art-manifest.json',dist)),manifestBytes);
 const manifest=JSON.parse(manifestBytes);
 const expected=['play-single','home-ui','friends-ui','settings-panel','cabin-complete','washes','boat-hull','cargo-crate'];
 assert.deepEqual(manifest.assets.map(a=>a.name),expected);
 const sourceRefs=[...source.matchAll(/['"](\.\.\/\.\.\/assets\/art\/journal-source\/starport-convoy\/runtime\/[^'"]+\.webp)['"]/g)].map(m=>m[1]);
 const refs=[...packaged.matchAll(/['"](assets\/[^'"]+\.webp)['"]/g)].map(m=>m[1]);
 assert.deepEqual([...new Set(sourceRefs.map(ref=>ref.split('/').at(-1)))].sort(),expected.map(name=>name+'.webp').sort());
 assert.deepEqual([...new Set(refs)].sort(),expected.map(name=>'assets/'+name+'.webp').sort());
 const hash=data=>createHash('sha256').update(data).digest('hex');
 for(const item of manifest.assets){
  const exported=await readFile(new URL(item.file,runtime));
  const copy=await readFile(new URL('assets/'+item.file,dist));
  const original=await readFile(new URL(item.path,root));
  assert.equal(exported.length,item.bytes,item.file);
  assert.equal(hash(exported),item.sha256,item.file);
  assert.equal(hash(copy),item.sha256,item.file);
  assert.equal(hash(original),item.sourceSha256,item.path);
 }
});
test('shipping level data omits author solutions but retains all 24 valid playable boards',async()=>{
 const {LEVELS:shipping}=await import(new URL('levels.js',dist));assert.equal(shipping.length,24);
 for(const level of shipping){assert.equal(Object.hasOwn(level,'solution'),false);assert.equal(Object.hasOwn(level,'counterexamples'),false);let tracks=initialTracks(level);for(const path of LEVELS.find(l=>l.id===level.id).solution){const edit=applyStroke(level,tracks,path);assert.equal(edit.ok,true);tracks=edit.tracks;}assert.equal(simulate(level,tracks).status,'success');}
});
test('all Chinese runtime characters are in the shipped font and font license is included',async()=>{
 const manifest=JSON.parse(await readFile(new URL('assets/font-source.json',dist),'utf8'));const supported=new Set(manifest.codepoints);const release=JSON.parse(await readFile(new URL('release-manifest.json',dist),'utf8'));
 for(const file of release.files.filter(f=>/\.(js|html)$/.test(f.file))){const text=await readFile(new URL(file.file,dist),'utf8');const missing=[...new Set(text.match(/[\u4e00-\u9fff]/g)||[])].filter(char=>!supported.has(char.codePointAt(0)));assert.deepEqual(missing,[],file.file);}
 const font=await readFile(new URL('assets/starport-journal.ttf',dist));assert.equal(createHash('sha256').update(font).digest('hex'),manifest.assets.find(a=>a.file==='starport-journal.ttf').sha256);assert.match(await readFile(new URL('assets/OFL.txt',dist),'utf8'),/SIL OPEN FONT LICENSE/);
 const native=JSON.parse(await readFile(new URL('assets/art/journal-native/manifest.json',root),'utf8'));const sky=native.assets.find(a=>a.file==='play-sky.jpg');assert.equal(createHash('sha256').update(await readFile(new URL('assets/play-sky.jpg',dist))).digest('hex'),sky.sha256);
});
