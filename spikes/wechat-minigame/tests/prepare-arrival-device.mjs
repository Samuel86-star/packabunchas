// Build a scan-ready test package for the legacy compass-to-dock handoff.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cp,mkdtemp,readFile,readdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url)),legacy=path.resolve(here,'../../working-dock-static');
execFileSync(process.execPath,[path.join(legacy,'build.mjs')],{stdio:'inherit'});
const root=path.join(legacy,'preview');
const output=await mkdtemp(path.join(tmpdir(),'compass-device-'));
const config=JSON.parse(await readFile(path.join(root,'project.config.json'),'utf8'));
const exclusions=new Set(['project.private.config.json',...config.packOptions.ignore.map(rule=>rule.value)]);
for(const entry of await readdir(root)){
  if(entry.startsWith('.')||exclusions.has(entry))continue;
  await cp(path.join(root,entry),path.join(output,entry),{
    recursive:true,filter:file=>!path.basename(file).startsWith('.'),
  });
}
const template=await readFile(path.join(here,'arrival-device-game.cjs'),'utf8');
const hash=createHash('sha256').update(template);
for(const name of ['dock-boot.js','dock-view.js','arrival.js','arrival-needle.js','arrival-layout.js','arrival-assets/porthole.jpg','dock-assets/rest.jpg']){
  hash.update(await readFile(path.join(output,name)));
}
const build=hash.digest('hex').slice(0,6).toUpperCase();
config.projectname='泊位灯真机复测 '+build;
await writeFile(path.join(output,'project.config.json'),JSON.stringify(config,null,2));
// Inject only at the decoded-image boundary. The real callbacks, retry UI,
// progress accounting, renderer, input handoff and animation stay in use.
const boot=await readFile(path.join(output,'dock-boot.js'),'utf8');
const definition="function image(file,pkg='dock-assets'){",arrival='  const arrival=options.compassArrival?';
assert.equal(boot.split(definition).length,2,'Review image loader changed');
assert.equal(boot.split(arrival).length,2,'Review startup boundary changed');
await writeFile(path.join(output,'dock-boot.js'),boot.replace(definition,"function nativeImage(file,pkg='dock-assets'){")
  .replace(arrival,'  const image=options.reviewImages(nativeImage);\n'+arrival));
await writeFile(path.join(output,'game.js'),template.replace('__ARRIVAL_BUILD__',build));
console.log(JSON.stringify({project:output,build}));
