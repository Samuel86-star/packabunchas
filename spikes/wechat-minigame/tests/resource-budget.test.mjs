import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,cpSync,readFileSync,writeFileSync,mkdirSync,unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {assertResourceBudget,assertLinkedResourceBudget,assertJourneyResourceBudget,pngHasAlpha,RESOURCE_BUDGET,LINKED_RESOURCE_BUDGET,JOURNEY_RESOURCE_BUDGET,inspectProductionArt,inspectProductionLinkedArt,checkNativeArtFiles,checkLinkedNativeArtFiles,NATIVE_ART_FILES,LINKED_NATIVE_ART_FILES} from '../../../assets/art/resource-budget.mjs';
const production=fileURLToPath(new URL('../../../assets/art/p1/',import.meta.url));
const linkedProduction=fileURLToPath(new URL('../../../assets/art/linked-native/',import.meta.url));
function fixture(t){const dir=mkdtempSync(path.join(tmpdir(),'packabunchas-budget-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));cpSync(production,dir,{recursive:true});return dir;}

test('actual runtime PNGs match manifest hashes, pixels and budgets',()=>{
  const stats=inspectProductionArt(production);assert(stats.imageBytes>0);assert(stats.decodedRGBABytes>stats.imageBytes);
});
test('each project budget fails independently, accepts exact limits and rejects invalid totals',()=>{
  assert.doesNotThrow(()=>assertResourceBudget(RESOURCE_BUDGET));
  for(const key of Object.keys(RESOURCE_BUDGET)){
    assert.throws(()=>assertResourceBudget({...RESOURCE_BUDGET,[key]:RESOURCE_BUDGET[key]+1}),new RegExp('budget exceeded: '+key));
    assert.throws(()=>assertResourceBudget({...RESOURCE_BUDGET,[key]:NaN}),/Invalid resource accounting/);
  }
});
test('linked textures stay in their package and the combined decode budget',()=>{
  const base=inspectProductionArt(production),linked=inspectProductionLinkedArt(linkedProduction,{baseDecodedRGBABytes:base.decodedRGBABytes});
  assert(linked.imageBytes>0);assert.doesNotThrow(()=>assertLinkedResourceBudget({packageBytes:LINKED_RESOURCE_BUDGET.packageBytes,imageBytes:linked.imageBytes,decodedRGBABytes:linked.decodedRGBABytes},{baseDecodedRGBABytes:base.decodedRGBABytes}));
  assert.throws(()=>assertLinkedResourceBudget({packageBytes:LINKED_RESOURCE_BUDGET.packageBytes+1,imageBytes:linked.imageBytes,decodedRGBABytes:linked.decodedRGBABytes},{baseDecodedRGBABytes:base.decodedRGBABytes}),/packageBytes/);
});
test('missing and stale images fail rather than silently shipping partial art',t=>{
  const dir=fixture(t),file=path.join(dir,'loading-plate.png'),data=readFileSync(file);
  writeFileSync(file,Buffer.concat([data,Buffer.from('changed')]));assert.throws(()=>inspectProductionArt(dir),/stale or corrupt: loading-plate/);
  unlinkSync(file);assert.throws(()=>inspectProductionArt(dir),/ENOENT/);
});
test('manifest totals and dimensions cannot underreport real images',t=>{
  const dir=fixture(t),file=path.join(dir,'manifest.json'),manifest=JSON.parse(readFileSync(file));
  manifest.totalBytes--;writeFileSync(file,JSON.stringify(manifest));assert.throws(()=>inspectProductionArt(dir),/totals/);
  manifest.totalBytes++;manifest.assets[0].width--;writeFileSync(file,JSON.stringify(manifest));assert.throws(()=>inspectProductionArt(dir),/stale or corrupt/);
});
test('production PNGs outside the runtime list fail review',t=>{
  const dir=fixture(t);writeFileSync(path.join(dir,'retired.png'),readFileSync(path.join(dir,'loading-plate.png')));
  assert.throws(()=>inspectProductionArt(dir),/Unexpected production PNG: retired/);
});
test('native assets allow a clean first build but reject missing or stale packaged files',t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'packabunchas-native-budget-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  assert.doesNotThrow(()=>checkNativeArtFiles(dir,{allowMissing:true}));assert.throws(()=>checkNativeArtFiles(dir),/Missing packaged/);
  for(const file of NATIVE_ART_FILES){mkdirSync(path.dirname(path.join(dir,file)),{recursive:true});writeFileSync(path.join(dir,file),'fixture');}
  assert.doesNotThrow(()=>checkNativeArtFiles(dir));
  writeFileSync(path.join(dir,'old-concept.png'),'fixture');assert.throws(()=>checkNativeArtFiles(dir,{allowMissing:true}),/Unexpected packaged/);
});
test('linked native assets have an explicit package allowlist',t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'packabunchas-linked-budget-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  assert.doesNotThrow(()=>checkLinkedNativeArtFiles(dir,{allowMissing:true}));assert.throws(()=>checkLinkedNativeArtFiles(dir),/Missing packaged linked resource/);
  for(const file of LINKED_NATIVE_ART_FILES){mkdirSync(path.dirname(path.join(dir,file)),{recursive:true});writeFileSync(path.join(dir,file),'fixture');}
  assert.doesNotThrow(()=>checkLinkedNativeArtFiles(dir));
  writeFileSync(path.join(dir,'retired.png'),'fixture');assert.throws(()=>checkLinkedNativeArtFiles(dir,{allowMissing:true}),/Unexpected packaged linked resource/);
});

test('journey art has an independent package budget and contributes to the shared decode ceiling',()=>{
  const baseDecodedRGBABytes=RESOURCE_BUDGET.decodedRGBABytes-5*1024**2;
  assert.doesNotThrow(()=>assertJourneyResourceBudget({packageBytes:JOURNEY_RESOURCE_BUDGET.packageBytes,decodedRGBABytes:5*1024**2},{baseDecodedRGBABytes}));
  assert.throws(()=>assertJourneyResourceBudget({packageBytes:JOURNEY_RESOURCE_BUDGET.packageBytes+1,decodedRGBABytes:1},{baseDecodedRGBABytes}),/Journey resource budget exceeded: packageBytes/);
  assert.throws(()=>assertJourneyResourceBudget({packageBytes:1,decodedRGBABytes:5*1024**2+1},{baseDecodedRGBABytes}),/Resource budget exceeded: decodedRGBABytes/);
  assert.throws(()=>assertJourneyResourceBudget({packageBytes:NaN,decodedRGBABytes:1},{baseDecodedRGBABytes}),/Invalid journey resource accounting/);
});



test('bootstrap plate is opaque and leather button retains transparency',()=>{
 assert.equal(pngHasAlpha(readFileSync(path.join(production,'loading-plate.png'))),false);
 assert.equal(pngHasAlpha(readFileSync(path.join(production,'loading-button.png'))),true);
});





test('music hash and size are checked before packaging',async t=>{
  const {inspectProductionMusic}=await import('../../../assets/art/resource-budget.mjs');
  const source=fileURLToPath(new URL('../../../assets/audio/',import.meta.url));
  const stats=inspectProductionMusic(source);assert(stats.audioBytes>0&&stats.audioBytes<=RESOURCE_BUDGET.audioBytes);
  const dir=mkdtempSync(path.join(tmpdir(),'packabunchas-music-budget-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
  cpSync(source,dir,{recursive:true});const file=path.join(dir,'star-voyage.mp3');
  writeFileSync(file,Buffer.concat([readFileSync(file),Buffer.from('stale')]));assert.throws(()=>inspectProductionMusic(dir),/stale or corrupt/);
});
