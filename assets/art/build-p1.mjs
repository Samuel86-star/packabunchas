// Packaging only: retain source art; menu props need just 256px for <= 112px display.
// Requires the locally installed pngquant 3.x. No game/runtime dependency.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,renameSync,unlinkSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {assertResourceBudget} from './resource-budget.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),out=path.join(root,'p1');
mkdirSync(out,{recursive:true});
const assets=[];
for(const id of ['space','logo','ship','hull','icon','route','crew','album','island','cabin','postcard-desk','postcard-mint','postcard-title','postcard-caption']){
  const source=path.join(root,'source/p1',id+'.png'),target=path.join(out,id+'.png');
  // Home logo draws at <=891 backing pixels; ship at <=1081. Preserve a margin.
  const size=({'logo':1000,'ship':1152,'cabin':480,'icon':512,'postcard-desk':768,'postcard-mint':960,'postcard-title':640,'postcard-caption':640})[id]??(['route','crew','album','island'].includes(id)?256:null),menuProp=!!size,encodedSource=menuProp?target+'.scaled.png':source;
  if(menuProp)execFileSync('sips',['-Z',String(size),source,'--out',encodedSource],{stdio:'pipe'});
  // The photograph's fine paper grain and near-opaque alpha fail Q70 palette
  // encoding. Preserve the scaled full-colour PNG instead of lowering quality.
  if(id==='postcard-mint')writeFileSync(target+'.tmp',readFileSync(encodedSource));
  else execFileSync('pngquant',['--quality=70-100','--speed=1','--strip','--force','--output',target+'.tmp',encodedSource]);
  const input=readFileSync(source),png=readFileSync(target+'.tmp'),width=png.readUInt32BE(16),height=png.readUInt32BE(20);
  if(menuProp?Math.max(width,height)!==size:width!==input.readUInt32BE(16)||height!==input.readUInt32BE(20))throw Error('Unexpected dimensions: '+id);
  if(menuProp)unlinkSync(encodedSource);
  assets.push({id,file:id+'.png',source:'../source/p1/'+id+'.png',width,height,bytes:png.length,sourceBytes:input.length,decodedRGBABytes:width*height*4,sha256:createHash('sha256').update(png).digest('hex')});
}
const manifest={version:5,encoding:'pngquant 3.x, quality 70–100 except full-colour postcard-mint; sips maximum edges: logo 1000, ship 1152, props/island 256, cabin 480, runtime icon 512, postcard desk 768, card 960, lettering 640; other dimensions unchanged; original sources retained',assets,totalBytes:assets.reduce((n,a)=>n+a.bytes,0),estimatedDecodedRGBABytes:assets.reduce((n,a)=>n+a.decodedRGBABytes,0)};
assertResourceBudget({imageBytes:manifest.totalBytes,decodedRGBABytes:manifest.estimatedDecodedRGBABytes});
for(const {file}of assets)renameSync(path.join(out,file+'.tmp'),path.join(out,file));
writeFileSync(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest,null,2));
