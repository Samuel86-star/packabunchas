// Build-time accounting only; these are project budgets, not WeChat platform limits.
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {MUSIC_FILES} from '../../demo/music.js';
import {ART_ASSETS} from '../../demo/art-assets.js';
import {JOURNAL_ART_ASSETS} from '../../demo/journal-art.js';

// Main-package bootstrap art and linked materials are accounted separately from
// the journal package. Limits are guardrails, not measured device memory usage.
// Two 27.43-second mono loops at the requested 64 kbps, with bounded encoder overhead.
export const RESOURCE_BUDGET=Object.freeze({audioBytes:448*1024,imageBytes:3.5*1024**2,decodedRGBABytes:42*1024**2,runtimeBytes:Math.floor(3.85*1024**2)});
export const LINKED_RESOURCE_BUDGET=Object.freeze({packageBytes:512*1024});
export const JOURNEY_RESOURCE_BUDGET=Object.freeze({packageBytes:1.5*1024**2});
// The short cabin shell is optional: it only enters the budget once the art
// exists in the repository, so a build without it stays unchanged.
const SHORT_SHELL='linked-materials/hull-wide-short.png';
const SHORT_SHELL_PRESENT=existsSync(new URL(`../../demo/assets/${SHORT_SHELL}`,import.meta.url));
export const LINKED_ART_FILES=Object.freeze([
  'linked-materials/boarding-console.png','linked-materials/hull-wide.png','linked-materials/navigation-controls.png',
  ...(SHORT_SHELL_PRESENT?[SHORT_SHELL]:[]),
  ...[...'ABCDEFG'].map(id=>`crew-family/${id}.png`),
  ...[0,1,2,3].map(turn=>`crew-l-sample/turn-${turn}.png`),
]);
export const LINKED_NATIVE_ART_FILES=Object.freeze([...LINKED_ART_FILES]);
const specs=[...ART_ASSETS,{id:'icon',file:'icon.png'}];
export const NATIVE_FONT_FILES=Object.freeze(['star-journal.ttf','OFL.txt','packing-journal.ttf','storybook-display.ttf','storybook-OFL.txt']);
export const NATIVE_ART_FILES=[...specs.filter(a=>a.id!=='hull').map(a=>a.id==='icon'?'xingji-pinke-icon.png':'art/p1/'+a.file),...MUSIC_FILES.map(file=>'audio/'+file)];

export function inspectProductionFonts(directory){
  const manifest=JSON.parse(readFileSync(path.join(directory,'manifest.json'),'utf8'));
  if(manifest.assets?.length!==NATIVE_FONT_FILES.length)throw Error('Font manifest mismatch');
  let bytes=0;
  for(const file of NATIVE_FONT_FILES){
    const data=readFileSync(path.join(directory,file)),item=manifest.assets.find(a=>a.file===file);
    if(!item||data.length!==item.bytes||createHash('sha256').update(data).digest('hex')!==item.sha256)throw Error(`Font manifest stale or corrupt: ${file}`);
    bytes+=data.length;
  }
  for(const family of manifest.additionalFamilies??[]){
    const data=readFileSync(path.join(directory,family.file)),codepoints=fontCodepoints(data);
    for(const cp of family.codepoints)if(!codepoints.has(cp))throw Error(`Font missing declared glyph: ${family.file} U+${cp.toString(16)}`);
    if(family.glyphsFile){
      const copy=readFileSync(path.resolve(directory,'../..',family.glyphsFile),'utf8').replace(/\n/g,'');
      for(const char of copy)if(!codepoints.has(char.codePointAt(0)))throw Error(`Font missing display glyph: ${family.file} ${char}`);
    }
    for(const file of family.runtimeModules??[]){
      const source=readFileSync(path.resolve(directory,'../..',file),'utf8');
      for(const char of source)if(/[\u4e00-\u9fff]/u.test(char)&&!codepoints.has(char.codePointAt(0)))throw Error(`Font missing runtime glyph: ${family.file} ${file} ${char}`);
    }
  }
  return {bytes};
}

// Inspect the actual bundled OpenType cmap, not only its declared text list.
// Our shipped BMP subsets use format 4; format 12 supports future Unicode groups.
export function fontCodepoints(data){
  let cmap=null;
  for(let i=0;i<data.readUInt16BE(4);i++){const row=12+i*16;if(data.toString('ascii',row,row+4)==='cmap')cmap=data.readUInt32BE(row+8);}
  if(cmap===null)throw Error('Font cmap missing');
  const result=new Set();
  for(let i=0;i<data.readUInt16BE(cmap+2);i++){
    const row=cmap+4+i*8,platform=data.readUInt16BE(row),encoding=data.readUInt16BE(row+2);
    if(platform!==0&&!(platform===3&&[1,10].includes(encoding)))continue;
    const table=cmap+data.readUInt32BE(row+4),format=data.readUInt16BE(table);
    if(format===4){
      const count=data.readUInt16BE(table+6)/2,end=table+14,start=end+count*2+2,delta=start+count*2,range=delta+count*2;
      for(let segment=0;segment<count;segment++)for(let cp=data.readUInt16BE(start+segment*2);cp<=data.readUInt16BE(end+segment*2)&&cp<0xffff;cp++){
        const offset=data.readUInt16BE(range+segment*2),shift=data.readInt16BE(delta+segment*2);
        let glyph=offset?data.readUInt16BE(range+segment*2+offset+(cp-data.readUInt16BE(start+segment*2))*2):(cp+shift)&0xffff;
        if(offset&&glyph)glyph=(glyph+shift)&0xffff;
        if(glyph)result.add(cp);
      }
    }else if(format===12){
      for(let group=0;group<data.readUInt32BE(table+12);group++){const at=table+16+group*12,first=data.readUInt32BE(at),last=data.readUInt32BE(at+4),glyph=data.readUInt32BE(at+8);for(let cp=first;cp<=last;cp++)if(glyph+cp-first)result.add(cp);}
    }
  }
  if(!result.size)throw Error('Font Unicode cmap is empty');
  return result;
}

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

export function checkNativeArtFiles(directory,{allowMissing=false,allowMovedHull=false,allowMovedFonts=false}={}){
  const allowed=[...NATIVE_ART_FILES,...(allowMovedHull?['art/p1/hull.png']:[]),...(allowMovedFonts?NATIVE_FONT_FILES.map(file=>'fonts/'+file):[])];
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
  if(manifest.tracks?.length!==MUSIC_FILES.length)throw Error('Music manifest track count mismatch');
  let audioBytes=0;
  for(const file of MUSIC_FILES){
    const item=manifest.tracks.find(t=>t.file===file),data=readFileSync(path.join(directory,file));
    if(!item||data.length!==item.bytes||createHash('sha256').update(data).digest('hex')!==item.sha256)throw Error('Music manifest stale or corrupt');
    audioBytes+=data.length;
  }
  if(filesIn(directory).some(file=>/\.(mp3|wav|ogg)$/i.test(file)&&!MUSIC_FILES.includes(file)))throw Error('Unexpected audio resource');
  if(audioBytes>RESOURCE_BUDGET.audioBytes)throw Error('Music resource budget exceeded');
  return {audioBytes,files:MUSIC_FILES};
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

export function checkLinkedNativeArtFiles(directory,{allowMissing=false}={}){
  const actual=filesIn(directory),extra=actual.filter(file=>!LINKED_NATIVE_ART_FILES.includes(file));
  if(extra.length)throw Error(`Unexpected packaged linked resource: ${extra.join(', ')}`);
  if(!allowMissing){const missing=LINKED_NATIVE_ART_FILES.filter(file=>!actual.includes(file));if(missing.length)throw Error(`Missing packaged linked resource: ${missing.join(', ')}`);}
}

// Handmade journal UI is a resource-only subpackage. Existing material budgets
// stay unchanged. Six 1280×640 portraits, 720×1280 felt and the original
// 941×1672 buddy paper atlas, 864×1536 album paper and full portrait postcard
// preserve detail at collection display sizes. Album JPEGs stay within 4 MiB;
// the higher-resolution decoded images require a larger explicit memory cap.
// These project caps account for all loaded images, including fallback UI;
// they are not a claim about measured device GPU memory or performance.
export const JOURNAL_RESOURCE_BUDGET=Object.freeze({packageBytes:4*1024**2,decodedRGBABytes:58*1024**2,combinedDecodedRGBABytes:100*1024**2});
export function assertJournalResourceBudget(stats,{baseDecodedRGBABytes=0}={}){
  const packageBytes=stats.packageBytes??stats.totalBytes??stats.imageBytes,decodedRGBABytes=stats.estimatedDecodedRGBABytes??stats.decodedRGBABytes;
  for(const [key,value] of Object.entries({packageBytes,decodedRGBABytes,baseDecodedRGBABytes}))if(!Number.isSafeInteger(value)||value<0)throw Error(`Invalid journal resource accounting: ${key}`);
  if(packageBytes>JOURNAL_RESOURCE_BUDGET.packageBytes)throw Error(`Journal package budget exceeded: ${packageBytes}`);
  if(decodedRGBABytes>JOURNAL_RESOURCE_BUDGET.decodedRGBABytes)throw Error(`Journal decoded budget exceeded: ${decodedRGBABytes}`);
  if(decodedRGBABytes+baseDecodedRGBABytes>JOURNAL_RESOURCE_BUDGET.combinedDecodedRGBABytes)throw Error(`Combined decoded budget exceeded: ${decodedRGBABytes+baseDecodedRGBABytes}`);
}
function journalImageDimensions(data){
  if(data.subarray(0,8).toString('hex')==='89504e470d0a1a0a')return {width:data.readUInt32BE(16),height:data.readUInt32BE(20)};
  if(data[0]!==255||data[1]!==216)throw Error('Invalid journal image signature');
  for(let offset=2;offset+8<data.length;){
    if(data[offset]!==255)throw Error('Invalid journal JPEG marker');
    const marker=data[offset+1],size=data.readUInt16BE(offset+2);
    if([192,193,194].includes(marker))return {width:data.readUInt16BE(offset+7),height:data.readUInt16BE(offset+5)};
    if(size<2||offset+size+2>data.length)throw Error('Invalid journal JPEG segment');
    offset+=size+2;
  }
  throw Error('Journal JPEG dimensions missing');
}
export function inspectProductionJournalArt(directory,{baseDecodedRGBABytes=0}={}){
  const manifest=JSON.parse(readFileSync(path.join(directory,'manifest.json'),'utf8'));
  const files=filesIn(directory).filter(file=>file!=='manifest.json');
  if(manifest.assets.length!==JOURNAL_ART_ASSETS.length||JOURNAL_ART_ASSETS.some(spec=>!manifest.assets.some(item=>item.id===spec.id&&item.file===spec.file))||files.length!==manifest.assets.length||files.some(file=>!manifest.assets.some(a=>a.file===file)))throw Error('Journal production files mismatch');
  let imageBytes=0,decodedRGBABytes=0,journeyImageBytes=0,journeyDecodedRGBABytes=0;
  for(const item of manifest.assets){
    const data=readFileSync(path.join(directory,item.file)),source=readFileSync(path.resolve(directory,item.source)),dimensions=journalImageDimensions(data);
    if(source.readUInt32BE(16)!==item.sourceWidth||source.readUInt32BE(20)!==item.sourceHeight||dimensions.width!==item.width||dimensions.height!==item.height||data.length!==item.bytes||createHash('sha256').update(data).digest('hex')!==item.sha256||createHash('sha256').update(source).digest('hex')!==item.sourceSha256||item.width*item.height*4!==item.decodedRGBABytes)throw Error(`Journal asset manifest stale: ${item.file}`);
    if(!item.promptReferences?.length||item.promptReferences.some(file=>!existsSync(path.resolve(directory,file))))throw Error(`Journal prompt provenance missing: ${item.file}`);
    const spec=JOURNAL_ART_ASSETS.find(a=>a.id===item.id);if(item.nativePackage!==spec.nativePackage)throw Error(`Journal asset package mapping stale: ${item.file}`);
    if(item.nativePackage==='journey-assets'){journeyImageBytes+=data.length;journeyDecodedRGBABytes+=item.decodedRGBABytes;}else{imageBytes+=data.length;decodedRGBABytes+=item.decodedRGBABytes;}
  }
  if(imageBytes+journeyImageBytes!==manifest.totalBytes||decodedRGBABytes+journeyDecodedRGBABytes!==manifest.estimatedDecodedRGBABytes)throw Error('Journal manifest totals mismatch');
  assertJournalResourceBudget({imageBytes,decodedRGBABytes},{baseDecodedRGBABytes:baseDecodedRGBABytes+journeyDecodedRGBABytes});return {imageBytes,decodedRGBABytes,journeyImageBytes,journeyDecodedRGBABytes};
}
export function checkJournalNativeArtFiles(directory,files,{allowMissing=false}={}){
  const actual=filesIn(directory),extra=actual.filter(file=>!files.includes(file));
  if(extra.length)throw Error(`Unexpected packaged journal resource: ${extra.join(', ')}`);
  if(!allowMissing&&files.some(file=>!actual.includes(file)))throw Error('Missing packaged journal resource');
}
