import {mkdir,copyFile,readFile,writeFile,rename,stat,readdir,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {buildChart} from './chart-build.mjs';
import {buildMotion} from './motion-build.mjs';
import {buildBridge} from './bridge-build.mjs';
import {buildOutdoor} from './outdoor-build.mjs';
import {LEVELS} from '../../demo/starport-convoy/levels.js';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
export async function packageDock(pack,{legacy=false}={}){
  const arrival=path.join(pack,'arrival-assets');
  execFileSync('python3',['-B',path.join(here,legacy?'arrival-art.py':'arrival-outdoor-art.py'),arrival]);
  await copyFile(path.join(root,'assets/art/journal-source/loading/brass-compass/type/arrival.ttf'),path.join(arrival,'arrival.ttf'));
  await copyFile(path.join(root,'assets/fonts/OFL.txt'),path.join(arrival,'OFL.txt'));
  await copyFile(path.join(here,'arrival.js'),path.join(pack,'arrival.js'));
  await copyFile(path.join(here,'arrival-needle.js'),path.join(pack,'arrival-needle.js'));
  await copyFile(path.join(here,'arrival-outdoor.js'),path.join(pack,'arrival-outdoor.js'));
  if(legacy){
    for(const name of ['retry.png','retry-disabled.png'])await rm(path.join(arrival,name),{force:true});
  }
  const needleLayout=JSON.parse(await readFile(path.join(root,'assets/art/journal-source/loading/brass-compass/needle/layout.json'),'utf8'));
  await writeFile(path.join(pack,'arrival-layout.js'),'module.exports='+JSON.stringify(needleLayout)+';\n');
  const art=path.join(pack,'dock-assets'),life=path.join(root,'assets/art/journal-source/home/handmade/working-dock/life');
  await mkdir(art,{recursive:true});
  await copyFile(path.join(life,'dock-display.ttf'),path.join(art,'dock-display.ttf'));
  await copyFile(path.join(life,'OFL.txt'),path.join(art,'OFL.txt'));
  await writeFile(path.join(art,'game.js'),'// Dock artwork\n');
  await copyFile(path.join(here,'boot.js'),path.join(pack,'dock-boot.js'));
  const legacyModules=['dock-view.js','dock-layout.js','dock-legacy.js'];
  if(legacy){
    execFileSync('python3',[path.join(here,'export-art.py'),art],{stdio:'inherit'});
    await copyFile(path.join(here,'view.js'),path.join(pack,'dock-view.js'));
    await rename(path.join(art,'layout.js'),path.join(pack,'dock-layout.js'));
    await writeFile(path.join(pack,'dock-legacy.js'),`
const {startDock}=require('./dock-boot.js');
const legacy={
  createDockView:require('./dock-view.js').createDockView,
  createMotionScene:require('./motion-scene.js').createMotionScene,
  motionAssets:require('./motion-assets.js'),
};
module.exports={startDock:(options,journey)=>startDock(options,journey,legacy)};
`);
  }else{
    for(const name of legacyModules)await rm(path.join(pack,name),{force:true});
  }
  for(const name of ['journey','convoy-route','convoy-view'])await copyFile(path.join(here,name+'.js'),path.join(pack,name+'.js'));
  const model=await readFile(path.join(root,'demo/starport-convoy/model.js'),'utf8');
  const exports=[...model.matchAll(/^export (?:function|const) (\w+)/gm)].map(m=>m[1]);
  await writeFile(path.join(pack,'convoy-model.js'),model.replace(/^export /gm,'')+'\nmodule.exports={'+exports.join(',')+'};\n');
  const levels=LEVELS.slice(0,2).map(({solution,counterexamples,design,...l})=>{
    const key='convoy:'+String(l.id).padStart(2,'0');
    const version=createHash('sha256').update(JSON.stringify([l.w,l.h,l.ships,l.order,l.exit,l.blocks,l.fixed,l.junctions,l.initial,l.budget])).digest('hex').slice(0,16);
    return {...l,key,version};
  });
  await writeFile(path.join(pack,'convoy-levels.js'),'module.exports='+JSON.stringify({levels})+';\n');
  const materials=path.join(pack,'convoy-assets');
  execFileSync('python3',[path.join(here,'convoy-art.py'),materials]);
  await writeFile(path.join(materials,'game.js'),'// Static convoy board materials\n');
  const bridge=await buildBridge({root,pack,here});
  const chart=await buildChart({root,pack,here});
  const motion=await buildMotion({root,pack,here,legacy});
  const outdoor=await buildOutdoor({root,pack,here,legacy});
  if(!legacy){
    for(const name of ['layout.js','parts.png','rest.jpg','stage.jpg','margins.jpg'])await rm(path.join(art,name),{force:true});
    for(const name of ['dock-motion-0','dock-motion-1','dock-motion-2'])await rm(path.join(pack,name),{recursive:true,force:true});
  }
  const subpackages=[{name:'dock-assets',root:'dock-assets'},{name:'convoy-assets',root:'convoy-assets'},...bridge.subpackages,...chart.subpackages,
    ...(legacy?motion.subpackages:outdoor.subpackages)];
  const config=JSON.parse(await readFile(path.join(pack,'game.json')));
  const expected=new Set(subpackages.map(p=>p.name));
  config.subpackages=[...config.subpackages.filter(p=>!expected.has(p.name)&&!p.name.startsWith('dock-motion-')&&!p.name.startsWith('outdoor-')),...subpackages];
  await writeFile(path.join(pack,'game.json'),JSON.stringify(config,null,2)+'\n');
  await mkdir(path.join(pack,'tests'),{recursive:true});
  await writeFile(path.join(pack,'tests/dock-modules.json'),JSON.stringify(['arrival.js','arrival-needle.js','arrival-layout.js',...(legacy?legacyModules:['arrival-outdoor.js']),...bridge.modules,...chart.modules,...motion.modules,...outdoor.modules]));
  const files=await readdir(art);
  const bytes=(await Promise.all(files.map(async f=>(await stat(path.join(art,f))).size))).reduce((a,b)=>a+b,0);
  if(bytes>2*1024**2)throw Error('Dock art exceeds 2 MiB subpackage budget');
  console.log('Dock subpackage: '+bytes+' bytes');
}
