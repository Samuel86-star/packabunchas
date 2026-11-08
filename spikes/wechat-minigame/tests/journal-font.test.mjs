import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {harness,click,root,requireFromTest} from './runtime-harness.mjs';
import {PRODUCTION_CAMPAIGN as catalog} from '../../../demo/production-campaign.js';
import {inspectProductionFonts} from '../../../assets/art/resource-budget.mjs';

test('bundled font covers every companion name, description and encounter record, with its license',()=>{
  const dir=path.resolve(root,'../../assets/fonts'),manifest=JSON.parse(readFileSync(path.join(dir,'manifest.json')));
  inspectProductionFonts(dir);
  const copy='旅途明信片下一块旅途相册已收藏碎片再得一块首伙伴手记回看归队完成第关后相遇 · / 0123456789'+catalog.friends.map(f=>f.name+f.description).join('')+catalog.chapters.map(ch=>ch.name+ch.caption.join('')).join('');
  for(const char of copy)assert(manifest.codepoints.includes(char.codePointAt(0)),`unbundled glyph ${char}`);
  for(const file of ['star-journal.ttf','OFL.txt'])assert.deepEqual(readFileSync(path.join(root,'journey-assets/assets/fonts',file)),readFileSync(path.join(dir,file)));
  const pack=JSON.parse(readFileSync(path.join(root,'project.config.json'))).packOptions;
  assert(pack.include.some(item=>item.value==='journey-assets/assets/fonts/OFL.txt'));
});

test('handmade UI and collection modules have bundled Chinese glyphs',()=>{
  const manifest=JSON.parse(readFileSync(path.resolve(root,'../../assets/fonts/manifest.json')));
  for(const file of ['journal-ui.js','journal-collections.js','render.js','linked-ui.js','controller.js','resource-loading.js','seat-ui.js','seat-prototype-data.js','production-campaign.js']){
    const source=readFileSync(path.resolve(root,'../../demo',file),'utf8');
    for(const char of source)if(/[\u4e00-\u9fff]/u.test(char))assert(manifest.codepoints.includes(char.codePointAt(0)),`${file}: unbundled glyph ${char}`);
  }
});

test('native font failure blocks entry and retries without changing progress',()=>{
  const h=harness(),runtime=requireFromTest(path.join(root,'runtime.js'));let calls=0;
  h.wx.loadFont=file=>{assert.equal(file,'journey-assets/assets/fonts/star-journal.ttf');return ++calls===1?null:'LoadedJournal';};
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
  assert.equal(fontCalls,1);assert.equal(game.getState().art['journal-font'],'ready');
  game.destroy();journey.success();assert.equal(fontCalls,1);
});
