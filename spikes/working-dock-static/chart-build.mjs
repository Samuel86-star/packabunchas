import {mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {STAR_CHART_ART} from '../../demo/star-chart-puzzle/art.js';
import {puzzles} from '../../assets/art/journal-source/play/star-chart-puzzle/design-data.mjs';
import {getStarChartLevel} from '../../demo/star-chart-puzzle/levels.js';
export async function buildChart({root,pack,here}){
 const modules=[],put=async(name,source)=>{await writeFile(path.join(pack,name),source);modules.push(name);};
 const sources={
  'demo/star-chart-puzzle/levels.js':'chart-levels.js','demo/star-chart-puzzle/session.js':'chart-session.js',
  'demo/star-chart-puzzle/layout.js':'chart-layout.js','demo/star-chart-puzzle/pieces.js':'chart-pieces.js',
  'demo/star-chart-puzzle/presentation.js':'chart-presentation.js','demo/phase-one/jigsaw.js':'chart-model.js',
  'assets/art/journal-source/play/star-chart-puzzle/design-data.mjs':'chart-data.js',
  'assets/art/journal-source/play/star-chart-puzzle/design-transactions.mjs':'chart-transactions.js',
  'demo/star-chart-puzzle/art.js':'chart-art.js',
 };
 const art=Object.fromEntries(Object.entries(STAR_CHART_ART).filter(([id,spec])=>spec.kind!=='level'||id==='net-j01').map(([id,spec])=>[id,{...spec,target:(spec.kind==='guide'?'chart-guides/':'chart-assets/')+id+(['background','net-j01'].includes(id)?'.jpg':spec.kind==='font'?'.ttf':'.png')}]));
 for(const [file,name]of Object.entries(sources)){
  let source=await readFile(path.join(root,file),'utf8');
  if(name==='chart-data.js'){
   const end=source.indexOf('export const states=[];');
   if(end<0)throw Error('Chart runtime/storyboard boundary changed');
   source=source.slice(0,end).replace(/export const puzzles = \{[\s\S]*?\n\};/,'export const puzzles = '+JSON.stringify({J01:puzzles.J01})+';');
  }
  if(name==='chart-levels.js')source='const level=Object.freeze('+JSON.stringify(getStarChartLevel('J01'))+');\nexport const REPRESENTATIVE_IDS=Object.freeze(["J01"]);\nexport function getStarChartLevel(id){if(id!=="J01")throw Error("Unknown star chart: "+id);return level;}\n';
  if(name==='chart-art.js')source='export const STAR_CHART_ART='+JSON.stringify(art)+';\nexport const STAR_CHART_FINISH_MARKS={};\n';
  const names=[...source.matchAll(/^export (?:async )?(?:const|function) (\w+)/gm)].map(m=>m[1]);
  for(const m of source.matchAll(/^export \{([^}]+)\};?$/gm))for(const n of m[1].split(','))names.push(n.trim());
  source=source.replace(/^export \{[^}]+\};?$/gm,'').replace(/^import \{([^}]+)\} from '([^']+)';$/gm,(_,bindings,p)=>{
   const relative=path.posix.normalize(path.posix.join(path.posix.dirname(file),p)),target=sources[relative];
   if(!target)throw Error('Unknown chart module: '+relative);
   return `const {${bindings.replace(/\s+as\s+/g,':')}}=require('./${target}');`;
  }).replace(/^export /gm,'').replace(/structuredClone\(value\)/g,'JSON.parse(JSON.stringify(value))');
  if(/^\s*(import|export)\b/m.test(source))throw Error('Unsupported chart module: '+file);
  await put(name,source+'\nmodule.exports={'+[...new Set(names)].join(',')+'};\n');
 }
 for(const name of ['chart-route.js','chart-save.js'])await put(name,await readFile(path.join(here,name),'utf8'));
 const manifests={'chart-assets':[],'chart-guides':[]};
 for(const [id,spec]of Object.entries(art)){
  const destination=path.join(pack,spec.target);await mkdir(path.dirname(destination),{recursive:true});
  const original=await readFile(path.join(root,spec.source));
  if(['background','net-j01'].includes(id)){
   // Re-encode the existing source art, retaining its aspect ratio and identity.
   execFileSync('python3',['-c',"from PIL import Image; import sys; im=Image.open(sys.argv[1]).convert('RGB'); im.thumbnail((941,1672) if sys.argv[3]=='background' else (720,1080)); im.save(sys.argv[2],quality=90,subsampling=0,optimize=True)",path.join(root,spec.source),destination,id]);
  }else await writeFile(destination,original);
  const bytes=await readFile(destination),pkg=spec.target.split('/')[0];manifests[pkg].push({id,source:spec.source,target:spec.target,bytes:bytes.length,sourceSha256:createHash('sha256').update(original).digest('hex'),sha256:createHash('sha256').update(bytes).digest('hex')});
 }
 for(const file of ['OFL.txt','storybook-OFL.txt'])await writeFile(path.join(pack,'chart-assets',file),await readFile(path.join(root,'assets/fonts',file)));
 for(const [pkg,manifest]of Object.entries(manifests)){
  await writeFile(path.join(pack,pkg,'game.js'),'// Static star-chart materials.\n');
  await writeFile(path.join(pack,pkg,'manifest.json'),JSON.stringify(manifest,null,2));
  const bytes=manifest.reduce((n,a)=>n+a.bytes,0)+(await stat(path.join(pack,pkg,'manifest.json'))).size+10000;
  if(bytes>2*1024**2)throw Error(pkg+' exceeds 2 MiB: '+bytes);
  console.log(pkg+': '+bytes+' bytes (including manifest/license reserve)');
 }
 return {modules,subpackages:Object.keys(manifests).map(name=>({name,root:name}))};
}
