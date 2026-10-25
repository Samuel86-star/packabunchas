// Packaging only: size journey art for its maximum in-game backing pixels.
// Requires the locally installed sips and pngquant 3.x. Sources stay in demo.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,renameSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {JOURNEY_ART_ASSETS} from '../../demo/journey-art.js';
import {assertJourneyResourceBudget,pngHasAlpha} from './resource-budget.mjs';

const root=path.dirname(fileURLToPath(import.meta.url)),repository=path.resolve(root,'../..'),out=path.join(root,'journey-native');
const assets=[];
for(const spec of JOURNEY_ART_ASSETS){
  const source=path.join(repository,'demo/assets/journey',spec.file),target=path.join(out,spec.file),input=readFileSync(source);
  if(input.length<33||input.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||input.toString('ascii',12,16)!=='IHDR')throw Error('Invalid journey source PNG: '+spec.file);
  const sourceWidth=input.readUInt32BE(16),sourceHeight=input.readUInt32BE(20),planet=spec.id.startsWith('planet-'),maxEdge=planet?256:736;
  if(planet&&Math.abs(sourceWidth-sourceHeight)>Math.max(sourceWidth,sourceHeight)*.1)throw Error('Journey planet must be approximately square: '+spec.file);
  if(planet&&!pngHasAlpha(input))throw Error('Journey planet must have transparency: '+spec.file);
  if(!planet&&(sourceHeight<=sourceWidth||sourceHeight/sourceWidth<1.35||sourceHeight/sourceWidth>1.7))throw Error('Journey paper artwork must be portrait: '+spec.file);
  const scaled=target+'.scaled.png',encoded=target+'.tmp';mkdirSync(path.dirname(target),{recursive:true});
  execFileSync('sips',['-Z',String(maxEdge),source,'--out',scaled],{stdio:'pipe'});
  // Dense postcards plus the mint/echo planets cannot meet pngquant's palette
  // error metric above Q50. Each Q50 result was visually compared with its
  // scaled true-colour source; the remaining planets keep the Q60 floor.
  const quality=planet&&!['planet-mint','planet-echo'].includes(spec.id)?'60-100':'50-100';
  execFileSync('pngquant',['--quality='+quality,'--speed=1','--strip','--force','--output',encoded,scaled],{stdio:'pipe'});unlinkSync(scaled);
  const png=readFileSync(encoded),width=png.readUInt32BE(16),height=png.readUInt32BE(20);
  if(Math.max(width,height)!==maxEdge)throw Error('Unexpected journey dimensions: '+spec.file);
  if(planet&&!pngHasAlpha(png))throw Error('Encoded journey planet lost transparency: '+spec.file);
  assets.push({id:spec.id,file:spec.file,source:'../../../demo/assets/journey/'+spec.file,sourceWidth,sourceHeight,width,height,bytes:png.length,
    decodedRGBABytes:width*height*4,sourceSha256:createHash('sha256').update(input).digest('hex'),sha256:createHash('sha256').update(png).digest('hex')});
}
const manifest={version:2,encoding:'sips maximum edge 736 postcards / 256 planets; pngquant 3.x quality 50–100 postcards + mint/echo planets / 60–100 other planets (visually reviewed), speed 1, metadata stripped; original browser sources retained only for provenance',assets,
  totalBytes:assets.reduce((n,asset)=>n+asset.bytes,0),estimatedDecodedRGBABytes:assets.reduce((n,asset)=>n+asset.decodedRGBABytes,0)};
assertJourneyResourceBudget(manifest);
for(const {file}of assets)renameSync(path.join(out,file+'.tmp'),path.join(out,file));
writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest,null,2));
