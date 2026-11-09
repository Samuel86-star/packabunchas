import test from 'node:test';
import assert from 'node:assert/strict';
import { initialTracks, applyStroke, validateTracks, simulate } from '../starport-convoy/model.js';

const example = {
  w: 7, h: 4, ships: [{ id: 'a', x: 0, y: 2 }, { id: 'b', x: 4, y: 0 }], order: ['a', 'b'], exit: { x: 6, y: 2 }, blocks: [],
  fixed: { '0,2': 2, '1,2': 10, '2,2': 10, '3,2': 10, '5,2': 10, '6,2': 8 },
  junctions: { '4,2': { inputs: ['N', 'W'], output: 'E' } }, initial: {}, budget: null,
};
function draw(level, ...paths) {
  let tracks = initialTracks(level);
  for (const path of paths) {
    const result = applyStroke(level, tracks, path);
    assert.equal(result.ok, true, JSON.stringify(result));
    tracks = result.tracks;
  }
  return tracks;
}

test('planned example: direct loses order, short detour collides, long detour succeeds', () => {
  const direct = simulate(example, draw(example, [[4,0],[4,1],[4,2]]));
  assert.equal(direct.error.code, 'order');
  assert.equal(direct.error.tick, 4);
  assert.equal(direct.frames.at(-1).tick, 3);
  assert.deepEqual(direct.arrivals, []);
  const short = simulate(example, draw(example, [[4,0],[5,0],[5,1],[4,1],[4,2]]));
  assert.equal(short.error.code, 'collision');
  assert.equal(short.error.tick, 4);
  assert.deepEqual(short.error.cells, [[4,2]]);
  const long = simulate(example, draw(example, [[4,0],[5,0],[6,0],[6,1],[5,1],[4,1],[4,2]]));
  assert.equal(long.status, 'success');
  assert.equal(long.ticks, 8);
  assert.deepEqual(long.arrivals, ['a', 'b']);
  assert.deepEqual(long.frames[6].arrivals, ['a']);
});

test('stroke reuses ports, refuses third port, fixed changes and over-budget atomically', () => {
  const l = { w: 4, h: 3, ships: [{id:'a',x:0,y:1}], order:['a'], exit:{x:3,y:1}, blocks:[], fixed:{'2,1':10}, budget:3, initial:{} };
  const start = draw(l, [[0,1],[1,1],[2,1],[3,1]]);
  assert.deepEqual(start, {'0,1':2,'1,1':10,'3,1':8});
  const snapshot = structuredClone(start);
  for (const [path, code] of [[[[1,1],[1,0]], 'degree'], [[[2,1],[2,0]], 'fixed'], [[[0,0],[1,0]], 'budget']]) {
    const result = applyStroke(l, start, path);
    assert.equal(result.code, code);
    assert.deepEqual(start, snapshot);
    assert.deepEqual(result.tracks, snapshot);
  }
  assert.deepEqual(draw(l, [[0,1],[1,1],[2,1],[3,1]], [[0,1],[1,1]]), start);
});

test('erasing removes reciprocal editable ports but cannot erase fixed and never mutates input', () => {
  const l = { w:4,h:2,ships:[{id:'a',x:0,y:0}],order:['a'],exit:{x:3,y:0},fixed:{'2,0':10},blocks:[],initial:{} };
  const tracks = draw(l, [[0,0],[1,0],[2,0],[3,0]]);
  const result = applyStroke(l, tracks, [[1,0]], {erase:true});
  assert.deepEqual(result.tracks, {'3,0':8});
  assert.deepEqual(tracks, {'0,0':2,'1,0':10,'3,0':8});
  assert.equal(applyStroke(l, tracks, [[1,0],[2,0]], {erase:true}).code, 'fixed');
  assert.equal(simulate(l, result.tracks).error.code, 'broken');
});

test('same destination and opposite swaps fail before committing; following is legal', () => {
  const base = {w:4,h:2,ships:[{id:'a',x:0,y:0},{id:'b',x:1,y:0}],order:['a','b'],exit:{x:3,y:0},blocks:[],fixed:{},initial:{}};
  const swap = simulate(base, {'0,0':2,'1,0':8});
  assert.equal(swap.error.code, 'collision');
  assert.equal(swap.frames.length, 1);
  const merge = {...base, ships:[{id:'a',x:0,y:0},{id:'b',x:1,y:1}], exit:{x:3,y:0}, junctions:{'1,0':{inputs:['W','S'],output:'E'}}};
  const collision = simulate(merge, {'0,0':2,'1,1':1,'2,0':10,'3,0':8});
  assert.equal(collision.error.code, 'collision');
  const follow = {...example, ships:[{id:'a',x:0,y:2},{id:'b',x:5,y:0}], order:['b','a']};
  const result = simulate(follow, draw(follow, [[5,0],[5,1],[4,1],[4,2]]));
  assert.equal(result.status, 'success');
  assert.deepEqual(result.arrivals, ['b','a']);
  assert.deepEqual(result.frames[4].boats.map(b => [b.x,b.y]), [[4,2],[5,2]]);
  assert.deepEqual(result.frames[5].arrivals, ['b']);
  assert.deepEqual(result.frames[6].arrivals, ['b','a']);
});

test('reverse junction, dead end and repeat state terminate with useful errors', () => {
  const reverse = {w:3,h:2,ships:[{id:'a',x:2,y:0}],order:['a'],exit:{x:0,y:1},junctions:{'1,0':{inputs:['W','S'],output:'E'}},fixed:{},blocks:[],initial:{}};
  assert.equal(simulate(reverse, {'2,0':8}).error.code, 'broken');
  const loop = {w:4,h:3,ships:[{id:'a',x:0,y:1}],order:['a'],exit:{x:3,y:2},junctions:{'1,1':{inputs:['W','N'],output:'E'}},fixed:{},blocks:[],initial:{}};
  const tracks = draw(loop, [[0,1],[1,1],[2,1],[2,0],[1,0]], [[1,0],[1,1]]);
  const result = simulate(loop, tracks);
  assert.equal(result.error.code, 'cycle');
  assert.ok(result.ticks > 0);
});

test('malformed track and level data fail without mutating inputs', () => {
  assert.equal(validateTracks(example, {'01,2':2}).ok, false);
  assert.equal(validateTracks(example, {'4,2':1}).ok, false);
  assert.equal(simulate({...example, order:['a','a']}, {}).error.code, 'invalid');
  assert.equal(applyStroke(example, {}, [[4,0]], null).code, 'invalid');
  assert.equal(applyStroke(example, {}, [[4,0],[6,0]]).code, 'stroke');
  assert.equal(applyStroke(example, {}, [[4,0],[4,1],[4,0]]).code, 'stroke');
  assert.deepEqual(initialTracks({...example, initial:{'4,0':4}}), {'4,0':4});
});

test('simultaneous broken path and collision are both marked and no move commits', () => {
  const l = {w:4,h:4, ships:[{id:'a',x:0,y:1},{id:'b',x:1,y:0},{id:'c',x:3,y:3}], order:['a','b','c'], exit:{x:3,y:2}, blocks:[], junctions:{'1,1':{inputs:['W','N'],output:'E'}}};
  const result = simulate(l, {'0,1':2,'1,0':4,'3,3':2});
  assert.equal(result.error.code, 'broken');
  assert.equal(result.error.tick, 1);
  assert.deepEqual(new Set(result.error.cells.map(String)), new Set(['4,3','1,1']));
  assert.equal(result.frames.length, 1);
  assert.deepEqual(result.arrivals, []);
});

test('a valid arrival is not committed while another boat has a broken move', () => {
  const l = {w:3,h:3, ships:[{id:'a',x:1,y:0},{id:'b',x:0,y:2}],order:['a','b'],exit:{x:1,y:1},blocks:[]};
  const result = simulate(l, {'1,0':4,'1,1':1,'0,2':8});
  assert.equal(result.error.code, 'broken');
  assert.deepEqual(result.arrivals, []);
  assert.equal(result.frames.length, 1);
  assert.equal(result.frames[0].boats.find(b => b.id === 'a').arrived, false);
});

test('ship array order does not affect success or failure replay', () => {
  for (const path of [[[4,0],[4,1],[4,2]], [[4,0],[5,0],[5,1],[4,1],[4,2]], [[4,0],[5,0],[6,0],[6,1],[5,1],[4,1],[4,2]]]) {
    const tracks = draw(example, path);
    assert.deepEqual(simulate(example, tracks), simulate({...example, ships:[...example.ships].reverse()}, tracks));
  }
});

test('inherited track and junction properties cannot create rails or change editor results', () => {
  const l = {w:3,h:2, ships:[{id:'a',x:0,y:0}],order:['a'],exit:{x:2,y:0},blocks:[], junctions:Object.create({'1,0':{inputs:['W','N'],output:'E'}})};
  const inherited = Object.create({'0,0':2,'1,0':10,'2,0':8});
  assert.equal(validateTracks(l, inherited).ok, true);
  assert.equal(simulate(l, inherited).error.code, 'broken');
  assert.equal(simulate(l, inherited).error.tick, 1);
  const edited = applyStroke(l, inherited, [[0,0],[1,0],[2,0]]);
  assert.equal(edited.ok, true);
  assert.deepEqual(edited.tracks, {'0,0':2,'1,0':10,'2,0':8});
  assert.equal(simulate(l, edited.tracks).status, 'success');
});

test('zero budget, unsafe dimensions, and missing source track are handled explicitly', () => {
  const l = {w:3,h:1, ships:[{id:'a',x:0,y:0}], order:['a'],exit:{x:2,y:0},blocks:[],budget:0};
  assert.equal(simulate(l, {}).error.code, 'broken');
  assert.equal(applyStroke(l, {}, [[0,0],[1,0]]).code, 'budget');
  assert.equal(simulate(l, {'0,0':2}).error.code, 'budget');
  const fixed = {...l, fixed:{'0,0':2,'1,0':10,'2,0':8}};
  assert.equal(simulate(fixed, {}).status, 'success');
  assert.equal(simulate({...l, w:Number.MAX_SAFE_INTEGER + 1}, {}).error.code, 'invalid');
});

test('a boat facing the output of a junction fails before it can enter in reverse', () => {
  const l = {w:4,h:3,ships:[{id:'a',x:0,y:1},{id:'b',x:2,y:1}],order:['a','b'],exit:{x:3,y:2},blocks:[],junctions:{'1,1':{inputs:['W','N'],output:'E'}}};
  const result = simulate(l, {'0,1':2,'2,1':8});
  assert.equal(result.error.code, 'broken');
  assert.deepEqual(result.error.cells, [[1,1]]);
  assert.equal(result.frames.length, 1);
});

test('seeded small track layouts terminate deterministically and never mutate input', () => {
  const l = {w:3,h:3,ships:[{id:'a',x:0,y:0},{id:'b',x:2,y:2}],order:['a','b'],exit:{x:2,y:0},blocks:[]};
  const masks = [0,1,2,4,8,3,5,9,6,10,12];
  let seed = 17183;
  const rand = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; };
  for (let i = 0; i < 500; i++) {
    const tracks = {};
    for (let y=0;y<3;y++) for (let x=0;x<3;x++) {
      const endpoint = (x===0 && y===0) || (x===2 && (y===0 || y===2));
      const mask = masks[rand(endpoint ? 5 : masks.length)];
      if (mask) tracks[`${x},${y}`] = mask;
    }
    const before = structuredClone(tracks), result = simulate(l, tracks);
    assert.deepEqual(simulate(l, tracks), result);
    assert.deepEqual(tracks, before);
    assert.ok(['success','failure'].includes(result.status));
    assert.ok(result.frames.length <= 9 * 9 * 5 * 5 * 3 + 1);
    assert.equal(result.ticks, result.frames.at(-1).tick);
  }
});


test('removing a rail next to a fixed section leaves the fixed section intact and reports the gap', () => {
  const l = {w:4,h:1,ships:[{id:'a',x:0,y:0}],order:['a'],exit:{x:3,y:0},blocks:[],fixed:{'0,0':2,'1,0':10}};
  const original = draw(l, [[0,0],[1,0],[2,0],[3,0]]);
  const result = applyStroke(l, original, [[2,0]], {erase:true});
  assert.equal(result.ok, true);
  assert.deepEqual(l.fixed, {'0,0':2,'1,0':10});
  const run = simulate(l, result.tracks);
  assert.equal(run.error.code, 'broken');
  assert.equal(run.error.tick, 2);
  assert.deepEqual(run.error.cells, [[2,0]]);
  assert.deepEqual(run.frames.at(-1).boats.map(b => [b.x,b.y]), [[1,0]]);
});

test('polluted Object prototype cannot add track ports during a stroke', () => {
  const l = {w:3,h:2,ships:[{id:'a',x:0,y:0}],order:['a'],exit:{x:2,y:0},blocks:[]};
  Object.defineProperty(Object.prototype, '1,0', {value:15, configurable:true});
  try {
    const result = applyStroke(l, {}, [[0,0],[1,0],[2,0]]);
    assert.equal(result.ok, true);
    assert.deepEqual(result.tracks, {'0,0':2,'1,0':10,'2,0':8});
    assert.equal(simulate(l, result.tracks).status, 'success');
  } finally {
    delete Object.prototype['1,0'];
  }
});
