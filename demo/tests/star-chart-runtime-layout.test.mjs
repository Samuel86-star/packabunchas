import test from 'node:test';
import assert from 'node:assert/strict';
import {getStarChartLevel} from '../star-chart-puzzle/levels.js';
import {createStarChartLayout,rectContains} from '../star-chart-puzzle/layout.js';
import {pieceBounds} from '../star-chart-puzzle/pieces.js';

const profiles=[{width:320,height:568,safeBottom:34,capsuleCenter:22,capsuleLeft:231},{width:390,height:844,safeBottom:0,capsuleCenter:41,capsuleLeft:301}];
const rect=(x,y,w,h)=>({x,y,w,h});
function close(actual,expected){for(const key of ['x','y','w','h'])assert.ok(Math.abs(actual[key]-expected[key])<1e-7,`${key}: ${actual[key]} != ${expected[key]}`);}
function gap(a,b){return Math.max(b.x-(a.x+a.w),a.x-(b.x+b.w),b.y-(a.y+a.h),a.y-(b.y+b.h));}

test('approved fixed regions match both profiles and real board dimensions',()=>{
 for(const profile of profiles){
  const compact=profile.width===320,l=createStarChartLayout({...profile,level:getStarChartLevel('J04')});
  close(l.target,compact?rect(12,44,296,52):rect(20,70,350,60));close(l.thumbnail,compact?rect(21,48,44,44):rect(29,76,48,48));
  close(l.board,compact?rect(55,108,210,280):rect(25.5,149,339,452));assert.equal(l.cell,compact?70:113);
  close(l.tray,compact?rect(12,400,296,72):rect(20,621,350,121));close(l.plaque,compact?rect(105,393,110,17):rect(128,614,134,20));
  close(l.toolbar.bounds,compact?rect(12,479,296,53):rect(20,753,350,54));
  assert.deepEqual(l.slots.map(slot=>slot.center.x),compact?[92,160,228]:[109,195,281]);assert.ok(l.slots.every(slot=>slot.center.y===(compact?429:670)));
  close(l.hint.action,compact?rect(208,48,44,44):rect(245,78,62,44));close(l.hint.close,compact?rect(260,48,44,44):rect(315,78,44,44));
 }
});

test('board cells stay square for J01, J07 and J21 including standard capacity adaptation',()=>{
 for(const profile of profiles){
  const compact=profile.width===320;
  for(const [id,expected,cell]of [['J01',compact?rect(76,108,168,252):rect(47,149,296,444),compact?84:148],['J07',compact?rect(55,108,210,280):rect(25.5,149,339,452),compact?70:113],['J21',compact?rect(50,108,220,275):rect(21,149,348,435),compact?55:87]]){
   const l=createStarChartLayout({...profile,level:getStarChartLevel(id)});close(l.board,expected);assert.equal(l.cell,cell);assert.equal(l.board.w/l.level.cols,l.board.h/l.level.rows);
  }
 }
});

test('three toolbar buttons have full 44 px faces, eight px gaps and safe lower bounds',()=>{
 for(const profile of profiles){
  const l=createStarChartLayout({...profile,level:getStarChartLevel('J04')}),buttons=l.toolbar.buttons;
  assert.deepEqual(buttons.map(button=>button.id),['rotate','undo','hint']);
  for(const button of buttons){assert.ok(button.touch.w>=44&&button.touch.h>=44);assert.ok(button.touch.y+button.touch.h<=profile.height-profile.safeBottom);close(button.face,button.touch);}
  assert.ok(gap(buttons[0].touch,buttons[1].touch)>=8);assert.ok(gap(buttons[1].touch,buttons[2].touch)>=8);
  const between={x:buttons[0].touch.x+buttons[0].touch.w+2,y:buttons[0].touch.y+10};assert.equal(buttons.some(button=>rectContains(between,button.touch)),false);
  assert.equal(l.safeLine,profile.height-profile.safeBottom);assert.ok(l.toolbar.bounds.y+l.toolbar.bounds.h<=l.safeLine);
  close(l.nav.back,profile.width===320?rect(4,0,44,44):rect(12,19,44,44));close(l.nav.menu,profile.width===320?rect(56,0,44,44):rect(64,19,44,44));assert.ok(gap(l.nav.back,l.nav.menu)>=8);
 }
});

test('tray slots cover visible tabs without overlapping neighbours; dots are read-only geometry',()=>{
 for(const profile of profiles){
  const l=createStarChartLayout({...profile,level:getStarChartLevel('J21')});
  for(const slot of l.slots){assert.ok(slot.touch.w>=44&&slot.touch.h>=44);assert.ok(rectContains(slot.center,slot.touch));assert.ok(slot.touch.x>=l.tray.x&&slot.touch.x+slot.touch.w<=l.tray.x+l.tray.w);}
  for(const piece of l.level.pieces)for(let turn=0;turn<4;turn++){const slot=l.slots[0],bounds=pieceBounds(piece,slot.unit,turn),visible={x:slot.center.x+bounds.x-slot.unit/2,y:slot.center.y+bounds.y-slot.unit/2,w:bounds.w,h:bounds.h};for(const point of [{x:visible.x,y:visible.y},{x:visible.x+visible.w,y:visible.y},{x:visible.x,y:visible.y+visible.h},{x:visible.x+visible.w,y:visible.y+visible.h}])assert.ok(rectContains(point,slot.touch),`${profile.width}/${piece.id}/${turn}: tab outside touch`);}
  assert.ok(gap(l.slots[0].touch,l.slots[1].touch)>=8);assert.ok(gap(l.slots[1].touch,l.slots[2].touch)>=8);
  const dots=l.pageDots(7);assert.equal(dots.length,7);assert.equal(dots.at(-1).x,profile.width===320?284:346);assert.equal(dots[0].y,profile.width===320?412:633);assert.ok(dots.every(dot=>dot.x>=l.tray.x&&dot.x<=l.tray.x+l.tray.w&&dot.y>=l.tray.y&&dot.y<=l.tray.y+l.tray.h));assert.equal(l.pageDots(1).length,0);
  assert.equal(l.traySwipe.y,l.tray.y);assert.equal(l.traySwipe.h,l.tray.h);
 }
});

test('top hint, menu, guide, reference and receipt keep independent touch targets',()=>{
 for(const profile of profiles){
  const l=createStarChartLayout({...profile,level:getStarChartLevel('J04')});assert.ok(gap(l.hint.action,l.hint.close)>=8);
  for(const row of l.menu.rows)assert.ok(row.h>=44);for(let i=1;i<l.menu.rows.length;i++)assert.ok(gap(l.menu.rows[i-1],l.menu.rows[i])>=0);
  for(const action of l.menu.actions)assert.ok(action.h>=44);assert.ok(gap(l.menu.actions[0],l.menu.actions[1])>=8);
  assert.equal(l.guide.dots.length,5);for(const dot of l.guide.dots){assert.ok(dot.touch.w>=44&&dot.touch.h>=44);assert.ok(rectContains({x:dot.x,y:dot.y},dot.touch));}
  assert.ok(l.reference.close.w>=44&&l.reference.close.h>=44);assert.ok(l.completion.primary.h>=44);assert.ok(l.completion.primary.y+l.completion.primary.h<=l.safeLine);
  assert.ok(l.completion.skip.w>=44&&l.completion.skip.h>=44);assert.ok(l.saveFailure.retry.w>=44&&l.saveFailure.old.w>=44);assert.ok(gap(l.saveFailure.retry,l.saveFailure.old)>=8);
 }
});
