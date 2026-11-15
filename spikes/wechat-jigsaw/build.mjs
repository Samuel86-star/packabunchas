import {readFileSync,writeFileSync,copyFileSync,existsSync,mkdirSync,rmSync,renameSync,statSync,readdirSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {STAR_CHART_ART} from '../../demo/star-chart-puzzle/art.js';

const here=dirname(fileURLToPath(import.meta.url)),repo=join(here,'../..'),output=join(here,'preview'),staging=output+'.building',moduleHashes={};
const modules=['demo/star-chart-puzzle/levels.js','demo/star-chart-puzzle/session.js','demo/star-chart-puzzle/layout.js','demo/star-chart-puzzle/pieces.js','demo/star-chart-puzzle/art.js','demo/star-chart-puzzle/presentation.js','demo/phase-one/jigsaw.js','demo/audio.js','demo/music.js','demo/sound.js','assets/art/journal-source/play/star-chart-puzzle/design-data.mjs','assets/art/journal-source/play/star-chart-puzzle/design-transactions.mjs'];
for(const file of modules){
 let source=readFileSync(join(repo,file),'utf8');const names=[...source.matchAll(/^export (?:async )?(?:const|function) (\w+)/gm)].map(match=>match[1]);
 for(const match of source.matchAll(/^export \{([^}]+)\};?$/gm))for(const name of match[1].split(','))names.push(name.trim().split(/\s+as\s+/).at(-1));
 source=source.replace(/^export \{[^}]+\};?$/gm,'').replace(/^import \{([^}]+)\} from '([^']+)';$/gm,(_,bindings,path)=>`const {${bindings.replace(/\s+as\s+/g,': ')}} = require('${path.replace(/\.mjs$/,'.js')}');`).replace(/^export /gm,'');
 if(/^\s*(import|export)\b/m.test(source))throw Error('Unsupported native module syntax: '+file);
 const target='dist/'+file.replace(/\.mjs$/,'.js'),destination=join(staging,target),output=source+'\nObject.assign(module.exports, {'+[...new Set(names)].join(',')+'});\n';moduleHashes[target]=createHash('sha256').update(output).digest('hex');mkdirSync(dirname(destination),{recursive:true});writeFileSync(destination,output);
}
for(const file of ['game.js','runtime.js']){copyFileSync(join(here,file),join(staging,file));moduleHashes[file]=createHash('sha256').update(readFileSync(join(here,file))).digest('hex');}
const manifestAssets=[];
for(const [id,asset]of Object.entries(STAR_CHART_ART)){
 const destination=join(staging,asset.target);mkdirSync(dirname(destination),{recursive:true});copyFileSync(join(repo,asset.source),destination);const bytes=readFileSync(join(repo,asset.source));manifestAssets.push({id,source:asset.source,target:asset.target,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
for(const file of ['star-voyage.mp3','quiet-orbit.mp3','level-complete.mp3','snap.mp3','paper.mp3','rotate.mp3','reject.mp3','ui.mp3','hint.mp3']){
 const source=`assets/audio/${file}`,target=`assets/audio/${file}`;if(!existsSync(join(repo,source)))continue;const destination=join(staging,target);mkdirSync(dirname(destination),{recursive:true});copyFileSync(join(repo,source),destination);const bytes=readFileSync(join(repo,source));manifestAssets.push({id:`audio-${file}`,source,target,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
}
for(const file of new Set(Object.values(STAR_CHART_ART).map(asset=>asset.license).filter(Boolean)))copyFileSync(join(repo,file),join(staging,file.replace('assets/fonts/','assets/')));
copyFileSync(join(repo,'LICENSE'),join(staging,'LICENSE.txt'));
const config=JSON.parse(readFileSync(join(repo,'spikes/wechat-minigame/project.config.json'),'utf8'));
writeFileSync(join(staging,'project.config.json'),JSON.stringify({appid:process.argv.includes('--local-app')?config.appid:'touristappid',projectname:'拼合星图 J01／J04／J07／J21 试玩',compileType:'game',libVersion:config.libVersion,setting:{es6:false,minified:false}},null,2));
writeFileSync(join(staging,'game.json'),JSON.stringify({deviceOrientation:'portrait',showStatusBar:false},null,2));
const buildManifest={stage:'runtime-integration',entry:'game.js',levels:['J01','J04','J07','J21'],modules:moduleHashes,assets:manifestAssets,packageBudgetBytes:20*1024*1024,nativeWechatVerified:false};writeFileSync(join(staging,'build-manifest.json'),JSON.stringify(buildManifest,null,2));
const preferences='project.private.config.json';if(existsSync(join(output,preferences)))copyFileSync(join(output,preferences),join(staging,preferences));
rmSync(output,{recursive:true,force:true});renameSync(staging,output);
let total=0;const walk=path=>{for(const entry of readdirSync(path,{withFileTypes:true})){const file=join(path,entry.name);if(entry.isDirectory())walk(file);else if(entry.name!==preferences)total+=statSync(file).size;}};walk(output);
console.log('拼合星图微信小游戏导入目录: '+output);console.log(`代表题开发包: ${total} B / 20971520 B`);
