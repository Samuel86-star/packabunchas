// Reproducible production export of approved blank handmade components.
// sharp + pngquant 3.x; source originals and prompts stay in assets/art/journal-source.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,renameSync,unlinkSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let sharp;try{sharp=require(process.env.SHARP_PATH||'sharp');}catch{sharp=require(path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp'));}
import {JOURNAL_ART_ASSETS} from '../../demo/journal-art.js';
import {assertJournalResourceBudget} from './resource-budget.mjs';
const repository=fileURLToPath(new URL('../../',import.meta.url)),out=path.join(repository,'assets/art/journal-native');
const hash=data=>createHash('sha256').update(data).digest('hex');
mkdirSync(out,{recursive:true});
const previous=existsSync(path.join(out,'manifest.json'))?JSON.parse(readFileSync(path.join(out,'manifest.json'),'utf8')).assets:[];
const assets=[];
for(const spec of JOURNAL_ART_ASSETS){
  const source=path.join(repository,spec.source),input=readFileSync(source),target=path.join(out,spec.file),scaled=target+'.scaled.png',encoded=target+'.tmp';
  let image=sharp(source);
  if(spec.copySource){
    const {width,height}=await image.metadata();
    writeFileSync(encoded,input);
    assets.push({id:spec.id,file:spec.file,source:path.relative(out,source),sourceWidth:spec.sourceWidth,sourceHeight:spec.sourceHeight,width,height,bytes:input.length,decodedRGBABytes:width*height*4,sourceSha256:hash(input),sha256:hash(input),copySource:true,nativePackage:spec.nativePackage,promptReferences:[path.relative(out,path.join(repository,spec.provenance))]});
    continue;
  }
  if(spec.keepRegions){
    const layers=[];
    for(const [left,top,width,height] of spec.keepRegions)layers.push({input:await sharp(source).extract({left,top,width,height}).png().toBuffer(),left,top});
    image=sharp(await sharp({create:{width:spec.sourceWidth,height:spec.sourceHeight,channels:4,background:'#0000'}}).composite(layers).png().toBuffer());
  }
  if(spec.samples){
    const layers=[];
    for(let i=0;i<spec.samples.length;i++){const [left,top,width,height]=spec.samples[i];layers.push({input:await sharp(source).extract({left,top,width,height}).resize(65,65).png().toBuffer(),left:i*65,top:0});}
    image=sharp({create:{width:390,height:65,channels:4,background:'#0000'}}).composite(layers);
  }
  if(spec.crop){const [left,top,width,height]=spec.crop;image=image.extract({left,top,width,height});}
  image=image.resize({width:spec.maxEdge,height:spec.maxEdge,fit:'inside',withoutEnlargement:true});
  if(spec.file.endsWith('.jpg'))await image.flatten({background:'#e9dfc8'}).jpeg({quality:spec.jpegQuality??84,chromaSubsampling:spec.jpegOptimized?'4:2:0':'4:4:4',mozjpeg:!!spec.jpegOptimized}).toFile(encoded);
  else{
    await image.png().toFile(scaled);
    execFileSync('pngquant',[...(spec.pngColors?[String(spec.pngColors)]:[]),'--quality=45-85','--nofs','--speed=3','--strip','--force','--output',encoded,scaled],{stdio:'pipe'});
    unlinkSync(scaled);
  }
  const png=readFileSync(encoded),{width,height}=await sharp(png).metadata();
  const section=path.relative(path.join(repository,'assets/art/journal-source'),source).split(path.sep)[0];
  const promptCandidates=[spec.source.replace(/\.png$/,'.source.json'),`assets/art/journal-source/${section}/prompts.json`,`assets/art/journal-source/${section}/handmade/prompts.json`];
  assets.push({id:spec.id,file:spec.file,source:path.relative(out,source),samples:spec.samples,crop:spec.crop,keepRegions:spec.keepRegions,sourceWidth:spec.sourceWidth,sourceHeight:spec.sourceHeight,pngColors:spec.pngColors,jpegOptimized:spec.jpegOptimized,jpegQuality:spec.file.endsWith('.jpg')?(spec.jpegQuality??84):undefined,width,height,bytes:png.length,decodedRGBABytes:width*height*4,sourceSha256:hash(input),sha256:hash(png),promptReferences:promptCandidates.filter(file=>existsSync(path.join(repository,file))).map(file=>path.relative(out,path.join(repository,file)))});
}
const manifest={version:1,encoding:'sharp max edge per runtime specification; PNG components: pngquant 3.x quality 45–85, no error-diffusion dithering, speed 3; opaque artwork: JPEG quality per asset (default 84, portraits 84), 4:4:4 unless jpegOptimized (per-asset quality with 4:2:0); PNG palette per asset, default 256 colors; metadata stripped; original blank component regions retained',assets,totalBytes:assets.reduce((n,a)=>n+a.bytes,0),estimatedDecodedRGBABytes:assets.reduce((n,a)=>n+a.decodedRGBABytes,0)};
const journey=assets.filter(a=>a.nativePackage==='journey-assets');
assertJournalResourceBudget({packageBytes:manifest.totalBytes-journey.reduce((n,a)=>n+a.bytes,0),decodedRGBABytes:manifest.estimatedDecodedRGBABytes-journey.reduce((n,a)=>n+a.decodedRGBABytes,0)},{baseDecodedRGBABytes:journey.reduce((n,a)=>n+a.decodedRGBABytes,0)});
for(const old of previous)if(!assets.some(item=>item.file===old.file)&&existsSync(path.join(out,old.file)))unlinkSync(path.join(out,old.file));
for(const {file} of assets)renameSync(path.join(out,file+'.tmp'),path.join(out,file));
writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(`Journal production export: ${assets.length} images, ${manifest.totalBytes} bytes, ${(manifest.estimatedDecodedRGBABytes/1024**2).toFixed(2)} MiB decoded RGBA.`);
