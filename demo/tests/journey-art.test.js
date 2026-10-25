import test from 'node:test';
import assert from 'node:assert/strict';
import {JOURNEY_ART_ASSETS,loadJourneyArt} from '../journey-art.js';

test('journey artwork exposes the companion journal, three postcards and all six planets',()=>{
  assert.deepEqual(JOURNEY_ART_ASSETS,[
    {id:'companion-journal',file:'companion-journal.png'},
    {id:'postcard-turntable',file:'postcard-turntable.png'},
    {id:'postcard-twin',file:'postcard-twin.png'},
    {id:'postcard-dawn',file:'postcard-dawn.png'},
    {id:'planet-mint',file:'planet-mint.png'},
    {id:'planet-echo',file:'planet-echo.png'},
    {id:'planet-ring',file:'planet-ring.png'},
    {id:'planet-turntable',file:'planet-turntable.png'},
    {id:'planet-twin',file:'planet-twin.png'},
    {id:'planet-dawn',file:'planet-dawn.png'},
  ]);
});

test('journey loader retries failures and detaches callbacks on destroy',()=>{
  const images=[],loaded=[],states=[];
  const loader=loadJourneyArt({
    createImage:()=>{const image={};images.push(image);return image;},
    resolve:file=>'journey/'+file,
    onAsset:(id,image)=>loaded.push([id,image]),
    onState:state=>states.push(state),
  });
  assert.equal(images.length,10);assert.equal(images[0].src,'journey/companion-journal.png');
  images[0].onerror();assert.equal(states.at(-1)['companion-journal'],'failed');
  loader.retry();assert.equal(images.length,11);assert.equal(images[10].src,'journey/companion-journal.png');
  images[10].onload();assert.deepEqual(loaded,[["companion-journal",images[10]]]);
  const late=images[1].onload;loader.destroy();assert.equal(images[1].onload,null);assert.equal(images[1].onerror,null);
  late();assert.equal(loaded.length,1,'destroyed loaders ignore late image completion');
});
