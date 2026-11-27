import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFile,mkdir,readFile,writeFile,readdir,unlink} from 'node:fs/promises';
import path from 'node:path';

const lobbyArt='art/motion/home/lobby/';
const motionArt='art/motion/home/';
const plaqueArt='art/ui/home/lobby-plaques/';
const backgroundArt='art/backgrounds/home/';
const previousArt='assets/art/journal-source/home/handmade/working-dock/';
const packageLimit=2*1024**2;
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

const sourceModules={
  [lobbyArt+'painter.js']:'outdoor-painter.js',
  [lobbyArt+'sky-painter.js']:'outdoor-sky.js',
  [lobbyArt+'ramp-painter.js']:'outdoor-ramp.js',
  [plaqueArt+'plaques.js']:'outdoor-plaques.js',
};

async function nativeModule(root,file){
  const source=await readFile(path.join(root,file),'utf8');
  const names=[...source.matchAll(/^export (?:async function|function|const) (\w+)/gm)].map(match=>match[1]);
  const code=source.replace(/^import\s+\{([^}]+)\}\s+from\s+['"](\.\/[^'"]+)['"];?$/gm,(_,bindings,dependency)=>{
    const key=path.posix.join(path.posix.dirname(file),dependency);
    if(!sourceModules[key])throw Error('Unknown outdoor import '+key);
    return `const {${bindings.trim().replace(/\s+as\s+/g,':')}}=require('./${sourceModules[key]}');`;
  }).replace(/^export (?=(?:async function|function|const) \w+)/gm,'');
  if(!names.length||/^\s*(?:import|export)\b/m.test(code)||/import\.meta/.test(code)){
    throw Error('Unsupported outdoor module '+file);
  }
  return `// Generated from ${file}. Do not edit.\n${code}\nmodule.exports={${names.join(',')}};\n`;
}

function encodeOpaqueCrop(file,canvas,crop){
  // Use full-resolution 4:4:4 JPEG for the opaque base. Transparent layers stay PNG.
  return execFileSync('python3',['-B','-c',`from PIL import Image
import sys
image=Image.open(sys.argv[1]).convert('RGBA')
width,height,x,y,w,h=map(int,sys.argv[2:])
if image.size!=(width,height) or image.getchannel('A').getextrema()!=(255,255):
    raise ValueError('Outdoor backdrop has unexpected dimensions or transparency')
if not (x>=0 and y>=0 and w>0 and h>0 and x+w<=width and y+h<=height):
    raise ValueError('Outdoor backdrop crop lies outside the master')
image.crop((x,y,x+w,y+h)).convert('RGB').save(sys.stdout.buffer,format='JPEG',quality=94,subsampling=0,optimize=True)
`,file,...[canvas.width,canvas.height,...crop].map(String)],{maxBuffer:packageLimit});
}

function encodeUpperSkyOpening(file,canvas,rows){
  return execFileSync('python3',['-B','-c',`from PIL import Image
import sys
width,height,rows=map(int,sys.argv[2:])
image=Image.open(sys.argv[1]).convert('RGB')
if image.size!=(width,height) or not 0<rows<height:
    raise ValueError('Upper sky mask lies outside the outdoor master')
def clamp(value):
    return max(0,min(1,value))
rgb=image.crop((0,0,width,rows)).tobytes()
alpha=bytes(round(255*min(clamp((82-r)/35),clamp((b-g-44)/22),clamp((b-r-90)/45)))
            for r,g,b in zip(rgb[0::3],rgb[1::3],rgb[2::3]))
matte=Image.new('RGBA',(width,rows),'white')
matte.putalpha(Image.frombytes('L',(width,rows),alpha))
matte.save(sys.stdout.buffer,format='PNG',optimize=True)
`,file,...[canvas.width,canvas.height,rows].map(String)],{maxBuffer:packageLimit});
}

async function assetPackage({root,pack,name,inputs,assets,retired=[]}){
  const files=await Promise.all(inputs.map(async ({id,source,suffix='png',derive,derived=null})=>{
    const original=await readFile(path.join(root,source));
    const bytes=derive?derive(path.join(root,source)):original;
    const file=`${id}.${suffix}`,target=`${name}/${file}`;
    return {file,bytes,id,record:{source,target,bytes:bytes.length,sourceSha256:digest(original),derived,sha256:digest(bytes)}};
  }));
  const manifest=JSON.stringify(files.map(file=>file.record),null,2)+'\n';
  const entry='// Outdoor dock artwork.\n';
  const size=files.reduce((total,file)=>total+file.bytes.length,Buffer.byteLength(entry)+Buffer.byteLength(manifest));
  if(size>packageLimit)throw Error(`${name} exceeds 2 MiB: ${size}`);
  const dir=path.join(pack,name);
  const expected=new Set(['game.js','manifest.json',...files.map(file=>file.file)]);
  const prior=await readdir(dir).catch(error=>{if(error.code==='ENOENT')return [];throw error;});
  for(const file of prior)if(!expected.has(file)&&!retired.includes(file))throw Error(`Unexpected outdoor package file ${name}/${file}`);
  await mkdir(dir,{recursive:true});
  await Promise.all([
    ...files.map(({file,bytes})=>writeFile(path.join(dir,file),bytes)),
    writeFile(path.join(dir,'game.js'),entry),
    writeFile(path.join(dir,'manifest.json'),manifest),
  ]);
  for(const file of prior)if(retired.includes(file))await unlink(path.join(dir,file));
  for(const {id,record} of files)assets[id]=record.target;
  console.log(`${name}: ${size} bytes`);
  return {name,root:name};
}

export async function buildOutdoor({root,pack,here,legacy}){
  const modules=[...Object.values(sourceModules),'outdoor-view.js','outdoor-assets.js'];
  const converted=await Promise.all(Object.entries(sourceModules).map(async ([source,target])=>[target,await nativeModule(root,source)]));
  const staticAssets={},actorAssets={},motionAssets={},rigs={},subpackages=[];
  if(!legacy){
    const master=JSON.parse(await readFile(path.join(root,backgroundArt,'lobby-master.json'),'utf8'));
    const {canvas,core,layout}=master;
    const coreBottom=core.y+core.height;
    if(core.x!==0||core.width!==canvas.width||core.width!==layout.width*2||core.height!==layout.height*2||
      layout.width!==720||layout.height!==1280||core.y<=0||coreBottom>=canvas.height){
      throw Error('Outdoor master must contain the full-width 2× core and both vertical extensions');
    }
    const backdrop=(id,y,height)=>{
      const crop=[0,y,canvas.width,height];
      return {id,source:backgroundArt+master.image,suffix:'jpg',
        derive:file=>encodeOpaqueCrop(file,canvas,crop),
        derived:`Master crop [${crop.join(', ')}], JPEG quality 94, optimized, 4:4:4`};
    };
    const inputs=(folder,ids)=>ids.map(id=>({id,source:folder+id+'.png'}));
    const freight=['cart-gold','cart-red','platform-clean'];
    subpackages.push(...await Promise.all([
      assetPackage({root,pack,name:'outdoor-base',assets:staticAssets,inputs:[backdrop('base',core.y,core.height)]}),
      assetPackage({root,pack,name:'outdoor-assets',assets:staticAssets,inputs:[
        ...inputs(plaqueArt,['star-letter','star-chart','meteor-bridge','cabin-packing','starport-convoy','settings']),
        backdrop('sky-extension',0,core.y),
        backdrop('ground-extension',coreBottom,canvas.height-coreBottom),
        {id:'recommend',source:previousArt+'life/recommend-blank.png'},
        {id:'continue',source:previousArt+'hero/continue-tag.png'},
      ]}),
      assetPackage({root,pack,name:'outdoor-motion',assets:motionAssets,retired:freight.map(id=>id+'.png'),inputs:[
        ...inputs(lobbyArt+'hd/',[
          'cloud-1','cloud-2','cloud-3','cloud-4','cloud-opening','sky-opening','water-mask',
          'warm-reflections','cargo-skiff','skiff-empty','skiff-return-water',
        ]),
        {id:'sky-extension-opening',source:backgroundArt+master.image,
          derive:file=>encodeUpperSkyOpening(file,canvas,core.y),
          derived:'Upper extension sky opening, alpha excludes ivy and both rings'},
      ]}),
      assetPackage({root,pack,name:'outdoor-packing',assets:actorAssets,inputs:[
        ...inputs(motionArt,['packing','packing-actor-backfill','packing-doorframe-occlusion','packing-ramp','packing-ramp-backfill']),
        ...inputs(lobbyArt+'hd/',freight),
      ]}),
    ]));
  }
  const rigSources=[];
  for(const id of (legacy?['packing','freight']:['packing','freight','skiff']))for(const [suffix,key] of [['json','Json'],['atlas','Atlas']]){
    const source=motionArt+id+'.'+suffix;
    const original=await readFile(path.join(root,source),'utf8');
    const value=suffix==='json'?JSON.parse(original):original;
    rigs[id+key]=value;
    rigSources.push({source,sourceSha256:digest(original),sha256:digest(JSON.stringify(value))});
  }
  // Keep output stable even when package writes resolve in different orders.
  const ordered=assets=>Object.fromEntries(Object.entries(assets).sort(([a],[b])=>a.localeCompare(b,'en')));
  const assets={staticAssets:ordered(staticAssets),actorAssets:ordered(actorAssets),motionAssets:ordered(motionAssets),rigs};
  await Promise.all([
    ...converted.map(([file,code])=>writeFile(path.join(pack,file),code)),
    copyFile(path.join(here,'outdoor-view.js'),path.join(pack,'outdoor-view.js')),
    writeFile(path.join(pack,'outdoor-assets.js'),`// Rig sources and serialized hashes: ${JSON.stringify(rigSources)}\nmodule.exports=${JSON.stringify(assets)};\n`),
  ]);
  return {modules,subpackages};
}
