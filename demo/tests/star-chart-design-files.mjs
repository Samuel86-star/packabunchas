// Validate immutable design evidence and the separate current design source inventory.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../../',import.meta.url)),d='docs/game-design/gameplay/star-chart-puzzle',src='assets/art/journal-source/play/star-chart-puzzle';
const read=f=>fs.readFile(path.join(root,f));const hash=b=>createHash('sha256').update(b).digest('hex');const json=async f=>JSON.parse(await read(f));
const archive='docs/review/gameplay/star-chart-puzzle/design-atlas';
const tool='demo/tools/star-chart-art-review';
const originalPrefix=`${d}/screens/`;
const archivedPath=file=>file.startsWith(originalPrefix)?`${archive}/${file.slice(originalPrefix.length)}`:file;
let checks=0;
const design=await json(`${archive}/manifest.json`);
const source=await json(`${src}/source-manifest.json`);
for(const e of [...design.artifacts,...source.files,...source.reused]){
 const b=await read(archivedPath(e.file));
 assert.equal(hash(b),e.sha256,e.file+' hash');
 assert.equal(b.length,e.bytes,e.file+' bytes');
 if(e.width){assert.equal(b.readUInt32BE(16),e.width);assert.equal(b.readUInt32BE(20),e.height);}
 checks++;
}
const report=await json(`${archive}/export-report.json`);
const visual=await json(`${archive}/visual-review.json`);
assert.deepEqual(visual.sourceHashes,report.sourceHashes);
const historicalInputDifferences=[];
for(const [file,sha] of Object.entries(report.sourceHashes)){
 const actual=hash(await read(archivedPath(file)));
 if(file.startsWith(originalPrefix))assert.equal(actual,sha,file+' archived input');
 else if(actual!==sha)historicalInputDifferences.push(file);
 checks++;
}
assert.equal(report.issues.length,0);assert.equal(report.browserErrors.length,0);assert.equal(report.changedInputs.length,0);
assert.equal(hash(await read(`${archive}/cover.png`)),design.masterSha256);checks++;
const spec=await json(`${tool}/spec.json`);
assert.equal(spec.sizeMode,'independent-native-layout');assert.equal(spec.targets.length,3);
await fs.access(path.join(root,spec.master));
await fs.access(path.join(root,spec.contract));
const config=await json(`${src}/cut-config.json`);for(const p of Object.values(config.puzzles)){assert.equal(p.trayOrder.length,p.pieces.length-p.preset.length);assert.equal(hash(await read(`${src}/${p.image}`)),p.sourceSha256);checks++;}
async function walk(dir){let out=[];for(const e of await fs.readdir(path.join(root,dir),{withFileTypes:true})){const f=dir+'/'+e.name;if(e.isDirectory())out.push(...await walk(f));else out.push(f);}return out;}
const files=[...await walk(d),...await walk(src),...await walk(tool),...await walk(archive),'docs/review/gameplay/star-chart-puzzle/art-fix-response.md'];const links=[];
for(const file of files.filter(f=>/\.(md|html)$/.test(f))){const content=(await read(file)).toString();const patterns=file.endsWith('.html')?[/\b(?:src|href)=["']([^"']+)["']/g]:[/\]\(([^)]+)\)/g];for(const regex of patterns)for(const m of content.matchAll(regex)){const ref=m[1].split('#')[0].split('?')[0];if(!ref||/^(https?:|data:|mailto:)/.test(ref))continue;const target=path.resolve(root,path.dirname(file),decodeURIComponent(ref.replace(/:\d+$/,'')));await fs.access(target).catch(()=>links.push({file,ref}));checks++;}}
assert.deepEqual(links,[],'Broken document links');
const baselineIndex=process.argv.indexOf('--baseline');
const prior=baselineIndex<0?{}:JSON.parse(await fs.readFile(process.argv[baselineIndex+1],'utf8'));const changed=[];for(const[file,sha]of Object.entries(prior))if(hash(await read(file))!==sha)changed.push(file);
assert.deepEqual(changed,[],'Protected game / other-gameplay content changed since task start');
console.log(JSON.stringify({passed:true,checks,protectedFiles:Object.keys(prior).length,historicalInputDifferences,brokenLinks:links,scope:'archived artifacts and current design sources'},null,2));
