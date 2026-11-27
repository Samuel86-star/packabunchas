import {mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {BRIDGE_LEVELS,BRIDGE_RULES_VERSION} from '../../demo/phase-one/bridge-levels.js';
export async function buildBridge({root,pack,here}){
 const modules=[];
 const put=async(name,source)=>{await writeFile(path.join(pack,name),source);modules.push(name);};
 for(const name of ['bridge-route.js','bridge-save.js'])await put(name,await readFile(path.join(here,name),'utf8'));
 for(const name of ['presentation','geometry','layout','art','finish-components']){
  let src=await readFile(path.join(root,'spikes/wechat-bridge',name+'.js'),'utf8');
  src=src.replace(/require\('\.\/(\w[\w-]*)\.js'\)/g,"require('./bridge-$1.js')");
  await put('bridge-'+name+'.js',src);
 }
 for(const [src,name]of [['demo/phase-one/bridge.js','bridge-model.js'],['demo/fusion-lab/voxel-rules.js','bridge-voxel.js'],['demo/fusion-lab/session.js','bridge-history.js']]){
  let source=await readFile(path.join(root,src),'utf8');
  const names=[...source.matchAll(/^export (?:function|const) (\w+)/gm)].map(m=>m[1]);
  source=source.replace(/^import \{([^}]+)\} from '([^']+)';$/gm,(_,bindings,p)=>`const {${bindings.replace(/\s+as\s+/g,':')}}=require('./${p.includes('voxel-rules')?'bridge-voxel':p.includes('session')?'bridge-history':'bridge-levels'}.js');`).replace(/^export /gm,'');
  // WeChat's JS host does not guarantee structuredClone.
  source=source.replace(/structuredClone\(/g,'clone(');source='const clone=value=>JSON.parse(JSON.stringify(value));\n'+source;
  await put(name,source+'\nmodule.exports={'+names.join(',')+'};\n');
 }
 const levels=BRIDGE_LEVELS.slice(0,4).map(({id,title,rulesVersion,revision,bounds,routes,pieces,initial,hints},i)=>({
  id,title,rulesVersion,revision,bounds,routes,pieces,initial,number:i+1,
  observation:hints.observation,relation:hints.relation
 }));
 await put('bridge-levels.js','const BRIDGE_LEVELS='+JSON.stringify(levels)+'; const BRIDGE_RULES_VERSION='+JSON.stringify(BRIDGE_RULES_VERSION)+'; module.exports={BRIDGE_LEVELS,BRIDGE_RULES_VERSION};\n');
 const assets=path.join(pack,'bridge-assets');await mkdir(assets,{recursive:true});
 const entries=[['assets/art/journal-native/play-sky.jpg','sky.jpg'],['demo/assets/star-letter-weaving/warm-paper.jpg','paper.jpg']];
 const prod='assets/art/journal-source/play/bridge-workshop/production/';
 for(const n of ['bridge-emblem.png','bridge-display.ttf','bridge-journal.ttf',...['320','390'].flatMap(size=>[1,2,3].map(i=>`guide-0${i}-${size}.png`))])entries.push([prod+n,n]);
 for(const n of ['leather-base','leather-tool','leather-tool-disabled','leather-tool-pressed','tool-hint','tool-rotate','tool-undo'])entries.push(['assets/art/journal-source/play/star-letter-weaving/finish-components/'+n+'.png',n+'.png']);
 entries.push(['assets/fonts/OFL.txt','OFL.txt'],['assets/fonts/storybook-OFL.txt','storybook-OFL.txt']);
 const manifest=[];for(const [source,target]of entries){const data=await readFile(path.join(root,source));await writeFile(path.join(assets,target),data);manifest.push({source,target,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});}
 await writeFile(path.join(assets,'game.js'),'// Static bridge materials.\n');await writeFile(path.join(assets,'manifest.json'),JSON.stringify(manifest,null,2));
 const bytes=manifest.reduce((n,a)=>n+a.bytes,0)+(await stat(path.join(assets,'manifest.json'))).size+(await stat(path.join(assets,'game.js'))).size;
 if(bytes>2*1024**2)throw Error('Bridge subpackage exceeds 2 MiB: '+bytes);
 console.log('Bridge subpackage: '+bytes+' bytes');
 return {modules,subpackages:[{name:'bridge-assets',root:'bridge-assets'}]};
}
