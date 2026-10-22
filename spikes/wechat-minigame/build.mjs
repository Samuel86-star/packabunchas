import {readFileSync,mkdirSync,writeFileSync,renameSync,existsSync,unlinkSync,copyFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {ART_ASSETS} from '../../demo/art-assets.js';
import {inspectProductionArt,inspectProductionMusic,assertResourceBudget,checkNativeArtFiles} from '../../assets/art/resource-budget.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),demo=path.resolve(root,'../../demo'),dist=path.join(root,'dist');
const modules=['core','levels','storage','canvas-path','art-assets','music','render','controller'];
const artDirectory=path.resolve(root,'../../assets/art/p1'),artStats=inspectProductionArt(artDirectory);
const audioDirectory=path.resolve(root,'../../assets/audio'),audioStats=inspectProductionMusic(audioDirectory);
const license=readFileSync(path.resolve(root,'../../LICENSE'));
// Fail before changing generated output; never silently delete unknown files.
checkNativeArtFiles(path.join(root,'assets'),{allowMissing:true});
// These shared modules use only named relative imports and declaration exports.
// Fail on unsupported syntax rather than silently shipping a partial conversion.
const outputs=modules.map(name=>{
  let source=readFileSync(path.join(demo,name+'.js'),'utf8');
  const names=[...source.matchAll(/^export (?:const|let|function|class)\s+(\w+)/gm)].map(m=>m[1]);
  // W and H are deliberately exported in a single declaration in the renderer.
  if(name==='render'&&!names.includes('H'))names.push('H');
  source=source.replace(/^import\s+\{([^}]+)\}\s+from\s+['"](.+)['"];?$/gm,(_,bindings,file)=>`const {${bindings}}=require('${file}');`)
    .replace(/^export /gm,'').replaceAll('structuredClone(','cloneData(').replaceAll('a.history.at(-1)','a.history[a.history.length-1]');
  if(/^\s*(?:import|export)\b/m.test(source))throw Error('Unsupported module syntax in '+name);
  const compat=source.includes('cloneData(')?'const cloneData=value=>JSON.parse(JSON.stringify(value));\n':'';
  return [name,`// Generated from demo/${name}.js by build.mjs. Do not edit.\n${compat}${source}\nmodule.exports={${names.join(',')}};\n`];
});
const scriptBytes=outputs.reduce((n,[,source])=>n+Buffer.byteLength(source),0)+['game.js','runtime.js'].reduce((n,file)=>n+readFileSync(path.join(root,file)).length,0);
const runtimeBytes=artStats.imageBytes+audioStats.audioBytes+scriptBytes+license.length;
assertResourceBudget({...artStats,audioBytes:audioStats.audioBytes,runtimeBytes});
writeFileSync(path.join(root,'LICENSE.txt'),license);
mkdirSync(dist,{recursive:true});
for(const [name,source]of outputs){const target=path.join(dist,name+'.js');writeFileSync(target+'.tmp',source);renameSync(target+'.tmp',target);}
// Remove only known obsolete generated artifacts, never user saves.
for(const name of ['level.js','trial.js','trial-storage.js'])if(existsSync(path.join(dist,name)))unlinkSync(path.join(dist,name));
mkdirSync(path.join(root,'assets'),{recursive:true});
copyFileSync(path.resolve(root,'../../assets/art/p1/icon.png'),path.join(root,'assets/xingji-pinke-icon.png'));
mkdirSync(path.join(root,'assets/art/p1'),{recursive:true});
for(const asset of ART_ASSETS)copyFileSync(path.resolve(root,'../../assets/art/p1',asset.file),path.join(root,'assets/art/p1',asset.file));
mkdirSync(path.join(root,'assets/audio'),{recursive:true});
copyFileSync(path.join(audioDirectory,'star-voyage.mp3'),path.join(root,'assets/audio/star-voyage.mp3'));
checkNativeArtFiles(path.join(root,'assets'));
console.log(`Resource budget OK: PNG ${artStats.imageBytes} B, RGBA ${(artStats.decodedRGBABytes/1024**2).toFixed(2)} MiB, audio ${audioStats.audioBytes} B, license ${license.length} B, PNG + audio + JS + license ${runtimeBytes} B.`);
console.log(`Built ${outputs.length} shared modules, 30 campaign levels, 3 chapter postcards and full UI.`);
