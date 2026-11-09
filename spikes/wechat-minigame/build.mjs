import {readFileSync,mkdirSync,writeFileSync,renameSync,existsSync,unlinkSync,copyFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {ART_ASSETS} from '../../demo/art-assets.js';
import {JOURNAL_ART_ASSETS} from '../../demo/journal-art.js';
import {inspectProductionJournalArt,assertJournalResourceBudget,checkJournalNativeArtFiles} from '../../assets/art/resource-budget.mjs';
import {inspectProductionFonts,NATIVE_FONT_FILES} from '../../assets/art/resource-budget.mjs';
import {inspectProductionArt,inspectProductionLinkedArt,inspectProductionMusic,assertResourceBudget,assertLinkedResourceBudget,assertJourneyResourceBudget,checkNativeArtFiles,checkLinkedNativeArtFiles,LINKED_NATIVE_ART_FILES} from '../../assets/art/resource-budget.mjs';
const root=path.dirname(fileURLToPath(import.meta.url)),demo=path.resolve(root,'../../demo'),dist=path.join(root,'dist');
const modules=['image-resources','core','levels','storage','canvas-path','art-assets','resource-loading','packing-art','packing-plush','packing-draw','packing-view','packing-guidance','packing-campaign','packing-storage','journal-art','journal-atmosphere','journal-home','journal-home-view','journal-ui','journal-navigation','journal-collections','music','sound','audio','render','controller',
  'production-campaign','linked-campaign-data','relay-campaign-data','transfer-campaign-data','linked-ui','linked-guide','linked-hint','linked-feel',
  'linked-dock','linked-materials','linked-creature','linked-clutch','linked-hint-ui',
  'crew-l-sample','crew-family-materials','crew-family-data','crew-surface'];
const artDirectory=path.resolve(root,'../../assets/art/p1'),artStats=inspectProductionArt(artDirectory);
const linkedArtDirectory=path.resolve(root,'../../assets/art/linked-native'),linkedArtStats=inspectProductionLinkedArt(linkedArtDirectory,{baseDecodedRGBABytes:artStats.decodedRGBABytes});
const journeyArtStats={imageBytes:0,decodedRGBABytes:0};
const journalArtDirectory=path.resolve(root,'../../assets/art/journal-native'),journalArtStats=inspectProductionJournalArt(journalArtDirectory,{baseDecodedRGBABytes:artStats.decodedRGBABytes+linkedArtStats.decodedRGBABytes+journeyArtStats.decodedRGBABytes});
const journalFiles=JOURNAL_ART_ASSETS.filter(asset=>asset.nativePackage!=='journey-assets').map(asset=>asset.file),journeyMaterialFiles=JOURNAL_ART_ASSETS.filter(asset=>asset.nativePackage==='journey-assets').map(asset=>asset.file);
journeyArtStats.imageBytes=journalArtStats.journeyImageBytes;journeyArtStats.decodedRGBABytes=journalArtStats.journeyDecodedRGBABytes;
// Explicitly retired generated files from the previous journal export only.
const retiredJournalFiles=['play-single.png','cabin-tall.png','cabin-complete.png','friends-felt.jpg','home-sky.jpg','route-sky.jpg','postcard-1.png','postcard-2.png','postcard-3.png','postcard-4.png','postcard-5.png','postcard-6.png','buddy-04.png','buddy-08.png','buddy-12.png','buddy-16.png','buddy-19.png','buddy-25.png','play-dual.png','route-planet.png','album-button.png','settings-paper.png','home-sky.png','play-sky.png','friends-felt.png','route-sky.png','album-paper.png'];
const mainImageBytes=artStats.imageBytes;
const audioDirectory=path.resolve(root,'../../assets/audio'),audioStats=inspectProductionMusic(audioDirectory);
const license=readFileSync(path.resolve(root,'../../LICENSE'));
const fontDirectory=path.resolve(root,'../../assets/fonts'),fontStats=inspectProductionFonts(fontDirectory);
// Fail before changing generated output; never silently delete unknown files.
checkNativeArtFiles(path.join(root,'assets'),{allowMissing:true,allowMovedHull:true,allowMovedFonts:true});
checkLinkedNativeArtFiles(path.join(root,'linked-assets/assets'),{allowMissing:true});
checkJournalNativeArtFiles(path.join(root,'journal-assets/assets/journal'),[...journalFiles,...journeyMaterialFiles,...retiredJournalFiles],{allowMissing:true});
// These shared modules use only named relative imports and declaration exports.
// Fail on unsupported syntax rather than silently shipping a partial conversion.
const outputs=modules.map(name=>{
  let source=readFileSync(path.join(demo,name+'.js'),'utf8');
  const names=[...source.matchAll(/^export (?:const|let|function|class)\s+(\w+)/gm)].map(m=>m[1]);
  // W and H are deliberately exported in a single declaration in the renderer.
  if(name==='render'&&!names.includes('H'))names.push('H');
  source=source.replace(/^import\s+\{([^}]+)\}\s+from\s+['"](.+)['"];?$/gm,(_,bindings,file)=>{
    const destructured=bindings.split(',').map(binding=>binding.trim().replace(/\s+as\s+/,':')).join(',');
    return `const {${destructured}}=require('${file}');`;
  })
    // Browser defaults resolve beside demo modules; native resources live in a
    // WeChat subpackage. Keep template substitutions while removing import.meta.
    .replace(/new URL\((`\.\/assets\/[^`]+`),import\.meta\.url\)\.href/g,(_,literal)=>literal.replace('./assets/','linked-assets/assets/'))
    .replace(/new URL\((['"])(\.\/assets\/[^'"]+)\1,import\.meta\.url\)\.href/g,(_match,quote,file)=>quote+file.replace('./assets/','linked-assets/assets/')+quote)
    .replace(/file=>new URL\(file,import\.meta\.url\)\.href/g,'file=>file')
    .replace(/^export /gm,'').replaceAll('structuredClone(','cloneData(').replaceAll('a.history.at(-1)','a.history[a.history.length-1]');
  if(/^\s*(?:import|export)\b/m.test(source))throw Error('Unsupported module syntax in '+name);
  const compat=source.includes('cloneData(')?'const cloneData=value=>JSON.parse(JSON.stringify(value));\n':'';
  return [name,`// Generated from demo/${name}.js by build.mjs. Do not edit.\n${compat}${source}\nmodule.exports={${names.join(',')}};\n`];
});
const scriptBytes=outputs.reduce((n,[,source])=>n+Buffer.byteLength(source),0)+['game.js','runtime.js'].reduce((n,file)=>n+readFileSync(path.join(root,file)).length,0);
const runtimeBytes=mainImageBytes+audioStats.audioBytes+scriptBytes+license.length;
assertResourceBudget({imageBytes:mainImageBytes,decodedRGBABytes:artStats.decodedRGBABytes+linkedArtStats.decodedRGBABytes+journeyArtStats.decodedRGBABytes,audioBytes:audioStats.audioBytes,runtimeBytes});
writeFileSync(path.join(root,'LICENSE.txt'),license);
mkdirSync(dist,{recursive:true});
for(const [name,source]of outputs){const target=path.join(dist,name+'.js');writeFileSync(target+'.tmp',source);renameSync(target+'.tmp',target);}
// Remove only known obsolete generated artifacts, never user saves.
for(const name of ['level.js','trial.js','trial-storage.js','journal-page-turn.js','linked-sound.js'])if(existsSync(path.join(dist,name)))unlinkSync(path.join(dist,name));
mkdirSync(path.join(root,'assets'),{recursive:true});
copyFileSync(path.resolve(root,'../../assets/art/p1/icon.png'),path.join(root,'assets/xingji-pinke-icon.png'));
mkdirSync(path.join(root,'assets/art/p1'),{recursive:true});
for(const asset of ART_ASSETS.filter(asset=>asset.id!=='hull'))copyFileSync(path.resolve(root,'../../assets/art/p1',asset.file),path.join(root,'assets/art/p1',asset.file));
if(existsSync(path.join(root,'assets/art/p1/hull.png')))unlinkSync(path.join(root,'assets/art/p1/hull.png'));
mkdirSync(path.join(root,'assets/audio'),{recursive:true});
for(const file of audioStats.files)copyFileSync(path.join(audioDirectory,file),path.join(root,'assets/audio',file));
// Fonts load only after the already required journey resource subpackage.
mkdirSync(path.join(root,'journey-assets/assets/fonts'),{recursive:true});
for(const file of NATIVE_FONT_FILES){copyFileSync(path.join(fontDirectory,file),path.join(root,'journey-assets/assets/fonts',file));const old=path.join(root,'assets/fonts',file);if(existsSync(old))unlinkSync(old);}
mkdirSync(path.join(root,'linked-assets/assets'),{recursive:true});
for(const file of LINKED_NATIVE_ART_FILES){const target=path.join(root,'linked-assets/assets',file),source=path.join(linkedArtDirectory,file);mkdirSync(path.dirname(target),{recursive:true});copyFileSync(source,target);}
const linkedEntry='// Resource-only linked campaign subpackage.\n';
writeFileSync(path.join(root,'linked-assets/game.js'),linkedEntry);
assertLinkedResourceBudget({imageBytes:linkedArtStats.imageBytes,packageBytes:linkedArtStats.imageBytes+Buffer.byteLength(linkedEntry),decodedRGBABytes:linkedArtStats.decodedRGBABytes},{baseDecodedRGBABytes:artStats.decodedRGBABytes});
mkdirSync(path.join(root,'journey-assets/assets/journey'),{recursive:true});
const journeyEntry='// Resource-only journey artwork subpackage.\n';
writeFileSync(path.join(root,'journey-assets/game.js'),journeyEntry);
assertJourneyResourceBudget({packageBytes:journeyArtStats.imageBytes+fontStats.bytes+Buffer.byteLength(journeyEntry),decodedRGBABytes:journeyArtStats.decodedRGBABytes},{baseDecodedRGBABytes:artStats.decodedRGBABytes+linkedArtStats.decodedRGBABytes});
mkdirSync(path.join(root,'journal-assets/assets/journal'),{recursive:true});
for(const file of retiredJournalFiles){const old=path.join(root,'journal-assets/assets/journal',file);if(existsSync(old))unlinkSync(old);}
mkdirSync(path.join(root,'journey-assets/assets/journal'),{recursive:true});
checkJournalNativeArtFiles(path.join(root,'journey-assets/assets/journal'),journeyMaterialFiles,{allowMissing:true});
for(const file of journeyMaterialFiles){copyFileSync(path.join(journalArtDirectory,file),path.join(root,'journey-assets/assets/journal',file));const old=path.join(root,'journal-assets/assets/journal',file);if(existsSync(old))unlinkSync(old);}
for(const file of journalFiles)copyFileSync(path.join(journalArtDirectory,file),path.join(root,'journal-assets/assets/journal',file));
const journalEntry='// Resource-only handmade journal UI subpackage.\n';
writeFileSync(path.join(root,'journal-assets/game.js'),journalEntry);
assertJournalResourceBudget({packageBytes:journalArtStats.imageBytes+Buffer.byteLength(journalEntry),decodedRGBABytes:journalArtStats.decodedRGBABytes},{baseDecodedRGBABytes:artStats.decodedRGBABytes+linkedArtStats.decodedRGBABytes+journeyArtStats.decodedRGBABytes});
checkJournalNativeArtFiles(path.join(root,'journal-assets/assets/journal'),journalFiles);
checkJournalNativeArtFiles(path.join(root,'journey-assets/assets/journal'),journeyMaterialFiles);
console.log(`Journal budget OK: images ${journalArtStats.imageBytes} B, journal RGBA ${(journalArtStats.decodedRGBABytes/1024**2).toFixed(2)} MiB, all UI RGBA ${((artStats.decodedRGBABytes+linkedArtStats.decodedRGBABytes+journeyArtStats.decodedRGBABytes+journalArtStats.decodedRGBABytes)/1024**2).toFixed(2)} MiB.`);
checkNativeArtFiles(path.join(root,'assets'));
checkLinkedNativeArtFiles(path.join(root,'linked-assets/assets'));
console.log(`Resource budget OK: main PNG ${mainImageBytes} B, linked PNG ${linkedArtStats.imageBytes} B, journey PNG ${journeyArtStats.imageBytes} B, combined RGBA ${((artStats.decodedRGBABytes+linkedArtStats.decodedRGBABytes+journeyArtStats.decodedRGBABytes)/1024**2).toFixed(2)} MiB, audio ${audioStats.audioBytes} B, journey font + OFL ${fontStats.bytes} B, license ${license.length} B, main runtime ${runtimeBytes} B.`);
console.log(`Built ${outputs.length} shared modules, 60 campaign levels, 6 chapters and full UI.`);
