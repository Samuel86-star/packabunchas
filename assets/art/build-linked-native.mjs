// Packaging only: compact runtime textures for the linked campaign (1/4; navigation 1/3).
// Requires the locally installed sips and pngquant 3.x. No game/runtime dependency.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,renameSync,unlinkSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {assertLinkedResourceBudget} from './resource-budget.mjs';

const root=path.dirname(fileURLToPath(import.meta.url));
const repository=path.resolve(root,'../..'),out=path.join(root,'linked-native');
// The short cabin shell joins the package only when its art exists in the repo.
const files=[
  'linked-materials/boarding-console.png','linked-materials/hull-wide.png','linked-materials/navigation-controls.png',
  ...(existsSync(path.join(repository,'demo/assets/linked-materials/hull-wide-short.png'))?['linked-materials/hull-wide-short.png']:[]),
  ...[...'ABCDEFG'].map(id=>`crew-family/${id}.png`),
  ...[0,1,2,3].map(turn=>`crew-l-sample/turn-${turn}.png`),
];
const assets=[];
for(const file of files){
  const source=path.join(repository,'demo/assets',file),target=path.join(out,file);
  const input=readFileSync(source),sourceWidth=input.readUInt32BE(16),sourceHeight=input.readUInt32BE(20);
  const divisor=file.endsWith('navigation-controls.png')?3:4;
  const width=Math.round(sourceWidth/divisor),height=Math.round(sourceHeight/divisor),scaled=target+'.scaled.png',encoded=target+'.tmp';
  mkdirSync(path.dirname(target),{recursive:true});
  execFileSync('sips',['-z',String(height),String(width),source,'--out',scaled],{stdio:'pipe'});
  execFileSync('pngquant',['--quality=70-90','--speed=1','--strip','--force','--output',encoded,scaled],{stdio:'pipe'});
  unlinkSync(scaled);
  const png=readFileSync(encoded),actualWidth=png.readUInt32BE(16),actualHeight=png.readUInt32BE(20);
  if(actualWidth!==width||actualHeight!==height)throw Error('Unexpected dimensions: '+file);
  assets.push({file,source:'../../../demo/assets/'+file,sourceWidth,sourceHeight,width,height,
    cropScaleX:width/sourceWidth,cropScaleY:height/sourceHeight,bytes:png.length,
    decodedRGBABytes:width*height*4,sourceSha256:createHash('sha256').update(input).digest('hex'),sha256:createHash('sha256').update(png).digest('hex')});
}
const manifest={version:1,encoding:'quarter-resolution (navigation atlas one-third) via sips; pngquant 3.x quality 70–90, speed 1, metadata stripped; browser sources retained',assets,
  totalBytes:assets.reduce((n,a)=>n+a.bytes,0),estimatedDecodedRGBABytes:assets.reduce((n,a)=>n+a.decodedRGBABytes,0)};
assertLinkedResourceBudget(manifest);
for(const {file}of assets)renameSync(path.join(out,file+'.tmp'),path.join(out,file));
writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest,null,2));
