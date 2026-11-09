// Deterministic production crops of the imagegen blank material sheet.
// No full-screen artwork or baked copy is used by the game.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url);
let sharp;try{sharp=require('sharp');}catch{sharp=require(path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp'));}
const root=fileURLToPath(new URL('../../../../../',import.meta.url));
const source='assets/art/journal-source/play/packing/ui-materials.png';
const sha=b=>createHash('sha256').update(b).digest('hex');
const crop=async(rect,width)=>sharp(path.join(root,source)).extract({left:rect[0],top:rect[1],width:rect[2],height:rect[3]}).resize({width}).png().toBuffer();
const entries=[
 {id:'pk-paper-panel',file:'ui/paper-panel.png',rect:[32,60,960,200],width:600,spec:{slice:{left:30,top:30,right:30,bottom:30},contentInset:[10,14,10,14]}},
 {id:'pk-pocket-panel',file:'ui/pocket-panel.png',rect:[26,300,972,470],width:640,spec:{slice:{left:44,top:62,right:44,bottom:38},titleAnchor:[.5,.104],contentInset:[38,16,24,16]}},
 {id:'pk-leather-button',file:'ui/leather-button.png',parts:[
  {name:'base',rect:[24,798,975,295],width:512,left:0,top:0},
  {name:'primary',rect:[24,1128,975,142],width:512,left:0,top:160},
  {name:'tool',rect:[76,1308,367,182],width:200,left:0,top:240},
  {name:'lantern',rect:[696,1320,111,158],width:64,left:224,top:240},
 ],spec:{crop:[0,240,200,99],slice:{left:30,top:30,right:30,bottom:30},variants:{base:{crop:[0,0,512,155],slice:{left:26,top:26,right:26,bottom:26}},primary:{crop:[0,160,512,75],slice:{left:42,top:30,right:42,bottom:30}},lantern:{crop:[224,240,64,91]}}}},
];
const manifestPath=path.join(root,'demo/assets/packing/manifest.json'),manifest=JSON.parse(fs.readFileSync(manifestPath));
for(const e of entries){
 let bytes;
 if(e.parts){const layers=[];for(const p of e.parts)layers.push({input:await crop(p.rect,p.width),left:p.left,top:p.top});bytes=await sharp({create:{width:512,height:340,channels:4,background:'#0000'}}).composite(layers).png().toBuffer();}
 else bytes=await crop(e.rect,e.width);
 const target=path.join(root,'demo/assets/packing',e.file),tmp=target+'.material.png';fs.writeFileSync(tmp,bytes);
 execFileSync('pngquant',['64','--quality=35-85','--nofs','--speed=3','--strip','--force','--output',target,tmp]);fs.unlinkSync(tmp);
 bytes=fs.readFileSync(target);const m=await sharp(bytes).metadata(),{data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let x0=info.width,y0=info.height,x1=-1,y1=-1,zero=0,partial=0;
 for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){const a=data[(y*info.width+x)*4+3];if(!a)zero++;else{if(a<255)partial++;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}}
 const r=manifest.resources.find(r=>r.id===e.id);Object.assign(r,{source,sourceSha256:sha(fs.readFileSync(path.join(root,source))),provenance:'assets/art/journal-source/play/packing/ui-materials.source.json',width:m.width,height:m.height,bytes:bytes.length,sha256:sha(bytes),estimatedDecodedRGBABytes:m.width*m.height*4,alpha:{channel:true,transparentPixels:zero,partialPixels:partial},visibleBounds:{x:x0,y:y0,width:x1-x0+1,height:y1-y0+1},transparentPadding:{left:x0,top:y0,right:m.width-1-x1,bottom:m.height-1-y1},spec:e.spec,exportRecipe:{script:'assets/art/journal-source/play/packing/build-materials.mjs',rect:e.rect,width:e.width,parts:e.parts,encoding:'64-color pngquant, no error-diffusion; material boundaries retained'}});
 console.log(e.id,m.width,m.height,bytes.length);
}
const pngs=manifest.resources.filter(r=>r.category==='B'&&r.format==='png');manifest.budget.newImageBytes=pngs.reduce((n,r)=>n+r.bytes,0);manifest.budget.newEstimatedDecodedRGBABytes=pngs.reduce((n,r)=>n+r.estimatedDecodedRGBABytes,0);
fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
const assets=pngs.map(r=>({id:r.id,file:r.id+'.png',source:r.path,sourceWidth:r.width,sourceHeight:r.height,copySource:true,provenance:r.provenance,...(entries.some(e=>e.id===r.id)?{nativePackage:'journey-assets'}:{})}));
const specs={resources:pngs.map(r=>({id:r.id,width:r.width,height:r.height,spec:r.spec})).concat([{id:'journal-play-sky',width:720,height:1280},{id:'journal-crumpled-paper',width:683,height:1024}])};
fs.writeFileSync(path.join(root,'demo/packing-art.js'),'// Runtime resource projection; authored materials and live geometry remain separate.\nexport const PACKING_ART_ASSETS=Object.freeze('+JSON.stringify(assets,null,2)+');\nexport const PACKING_DRAWING_SPECS=Object.freeze('+JSON.stringify(specs,null,2)+');\n');
