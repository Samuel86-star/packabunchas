import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JOURNAL_ART_ASSETS,loadJournalArt,journalPostcardCrop} from '../journal-art.js';
import {HOME_ART_RECTS} from '../journal-home-view.js';
import {inspectProductionJournalArt,assertJournalResourceBudget,JOURNAL_RESOURCE_BUDGET,journalImageDimensions} from '../../assets/art/resource-budget.mjs';

test('journal production sources are dedicated blank components and provenance matches',()=>{
  assert.equal(new Set(JOURNAL_ART_ASSETS.map(a=>a.id)).size,JOURNAL_ART_ASSETS.length);
  assert.ok(JOURNAL_ART_ASSETS.every(a=>(a.id.startsWith('journal-')||a.id.startsWith('pk-'))&&(['journal-washes','journal-home-icons'].includes(a.id)||!/approved|background-home|concept/.test(a.source))));
  const icons=JOURNAL_ART_ASSETS.find(a=>a.id==='journal-home-icons');
  assert.deepEqual(icons.keepRegions,[[130,1610,135,110],[350,1610,120,110],[590,1610,125,110]],'only the three static icon regions survive; baked labels and controls are excluded');
  assert.deepEqual(icons.crop,[130,1610,590,110]);
  for(const a of JOURNAL_ART_ASSETS){const data=readFileSync(new URL('../../'+a.source,import.meta.url));assert.deepEqual(journalImageDimensions(data),{width:a.sourceWidth,height:a.sourceHeight});}
  const stats=inspectProductionJournalArt(new URL('../../assets/art/journal-native',import.meta.url).pathname);
  assert.ok(stats.imageBytes<JOURNAL_RESOURCE_BUDGET.packageBytes);
  const manifest=JSON.parse(readFileSync(new URL('../../assets/art/journal-native/manifest.json',import.meta.url)));
  for(const item of manifest.assets.filter(a=>a.id.startsWith('journal-postcard-'))){if(item.id==='journal-postcard-1')assert(Math.abs(item.width/item.height-1122/1402)<.002,'mint preserves the full portrait');else assert.equal(item.width,item.height);}
  for(const item of manifest.assets.filter(a=>a.id.startsWith('journal-buddy-'))){assert.equal(item.width/item.height,2);assert(item.height>=624,'portrait supports the 312px reference window at 2× density');assert.ok(item.file.endsWith('.jpg'),'opaque photos retain detail at the collection display size');}
  const washes=manifest.assets.find(a=>a.id==='journal-washes');assert.equal(washes.width/washes.height,6,'six clean pigment samples remain independently addressable');
});
test('primary action material crops survive production atlas masking',()=>{
  for(const [id,rectangle] of [
    ['journal-home-ui',HOME_ART_RECTS.primary],
    ['journal-settings-ui',[8,1016,927,190]],
    ['journal-settings-ui',[8,1403,927,207]],
  ]){
    const spec=JOURNAL_ART_ASSETS.find(item=>item.id===id),[x,y,w,h]=rectangle;
    assert.ok(spec.keepRegions.some(([sx,sy,sw,sh])=>x>=sx&&y>=sy&&x+w<=sx+sw&&y+h<=sy+sh),`${id}: approved action material was masked out`);
  }
});
test('journal loader reports failures, retries only failed assets, and detaches on destroy',()=>{
  const images=[],loaded=[],states=[];
  const loader=loadJournalArt({createImage:()=>{const image={};images.push(image);return image;},resolve:f=>'journal/'+f,onAsset:(id)=>loaded.push(id),onState:s=>states.push(s)});
  assert.equal(images.length,JOURNAL_ART_ASSETS.length);
  images[0].onload();images[1].onerror();
  assert.equal(states.at(-1)[JOURNAL_ART_ASSETS[1].id],'failed');
  loader.retry();assert.equal(images.length,JOURNAL_ART_ASSETS.length+1);
  images.at(-1).onload();assert.equal(loaded.length,2);
  loader.destroy();assert.equal(images[2].onload,null);
});
test('journal budget rejects combined memory overflow without changing legacy budget',()=>{
  assert.throws(()=>assertJournalResourceBudget({packageBytes:1,decodedRGBABytes:JOURNAL_RESOURCE_BUDGET.decodedRGBABytes},{baseDecodedRGBABytes:JOURNAL_RESOURCE_BUDGET.combinedDecodedRGBABytes-JOURNAL_RESOURCE_BUDGET.decodedRGBABytes+1}),/Combined decoded/);
});

test('literal renderer crop rectangles stay inside the retained atlas regions',()=>{
  let checked=0;
  const home=JOURNAL_ART_ASSETS.find(a=>a.id==='journal-home-ui');
  for(const rectangle of Object.values(HOME_ART_RECTS)){
    const [x,y,w,h]=rectangle;checked++;
    assert(home.keepRegions.some(([sx,sy,sw,sh])=>x>=sx&&y>=sy&&x+w<=sx+sw&&y+h<=sy+sh),'modular home sprite remains inside its exported source mask');
  }
  const numbers=source=>/^[\d.,\s]+$/.test(source)?source.split(',').map(Number):null;
  for(const file of ['journal-ui.js','journal-collections.js']){
    const source=readFileSync(new URL('../'+file,import.meta.url),'utf8');
    for(const match of source.matchAll(/\b(image|slice)\('([^']+)',\[([^\]]+)\](?:,\[([^\]]+)\])?/g)){
      const spec=JOURNAL_ART_ASSETS.find(item=>item.id===match[2]);if(!spec?.keepRegions)continue;
      const first=numbers(match[3]),second=match[4]?numbers(match[4]):null;if(!first)continue;
      const rectangle=match[1]==='image'?first:second?[first[0],second[0],first.at(-1)-first[0],second.at(-1)-second[0]]:null;
      if(!rectangle||rectangle.length!==4)continue;
      const [x,y,w,h]=rectangle;checked++;
      assert.ok(spec.keepRegions.some(([sx,sy,sw,sh])=>x>=sx&&y>=sy&&x+w<=sx+sw&&y+h<=sy+sh),`${file}: ${spec.id} visible crop ${rectangle} was masked out`);
    }
  }
  assert.ok(checked>=8,'actual runtime crops were checked');
});

test('postcard fragment windows partition one consistent image without overlapping',()=>{
 for(let id=1;id<=6;id++){
  const whole=journalPostcardCrop(id),parts=[0,1,2,3].map(q=>journalPostcardCrop(id,q));
  const [x,y,w,h]=whole.source;assert.equal(w,h);assert(x>=0&&y>=0&&x+w<=whole.size[0]&&y+h<=whole.size[1]);
  parts.forEach(({source,size},q)=>{assert.deepEqual(size,whole.size);assert.deepEqual(source,[x+q%2*w/2,y+Math.floor(q/2)*h/2,w/2,h/2]);});
 }
});
