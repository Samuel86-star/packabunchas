import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SETTINGS_ART_ASSETS,settingsPanelArt,settingsResourceIds} from '../settings-art.js';
import {JOURNAL_ART_ASSETS,loadJournalArt} from '../journal-art.js';
import {pageResourceIds,resourceState} from '../resource-loading.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {inspectProductionFonts,inspectProductionJournalArt,pngHasAlpha,fontCodepoints} from '../../assets/art/resource-budget.mjs';

const read=file=>readFileSync(new URL('../../'+file,import.meta.url));
const ids=mode=>settingsResourceIds(mode).filter(id=>!id.endsWith('-font'));

test('bundled menu fonts contain the actual settings copy without system fallback',()=>{
  for(const [file,copy] of [
    ['star-journal.ttf','音乐音效减少动态效果开启关闭玩法说明重玩本关'],
    ['storybook-display.ttf','航行设置菜单继续游戏返回'],
  ]){
    const cmap=fontCodepoints(read('assets/fonts/'+file));
    for(const char of copy)assert(cmap.has(char.codePointAt(0)),file+' missing '+char);
    const license=file==='storybook-display.ttf'?'storybook-OFL.txt':'OFL.txt';
    assert.match(read('assets/fonts/'+license).toString(),/SIL OPEN FONT LICENSE/);
  }
});

test('approved settings components keep alpha, full aspect ratios and native crop coordinates',()=>{
  const manifest=JSON.parse(read('assets/art/journal-native/manifest.json'));
  assert.equal(SETTINGS_ART_ASSETS.length,11);
  for(const spec of SETTINGS_ART_ASSETS){
    assert.equal(JOURNAL_ART_ASSETS.filter(asset=>asset.id===spec.id).length,1);
    const exported=manifest.assets.find(asset=>asset.id===spec.id);
    assert(exported,spec.id);
    assert.equal(exported.nativePackage,'journey-assets');
    assert.equal(exported.width*spec.sourceHeight,exported.height*spec.sourceWidth,spec.id+' aspect');
    assert.equal(exported.crop,undefined,'preserve transparent frame edges and shadows');
    assert(pngHasAlpha(read('assets/art/journal-native/'+spec.file)),spec.id+' alpha');
    assert.equal(new URL(exported.source,new URL('../../assets/art/journal-native/manifest.json',import.meta.url)).href,new URL('../../'+spec.source,import.meta.url).href,spec.id+' declared source');
  }
  const dimensions=name=>{const item=manifest.assets.find(asset=>asset.id==='journal-settings-'+name);return [item.width,item.height];};
  assert.deepEqual(dimensions('frame'),[780,1040]);
  assert.deepEqual(dimensions('primary'),[712,150]);
  assert.deepEqual(dimensions('secondary'),[377,116]);
  const directory=new URL('../../assets/art/journal-native',import.meta.url).pathname;
  inspectProductionJournalArt(directory);
  inspectProductionFonts(new URL('../../assets/fonts',import.meta.url).pathname);
  // WeChat duplicate-byte and package-budget assertions retired with the host;
  // preserved at archive-before-godot-only-cleanup.
});

test('browsing requests only its close key while play requests all three decorative action icons',()=>{
  const browse=settingsResourceIds('browse'),play=settingsResourceIds('play');
  assert(browse.includes('journal-settings-close'));assert(!play.includes('journal-settings-close'));
  for(const name of ['rules','restart','resume']){
    assert(play.includes('journal-settings-'+name));assert(!browse.includes('journal-settings-'+name));
  }
  for(const demand of [browse,play]){
    assert(demand.includes('journal-font'));assert(demand.includes('storybook-font'));
    assert(!demand.some(id=>/home|route|sky|friends|postcard|journal-settings-panel|journal-settings-ui/.test(id)));
  }
  for(const mode of ['home','chapter','friends','album','postcard','dock-route','play','launch']){
    const demand=pageResourceIds({mode,modal:'menu',chapterId:1},catalog);
    for(const id of settingsResourceIds(['play','launch'].includes(mode)?'play':'browse'))assert(demand.includes(id),mode+': '+id);
    assert(!demand.includes('journal-settings-ui'));
  }
  const station=pageResourceIds({mode:'chapter',chapterId:1,modal:'menu',settingsPanel:{layout:{dismissOutside:false}}},catalog);
  for(const id of play)assert(station.includes(id),'the packing station loads its game-menu controls: '+id);
  assert(!station.includes('journal-settings-close'));
});

test('settings adapter passes the real three icons and material images without duplicating image ownership',()=>{
  const images=Object.fromEntries(SETTINGS_ART_ASSETS.map(spec=>[spec.id,{id:spec.id}]));
  const art=settingsPanelArt(images);
  assert.equal(art.frame,images['journal-settings-frame']);
  assert.equal(art.compassThumb,images['journal-settings-compass-thumb']);
  assert.deepEqual(Object.keys(art.actionIcons),['rules','restart','resume']);
  for(const name of ['rules','restart','resume'])assert.equal(art.actionIcons[name],images['journal-settings-'+name]);
});

test('failed menu art retries only its failed image; closing releases all menu residency and stale callbacks',()=>{
  const images=[],released=[],states=[],delivered=[];
  const loader=loadJournalArt({initialIds:[],createImage:()=>{const image={};images.push(image);return image;},resolve:file=>file,
    onState:state=>states.push(state),onAsset:(id,image)=>{if(image)delivered.push(id);},releaseImage:image=>released.push(image)});
  loader.enter(ids('play'));
  const failure=images.find(image=>image.src==='settings-resume.png');
  for(const image of images)if(image!==failure)image.onload();
  failure.onerror();assert.deepEqual(resourceState(states.at(-1),ids('play')).failed,['journal-settings-resume']);
  const count=images.length;loader.retry();assert.equal(images.length,count+1);
  images.at(-1).onload();assert.equal(resourceState(states.at(-1),ids('play')).phase,'ready');
  loader.enter(ids('browse'));
  assert.equal(images.length,count+2,'shared frame, plaque and switches remain resident');
  const stale=images.at(-1).onload,before=delivered.length;
  loader.enter([]);stale();assert.equal(delivered.length,before);
  assert.equal(released.length,images.length,'all image handles, including failed request, are released');
  assert(ids('browse').every(id=>states.at(-1)[id]==='unloaded'));
  loader.destroy();
});
