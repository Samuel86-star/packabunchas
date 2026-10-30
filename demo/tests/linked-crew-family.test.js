import test from 'node:test';
import assert from 'node:assert/strict';
import {CABIN_LEVELS as LINKED_LEVELS} from './fixtures/cabin-levels.js';
import {PRODUCTION_CAMPAIGN as LINKED_CATALOG} from '../production-campaign.js';
import {LINKED_CAMPAIGN_LEVELS} from '../linked-campaign-data.js';
import {RELAY_CAMPAIGN_LEVELS} from '../relay-campaign-data.js';
import {TRANSFER_CAMPAIGN_LEVELS} from '../transfer-campaign-data.js';
import {LEVELS,FRIENDS} from '../levels.js';
import {orient} from '../core.js';
import {familyPose,familyMaterialRoute} from '../crew-family-materials.js';
import {sampleOrientation} from '../crew-l-sample.js';
import {CREW_FAMILY} from '../crew-family-data.js';

test('every partner in both linked routes has material for every rotation',()=>{
 for(const level of [...LINKED_LEVELS,...LINKED_CAMPAIGN_LEVELS])for(const p of level.pieces)for(let r=0;r<4;r++){
  const cells=orient(p.cells,r).reverse();
  assert(familyPose(p,cells)||sampleOrientation(p,cells)>=0,`level ${level.id} ${p.id} rotation ${r}`);
 }
 assert.equal(familyPose({color:['#ffffff']},[[0,0]]),null);
 assert.equal(familyPose({color:['#a1e9db']},[[0,0]]),null);
 for(const g of CREW_FAMILY){
  assert.equal(g.crops.length,g.poses.length);assert.equal(g.grids.length,g.poses.length);
  for(const [i,[x,y,w,h]]of g.crops.entries()){
   assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=g.width&&y+h<=g.height);
   for(const [axis,size]of [['x',w],['y',h]]){
    const cuts=g.grids[i][axis],dimension=axis==='x'?0:1;
    assert.equal(cuts.length,Math.max(...g.poses[i].map(p=>p[dimension]))+2);
    assert.equal(cuts[0],0);assert.equal(cuts.at(-1),size);
    assert(cuts.every((n,j)=>j===0||n>cuts[j-1]),'source sections must be positive and contiguous');
   }
  }
 }
});

test('all 60 levels and collection portraits share the crew material route',()=>{
 for(const level of LEVELS)for(const piece of level.pieces)for(let r=0;r<4;r++){
  const route=familyMaterialRoute(piece,orient(piece.cells,r));
  assert.equal(route?.kind,'soft',`level ${level.id} ${piece.id} rotation ${r}`);
 }
 for(const friend of FRIENDS)for(let r=0;r<4;r++){
  assert.equal(familyMaterialRoute(friend,orient(friend.cells,r))?.kind,'soft',`friend ${friend.level} rotation ${r}`);
 }
 for(const level of [...LINKED_CAMPAIGN_LEVELS,...RELAY_CAMPAIGN_LEVELS,...TRANSFER_CAMPAIGN_LEVELS])for(const piece of level.pieces)for(let r=0;r<4;r++){
  const cells=orient(piece.cells,r),image=sampleOrientation(piece,cells)>=0||familyMaterialRoute(piece,cells)?.kind==='image';
  assert(image,`level ${level.id} ${piece.id} rotation ${r}`);
 }
});

test('a failed color uses fallback without hiding ready partners; retry is bounded',async()=>{
 const m=await import('../crew-family-materials.js?failure-test'),images=[];
 const create=()=>{const im={};images.push(im);return im;};
 m.loadFamilyMaterials(()=>{},create);m.loadFamilyMaterials(()=>{},create);assert.equal(images.length,7);
 for(const im of images.slice(1))im.onload();
 const warn=console.warn;try{console.warn=()=>{};images[0].onerror();}finally{console.warn=warn;}
 assert.equal(m.familyMaterialsReady(),false);
 assert.equal(m.familyMaterialStatus().filter(s=>s==='ready').length,6);
 const p=LINKED_CAMPAIGN_LEVELS[0].pieces[0];
 assert.equal(m.paintFamilyMaterial({},p,p.cells,[],20,{}),false);
 m.loadFamilyMaterials(()=>{},create);assert.equal(images.length,8);images[7].onload();
 assert(m.familyMaterialsReady());m.loadFamilyMaterials(()=>{},create);assert.equal(images.length,8);
});
