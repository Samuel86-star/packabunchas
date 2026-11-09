// Read-only validation of production delivery plus a machine-readable report.
import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';
import {runtimeCaptureDirectory} from './runtime-capture-output.mjs';
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
import {newAttempt,validLayout,validCabinState} from '../core.js';
import {inspectProductionJournalArt,JOURNAL_RESOURCE_BUDGET} from '../../assets/art/resource-budget.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url)),require=createRequire(import.meta.url);let sharp;try{sharp=require(process.env.SHARP_PATH||'sharp');}catch{sharp=require(path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp'));}
const read=async f=>JSON.parse(await fs.readFile(path.join(root,f),'utf8')),hash=b=>createHash('sha256').update(b).digest('hex'),file=async f=>fs.readFile(path.join(root,f));
const manifest=await read('demo/assets/packing/manifest.json'),problems=[],checks=[];
assert.equal(new Set(manifest.resources.map(r=>r.id)).size,manifest.resources.length,'Duplicate resource id');
for(const category of ['A','B','C','D'])assert.equal(manifest.counts[category],manifest.resources.filter(r=>r.category===category).length);
const safe=p=>typeof p==='string'&&!path.isAbsolute(p)&&!p.split('/').includes('..')&&!/^(docs|\.codex|tmp)\//.test(p);
for(const r of manifest.resources){
 try{
  assert(safe(r.source),`Invalid source ${r.source}`);await file(r.source);await file(r.provenance);
  if(r.category==='C'){assert.equal(r.path,null);assert.equal(r.sha256,hash(await file(r.source)));assert(r.rule&&r.drawingContract);await file(r.drawingContract);checks.push({id:r.id,type:'code',passed:true});continue;}
  assert(safe(r.path),`Invalid runtime resource ${r.path}`);const b=await file(r.path);assert.equal(b.length,r.bytes);assert.equal(hash(b),r.sha256);assert.equal(hash(await file(r.source)),r.sourceSha256);
  if(r.format==='ttf'){assert(r.license);await file(r.license);assert(r.spec.codepoints.length>0);}
  if(r.format!=='ttf'){const m=await sharp(b).metadata();assert.equal(m.width,r.width);assert.equal(m.height,r.height);assert.equal(m.hasAlpha,r.alpha.channel);const {data,info}=await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject:true});let x0=info.width,y0=info.height,x1=-1,y1=-1,zero=0,partial=0;for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){const a=data[(y*info.width+x)*4+3];if(!a)zero++;else{if(a<255)partial++;x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}}assert.deepEqual(r.visibleBounds,{x:x0,y:y0,width:x1-x0+1,height:y1-y0+1});assert.deepEqual(r.transparentPadding,{left:x0,top:y0,right:info.width-1-x1,bottom:info.height-1-y1});assert.equal(zero,r.alpha.transparentPixels);assert.equal(partial,r.alpha.partialPixels);assert.equal(r.estimatedDecodedRGBABytes,info.width*info.height*4);if(r.spec?.aperture){const a=r.spec.aperture;assert(a.x>=0&&a.y>=0&&a.x+a.width<=1&&a.y+a.height<=1);}if(r.spec?.slice){const s=r.spec.slice;assert(s.left+s.right<r.width&&s.top+s.bottom<r.height);}}
  checks.push({id:r.id,type:r.format,passed:true});
 }catch(e){problems.push({id:r.id,error:e.message});}
}
const native=await read('assets/art/journal-native/manifest.json'),baseline=inspectProductionJournalArt(path.join(root,'assets/art/journal-native'));
const replaced=native.assets.filter(a=>['play-single.png','cabin-tall.png','cabin-complete.png'].includes(a.file)),entryBytes=(await file('spikes/wechat-minigame/journal-assets/game.js')).length;
const added=manifest.resources.filter(r=>r.category==='B'&&r.width),newImageBytes=added.reduce((n,r)=>n+r.bytes,0),newRGBA=added.reduce((n,r)=>n+r.estimatedDecodedRGBABytes,0);
assert.equal(newImageBytes,manifest.budget.newImageBytes);assert.equal(newRGBA,manifest.budget.newEstimatedDecodedRGBABytes);
const integrated=added.every(resource=>native.assets.some(a=>a.id===resource.id&&a.sha256===resource.sha256));
const budget={formalBuildChecked:false,formalBudgetApproved:false,artDeliveryBlockedByBudget:false,policy:"Actual current journal accounting; formal build command verifies complete package budget separately. Five-gameplay package/font consolidation remains deferred.",newImageBytes,newRGBA,currentJournalImageBytes:baseline.imageBytes,entryBytes,cap:JOURNAL_RESOURCE_BUDGET,runtimeImageMappingInstalled:integrated};
if(integrated){
 budget.currentPackageBytes=baseline.imageBytes+entryBytes;budget.currentRGBA=baseline.decodedRGBABytes;budget.headroomBytes=JOURNAL_RESOURCE_BUDGET.packageBytes-budget.currentPackageBytes;
 budget.fits=budget.currentPackageBytes<=JOURNAL_RESOURCE_BUDGET.packageBytes&&budget.currentRGBA<=JOURNAL_RESOURCE_BUDGET.decodedRGBABytes;
 assert.equal(replaced.length,0,'Integrated runtime must not retain retired journal exports');assert(budget.fits);
}else{
 budget.appendFits=baseline.imageBytes+entryBytes+newImageBytes<=JOURNAL_RESOURCE_BUDGET.packageBytes&&baseline.decodedRGBABytes+newRGBA<=JOURNAL_RESOURCE_BUDGET.decodedRGBABytes;
 budget.conditionalReplacement={remove:replaced.map(r=>r.file),bytes:baseline.imageBytes+entryBytes-replaced.reduce((n,a)=>n+a.bytes,0)+newImageBytes,RGBA:baseline.decodedRGBABytes-replaced.reduce((n,a)=>n+a.decodedRGBABytes,0)+newRGBA,condition:'All existing consumers must migrate before old exports are retired.'};
 budget.conditionalReplacement.fits=budget.conditionalReplacement.bytes<=JOURNAL_RESOURCE_BUDGET.packageBytes&&budget.conditionalReplacement.RGBA<=JOURNAL_RESOURCE_BUDGET.decodedRGBABytes;
}
const catalog=[];for(const l of PRODUCTION_CAMPAIGN.levels){const a=newAttempt(l);assert(validLayout(l,a.placements));assert(validCabinState(l,a));const cabins=l.cabins??(l.cabin?[l.cabin]:[]);catalog.push({id:`P${String(l.id).padStart(2,'0')}`,width:l.width,height:l.height,legalCells:l.board.length,mask:Array.from({length:l.height},(_,y)=>Array.from({length:l.width},(_,x)=>l.board.some(c=>c[0]===x&&c[1]===y)?'#':'.').join('')),cabins,gears:!!l.gears,clutch:!!l.clutch,initialHeldCabin:a.heldCabin??null,partners:l.pieces.length,movable:l.pieces.filter(p=>!p.locked).length,initialWaiting:l.pieces.filter(p=>!p.locked&&!a.placements[p.id]).length,legacyChallenge:!!l.challenge,initialValid:true});}
assert.equal(catalog.length,60);assert.equal(catalog.find(r=>r.id==='P36').clutch,false);assert.equal(catalog.find(r=>r.id==='P37').clutch,true);
const draw=await fs.readFile(path.join(root,manifest.renderer),'utf8');assert(!/from\s*['"][^'"]*(?:docs|\/tmp|\.codex)/.test(draw));
const report={kind:'packing-production-file-and-rule-check',passed:problems.length===0,checks,problems,counts:manifest.counts,budget,catalog,catalogSummary:{levels:catalog.length,dimensions:[...new Set(catalog.map(r=>`${r.width}x${r.height}`))],maxPartners:Math.max(...catalog.map(r=>r.partners)),maxWaiting:Math.max(...catalog.map(r=>r.initialWaiting))},runtimeImageMappingInstalled:integrated,runtimeIntegrated:false,deviceTested:false,userApproved:false};
const output=await runtimeCaptureDirectory('packing-production-resources');
await fs.writeFile(new URL('resource-validation.json',output),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({passed:report.passed,resources:checks.length,problems,budget,catalog:report.catalogSummary},null,2));assert.equal(problems.length,0,'Invalid production resources');
