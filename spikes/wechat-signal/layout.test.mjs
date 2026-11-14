import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {createSignalLayout,mapTrayPage}=require('./layout.js');

test('320 by 568 with a 34 px home indicator uses the approved fixed board and tray',()=>{
 const layout=createSignalLayout({width:320,height:568,safeBottom:34,capsuleCenter:32});
 assert.equal(layout.compact,true);
 assert.deepEqual(layout.target,{x:20,y:56,w:280,h:40});
 assert.deepEqual(layout.paper,{x:20,y:101,w:280,h:254});
 assert.deepEqual(layout.tray,{x:20,y:360,w:280,h:78});
 assert.deepEqual(layout.tools,{x:20,y:443,w:280,h:89});
 assert.equal(layout.pageSize,3);
 assert.equal(layout.nav.back.x+layout.nav.back.w/2,39);
 assert.equal(layout.nav.menu.x+layout.nav.menu.w/2,91);
 assert.equal(layout.nav.back.y+layout.nav.back.h/2,32);
});

test('320 by 568 with no home indicator keeps the paper and moves only lower controls',()=>{
 const layout=createSignalLayout({width:320,height:568,safeBottom:0,capsuleCenter:32});
 assert.deepEqual(layout.target,{x:20,y:56,w:280,h:40});
 assert.deepEqual(layout.paper,{x:20,y:101,w:280,h:254});
 assert.deepEqual(layout.tray,{x:20,y:375,w:280,h:78});
 assert.deepEqual(layout.tools,{x:20,y:458,w:280,h:89});
});

test('390 and 430 use five-card trays and allocate extra height to paper',()=>{
 const normal=createSignalLayout({width:390,height:844,safeBottom:0,capsuleCenter:42});
 assert.deepEqual(normal.target,{x:14,y:81,w:362,h:70});
 assert.deepEqual(normal.paper,{x:12,y:157,w:366,h:365});
 assert.deepEqual(normal.tray,{x:12,y:532,w:366,h:137});
 assert.deepEqual(normal.tools,{x:12,y:681,w:366,h:123});
 assert.equal(normal.pageSize,5);
 const wide=createSignalLayout({width:430,height:932,safeBottom:0,capsuleCenter:42});
 assert.equal(wide.paper.x,32);
 assert.equal(wide.paper.w,366);
 assert.equal(wide.paper.h,453);
 assert.equal(wide.pageSize,5);
});

test('320 with a 34 px home indicator keeps paper, note, navigation and actions disjoint',()=>{
 const layout=createSignalLayout({width:320,height:568,safeBottom:34,capsuleCenter:32,capsuleLeft:248});
 assert.deepEqual(layout.paper,{x:20,y:101,w:280,h:254});
 assert.ok(layout.note.y+layout.note.h<=layout.paper.y);
 assert.ok(layout.target.y>=layout.nav.back.y+layout.nav.back.h);
 assert.ok(layout.tools.y+layout.tools.h<=568-34);
 assert.ok(layout.tray.y+layout.tray.h<=layout.tools.y);
 assert.ok(layout.tray.y-layout.paper.y-layout.paper.h>=5,'top tray gap survives the home indicator');
 assert.ok(layout.tools.y-layout.tray.y-layout.tray.h>=5,'bottom tray gap survives the home indicator');
 assert.equal(layout.tray.h,78,'safety never shrinks the approved card aperture');
 assert.ok(layout.locator&&layout.locator.w>=44&&layout.locator.h>=44);
});

test('insufficient capsule-adjacent space moves problem location into the menu',()=>{
 const layout=createSignalLayout({width:320,height:568,safeBottom:0,capsuleCenter:32,capsuleLeft:140});
 assert.equal(layout.locator,null);
});

test('locator respects the open note and capsule bottom across safety insets',()=>{
 for(const safeBottom of [0,34])for(const capsuleCenter of [32,42]){
  const layout=createSignalLayout({width:320,height:568,safeBottom,capsuleCenter,capsuleLeft:248,capsuleBottom:capsuleCenter+16},{noteOpen:true});
  if(capsuleCenter===32){assert.ok(layout.locator);assert.ok(layout.locator.y+layout.locator.h<=layout.note.y);}
  else assert.equal(layout.locator,null);
 }
});

test('legacy four-card pages map their first visible candidate into three or five-card pages',()=>{
 const loose=['E','F','G','H','I'];
 assert.equal(mapTrayPage({loose,page:1,pageSize:4,nextSize:3}),1);
 assert.equal(mapTrayPage({loose,page:1,pageSize:4,nextSize:5}),0);
 assert.equal(mapTrayPage({loose:['H','I'],page:1,pageSize:4,nextSize:3}),0);
 assert.equal(mapTrayPage({loose,page:1,pageSize:3,nextSize:3}),1);
});
