import test from 'node:test';
import assert from 'node:assert/strict';
import {journalPlayFrame,journalBuddyBlink,journalBuddyFloat,journalHomeFrame,journalMeteorEvent,journalRouteCamera,ROUTE_DEPARTURE_MS,journalRouteNodeFrame,journalRouteDepth,journalRouteDust,journalRoutePoint,journalRouteFlow,journalDepartureFrame,journalSkyActive,journalSkyFrame,journalPrintedStars,journalPaperBreath,journalFadeOpacity,JOURNAL_FADE_MS} from '../journal-atmosphere.js';
import {linkedLayout} from '../linked-ui.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {newAttempt} from '../core.js';
test('reused particle buffers preserve animation values without sharing snapshot state',()=>{
 const sky={stars:[],meteor:null},dust=[],printed=[];
 for(const t of [2100,2300,3000,6000,25000]){
  const star=sky.stars[0],grain=dust[0],ink=printed[0],meteor=sky.meteor;
  assert.equal(journalSkyFrame(t,390,844,false,sky),sky);
  assert.deepEqual(sky,journalSkyFrame(t,390,844));
  assert.deepEqual(journalRouteDust(t,390,844,3,24,dust),journalRouteDust(t,390,844,3));
  assert.deepEqual(journalPrintedStars(t,390,844,941,1672,printed),journalPrintedStars(t,390,844));
  if(star){assert.equal(sky.stars[0],star);assert.equal(dust[0],grain);assert.equal(printed[0],ink);}
  if(meteor&&sky.meteor)assert.equal(sky.meteor,meteor);
 }
 journalRouteDust(0,320,568,0,12,dust);assert.equal(dust.length,12);
 assert.deepEqual(journalRouteDust(100,320,568,0,24,dust),journalRouteDust(100,320,568));
});
test('sky motion covers the six main scenes and respects reduced motion and modals',()=>{
 assert(journalSkyActive('play',false,null));
 for(const mode of ['home','chapter','friends','album','postcard'])assert(journalSkyActive(mode,false,null));
 for(const mode of ['launch','reward','travel'])assert(!journalSkyActive(mode,false,null));
 assert(!journalSkyActive('play',true,null));assert(!journalSkyActive('play',false,'menu'));
});
test('stars and varied meteors stay deterministic and softly bounded',()=>{
 const a=journalSkyFrame(0,390,844),b=journalSkyFrame(1000,390,844);
 assert.equal(a.meteor,null);assert.equal(a.stars.length,12);
 assert.deepEqual(a,journalSkyFrame(0,390,844));
 assert.notDeepEqual(a.stars.map(s=>s.alpha),b.stars.map(s=>s.alpha));
 assert(a.stars.every(s=>s.alpha>=.16&&s.alpha<=.86));
 assert.equal(journalSkyFrame(2000,390,844).meteor.alpha,0);
 const mid=journalSkyFrame(3100,390,844).meteor;assert(mid.alpha>.5);assert(mid.x>0&&mid.x<390&&mid.y<844*.3);
 assert.equal(journalSkyFrame(2000+journalMeteorEvent(0).duration,390,844).meteor,null);
});
test('complete cabin silhouette stays within portrait margins across every campaign board',()=>{
 for(const [width,height] of [[320,480],[320,568],[390,844],[430,932]]){
  const scale=Math.min(width/390,height/520,1.4),v={width,height,scale,logicalHeight:height/scale,journal:true};
  for(const level of catalog.levels){
   const b=linkedLayout(level,newAttempt(level),v).board,q=b.hullScale*.6;
   assert((b.x-b.hullSides/2)*scale>=11.99,`${width} L${level.id} left silhouette margin`);
   assert((390-b.x-b.w-b.hullSides/2)*scale>=11.99,`${width} L${level.id} right silhouette margin`);
   assert(b.hullTall||b.h>=380*q,`${width} L${level.id} portholes and lower machinery fit without inverted slices`);
   assert(b.u*scale>=20,`${width} L${level.id} cells remain readable`);
  }
 }
});

test('paper remains steady and fade ends exactly at its bounded duration',()=>{
 for(let t=0;t<30000;t+=100)assert(Math.abs(journalPaperBreath(t))<=.5);
 assert.equal(journalFadeOpacity(0),1);assert.equal(journalFadeOpacity(JOURNAL_FADE_MS/2),.5);assert.equal(journalFadeOpacity(JOURNAL_FADE_MS),0);
});

test('printed stars follow the same cover crop as the source background and breathe in place',()=>{
 for(const [w,h,sw,sh]of [[390,844,941,1672],[390,844,720,1280],[320,568,941,1672]]){
  const a=journalPrintedStars(0,w,h,sw,sh),b=journalPrintedStars(2000,w,h,sw,sh),q=Math.max(w/sw,h/sh);
  assert.equal(a.length,7);assert(Math.abs(a[0].x-((w-sw*q)/2+744/941*sw*q))<1e-8);
  for(let i=0;i<a.length;i++){assert.equal(a[i].x,b[i].x);assert.equal(a[i].y,b[i].y);assert.equal(a[i].rx,b[i].rx);}
  assert.notDeepEqual(a.map(s=>s.light),b.map(s=>s.light));
 }
});

test('departure gleam is bounded, intermittent, deterministic and disabled with reduced motion',()=>{
 const still={depth:0,sweep:0,gleam:0,dust:[]};
 assert.equal(journalDepartureFrame(800,true).gleam,1);
 assert.equal(journalDepartureFrame(3000,true).gleam,1);
 for(const t of [0,1600,2000,2199,2200])assert.equal(journalDepartureFrame(t,true).gleam,0);
 for(let t=0;t<15000;t+=50){
  const p=journalDepartureFrame(t,true);assert(p.depth>=0&&p.depth<=1);
  assert(p.sweep>=0&&p.sweep<=1);assert(p.gleam>=0&&p.gleam<=1);assert.equal(p.dust.length,4);
  assert(p.dust.every(d=>d.alpha>=0&&d.alpha<=.48&&d.r<=1));
  assert.deepEqual(journalDepartureFrame(t,false),still);
  assert.deepEqual(journalDepartureFrame(t,true),p);
 }
});

test('route dust has a fixed small budget and multiple slow drift speeds',()=>{
 const a=journalRouteDust(0,390,844),b=journalRouteDust(1000,390,844);
 assert.equal(a.length,24);assert.deepEqual(a,journalRouteDust(0,390,844));
 assert(a.every(d=>d.alpha>=.1&&d.alpha<=.24&&d.r<=1));
 assert(b.every((d,i)=>Math.abs(d.x-a[i].x)<2&&Math.abs(d.y-a[i].y)<3));
 assert.notEqual(b[0].x-a[0].x,b[1].x-a[1].x);
});
test('parallax is bounded and route particles follow the anchored cubic toward the target',()=>{
 const a={x:80,y:400},b={x:240,y:280};
 for(const delta of [-10000,-100,0,100,10000]){
  const d=journalRouteDepth(delta,true);assert(Math.abs(d.sky)<=8&&Math.abs(d.dust)<=14&&Math.abs(d.trail)<=6);
  assert.deepEqual(journalRouteDepth(delta,false),{sky:-0,dust:-0,trail:-0});
  assert.deepEqual(journalRoutePoint(a,b,120,d.trail,0),a);assert.deepEqual(journalRoutePoint(a,b,120,d.trail,1),b);
 }
 const p=journalRouteFlow(800,a,b,120,0),q=journalRouteFlow(1600,a,b,120,0);
 assert.equal(p.length,2);assert(q[0].y<p[0].y);assert(q[0].x>p[0].x);
 assert(p.every(d=>d.alpha>=0&&d.alpha<=.65));
});
test('meteor intervals are 6–12 seconds with varied trajectories and slower route motion',()=>{
 const signatures=new Set();
 for(let i=0;i<100;i++){
  const e=journalMeteorEvent(i),next=journalMeteorEvent(i+1),dt=next.start-e.start;
  assert(dt>=6000&&dt<=12000);assert(e.length>=36&&e.length<=72);
  assert(e.duration>=2200&&e.duration<=3200);
  const mid=journalSkyFrame(e.start+e.duration/2,390,844).meteor;
  assert(mid&&mid.alpha<=.65&&mid.x>=0&&mid.x<=390&&mid.y<844*.4);
  assert.equal(journalSkyFrame(e.start+e.duration,390,844).meteor,null);
  assert(journalSkyFrame(e.start+e.duration,390,844,true).meteor);
  signatures.add([e.x,e.y,e.travel,e.drop,e.duration,e.length].join(','));
 }
 assert.equal(signatures.size,100);
});
test('home motion is subtle, staggered, fixed-budget and completely disabled in reduced mode',()=>{
 const still=journalHomeFrame(0,false);
 for(let t=0;t<20000;t+=50){
  const f=journalHomeFrame(t,true);
  assert(Math.abs(f.shipY)<=1.4);assert(f.scale>=1&&f.scale<=1.02);
  assert(f.glow>=.08&&f.glow<=.18+.00001);assert(f.gleam>=0&&f.gleam<=.34);
  assert.equal(f.dust.length,4);assert(f.icons.every(y=>Math.abs(y)<=2));
  assert.deepEqual(journalHomeFrame(t,false),still);
 }
 assert.equal(still.scale,1);assert.equal(still.shipY,0);assert.equal(still.glow,0);
 assert.deepEqual(still.dust,[]);assert(new Set(journalHomeFrame(750,true).icons).size===3);
 assert(Math.abs(journalHomeFrame(750,true).shipY-journalHomeFrame(2250,true).shipY)>2.7);
});

test('route entrance settles and all islands retain bounded, staggered idle motion',()=>{
 assert(journalRouteNodeFrame(350,0,false,true).alpha>journalRouteNodeFrame(350,3,false,true).alpha);
 let previous=.25;
 for(let t=0;t<=1200;t+=20){
  const f=journalRouteNodeFrame(t,0,false,true);
  assert(f.alpha>=previous&&f.alpha<=1);previous=f.alpha;
  assert(f.y>=-1.4&&f.y<=9.4);
 }
 for(let t=1200;t<10000;t+=50)for(const rank of [-2,0,1,5]){
  const neighbor=journalRouteNodeFrame(t,rank,false,true),current=journalRouteNodeFrame(t,rank,true,true);
  assert.equal(neighbor.alpha,1);assert.equal(current.alpha,1);
  assert(Math.abs(neighbor.y)<=1.4);assert(Math.abs(current.y)<=2.2);
  assert.deepEqual(journalRouteNodeFrame(t,rank,true,false),{y:0,alpha:1});
  assert.deepEqual(journalRouteNodeFrame(t,rank,false,false),{y:0,alpha:1});
 }
 const samples=rank=>[1200,2000,3000,4000].map(t=>journalRouteNodeFrame(t,rank,false,true).y);
 assert.notDeepEqual(samples(0),samples(1),'neighbors must not move in unison');
 assert(new Set(samples(0)).size>1,'surrounding islands move without input');
});

test('route camera pushes toward the measured focus with weaker far-depth motion',()=>{
 const focus={x:260,y:560},drift={x:-10,y:-22};
 assert.deepEqual(journalRouteCamera(null),{scale:1,dx:0,dy:0});
 let last=1;
 for(let elapsed=0;elapsed<=550;elapsed+=25){
  const fg=journalRouteCamera({elapsed,focus,drift}),bg=journalRouteCamera({elapsed,focus,drift},.25);
  assert(fg.scale>=last&&fg.scale<=1.1);assert(bg.scale>=1&&bg.scale<=1.025);last=fg.scale;
  assert(fg.scale*focus.x+fg.dx<=focus.x);assert(fg.scale*focus.y+fg.dy<=focus.y);
 }
 const end=journalRouteCamera({elapsed:ROUTE_DEPARTURE_MS,focus,drift});
 assert.equal(end.scale,1.1);assert(Math.abs(end.scale*focus.x+end.dx-250)<1e-9);
 assert.equal(journalFadeOpacity(180,180),0);
});


test('gameplay atmosphere is bounded and waiting buddies blink asynchronously',()=>{
 const still={x:0,y:0,light:0};
 for(let t=0;t<20000;t+=25){
  const f=journalPlayFrame(t,true);assert(Math.abs(f.x)<=2&&Math.abs(f.y)<=1.4);assert(f.light>=0&&f.light<=1);
  assert.deepEqual(journalPlayFrame(t,false),still);
  for(let i=0;i<5;i++){const b=journalBuddyBlink(t,i,true);assert(b>=0&&b<=1);assert.equal(journalBuddyBlink(t,i,false),0);}
 }
 assert.equal(journalBuddyBlink(160,0,true),1);assert.equal(journalBuddyBlink(160,1,true),0);
 assert.equal(journalBuddyBlink(320,0,true),0);assert.equal(journalBuddyBlink(4700+160,0,true),1);
});

test('waiting buddy float remains bounded, asynchronous and quiet at interaction',()=>{
 for(let t=0;t<20000;t+=16)for(let i=0;i<6;i++){
  const y=journalBuddyFloat(t,i,true);
  assert(Math.abs(y)<=2);
  assert(Math.abs(y-journalBuddyFloat(t+16,i,true))<.06,'no visible per-frame jump');
  assert.equal(journalBuddyFloat(t,i,false),0);
 }
 assert.notEqual(journalBuddyFloat(900,0,true),journalBuddyFloat(900,1,true));
 assert.equal(journalPlayFrame(0,true).light,journalPlayFrame(3000,true).light);
 assert(journalPlayFrame(1500,true).light>journalPlayFrame(0,true).light*3);
});
