import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {fontCodepoints} from '../../assets/art/resource-budget.mjs';

const require=createRequire(import.meta.url);

const root=new URL('../../',import.meta.url).pathname,preview=join(root,'spikes/wechat-signal/preview');
const bytes=path=>readFileSync(join(root,path)),hash=path=>createHash('sha256').update(bytes(path)).digest('hex');
const manifest=JSON.parse(bytes('demo/assets/star-letter-weaving/manifest.json'));

test('preview ships the exact approved textures, fonts, licenses, background and audio',()=>{
 const mappings=[...manifest.resources.map(resource=>[resource.path,`assets/${resource.id==='card-back-stars'?'card-back-stars':resource.id}.jpg`]),
  ['assets/fonts/star-journal.ttf','assets/star-journal.ttf'],['assets/fonts/storybook-display.ttf','assets/storybook-display.ttf'],
  ['assets/fonts/OFL.txt','assets/OFL.txt'],['assets/fonts/storybook-OFL.txt','assets/storybook-OFL.txt'],
  ['assets/art/journal-native/play-sky.jpg','assets/play-sky.jpg'],
  ['assets/audio/star-voyage.mp3','assets/audio/star-voyage.mp3'],['assets/audio/quiet-orbit.mp3','assets/audio/quiet-orbit.mp3'],['assets/audio/level-complete.mp3','assets/audio/level-complete.mp3']];
 for(const [source,target]of mappings){
  const actual=join(preview,target);assert.ok(statSync(actual,{throwIfNoEntry:false}),target);
  assert.equal(createHash('sha256').update(readFileSync(actual)).digest('hex'),hash(source),target);
 }
});

test('preview ships all 18 approved finish components with exact hashes and runtime ids',()=>{
 const finish=JSON.parse(bytes('assets/art/journal-source/play/star-letter-weaving/finish-components/manifest.json'));
 const {FINISH_COMPONENTS}=require('./preview/finish-components.js');
 assert.equal(finish.assets.length,18);
 for(const asset of finish.assets){
  const target=`assets/finish-components/${asset.file}`;
  assert.equal(FINISH_COMPONENTS[asset.id].file,asset.file);
  for(const field of ['pixelSize','sliceLTRB','visibleBoundsLTRB','symbolId'])if(asset[field]!==undefined)assert.deepEqual(FINISH_COMPONENTS[asset.id][field],asset[field],`${asset.id}.${field}`);
  assert.ok(statSync(join(preview,target),{throwIfNoEntry:false}),target);
  assert.equal(createHash('sha256').update(readFileSync(join(preview,target))).digest('hex'),hash(`assets/art/journal-source/play/star-letter-weaving/finish-components/${asset.file}`));
 }
});

test('bundled fonts cover the approved dynamic signal copy',()=>{
 const copy=JSON.parse(bytes('assets/fonts/star-letter-weaving-copy.json')),body=fontCodepoints(bytes('assets/fonts/star-journal.ttf')),display=fontCodepoints(bytes('assets/fonts/storybook-display.ttf'));
 const bodyText=[...copy.body,...copy.levels.flatMap(level=>[...level.letter,...level.hints])].join(''),displayText=[...copy.display,...copy.levels.flatMap(level=>[level.title,level.letterTitle])].join('');
 for(const char of bodyText)if(/\S/.test(char))assert.ok(body.has(char.codePointAt(0)),`body glyph ${char}`);
 for(const char of displayText)if(/\S/.test(char))assert.ok(display.has(char.codePointAt(0)),`display glyph ${char}`);
});

test('actual standalone main package remains inside the 2 MiB budget',()=>{
 let total=0;const walk=path=>{for(const entry of readdirSync(path,{withFileTypes:true})){const file=join(path,entry.name);if(entry.isDirectory())walk(file);else if(entry.name!=='project.private.config.json')total+=statSync(file).size;}};walk(preview);
 console.log(`wechat-signal main package: ${total} B / 2097152 B`);assert.ok(total<=2*1024*1024,`package too large: ${total}`);
});
