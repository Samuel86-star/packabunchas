import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {harness,click,root,requireFromTest} from './runtime-harness.mjs';
import {PRODUCTION_CAMPAIGN as catalog} from '../../../demo/production-campaign.js';
import {inspectProductionFonts,fontCodepoints} from '../../../assets/art/resource-budget.mjs';

test('bundled font covers every companion name, description and encounter record, with its license',()=>{
  const dir=path.resolve(root,'../../assets/fonts'),manifest=JSON.parse(readFileSync(path.join(dir,'manifest.json')));
  inspectProductionFonts(dir);
  const copy='旅途明信片下一块旅途相册已收藏碎片再得一块首伙伴手记回看归队完成第关后相遇 · / 0123456789'+catalog.friends.map(f=>f.name+f.description).join('')+catalog.chapters.map(ch=>ch.name+ch.caption.join('')).join('');
  for(const char of copy)assert(manifest.codepoints.includes(char.codePointAt(0)),`unbundled glyph ${char}`);
  for(const file of ['star-journal.ttf','packing-journal.ttf','OFL.txt','storybook-display.ttf','storybook-OFL.txt'])assert.deepEqual(readFileSync(path.join(root,'journey-assets/assets/fonts',file)),readFileSync(path.join(dir,file)));
  const pack=JSON.parse(readFileSync(path.join(root,'project.config.json'))).packOptions;
  assert(pack.include.some(item=>item.value==='journey-assets/assets/fonts/OFL.txt'));
  assert(pack.include.some(item=>item.value==='journey-assets/assets/fonts/storybook-OFL.txt'));
});

test('handmade UI and collection modules have bundled Chinese glyphs',()=>{
  const manifest=JSON.parse(readFileSync(path.resolve(root,'../../assets/fonts/manifest.json')));
  for(const file of ['journal-ui.js','journal-collections.js','render.js','linked-ui.js','controller.js','resource-loading.js']){
    const source=readFileSync(path.resolve(root,'../../demo',file),'utf8');
    const covered=file==='controller.js'?[...manifest.codepoints,...manifest.additionalFamilies.flatMap(f=>f.codepoints)]:manifest.codepoints;
    for(const char of source)if(/[\u4e00-\u9fff]/u.test(char))assert(covered.includes(char.codePointAt(0)),`${file}: unbundled glyph ${char}`);
  }
});

test('native font failure blocks entry and retries without changing progress',()=>{
  const h=harness(),runtime=requireFromTest(path.join(root,'runtime.js'));let calls=0;
  h.wx.loadFont=file=>{if(file.endsWith('/storybook-display.ttf'))return 'Storybook Display';if(file.endsWith('/packing-journal.ttf'))return 'Packing Journal';assert.equal(file,'journey-assets/assets/fonts/star-journal.ttf');return ++calls===1?null:'LoadedJournal';};
  const game=runtime.createWechatGame({wx:h.wx,canvas:h.canvas,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,now:h.now,setTimer:h.setTimer,clearTimer:h.clearTimer});
  h.flushFrame();assert.equal(game.getState().art['journal-font'],'failed');
  for(const image of h.images)image.onload?.();h.flushFrame();
  assert.equal(game.getState().resources.phase,'failed');
  click(h,game,'retry-art');h.flushFrame();
  assert.equal(game.getState().art['journal-font'],'ready');assert.equal(calls,2);
  assert.equal(game.getState().mode,'home');game.destroy();
});

test('native font waits for journey package readiness, and a late package cannot load fonts after destruction',()=>{
  const h=harness(),requests=[];let fontCalls=0;
  h.wx.loadSubpackage=request=>requests.push(request);
  h.wx.loadFont=()=>{fontCalls++;return 'Journal';};
  const game=requireFromTest(path.join(root,'runtime.js')).createWechatGame({wx:h.wx,canvas:h.canvas,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,now:h.now,setTimer:h.setTimer,clearTimer:h.clearTimer});
  assert.equal(fontCalls,0);assert.equal(game.getState().art['journal-font'],'loading');
  const journey=requests.find(request=>request.name==='journey-assets');journey.success();
  assert.equal(fontCalls,3);assert.equal(game.getState().art['journal-font'],'ready');assert.equal(game.getState().art['storybook-font'],'ready');
  game.destroy();journey.success();assert.equal(fontCalls,3);
});

test('display face has actual heading and control glyphs, with independent OFL provenance',()=>{
 const dir=path.resolve(root,'../../assets/fonts'),manifest=JSON.parse(readFileSync(path.join(dir,'manifest.json')));
 const family=manifest.additionalFamilies.find(f=>f.family==='Storybook Display');assert(family);
 assert.equal(family.license,'OFL-1.1');assert.match(family.source,/google\/fonts\/[a-f0-9]{40}\/ofl\/notoserifsc\/NotoSerifSC/);
 assert.equal(family.sourceFamily,'Noto Serif SC');assert.equal(family.sourceWeight,600);
 assert.match(readFileSync(path.join(dir,'storybook-OFL.txt'),'utf8'),/Copyright 2012 Google Inc/);
 const font=readFileSync(path.join(dir,family.file)),tables=new Map();
 for(let i=0;i<font.readUInt16BE(4);i++){const offset=12+i*16;tables.set(font.toString('ascii',offset,offset+4),font.readUInt32BE(offset+8));}
 assert(!tables.has('fvar'),'native display font is a baked static face');
 assert.equal(font.readUInt16BE(tables.get('OS/2')+4),600,'font contains the selected real weight');
 const cmap=fontCodepoints(font);
 const copy=readFileSync(path.join(dir,'storybook-glyphs.txt'),'utf8').replace(/\n/g,'');
 for(const char of copy)assert(cmap.has(char.codePointAt(0)),`display face missing ${char}`);
 for(const char of '星际拼客开始救援船舱拼装候船口袋撤销旋转提示查看船舱返回拼装航线伙伴相册')assert(cmap.has(char.codePointAt(0)),char);
 assert.equal(cmap.size,family.codepoints.length);
});

test('display font failure gates home and retries only that face without changing progress',()=>{
 const h=harness(),runtime=requireFromTest(path.join(root,'runtime.js')),calls=[],painted=[];
 const fillText=h.context.fillText;
 h.context.fillText=(copy,...args)=>{painted.push({copy,font:h.context.font});fillText(copy,...args);};
 h.wx.loadFont=file=>{calls.push(file);return file.endsWith('/storybook-display.ttf')?(calls.filter(f=>f===file).length===1?null:'Native Storybook'):'Body Journal';};
 const game=runtime.createWechatGame({wx:h.wx,canvas:h.canvas,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,now:h.now,setTimer:h.setTimer,clearTimer:h.clearTimer});
 try{
  h.enableAutomaticImages();h.flushFrame();assert.equal(game.getState().art['storybook-font'],'failed');assert.equal(game.getState().resources.phase,'failed');
  assert.deepEqual(game.getState().buttons.map(b=>b.id),['retry-art']);const before=game.getState().progress;
  click(h,game,'retry-art');h.flushFrame();assert.equal(game.getState().resources.phase,'ready');assert.equal(game.getState().mode,'home');
  assert.equal(calls.length,4);assert.equal(calls.at(-1),'journey-assets/assets/fonts/storybook-display.ttf');assert.deepEqual(game.getState().progress,before);
  assert.equal(game.getState().art['storybook-font'],'ready');
  assert(painted.some(row=>row.copy==='星际拼客'&&row.font.includes('"Native Storybook"')),'home uses the actual native registration name');
  click(h,game,'home-continue');h.completeImages();h.flushFrame();
  assert(painted.some(row=>row.copy==='查看船舱'&&row.font.includes('"Native Storybook"')),'packing uses the same native registration name');
  assert(painted.some(row=>row.copy==='把伙伴安顿进船舱'&&row.font.includes('"Body Journal"')&&!row.font.includes('Native Storybook')),'small instructions retain the body face');
 }finally{game.destroy();}
});

test('packing font failure gates the puzzle and retries the actual Packing Journal file',()=>{
 const h=harness(),runtime=requireFromTest(path.join(root,'runtime.js'));let packingCalls=0;
 h.wx.loadFont=file=>file.endsWith('/packing-journal.ttf')?(++packingCalls===1?null:'Packing Journal'):'Star Journal';
 const game=runtime.createWechatGame({wx:h.wx,canvas:h.canvas,requestFrame:h.requestFrame,cancelFrame:h.cancelFrame,now:h.now,setTimer:h.setTimer,clearTimer:h.clearTimer});
 try{
  h.enableAutomaticImages();h.flushFrame();assert.equal(game.getState().art['journal-font'],'ready');assert.equal(game.getState().art['packing-font'],'failed');
  click(h,game,'home-continue');h.completeImages();h.flushFrame();
  assert.equal(game.getState().resources.phase,'failed');assert(game.getState().resources.failed.includes('packing-font'));
  const before=game.getState().progress;click(h,game,'retry-art');h.flushFrame();
  assert.equal(packingCalls,2);assert.equal(game.getState().art['packing-font'],'ready');assert.deepEqual(game.getState().progress,before);
 }finally{game.destroy();}
});
