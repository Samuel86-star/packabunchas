import {readFileSync,writeFileSync,copyFileSync,existsSync,mkdirSync,rmSync,renameSync,statSync,readdirSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const here=dirname(fileURLToPath(import.meta.url)),repo=join(here,'../..'),output=join(here,'preview'),staging=output+'.building';
const modules=['phase-one/bridge.js','phase-one/bridge-levels.js','fusion-lab/voxel-rules.js','fusion-lab/session.js','audio.js','music.js','sound.js'];
const bridgeManifest=JSON.parse(readFileSync(join(repo,'assets/art/journal-source/play/bridge-workshop/manifest.json'),'utf8'));
const finishRoot='assets/art/journal-source/play/star-letter-weaving/finish-components',finishManifest=JSON.parse(readFileSync(join(repo,finishRoot,'manifest.json'),'utf8'));
const usedFinish=new Set(['leather-base','leather-tool-disabled','leather-tool-pressed','leather-tool','tool-hint','tool-rotate','tool-undo']);
const outputFiles=new Map();
for(const file of modules){
 let source=readFileSync(join(repo,'demo',file),'utf8');
 const names=[...source.matchAll(/^export (?:async )?(?:const|function) (\w+)/gm)].map(match=>match[1]);
 source=source.replace(/^import \{([^}]+)\} from '([^']+)';$/gm,(_,bindings,path)=>`const {${bindings.replace(/\s+as\s+/g,': ')}} = require('${path}');`).replace(/^export /gm,'');
 if(/^\s*(import|export)\b/m.test(source))throw Error('Unsupported native module syntax: '+file);
 outputFiles.set('dist/'+file,source+'\nObject.assign(module.exports, {'+names.join(',')+'});\n');
}
const config=JSON.parse(readFileSync(join(repo,'spikes/wechat-minigame/project.config.json'),'utf8'));
outputFiles.set('project.config.json',JSON.stringify({appid:process.argv.includes('--local-app')?config.appid:'touristappid',projectname:'陨石立交 B01／B04 试玩',compileType:'game',libVersion:config.libVersion,setting:{es6:false,minified:false}},null,2));
outputFiles.set('game.json',JSON.stringify({deviceOrientation:'portrait',showStatusBar:false},null,2));
mkdirSync(staging,{recursive:true});
for(const [path,source]of outputFiles){const target=join(staging,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,source);}
for(const file of ['game.js','runtime.js','session.js','geometry.js','layout.js','art.js','presentation.js','finish-components.js'])copyFileSync(join(here,file),join(staging,file));
const assetMappings=[
 ['demo/assets/star-letter-weaving/warm-paper.jpg','assets/warm-paper.jpg'],
 ['assets/art/journal-native/play-sky.jpg','assets/play-sky.jpg'],
 ...bridgeManifest.art.map(asset=>[asset.path,'assets/'+asset.path.split('/').at(-1)]),
 ...bridgeManifest.fonts.map(asset=>[asset.path,'assets/'+asset.path.split('/').at(-1)]),
 ...bridgeManifest.fonts.map(asset=>[asset.licenseFile.path,'assets/'+asset.licenseFile.path.split('/').at(-1)]),
 ...finishManifest.assets.filter(asset=>usedFinish.has(asset.id)).map(asset=>[`${finishRoot}/${asset.file}`,`assets/finish-components/${asset.file}`]),
 ...['star-voyage.mp3','quiet-orbit.mp3','level-complete.mp3'].map(file=>[`assets/audio/${file}`,`assets/audio/${file}`]),
];
const manifestAssets=[];
for(const [source,target]of assetMappings){
 if(manifestAssets.some(entry=>entry.target===target))continue;
 const destination=join(staging,target);mkdirSync(dirname(destination),{recursive:true});copyFileSync(join(repo,source),destination);
 const bytes=readFileSync(join(repo,source));manifestAssets.push({source,target,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
copyFileSync(join(repo,'LICENSE'),join(staging,'LICENSE.txt'));
const buildManifest={stage:'runtime-integration',entry:'game.js',rules:['bridge:01','bridge:04'],background:{source:'assets/art/journal-source/play/handmade/watercolor-sky.png',runtimeDerivative:'assets/art/journal-native/play-sky.jpg'},assets:manifestAssets};
writeFileSync(join(staging,'build-manifest.json'),JSON.stringify(buildManifest,null,2));
const preferences='project.private.config.json';if(existsSync(join(output,preferences)))copyFileSync(join(output,preferences),join(staging,preferences));
rmSync(output,{recursive:true,force:true});renameSync(staging,output);
let total=0;const walk=path=>{for(const entry of readDirSafe(path)){const file=join(path,entry.name);if(entry.isDirectory())walk(file);else if(entry.name!==preferences)total+=statSync(file).size;}};walk(output);
console.log('B01／B04 微信小游戏导入目录: '+output);console.log(`主包: ${total} B / 2097152 B`);
function readDirSafe(path){return existsSync(path)?readdirSync(path,{withFileTypes:true}):[];}
