// Build-time accounting only; these are project budgets, not WeChat platform limits.
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {ART_ASSETS} from '../../demo/art-assets.js';

export const RESOURCE_BUDGET=Object.freeze({audioBytes:320*1024,imageBytes:3.5*1024**2,decodedRGBABytes:32*1024**2,runtimeBytes:3.75*1024**2});
const specs=[...ART_ASSETS,{id:'icon',file:'icon.png'}];
export const NATIVE_ART_FILES=[...specs.map(a=>a.id==='icon'?'xingji-pinke-icon.png':'art/p1/'+a.file),'audio/star-voyage.mp3'];

export function assertResourceBudget(stats){
  for(const [key,limit] of Object.entries(RESOURCE_BUDGET)){
    if(['runtimeBytes','audioBytes'].includes(key)&&stats[key]===undefined)continue;
    const actual=stats[key];
    if(!Number.isSafeInteger(actual)||actual<0)throw Error(`Invalid resource accounting: ${key}`);
    if(actual>limit)throw Error(`Resource budget exceeded: ${key} ${actual} > ${limit} bytes`);
  }
}

function filesIn(directory){
  if(!existsSync(directory))return [];
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    if(entry.isSymbolicLink())throw Error(`Unexpected resource symlink: ${entry.name}`);
    return entry.isDirectory()?filesIn(path.join(directory,entry.name)).map(f=>entry.name+'/'+f):[entry.name];
  });
}

export function checkNativeArtFiles(directory,{allowMissing=false}={}){
  const actual=filesIn(directory),extra=actual.filter(f=>!NATIVE_ART_FILES.includes(f));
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
