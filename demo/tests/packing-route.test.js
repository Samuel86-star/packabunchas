import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
import {packingRouteSnapshot,packingRouteGeometry,packingRouteTiles,createPackingRouteView,PACKING_ROUTE_ASSETS,PACKING_ROUTE_LAYERS,PACKING_ROUTE_Z} from '../packing-route.js';
function save18(resume=true){const save=freshSave(catalog);for(let id=1;id<18;id++)save.cleared[id]=true;save.current=resume?newAttempt(catalog.levels[17]):null;return save;}
const viewport=(width,height)=>({width,height,scale:width/390,pixelRatio:2,offsetX:0,offsetY:0,insetTop:0,insetBottom:0,insetLeft:0,insetRight:0});
function context(){return new Proxy({measureText:text=>({width:String(text).length*8,actualBoundingBoxAscent:12,actualBoundingBoxDescent:3,actualBoundingBoxLeft:0,actualBoundingBoxRight:String(text).length*8}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});}
test('snapshot keeps live identities, prioritizes complete, and uses real checkpoint metadata',()=>{
 const save=save18(),s=packingRouteSnapshot(save,catalog);
 assert.equal(s.nodes.length,60);assert.equal(s.nodes[16].state,'complete');assert.equal(s.nodes[17].state,'current');assert.equal(s.nodes[17].actionLabel,'继续');assert.equal(s.nodes[18].state,'locked');assert.equal(s.nodes[19].state,'locked');assert.equal(s.nodes[23].state,'locked_checkpoint');
 assert.equal(s.rails.find(r=>r.to===18).reached,true);assert.equal(s.rails.find(r=>r.to===19).reached,false);
 save.current=newAttempt(catalog.levels[16]);const replay=packingRouteSnapshot(save,catalog);assert.equal(replay.nodes[16].state,'complete');assert.equal(replay.nodes[17].state,'current');assert.equal(replay.nodes[17].actionLabel,'出发');
});
test('depart and resume use the same node slot; malformed or mismatched snapshots never say continue',()=>{
 const save=save18(),a=packingRouteSnapshot(save,catalog);assert.equal(a.nodes[17].actionLabel,'继续');
 assert.equal(packingRouteSnapshot(save,catalog,null).nodes[17].actionLabel,'出发');
 save.current.version=-1;assert.equal(packingRouteSnapshot(save,catalog).nodes[17].actionLabel,'出发');
 for(const [w,h,x,y] of [[390,844,224.25,481],[320,568,184,324]]){
  const v=viewport(w,h),a=packingRouteGeometry({save:save18()},v,catalog),b=packingRouteGeometry({save:save18(false)},v,catalog);
  assert.deepEqual(a.points.map(p=>[p.screenX,p.screenY]),b.points.map(p=>[p.screenX,p.screenY]));assert.ok(Math.abs(a.points[17].screenX-x)<1e-8);assert.ok(Math.abs(a.points[17].screenY-y)<1e-8);assert.equal(a.s,w/720);
 }
});
test('first and last stop fully inside safe bounds, and hitboxes stay 52 physical pixels',()=>{
 for(const [w,h] of [[390,844],[320,568]]){
  const v=viewport(w,h),save=save18(),ui={mode:'chapter',save};
  for(const offset of [-1e8,1e8]){const g=packingRouteGeometry({...ui,routeScroll:{route:'packing',offset}},v,catalog);const edge=offset<0?g.points.at(-1):g.points[0];assert.ok(edge.screenY-34>=g.navBottom-1e-8);assert.ok(edge.screenY+50<=g.safeBottom+1e-8);}
  const art=Object.fromEntries(PACKING_ROUTE_ASSETS.map(a=>[a.id,{width:1440,height:3463}])),view=createPackingRouteView({context:context(),art,catalog,viewport:()=>v,displayFont:()=> 'serif'}),hits=[];
  const g=view.draw(ui,b=>hits.push(b));const b=hits.find(b=>b.id==='level-18');assert.equal(b.w*v.scale,52);assert.equal(b.h*v.scale,52);assert.ok(Math.abs((b.x+b.w/2)*v.scale-g.points[17].screenX)<1e-8);assert.equal(hits.some(b=>b.id==='level-19'),false);
  assert.deepEqual(g.zOrder,[0,10,20,30,40,41,50,60,70,80,90]);
 }
});
test('source placement and resource contract match accepted P1 production manifest',()=>{
 const manifest=JSON.parse(readFileSync(new URL('../../art/backgrounds/route/packing/recompose-layers.json',import.meta.url)));
 for(const source of manifest.layers){const l=PACKING_ROUTE_LAYERS.find(l=>l.key===source.key);assert.deepEqual(l.rect,source.recompose_rect_px);assert.equal(l.z,source.z_order);assert.equal(l.source,source.export_file);}
 assert.equal(PACKING_ROUTE_ASSETS.find(a=>a.id==='packing-route-scene_tile').file,'scene_tile.webp');assert.equal(PACKING_ROUTE_Z.at(-1),90);
});

test('neighboring world tiles restore their own section without following current focus',()=>{
 const save=save18(),v=viewport(390,2400),ui={save};
 const g=packingRouteGeometry(ui,v,catalog),tiles=packingRouteTiles(g);
 assert.ok(tiles.length>=3);assert.ok(new Set(tiles.map(t=>t.sectionId)).size>=2);
 for(const tile of tiles){const section=g.snapshot.sections.find(s=>s.id===tile.sectionId);assert.equal(tile.powered,section.complete);assert.equal(tile.fraction,section.completed/section.total);}
 const shifted=packingRouteTiles(packingRouteGeometry({...ui,routeScroll:{route:'packing',offset:g.offset+50}},v,catalog));
 for(const tile of shifted){const old=tiles.find(t=>t.index===tile.index);if(old){assert.equal(tile.sectionId,old.sectionId);assert.equal(tile.fraction,old.fraction);}}
 assert.ok(tiles.some(t=>t.powered));assert.ok(tiles.some(t=>!t.powered));
});
