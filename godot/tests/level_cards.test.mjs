import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {allCards, getCard, quota, textCard, validateNotes} from '../../docs/game-design/gameplay/level-cards.mjs';
import {renderBook} from '../../docs/game-design/gameplay/level-book.mjs';

const dir = new URL('../../docs/game-design/gameplay/', import.meta.url);
const cards = allCards();
const lookup = new Map(cards.map(card => [card.code, card]));
const read = name => readFileSync(new URL(name, dir), 'utf8');
const cli = (...args) => spawnSync(process.execPath,
  [fileURLToPath(new URL('../../review/level-design-staging/cards.mjs',dir)), ...args],
  {encoding:'utf8',timeout:15000});

test('每个客户端关号只有一张现行卡，官方入口与隐藏入口分开', () => {
  assert.equal(cards.length, 180);
  assert.equal(lookup.size, cards.length);
  assert.equal(cards.filter(c => !c.hidden).length, 150);
  for (const card of cards) {
    assert.equal(card.hidden, card.code.startsWith('B'));
    assert.equal(card.chapter, Math.ceil(Number(card.code.slice(1))/6));
    assert.ok(card.grids.length && card.layout.length && card.solution.length, card.code);
    assert.ok(!textCard(card).includes('undefined'), card.code);
    assert.match(card.fingerprint, /^[a-f0-9]{64}$/);
  }
});

test('船舱按展示序取盘，按原题身份取设计和存档', () => {
  const notes = JSON.parse(read('packing/level-design.json'));
  for (const [code, key, id] of [['P03','P04',4],['P04','P03',3]]) {
    const card = lookup.get(code);
    assert.equal(card.source,key);
    assert.equal(card.saveId,id);
    assert.equal(card.focus,notes[key].focus);
  }
  assert.equal(lookup.get('P03').solution.length,2);
  assert.equal(lookup.get('P04').solution.length,5);
});

test('提示依各站计数，立交保留本地诊断，星讯合并连续转向', () => {
  for (const [tag,total] of Object.entries({P:156,S:182,J:328,C:930})) {
    const station = cards.filter(c => c.code[0] === tag);
    assert.equal(station.reduce((sum,c) => sum+c.steps,0),total);
    for (const {steps,budget} of station) {
      const {limit,free,share,video} = budget;
      assert.equal(free+share+video,limit);
      assert.ok(limit < steps);
    }
  }
  assert.deepEqual([2,3,4,5].map(t => quota('P',t).limit),[1,1,2,3]);
  assert.deepEqual(quota('C',20),{limit:5,free:2,share:1,video:2});
  assert.ok(lookup.get('S30').steps < lookup.get('S30').solution.length - 1);
  assert.equal(lookup.get('B22').budget,null);
  assert.equal(lookup.get('J21').steps,18);
  assert.equal(lookup.get('J21').solution.filter(s=>s.includes('不转')).length,18);
});

test('两路相通仍要装齐，星讯托盘优先顺序不等于首对演示', () => {
  assert.match(lookup.get('B15').goal,/装齐全部构件/);
  assert.match(lookup.get('S23').rule,/托盘优先展示 C、B/);
  assert.match(lookup.get('S23').gesture,/D 顺转 1 次、B 顺转 1 次，两张合计只扣一次/);
  for (const id of ['S06','S18','S23']) assert.match(lookup.get(id).gesture,/空纸首次演示/);
  assert.doesNotMatch(lookup.get('S30').rule,/托盘优先展示/);
});

test('星港现行题与暂存签批分开，错误关号不能悄悄回退', () => {
  assert.match(cli('c01').stdout,/C01 · 晨雾里的信/);
  assert.match(cli('--staging','C01').stdout,/暂存题卡[\s\S]*先向下，再绕过货箱/);
  assert.match(cli('C60').stdout,/C60 · 舷窗里的一桌饭/);
  assert.equal(cli('--staging','C31').status,1);
  assert.equal(lookup.get('C33').revision,3);
  assert.ok(lookup.get('C43').rule.includes('停靠台'));
  for (const id of ['P00','P31','C61','../C01','J1']) assert.throws(()=>getCard(id));
});

test('缺题、空白解读和陈旧图册均可检出，输出不注入页面脚本', () => {
  const notes = JSON.parse(read('packing/level-design.json'));
  const keys = Object.keys(notes);
  notes.P01.focus = ' ';
  assert.throws(()=>validateNotes(notes,keys),/P01/);
  delete notes.P01;
  assert.throws(()=>validateNotes(notes,keys),/原题标识/);
  const book = read('level-book.html');
  assert.ok(book === renderBook(cards), '运行 level-cards.mjs --check 检查生成物');
  const changed = renderBook([{...cards[0],title:'</script><script>bad()'},...cards.slice(1)]);
  assert.ok(changed !== book && !changed.includes('<script>bad()'));
});
