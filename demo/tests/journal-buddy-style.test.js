import test from 'node:test';
import assert from 'node:assert/strict';
import {journalBuddyFace,createJournalUI} from '../journal-ui.js';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {orient,newAttempt} from '../core.js';
import {linkedLayout} from '../linked-ui.js';
import {cellContourCommands} from '../render.js';

test('plush faces stay centered on occupied fabric in every rotation, away from holes',()=>{
 for(const l of catalog.levels)for(const p of l.pieces)for(let r=0;r<4;r++){
  const cells=orient(p.cells,r),face=journalBuddyFace(cells),keys=new Set(cells.map(c=>c.join(',')));
  for(const [dx,dy]of [[0,0],[-.32,-.16],[.32,-.16],[-.32,.2],[.32,.2]])assert(keys.has(`${Math.floor(face.x+dx)},${Math.floor(face.y+dy)}`),`L${l.id} ${p.id} face inside fabric`);
 }
 assert.deepEqual(journalBuddyFace([[0,0],[1,0],[0,1],[1,1]]),{x:1,y:1});
});

test('buddy texture paints one body with no repeated cell boxes',()=>{
 const fills=[],boxes=[],ctx=new Proxy({},{get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):k==='fillRect'?(...a)=>fills.push(a):k==='strokeRect'?(...a)=>boxes.push(a):()=>{},set:()=>true});
 const art={'journal-home-ui':{},'journal-play-single':{},'journal-settings-panel':{},'journal-friends-ui':{},'journal-play-sky':{}},cells=[[0,0],[0,1],[1,1]],u=40;
 const ui=createJournalUI({context:ctx,art,catalog,viewport:()=>({scale:1}),font:()=>'',icon(){},contour:cellContourCommands,timing:{}});
 assert(ui.creature({id:'A'},cells,cellContourCommands(cells,u),u));
 assert.deepEqual(boxes,[],'no per-cell box outlines');assert.deepEqual(fills,[[0,0,80,80]],'single clipped fabric shading layer');
});

test('fabric is reused while expressions remain live, with bounded pixels and invalidation',()=>{
 const surfaces=[];let shades=0,eyes=0,blits=0;
 const mock=()=>new Proxy({},{get:(_,k)=>k==='createLinearGradient'?()=>{shades++;return {addColorStop(){}};}:k==='arc'?()=>eyes++:k==='drawImage'?()=>blits++:()=>{},set:()=>true});
 const art={'journal-home-ui':{},'journal-play-single':{},'journal-settings-panel':{},'journal-friends-ui':{},'journal-play-sky':{}},cells=[[0,0],[0,1],[1,1]];
 let scale=1;
 const ui=createJournalUI({context:mock(),art,catalog,viewport:()=>({scale,pixelRatio:2}),font:()=>'',icon(){},contour:cellContourCommands,timing:{},createSurface:()=>{const s={width:0,height:0,getContext:mock};surfaces.push(s);return s;}});
 const paint=(u=40,blink=0)=>ui.creature({id:'A'},cells,cellContourCommands(cells,u),u,{blink});
 paint();const initial=shades,faces=eyes;
 for(let i=0;i<60;i++)paint(40,i%2);
 assert.equal(shades,initial,'no repeat fabric gradients while dragging/floating');
 assert(eyes>faces&&blits>=61,'eyes are still painted every frame');
 scale=.8;paint();assert(shades>initial,'resize refreshes pixel density');
 for(let u=30;u<=100;u++)paint(u);
 assert(surfaces.reduce((sum,s)=>sum+(s.width===1?0:s.width*s.height*4),0)<=2*1024*1024,'LRU stays within its 2 MiB budget');
 ui.clearArtwork();assert(surfaces.every(s=>s.width===1&&s.height===1));
 const previous=shades;paint();assert(shades>previous,'asset retry/destroy invalidation releases cached fabric');
});


test('collection scenes use the same approved watercolor sky as home and route',()=>{
 const draws=[],ctx=new Proxy({},{get:(_,k)=>k==='drawImage'?(...a)=>draws.push(a):()=>{},set:()=>true});
 const sky={width:720,height:1280},felt={width:720,height:1280};
 const art={'journal-home-ui':{},'journal-play-single':{},'journal-settings-panel':{},'journal-friends-ui':{},'journal-play-sky':{},'journal-play-sky':sky,'journal-friends-felt':felt};
 const ui=createJournalUI({context:ctx,art,catalog,viewport:()=>({scale:1}),font:()=>'',icon(){},contour:cellContourCommands,timing:{}});
 for(const mode of ['home','chapter','friends','album','postcard']){
  draws.length=0;assert(ui.background(mode,390,844));
  assert.equal(draws.length,1);assert.equal(draws[0][0],sky,mode+' reuses the approved original sky');
 }
});

test('tray idle moves only the artwork; selection, dragging and reduced motion keep it steady',()=>{
 const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:40}):()=>{},set:()=>true});
 for(const [width,height] of [[320,568],[390,844]])for(const id of [3,4,48]){
  const scale=width/390,v={scale,width,logicalHeight:height/scale,offsetY:64,insetTop:64,navigation:{top:20,center:42,right:width-96},journal:true};
  const level=catalog.levels[id-1],a=newAttempt(level),geometry=linkedLayout(level,a,v),original=structuredClone(geometry);
  const journal=createJournalUI({context:ctx,art:{'journal-home-ui':{},'journal-play-single':{},'journal-settings-panel':{},'journal-friends-ui':{},'journal-play-sky':{}},catalog,viewport:()=>v,font:()=>'',icon(){},contour:cellContourCommands,timing:{}});
  const state={level,a,geometry,mode:'play',ambientTime:900,selected:null};
  const paint=patch=>{const draws=[],buttons=[];journal.dock({...state,...patch},()=>{},buttons,(p,x,y)=>draws.push({id:p.id,x,y}));return {draws,buttons};};
  const idle=paint({}),still=paint({reduced:true});
  assert(idle.draws.some((d,i)=>d.y!==still.draws[i].y));
  assert.deepEqual(idle.buttons,still.buttons,'touch targets do not float');
  for(const [i,d] of idle.draws.entries())assert(Math.abs(d.y-still.draws[i].y)*scale<=2.000001);
  for(const patch of [{modal:'menu'},{cabinMotion:{}},{returning:{id:'not-in-tray'}}])assert.deepEqual(paint(patch).draws,still.draws);
  const first=still.draws[0];
  assert.deepEqual(paint({selected:first.id}).draws.find(d=>d.id===first.id),first);
  assert.deepEqual(paint({drag:{id:first.id}}).draws,still.draws.filter(d=>d.id!==first.id));
  assert.deepEqual(geometry,original,'idle never mutates collision/placement geometry');
  for(const ambientTime of [900,2700,4100])for(const d of paint({ambientTime}).draws){
   const p=geometry.pieces.find(p=>p.id===d.id),b=geometry.trayBounds;
   assert(d.y>=b.y+32/scale-1e-8,'float clears the pocket label/clip');
   assert(d.y+p.tray.h<=b.y+b.h-7/scale+1e-8,'float clears the bottom seam');
  }
 }
});
