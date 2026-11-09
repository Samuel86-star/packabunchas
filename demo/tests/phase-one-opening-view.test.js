import test from 'node:test';
import assert from 'node:assert/strict';
import {PACKING_DRAWING_SPECS} from '../packing-art.js';
import {loadGame} from '../phase-one/games.js';
import {drawBoard,boardHeight,hitAt,pointAction,OPENING_HULL_SPEC} from '../phase-one/slice-view.js';

// Geometry tests exercise real rule states through the renderer. Raster and
// mobile visual checks remain in the browser integration suite.
function context(){return new Proxy({measureText:()=>({actualBoundingBoxAscent:10,actualBoundingBoxDescent:2})},{get:(target,key)=>target[key]??(()=>{}),set:(target,key,value)=>(target[key]=value,true)});}
const assets={get:key=>key==='picture'?{width:400,height:500}:null};
const draw=(game,session=game.createSession(),ui={})=>drawBoard(context(),{game,session,assets,ui});
const center=hit=>({x:hit.cx??hit.x+hit.w/2,y:hit.cy??hit.y+hit.h/2});
function bounds(diagram){for(const hit of diagram.hits){for(const key of ['x','y','w','h'])assert.ok(Number.isFinite(hit[key]),`${hit.type}.${key}`);assert.ok(hit.x>=0&&hit.y>=0&&hit.x+hit.w<=diagram.width+.01&&hit.y+hit.h<=diagram.height+.01,JSON.stringify(hit));}}
function disjoint(a,b){return a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y;}

test('opening packing grids remain square, bounded and separated from three-item candidate pages',async()=>{
 for(const n of [1,2,3,4,31,32,33,34]){const game=await loadGame(`packing:${String(n).padStart(2,'0')}`),session=game.createSession(),seen=new Set();let pages=draw(game,session).page.pageCount;
  for(let page=0;page<pages;page++){const diagram=draw(game,session,{packingPage:page});bounds(diagram);assert.equal(diagram.height,boardHeight(game));assert.ok(diagram.grid.y+diagram.grid.rows*diagram.grid.u<diagram.tray.y);const candidates=diagram.hits.filter(h=>h.type==='piece'&&!h.placed);assert.ok(candidates.length<=3);for(const hit of candidates){seen.add(hit.id);assert.equal(hitAt(diagram,center(hit)).id,hit.id);assert.ok(hit.w*.8>=44&&hit.h*.8>=44);for(const other of candidates)if(other!==hit)assert.ok(disjoint(hit,other));}}
  assert.deepEqual([...seen].sort(),game.level.pieces.filter(p=>!session.state.placements[p.id]).map(p=>p.id).sort());
 }
});

test('cabin rendering derives real state, keeps previews non-mutating and rejects fixed-piece input',async()=>{
 const game=await loadGame('packing:31'),session=game.createSession(),before=game.encode(session),diagram=draw(game,session),cabins=game.rules.cabinsFor(game.level);
 assert.equal(diagram.cabins.length,cabins.length);assert.equal(diagram.cabins[0].allowed,game.rules.cabinTurnStatus(game.level,session.state,0).allowed);
 const fixed=diagram.hits.find(h=>h.type==='fixed-piece');assert.ok(fixed);
 assert.deepEqual(pointAction(game,session,diagram,{hit:fixed,from:center(fixed),to:center(diagram.hits[0]),drag:true,selected:fixed.id}),{});
 const next=game.applyAction(session,{type:'turnCabin',index:0}).session;assert.notEqual(next,session);
 const preview=draw(game,session,{cabinPreview:{index:0,state:next.state}});assert.deepEqual(preview.preview,{index:0,valid:true,reason:null});assert.equal(game.encode(session),before);
 const turned=draw(game,next);assert.equal(turned.cabins[0].turns,1);assert.notDeepEqual(turned.hits.filter(h=>h.type==='fixed-piece'),diagram.hits.filter(h=>h.type==='fixed-piece'));
 assert.deepEqual(draw(game,session,{cabinPreview:{index:0,state:null,reason:'跨舱伙伴阻挡'}}).preview,{index:0,valid:false,reason:'跨舱伙伴阻挡'});
});

test('heavy crew stays selectable while its identity survives every tray page',async()=>{
 const game=await loadGame('packing:33'),session=game.createSession();const heavy=game.level.pieces.find(p=>p.heavy);assert.ok(heavy);
 let hit;for(let page=0;page<draw(game,session).page.pageCount;page++)hit??=draw(game,session,{packingPage:page}).hits.find(h=>h.id===heavy.id);
 assert.ok(hit);assert.equal(hit.heavy,true);assert.equal(pointAction(game,session,draw(game,session),{hit,drag:false}).selected,heavy.id);
 assert.equal(game.applyAction(session,{type:'rotate',id:heavy.id}).session,session);
});

test('12 and 20-piece candidate pages fit the paper and every candidate is reachable',async()=>{
 for(const id of ['jigsaw:01','jigsaw:02','jigsaw:07','jigsaw:21']){const game=await loadGame(id);let session=game.createSession();const seen=new Set(),count=draw(game,session).page.pageCount;
  for(let page=0;page<count;page++){session=game.applyAction(session,{type:'page',page}).session;const diagram=draw(game,session);bounds(diagram);assert.equal(diagram.frame.width/diagram.frame.height,.8);const candidates=diagram.hits.filter(h=>h.type==='piece');assert.equal(candidates.length,diagram.page.ids.length);
   for(const hit of candidates){seen.add(hit.id);assert.ok(hit.x>=diagram.tray.x&&hit.x+hit.w<=diagram.tray.x+diagram.tray.w);assert.ok(hit.w*.8>=44&&hit.h*.8>=44);assert.equal(hitAt(diagram,center(hit)).id,hit.id);for(const other of candidates)if(hit!==other)assert.ok(disjoint(hit,other));}
  }
  assert.deepEqual([...seen].sort(),game.level.trayOrder.slice().sort());
 }
});

test('seven-column convoy board and full arrival order remain within the canvas',async()=>{
 for(const id of ['convoy:01','convoy:02']){const game=await loadGame(id),diagram=draw(game);bounds(diagram);assert.ok(diagram.grid.x>=20);assert.ok(diagram.grid.x+diagram.grid.cols*diagram.grid.u<=340);assert.ok(diagram.order.y>diagram.grid.y+diagram.grid.rows*diagram.grid.u);assert.ok(diagram.order.y+diagram.order.h<=diagram.height);}
});

test('bridge camera changes rendered surfaces without changing rules or obscuring candidate access',async()=>{
 for(const id of ['bridge:01','bridge:02','bridge:03','bridge:04']){const game=await loadGame(id);let session=game.createSession();for(const action of game.level.witness)if(action.type!=='trial')session=game.applyAction(session,action).session;const before=game.encode(session),base=draw(game,session);
  for(const yaw of [0,.7,Math.PI/2,Math.PI,Math.PI*1.7]){const diagram=draw(game,session,{bridgeYaw:yaw});bounds(diagram);assert.equal(diagram.camera.yaw,yaw);const tray=diagram.hits.filter(h=>h.type==='piece'&&!h.placed);assert.equal(tray.length,game.rules.IDS.length);for(const hit of tray){assert.equal(hitAt(diagram,center(hit)).id,hit.id);assert.ok(hit.h*.8>=44);}
   const surface=diagram.hits.filter(h=>h.type==='piece'&&h.placed);assert.ok(surface.length);assert.ok(surface.every(h=>h.polygon?.length===4));const top=surface.at(-1);assert.equal(hitAt(diagram,center(top)).id,top.id);assert.equal(diagram.cells.filter(cell=>cell.anchor).length,9);
   if(yaw)assert.notDeepEqual(surface,base.hits.filter(h=>h.type==='piece'&&h.placed));
  }
  assert.equal(game.encode(session),before);assert.ok(!base.note.includes('中路留空'));
 }
});

test('polygon hits do not select an empty corner of a visible surface bounding box',()=>{
 const surface={type:'piece',id:'A',x:0,y:0,w:40,h:20,polygon:[[0,10],[20,0],[40,10],[20,20]]},diagram={hits:[surface]};assert.equal(hitAt(diagram,{x:1,y:1}),null);assert.equal(hitAt(diagram,{x:20,y:10}),surface);
});


test('signal candidate paging and panned paper keep every card reachable without changing the session',async()=>{
 for(const id of ['signal:01','signal:02']){const game=await loadGame(id),session=game.createSession(),before=game.encode(session),seen=new Set(),count=draw(game,session).page.pageCount;
  for(let page=0;page<count;page++){const paged=game.applyAction(session,{type:'signal-page',page}).session;const diagram=draw(game,paged);bounds(diagram);const candidates=diagram.hits.filter(h=>h.type==='piece'&&!h.placed);for(const hit of candidates){seen.add(hit.id);assert.equal(hitAt(diagram,center(hit)).id,hit.id);assert.ok(hit.w*.8>=44&&hit.h*.8>=44);for(const other of candidates)if(hit!==other)assert.ok(disjoint(hit,other));}}
  assert.deepEqual([...seen].sort(),Object.keys(game.level.deck).filter(id=>!session.state.poses[id]).sort());
  const panned=game.applyAction(session,{type:'pan',dx:3,dy:3}).session,diagram=draw(game,panned);assert.deepEqual(diagram.grid.camera,panned.state.camera);bounds(diagram);assert.equal(game.encode(session),before);
 }
});


test('the introductory two-by-two board retains the complete ship at its source aspect ratio',async()=>{
 const hull={width:768,height:676},calls=[],canvas=context();canvas.drawImage=(...args)=>calls.push(args);const game=await loadGame('packing:01');
 const diagram=drawBoard(canvas,{game,session:game.createSession(),assets:{get:key=>key==='hull'?hull:null},ui:{}});
 const painted=calls.find(call=>call[0]===hull);assert.ok(painted);const [,x,y,w,h]=painted;assert.ok(Math.abs(w/h-hull.width/hull.height)<1e-12);bounds(diagram);
 const spec=PACKING_DRAWING_SPECS.resources.find(r=>r.id==='pk-cabin-single');assert.deepEqual(OPENING_HULL_SPEC,{width:spec.width,height:spec.height,aperture:spec.spec.aperture});
 assert.equal(diagram.aperture.x,x+spec.spec.aperture.x*w);assert.equal(diagram.aperture.y,y+spec.spec.aperture.y*h);assert.equal(diagram.grid.u,Math.min(diagram.aperture.w/2,diagram.aperture.h/2));assert.ok(diagram.grid.x>=diagram.aperture.x&&diagram.grid.x+2*diagram.grid.u<=diagram.aperture.x+diagram.aperture.w);assert.ok(Math.abs(diagram.grid.y-diagram.aperture.y)<1e-8);assert.ok(diagram.grid.x>x&&diagram.grid.x+diagram.grid.cols*diagram.grid.u<x+w);assert.ok(diagram.grid.y>y&&diagram.grid.y+diagram.grid.rows*diagram.grid.u<y+h);assert.ok(y+h<diagram.tray.y);
 const wider=await loadGame('packing:04');calls.length=0;drawBoard(canvas,{game:wider,session:wider.createSession(),assets:{get:key=>key==='hull'?hull:null},ui:{}});assert.ok(!calls.some(call=>call[0]===hull));
});


test('convoy boat identities remain visible and match the named arrival order during movement',async()=>{
 const game=await loadGame('convoy:02'),boat={width:256,height:151};let session=game.createSession();
 function check(ui={}){const labels=[],canvas=context();canvas.fillText=(value,x,y)=>labels.push({value,x,y});const diagram=drawBoard(canvas,{game,session,assets:{get:key=>key==='boat'?boat:null},ui});
  for(const ship of diagram.ships){assert.equal(ship.letter,ship.id.toUpperCase());const label=labels.find(label=>label.value===ship.letter);assert.ok(label,`Missing visible boat ${ship.id}`);assert.ok(label.x>=ship.badge.x&&label.x<=ship.badge.x+ship.badge.w&&label.y>=ship.badge.y&&label.y<=ship.badge.y+ship.badge.h);assert.ok(Math.abs(ship.w/ship.h-boat.width/boat.height)<1e-12);assert.ok(ship.badge.x>=0&&ship.badge.y>=0&&ship.badge.x+ship.badge.w<=diagram.width);}
  game.level.order.forEach((id,i)=>{const name=game.level.ships.find(ship=>ship.id===id).name;assert.ok(labels.some(label=>label.value===`${i+1} · ${id.toUpperCase()} ${name}`));});return diagram;
 }
 const initial=check();assert.deepEqual(initial.ships.map(ship=>ship.id).sort(),game.level.ships.map(ship=>ship.id).sort());
 for(const cells of game.level.solution)session=game.applyAction(session,{type:'stroke',cells}).session;session=game.applyAction(session,{type:'run'}).session;assert.equal(session.state.report.status,'success');
 const moved=check({runFrame:1});assert.ok(moved.ships.some(ship=>{const start=initial.ships.find(first=>first.id===ship.id);return start.cx!==ship.cx||start.cy!==ship.cy;}));
 assert.equal(check({runFrame:session.state.report.frames.length-1}).ships.length,0);
});
