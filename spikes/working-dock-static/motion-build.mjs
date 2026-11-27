// Package the approved transit scene as native CommonJS modules and lossless art.
import {mkdir,readFile,writeFile,copyFile,readdir,stat,rm} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {nativeSpine} from './motion-spine-build.mjs';
const ART='assets/art/journal-source/home/handmade/working-dock/';
export async function buildMotion({root,pack,here,legacy=true}){
 const modules=[],put=async(name,source)=>{await writeFile(path.join(pack,name),source);modules.push(name);};
 const sources={
  'demo/tools/working-dock-lobby/motion.js':'motion-lobby.js',
  'demo/tools/working-dock-hero/motion.js':'motion-hero.js',
  'demo/tools/working-dock-transit/motion.js':'motion-timeline.js',
  'demo/tools/working-dock-hero/crew-pose.js':'motion-crew-pose.js',
  'demo/tools/working-dock-cart/rig.js':'motion-cart-rig.js',
  'demo/tools/working-dock-cart/render.js':'motion-cart-render.js',
 };
 await put('motion-spine.js',await nativeSpine());
 await copyFile(path.join(root,'demo/tools/working-dock-hero/vendor/LICENSE'),path.join(pack,'motion-spine-LICENSE'));
 if(!legacy){
  const retired=[...Object.values(sources),'motion-data.js','motion-assets.js','motion-presentation.js','motion-flight.js','motion-scene.js','motion-effects.js'];
  for(const name of retired)await rm(path.join(pack,name),{force:true});
  return {modules,subpackages:[]};
 }
 for(const [file,target]of Object.entries(sources)){
  let source=await readFile(path.join(root,file),'utf8');
  const names=[...source.matchAll(/^export (?:const|function) (\w+)/gm)].map(m=>m[1]);
  const dependency=p=>{const key=path.posix.normalize(path.posix.join(path.posix.dirname(file),p));if(!sources[key])throw Error('Unknown motion import '+key);return './'+sources[key];};
  const binding=s=>s.replace(/\s+as\s+/g,':');
  source=source.replace(/^export \{([^}]+)\} from '([^']+)';$/gm,(_,bindings,p)=>{names.push(...bindings.split(',').map(s=>s.trim().split(/\s+as\s+/).at(-1)));return `const {${binding(bindings)}}=require('${dependency(p)}');`;})
   .replace(/^import \{([^}]+)\} from '([^']+)';$/gm,(_,bindings,p)=>`const {${binding(bindings)}}=require('${dependency(p)}');`).replace(/^export /gm,'');
  if(/^\s*(import|export)\b/m.test(source))throw Error('Unsupported motion module '+file);
  await put(target,source+'\nmodule.exports={'+names.join(',')+'};\n');
 }
 const load=async file=>JSON.parse(await readFile(path.join(root,ART,file),'utf8'));
 const data={assembly:await load('assembly/assembly.json'),assemblyOrigin:(await load('assembly/source/cuts.json')).origin,
  assemblyAtlas:await readFile(path.join(root,ART,'assembly/assembly.atlas'),'utf8'),crew:await load('transit/companions.json'),
  crewAtlas:await readFile(path.join(root,ART,'transit/companions.atlas'),'utf8'),cart:await load('cart/source/model.json'),placements:await load('life/placements.json')};
 // The procedural crew uses exactly the source rig; exported animation tracks
 // aren't consulted by crewPose, so omit those duplicate sampled keyframes.
 data.crew.animations={};
 await put('motion-data.js','module.exports='+JSON.stringify(data)+';\n');
 const files=[
  ...['sky-depth','sky-foreground','water-reflections','water-glints'].map(n=>'environment/'+n+'.png'),
  ...['scene-patches','berth-clean','berth-foreground'].map(n=>'life/'+n+'.png'),
  'assembly/assembly.png','transit/companions.png',
  ...['distant-planet','window-mask','rim-left','rim-right','port-moon','port-planet','mini-rest-cloth','mini-eyes'].map(n=>'transit/'+n+'.png'),
  ...['continue-tag','packing-partner','packing-underpaint'].map(n=>'hero/'+n+'.png'),
  'cart/foreground.png',...Object.values(data.cart.materials).map(n=>'cart/'+n),
 ];
 const assets={},bins=[];
 for(const file of new Set(files)){
  const original=await readFile(path.join(root,ART,file));
  let bytes=original;
  if(file==='environment/sky-foreground.png'){
   const temporary=path.join(pack,'motion-sky-repair.png');
   execFileSync('python3',[path.join(here,'motion-art.py'),path.join(root,ART,file),temporary]);
   bytes=await readFile(temporary);await rm(temporary);
  }
  // Reserve metadata and license bytes in each subpackage, then verify actual.
  let bin=bins.find(b=>b.bytes+bytes.length<2*1024**2-24000);
  if(!bin){bin={name:'dock-motion-'+bins.length,bytes:0,manifest:[]};bins.push(bin);await rm(path.join(pack,bin.name),{recursive:true,force:true});await mkdir(path.join(pack,bin.name),{recursive:true});}
  if(bytes.length>=2*1024**2-24000)throw Error('Motion asset exceeds package budget: '+file);
  const target=bin.name+'/'+file.replaceAll('/','-');assets[file]=target;bin.bytes+=bytes.length;
  await writeFile(path.join(pack,target),bytes);
  bin.manifest.push({source:ART+file,target,bytes:bytes.length,sourceSha256:createHash('sha256').update(original).digest('hex'),derived:file==='environment/sky-foreground.png'?'remove baked settings using existing host repair':null,sha256:createHash('sha256').update(bytes).digest('hex')});
 }
 await put('motion-assets.js','module.exports='+JSON.stringify(assets)+';\n');
 for(const bin of bins){
  await writeFile(path.join(pack,bin.name,'game.js'),'// Approved dock scene artwork.\n');
  await writeFile(path.join(pack,bin.name,'manifest.json'),JSON.stringify(bin.manifest,null,2)+'\n');
  const bytes=(await Promise.all((await readdir(path.join(pack,bin.name))).map(async n=>(await stat(path.join(pack,bin.name,n))).size))).reduce((a,b)=>a+b,0);
  if(bytes>2*1024**2)throw Error(bin.name+' exceeds 2 MiB: '+bytes);
  console.log(bin.name+': '+bytes+' bytes');
 }
 // Reuse the approved lighting / board-buddy renderer verbatim. Only its image
 // loader and presentation factory change; the host owns real labels and tags.
 let presentation=await readFile(path.join(root,'demo/tools/working-dock-hero/draw.js'),'utf8');
 presentation=presentation.slice(presentation.indexOf('function glow'));
 presentation=presentation.replace('export async function createDockView(canvas,{flight,cartBody,createCrew=createCompanions}={}){','async function createPresentation({flight,image,assets}){');
 const start=presentation.indexOf('  const [tag,mini,under]'),end=presentation.indexOf('  const presentation=',start);
 if(start<0||end<0)throw Error('Hero loading contract changed');
 presentation=presentation.slice(0,start)+"  const [tag,mini,under]=await Promise.all(['continue-tag.png','packing-partner.png','packing-underpaint.png'].map(n=>image(assets['hero/'+n])));\n"+presentation.slice(end);
 presentation=presentation.replace('cartBody,createCompanions:createCrew,runtime:heroRuntime,','');
 presentation=presentation.replace('return baseView(canvas,presentation);','return presentation;');
 await put('motion-presentation.js',presentation+'\nmodule.exports={createPresentation};\n');
 // Nearby star paths and the planet compositing remain the original renderer.
 let flight=await readFile(path.join(root,'demo/tools/working-dock-transit/flight.js'),'utf8');
 flight=flight.replace(/^import .*\nconst source=.*\n/m,"const {portPlanets}=require('./motion-timeline.js');\n");
 flight=flight.replace('export async function createFlight(){','async function createFlight({image,assets,make}){');
 flight=flight.replace(/ const images=await Promise.all\(names.map\([\s\S]*?\)\);\n const \[planet/," const images=await Promise.all(names.map(name=>image(assets['transit/'+name])));\n const [planet");
 flight=flight.replace("Object.assign(document.createElement('canvas'),{width:941,height:535})","make(941,535)");
 if(/document|new Image|new URL/.test(flight))throw Error('Unadapted flight loader');
 await put('motion-flight.js',flight+'\nmodule.exports={createFlight};\n');
 for(const name of ['motion-scene.js','motion-effects.js'])await put(name,await readFile(path.join(here,name),'utf8'));
 return {modules,subpackages:bins.map(({name})=>({name,root:name}))};
}
