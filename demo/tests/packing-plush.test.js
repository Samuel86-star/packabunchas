import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlushPainter} from '../packing-plush.js';

function context(){
 const events={draws:[],strokes:[],scales:[],fills:0},stack=[];
 const ctx={events,globalAlpha:1,
  save(){stack.push({globalAlpha:this.globalAlpha,strokeStyle:this.strokeStyle});},
  restore(){Object.assign(this,stack.pop());},
  drawImage(...args){events.draws.push(args);},
  stroke(){events.strokes.push(this.strokeStyle);},
  fill(){events.fills++;},scale(...args){events.scales.push(args);},
  createLinearGradient(){return{addColorStop(){}};},
 };
 for(const name of ['beginPath','moveTo','lineTo','quadraticCurveTo','closePath','translate','setLineDash','clip','fillRect'])ctx[name]=()=>{};
 return ctx;
}
function factory(){
 const surfaces=[];
 return{surfaces,createSurface(){const ctx=context(),surface={width:0,height:0,ctx,getContext:()=>ctx};surfaces.push(surface);return surface;}};
}
function body({offset=[0,0],u=33,color='#a3ce8f',texture=null,selected=false}={}){
 const cells=[[0,0],[1,0],[0,1]].map(([x,y])=>[x+offset[0],y+offset[1]]);
 return{cells,u,color,texture,selected,trace(ctx){ctx.beginPath();ctx.moveTo(offset[0]*u,offset[1]*u);ctx.lineTo((offset[0]+2)*u,offset[1]*u);ctx.lineTo((offset[0]+2)*u,(offset[1]+1)*u);ctx.lineTo((offset[0]+1)*u,(offset[1]+1)*u);ctx.lineTo((offset[0]+1)*u,(offset[1]+2)*u);ctx.lineTo(offset[0]*u,(offset[1]+2)*u);ctx.closePath();}};
}

test('normalized poses reuse the static body while selection remains on the destination',()=>{
 const host=factory(),painter=createPlushPainter(host),ctx=context();
 painter.paint(ctx,body());
 painter.paint(ctx,body({offset:[3,5],selected:true}));
 painter.paint(ctx,body({offset:[3,5]}));
 assert.equal(host.surfaces.length,1);
 assert.equal(ctx.events.draws.length,3);
 assert.equal(host.surfaces[0].ctx.events.strokes.filter(c=>c==='#ffe1a0').length,0);
 assert.equal(ctx.events.strokes.filter(c=>c==='#ffe1a0').length,1);
 assert.equal(ctx.events.draws[1][1]-ctx.events.draws[0][1],3*33);
 assert.equal(ctx.events.draws[1][2]-ctx.events.draws[0][2],5*33);
 assert(ctx.events.draws[0][1]<0,'bitmap keeps contact-shadow padding');
});

test('surface pixels follow density, and a changed density gets its own raster',()=>{
 const host=factory(),ctx=context();let density=2;
 const painter=createPlushPainter({...host,pixelRatio:()=>density});
 painter.paint(ctx,body());
 const first=host.surfaces[0];assert.deepEqual(first.ctx.events.scales,[[2,2]]);
 assert.equal(ctx.events.draws[0][3],first.width/2);
 assert.equal(ctx.events.draws[0][4],first.height/2);
 density=1;painter.paint(ctx,body());
 assert.equal(host.surfaces.length,2);
 assert.equal(first.width,host.surfaces[1].width*2);
});

test('2 MiB LRU evicts the least recently painted body and oversized bodies bypass allocation',()=>{
 const host=factory(),ctx=context(),painter=createPlushPainter(host);
 const liveBytes=()=>host.surfaces.reduce((sum,s)=>sum+(s.width===1&&s.height===1?0:s.width*s.height*4),0);
 painter.paint(ctx,body({u:180,color:'#aabbcc'}));
 painter.paint(ctx,body({u:180,color:'#bbccdd'}));
 assert.equal(host.surfaces.length,2);assert(liveBytes()<=2*1024*1024);
 painter.paint(ctx,body({u:180,color:'#aabbcc'}));
 painter.paint(ctx,body({u:180,color:'#ccddee'}));
 assert.equal(host.surfaces[1].width,1);assert.equal(host.surfaces[1].height,1);
 assert(host.surfaces[0].width>1,'recently used body survives eviction');
 assert(liveBytes()<=2*1024*1024);
 const allocated=host.surfaces.length,draws=ctx.events.draws.length;
 painter.paint(ctx,body({u:2000}));
 assert.equal(host.surfaces.length,allocated);assert.equal(ctx.events.draws.length,draws);
 assert(ctx.events.fills>0,'oversized body still paints directly');
});

test('late or replaced textures invalidate cached bodies; clear releases every pixel store',()=>{
 const host=factory(),ctx=context(),painter=createPlushPainter(host),texture={};
 painter.paint(ctx,body());painter.paint(ctx,body({texture}));
 assert.equal(host.surfaces[0].width,1);assert.equal(host.surfaces.length,2);
 painter.paint(ctx,body({texture}));assert.equal(host.surfaces.length,2);
 painter.paint(ctx,body({texture:{}}));assert.equal(host.surfaces[1].width,1);
 painter.clear();
 assert(host.surfaces.every(s=>s.width===1&&s.height===1));
 painter.paint(ctx,body({texture}));assert.equal(host.surfaces.length,4);
});

test('missing or unavailable surfaces preserve direct drawing and avoid repeated failed allocation',()=>{
 const direct=context();createPlushPainter().paint(direct,body({selected:true}));
 assert(direct.events.fills>0);assert(direct.events.strokes.includes('#ffe1a0'));
 let attempts=0;const painter=createPlushPainter({createSurface(){attempts++;throw Error('unavailable');}}),ctx=context();
 painter.paint(ctx,body());painter.paint(ctx,body());
 assert.equal(attempts,1);assert(ctx.events.fills>0);
 painter.clear();painter.paint(ctx,body());assert.equal(attempts,2);
});
