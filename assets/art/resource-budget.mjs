// Build-time accounting only; these are project budgets, not WeChat platform limits.
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {ART_ASSETS} from '../../demo/art-assets.js';
import {JOURNEY_ART_ASSETS} from '../../demo/journey-art.js';

// The journey cards and six planets add an estimated 5.7 MiB RGBA peak to the
// measured 31.90 MiB base + linked peak. Keep over 2 MiB headroom at 40 MiB.
export const RESOURCE_BUDGET=Object.freeze({audioBytes:320*1024,imageBytes:3.5*1024**2,decodedRGBABytes:40*1024**2,runtimeBytes:3.75*1024**2});
export const LINKED_RESOURCE_BUDGET=Object.freeze({packageBytes:512*1024});
export const JOURNEY_RESOURCE_BUDGET=Object.freeze({packageBytes:1.5*1024**2});
export const LINKED_ART_FILES=Object.freeze([
  'linked-materials/boarding-console.png','linked-materials/hull-wide.png','linked-materials/navigation-controls.png',
  ...[...'ABCDEFG'].map(id=>`crew-family/${id}.png`),
  ...[0,1,2,3].map(turn=>`crew-l-sample/turn-${turn}.png`),
]);
export const LINKED_NATIVE_ART_FILES=Object.freeze([...LINKED_ART_FILES,'art/p1/hull.png']);
export const JOURNEY_ART_FILES=Object.freeze(JOURNEY_ART_ASSETS.map(asset=>asset.file));
const specs=[...ART_ASSETS,{id:'icon',file:'icon.png'}];
export const NATIVE_ART_FILES=[...specs.filter(a=>a.id!=='hull').map(a=>a.id==='icon'?'xingji-pinke-icon.png':'art/p1/'+a.file),'audio/star-voyage.mp3'];

export function pngHasAlpha(data){
  if(data.length<33||data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||data.toString('ascii',12,16)!=='IHDR')return false;
  if([4,6].includes(data[25]))return true;
  for(let offset=8;offset+12<=data.length;){
    const length=data.readUInt32BE(offset),end=offset+12+length;if(end>data.length)return false;
    const type=data.toString('ascii',offset+4,offset+8);
    if(type==='tRNS')return data[25]===3?[...data.subarray(offset+8,offset+8+length)].some(alpha=>alpha<255):length>0;
    if(type==='IEND')break;offset=end;
  }
  return false;
}

export function assertResourceBudget(stats){
  for(const [key,limit] of Object.entries(RESOURCE_BUDGET)){
    if(['runtimeBytes','audioBytes'].includes(key)&&stats[key]===undefined)continue;
    const actual=stats[key];
    if(!Number.isSafeInteger(actual)||actual<0)throw Error(`Invalid resource accounting: ${key}`);
    if(actual>limit)throw Error(`Resource budget exceeded: ${key} ${actual} > ${limit} bytes`);
  }
}

export function assertLinkedResourceBudget(stats,{baseDecodedRGBABytes=0}={}){
  const imageBytes=stats.totalBytes??stats.imageBytes,packageBytes=stats.packageBytes??imageBytes,decodedRGBABytes=stats.estimatedDecodedRGBABytes??stats.decodedRGBABytes;
  for(const [key,value]of Object.entries({imageBytes,packageBytes,decodedRGBABytes,baseDecodedRGBABytes}))if(!Number.isSafeInteger(value)||value<0)throw Error(`Invalid linked resource accounting: ${key}`);
  if(packageBytes>LINKED_RESOURCE_BUDGET.packageBytes)throw Error(`Linked resource budget exceeded: packageBytes ${packageBytes} > ${LINKED_RESOURCE_BUDGET.packageBytes} bytes`);
  if(decodedRGBABytes+baseDecodedRGBABytes>RESOURCE_BUDGET.decodedRGBABytes)throw Error(`Resource budget exceeded: decodedRGBABytes ${decodedRGBABytes+baseDecodedRGBABytes} > ${RESOURCE_BUDGET.decodedRGBABytes} bytes`);
}

export function assertJourneyResourceBudget(stats,{baseDecodedRGBABytes=0}={}){
  const packageBytes=stats.packageBytes??stats.totalBytes??stats.imageBytes,decodedRGBABytes=stats.estimatedDecodedRGBABytes??stats.decodedRGBABytes;
  for(const [key,value]of Object.entries({packageBytes,decodedRGBABytes,baseDecodedRGBABytes}))if(!Number.isSafeInteger(value)||value<0)throw Error(`Invalid journey resource accounting: ${key}`);
  if(packageBytes>JOURNEY_RESOURCE_BUDGET.packageBytes)throw Error(`Journey resource budget exceeded: packageBytes ${packageBytes} > ${JOURNEY_RESOURCE_BUDGET.packageBytes} bytes`);
  if(decodedRGBABytes+baseDecodedRGBABytes>RESOURCE_BUDGET.decodedRGBABytes)throw Error(`Resource budget exceeded: decodedRGBABytes ${decodedRGBABytes+baseDecodedRGBABytes} > ${RESOURCE_BUDGET.decodedRGBABytes} bytes`);
}

function filesIn(directory){
  if(!existsSync(directory))return [];
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    if(entry.isSymbolicLink())throw Error(`Unexpected resource symlink: ${entry.name}`);
    return entry.isDirectory()?filesIn(path.join(directory,entry.name)).map(f=>entry.name+'/'+f):[entry.name];
  });
}

export function checkNativeArtFiles(directory,{allowMissing=false,allowMovedHull=false}={}){
  const allowed=allowMovedHull?[...NATIVE_ART_FILES,'art/p1/hull.png']:NATIVE_ART_FILES;
  const actual=filesIn(directory),extra=actual.filter(f=>!allowed.includes(f));
  if(extra.length)throw Error(`Unexpected packaged resources (review and remove explicitly): ${extra.join(', ')}`);
  if(!allowMissing){const missing=NATIVE_ART_FILES.filter(f=>!actual.includes(f));if(missing.length)throw Error(`Missing packaged resources: ${missing.join(', ')}`);}
}

export function inspectProductionArt(directory){
  const manifest=JSON.parse(readFileSync(path.join(directory,'manifest.json'),'utf8'));
  if(!Array.isArray(manifest.assets)||manifest.assets.length!==specs.length)throw Error('Art manifest does not match runtime asset list');
  const extra=filesIn(directory).filter(f=>f.endsWith('.png')&&!specs.some(a=>a.file===f));
  if(extra.length)throw Error(`Unexpected production PNG: ${extra.join(', ')}`);
  let imageBytes=0,decodedRGBABytes=0;
  for(const spec of specs){
    const matches=manifest.assets.filter(a=>a.id===spec.id&&a.file===spec.file);
    if(matches.length!==1)throw Error(`Art manifest entry mismatch: ${spec.file}`);
    const item=matches[0],data=readFileSync(path.join(directory,spec.file));
    if(data.length<33||data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||data.toString('ascii',12,16)!=='IHDR')throw Error(`Invalid PNG header: ${spec.file}`);
    const width=data.readUInt32BE(16),height=data.readUInt32BE(20),decoded=width*height*4;
    if(!width||!height||width!==item.width||height!==item.height||data.length!==item.bytes||decoded!==item.decodedRGBABytes||createHash('sha256').update(data).digest('hex')!==item.sha256)throw Error(`Art manifest stale or corrupt: ${spec.file}`);
    imageBytes+=data.length;decodedRGBABytes+=decoded;
  }
  if(imageBytes!==manifest.totalBytes||decodedRGBABytes!==manifest.estimatedDecodedRGBABytes)throw Error('Art manifest totals do not match actual PNG files');
  const stats={imageBytes,decodedRGBABytes};assertResourceBudget(stats);return stats;
}

export function inspectProductionMusic(directory){
  const manifest=JSON.parse(readFileSync(path.join(directory,'manifest.json'),'utf8'));
  const data=readFileSync(path.join(directory,'star-voyage.mp3'));
  if(manifest.file!=='star-voyage.mp3'||data.length!==manifest.bytes||createHash('sha256').update(data).digest('hex')!==manifest.sha256)throw Error('Music manifest stale or corrupt');
  if(data.length>RESOURCE_BUDGET.audioBytes)throw Error('Music resource budget exceeded');
  return {audioBytes:data.length};
}

export function inspectProductionLinkedArt(directory,{baseDecodedRGBABytes=0}={}){
  const manifest=JSON.parse(readFileSync(path.join(directory,'manifest.json'),'utf8'));
  if(!Array.isArray(manifest.assets)||manifest.assets.length!==LINKED_ART_FILES.length)throw Error('Linked art manifest does not match runtime asset list');
  const actual=filesIn(directory).filter(file=>file!=='manifest.json'),extra=actual.filter(file=>!LINKED_ART_FILES.includes(file));
  if(extra.length)throw Error(`Unexpected linked production resource: ${extra.join(', ')}`);
  const missing=LINKED_ART_FILES.filter(file=>!actual.includes(file));
  if(missing.length)throw Error(`Missing linked production resource: ${missing.join(', ')}`);
  let imageBytes=0,decodedRGBABytes=0;
  for(const file of LINKED_ART_FILES){
    const matches=manifest.assets.filter(asset=>asset.file===file);
    if(matches.length!==1)throw Error(`Linked art manifest entry mismatch: ${file}`);
    const item=matches[0],data=readFileSync(path.join(directory,file));
    if(data.length<33||data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||data.toString('ascii',12,16)!=='IHDR')throw Error(`Invalid linked PNG header: ${file}`);
    const width=data.readUInt32BE(16),height=data.readUInt32BE(20),decoded=width*height*4;
    if(!width||!height||width!==item.width||height!==item.height||data.length!==item.bytes||decoded!==item.decodedRGBABytes||createHash('sha256').update(data).digest('hex')!==item.sha256)throw Error(`Linked art manifest stale or corrupt: ${file}`);
    const source=readFileSync(path.resolve(directory,item.source));
    if(source.readUInt32BE(16)!==item.sourceWidth||source.readUInt32BE(20)!==item.sourceHeight||width/item.sourceWidth!==item.cropScaleX||height/item.sourceHeight!==item.cropScaleY||createHash('sha256').update(source).digest('hex')!==item.sourceSha256)throw Error(`Linked art source manifest stale or corrupt: ${file}`);
    imageBytes+=data.length;decodedRGBABytes+=decoded;
  }
  if(imageBytes!==manifest.totalBytes||decodedRGBABytes!==manifest.estimatedDecodedRGBABytes)throw Error('Linked art manifest totals do not match actual PNG files');
  const stats={imageBytes,decodedRGBABytes};assertLinkedResourceBudget(stats,{baseDecodedRGBABytes});return stats;
}

export function inspectProductionJourneyArt(directory,{baseDecodedRGBABytes=0}={}){
  const manifest=JSON.parse(readFileSync(path.join(directory,'manifest.json'),'utf8'));
  if(!Array.isArray(manifest.assets)||manifest.assets.length!==JOURNEY_ART_ASSETS.length)throw Error('Journey art manifest does not match runtime asset list');
  const actual=filesIn(directory).filter(file=>file!=='manifest.json'),extra=actual.filter(file=>!JOURNEY_ART_FILES.includes(file));
  if(extra.length)throw Error(`Unexpected journey production resource: ${extra.join(', ')}`);
  const missing=JOURNEY_ART_FILES.filter(file=>!actual.includes(file));
  if(missing.length)throw Error(`Missing journey production resource: ${missing.join(', ')}`);
  let imageBytes=0,decodedRGBABytes=0;
  for(const spec of JOURNEY_ART_ASSETS){
    const matches=manifest.assets.filter(asset=>asset.id===spec.id&&asset.file===spec.file);
    if(matches.length!==1)throw Error(`Journey art manifest entry mismatch: ${spec.file}`);
    const item=matches[0],data=readFileSync(path.join(directory,spec.file));
    if(data.length<33||data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||data.toString('ascii',12,16)!=='IHDR')throw Error(`Invalid journey PNG header: ${spec.file}`);
    const width=data.readUInt32BE(16),height=data.readUInt32BE(20),decoded=width*height*4;
    if(!width||!height||width!==item.width||height!==item.height||data.length!==item.bytes||decoded!==item.decodedRGBABytes||createHash('sha256').update(data).digest('hex')!==item.sha256)throw Error(`Journey art manifest stale or corrupt: ${spec.file}`);
    if(typeof item.source!=='string'||!item.source)throw Error(`Journey art source manifest missing: ${spec.file}`);
    const source=readFileSync(path.resolve(directory,item.source));
    if(source.length<33||source.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||source.toString('ascii',12,16)!=='IHDR'||source.readUInt32BE(16)!==item.sourceWidth||source.readUInt32BE(20)!==item.sourceHeight||createHash('sha256').update(source).digest('hex')!==item.sourceSha256)throw Error(`Journey art source manifest stale or corrupt: ${spec.file}`);
    imageBytes+=data.length;decodedRGBABytes+=decoded;
  }
  if(imageBytes!==manifest.totalBytes||decodedRGBABytes!==manifest.estimatedDecodedRGBABytes)throw Error('Journey art manifest totals do not match actual PNG files');
  const stats={imageBytes,decodedRGBABytes};assertJourneyResourceBudget(stats,{baseDecodedRGBABytes});return stats;
}

export function checkLinkedNativeArtFiles(directory,{allowMissing=false}={}){
  const actual=filesIn(directory),extra=actual.filter(file=>!LINKED_NATIVE_ART_FILES.includes(file));
  if(extra.length)throw Error(`Unexpected packaged linked resource: ${extra.join(', ')}`);
  if(!allowMissing){const missing=LINKED_NATIVE_ART_FILES.filter(file=>!actual.includes(file));if(missing.length)throw Error(`Missing packaged linked resource: ${missing.join(', ')}`);}
}

export function checkJourneyNativeArtFiles(directory,{allowMissing=false}={}){
  const actual=filesIn(directory),extra=actual.filter(file=>!JOURNEY_ART_FILES.includes(file));
  if(extra.length)throw Error(`Unexpected packaged journey resource: ${extra.join(', ')}`);
  if(!allowMissing){const missing=JOURNEY_ART_FILES.filter(file=>!actual.includes(file));if(missing.length)throw Error(`Missing packaged journey resource: ${missing.join(', ')}`);}
}
