// Pack the selected blank material layers into the existing runtime coordinates.
// Preserve the approved packing island, menu and packing teaser unchanged.
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
let sharp;try{sharp=require('sharp');}catch{sharp=require(path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp'));}
const dir=path.dirname(fileURLToPath(import.meta.url)),layers=[];
const retained=[[36,282,950,637],[162,1138,690,204],[48,26,116,116]];
const replacements=[
 {crop:[104,94,816,284],target:[180,14,730,265]},
 {crop:[34,500,956,240],target:[65,926,890,204]},
 {crop:[34,1186,956,270],target:[42,1354,938,171]},
];
for(const [left,top,width,height] of retained)layers.push({input:await sharp(path.join(dir,'lobby-components.png')).extract({left,top,width,height}).png().toBuffer(),left,top});
for(const {crop:[left,top,width,height],target:[x,y,w,h]} of replacements){
 const source=await sharp(path.join(dir,'lobby-materials.png')).extract({left,top,width,height}).png().toBuffer();
 // Keep complete caps/rivets. Sharp's default cover would crop the nav's
 // upper/lower border; fill would squash its round brass studs.
 const scale=Math.min(w/width,h/height),cap=100,dh=Math.round(height*scale),dc=Math.round(cap*scale);
 const pieces=[];
 for(const [sx,sw,dx,dw] of [[0,cap,0,dc],[cap,width-2*cap,dc,w-2*dc],[width-cap,cap,w-dc,dc]])pieces.push({input:await sharp(source).extract({left:sx,top:0,width:sw,height}).resize(dw,dh,{fit:'fill'}).png().toBuffer(),left:dx,top:Math.floor((h-dh)/2)});
 layers.push({input:await sharp({create:{width:w,height:h,channels:4,background:'#0000'}}).composite(pieces).png().toBuffer(),left:x,top:y});
}
const output='lobby-material-components.png';
await sharp({create:{width:1024,height:1536,channels:4,background:'#0000'}}).composite(layers).png().toFile(path.join(dir,output));
const sha=file=>createHash('sha256').update(readFileSync(path.join(dir,file))).digest('hex');
writeFileSync(path.join(dir,'lobby-material-components.source.json'),JSON.stringify({kind:'blank-production-atlas',generator:'built-in image_gen, then deterministic component packing',reference:'approved-lobby-reference.png',referenceSha256:sha('approved-lobby-reference.png'),prompt:'lobby-materials.prompt.txt',sourceMaterials:'lobby-materials.png',sourceMaterialsSha256:sha('lobby-materials.png'),retainedSource:'lobby-components.png',retainedSourceSha256:sha('lobby-components.png'),retained,replacements,output,sha256:sha(output),rebuild:'node assets/art/journal-source/home/handmade/build-materials.mjs'},null,2)+'\n');
console.log('Lobby material atlas packed; retained island, menu and packing teaser.');
