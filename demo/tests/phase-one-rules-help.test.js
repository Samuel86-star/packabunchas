import test from 'node:test';
import assert from 'node:assert/strict';
import {rulesHelp} from '../phase-one/rules-help.js';
import {loadGame} from '../phase-one/games.js';
import {OPENING_IDS, PRACTICE_IDS} from '../phase-one/opening.js';
import {DEFAULT_SLICE_IDS} from '../phase-one/journey-storage.js';

const content = game => rulesHelp(game).paragraphs.join('\n');

test('all playable slice configurations expose concise free rule references without touching state or solutions', async () => {
  for (const id of new Set([...OPENING_IDS, ...PRACTICE_IDS, ...DEFAULT_SLICE_IDS])) {
    const game = await loadGame(id), session = game.createSession();
    const before = game.encode(session), levelBefore = JSON.stringify(game.level);
    const publicLevel = {...game.level};
    for (const key of ['solution', 'witness', 'hints', 'counterexamples', 'teaching', 'design']) {
      Object.defineProperty(publicLevel, key, {get() { throw Error(`Help accessed ${key}`); }});
    }
    const help = rulesHelp({kind: game.kind, level: Object.freeze(publicLevel),
      get session() { throw Error('Help accessed session'); },
      get rules() { throw Error('Help accessed executable rules'); },
    });
    assert.deepEqual(Object.keys(help).sort(), ['paragraphs', 'title']);
    assert.equal(typeof help.title, 'string');
    assert.ok(help.paragraphs.length >= 3 && help.paragraphs.length <= 5, id);
    assert.ok(help.paragraphs.every(p => typeof p === 'string' && p.length > 0 && p.length <= 150), id);
    assert.match(help.paragraphs.join(''), /免费/);
    assert.match(help.paragraphs.join(''), /不计为辅助完成/);
    assert.equal(game.encode(session), before, id);
    assert.equal(JSON.stringify(game.level), levelBefore, id);
    assert.deepEqual(rulesHelp(game), help, id);
  }
});

test('packing explains only the fixed, heavy and cabin rules present in the configuration', async () => {
  const basic = content(await loadGame('packing:01'));
  assert.match(basic, /全部伙伴/);
  assert.doesNotMatch(basic, /固定|重型|预览转舱|舱锁/);
  const cabin = content(await loadGame('packing:31'));
  assert.match(cabin, /固定.*不能单独移动或收回/);
  assert.match(cabin, /预览转舱.*确认转舱/);
  assert.match(cabin, /跨在舱边.*不能转舱/);
  assert.doesNotMatch(cabin, /重型|舱锁|联动船舱/);
  const heavy = content(await loadGame('packing:33'));
  assert.match(heavy, /重型伙伴可以移动和收回，不能单独转向/);
});

test('jigsaw derives dimensions, initial pieces, rotation and tray paging from each puzzle', async () => {
  const first = content(await loadGame('jigsaw:01'));
  assert.match(first, /3行2列，共6片/);
  assert.match(first, /开局已放好3片/);
  assert.doesNotMatch(first, /上一页|本关有转过方向/);
  const larger = content(await loadGame('jigsaw:21'));
  assert.match(larger, /5行4列，共20片/);
  assert.match(larger, /本关有转过方向/);
  assert.match(larger, /上一页／下一页/);
  assert.doesNotMatch(larger, /开局已放好/);
  for (const text of [first, larger]) {
    assert.match(text, /位置和朝向都正确/);
    assert.match(text, /参考图.*免费/);
    assert.match(text, /已归位的碎片会固定/);
  }
});

test('bridge describes both distinct paths, every piece and the available horizontal controls', async () => {
  const text = content(await loadGame('bridge:03'));
  assert.match(text, /用上全部构件/);
  assert.match(text, /上层实体格/);
  assert.match(text, /下层空格/);
  assert.match(text, /两条路都可转弯/);
  assert.match(text, /水平面转动/);
  assert.match(text, /放置锚点/);
  assert.match(text, /试跑/);
  assert.doesNotMatch(text, /双指|翻面|垂直转动/);
});

test('signal distinguishes exact card count, pairwise seams and whole-group connectivity', async () => {
  const text = content(await loadGame('signal:03'));
  assert.match(text, /恰好7张/);
  assert.match(text, /另外2张/);
  assert.match(text, /不能分成几组/);
  assert.match(text, /恰好接触两格，两对符号分别相同/);
  assert.match(text, /开局已放的卡也可拆开重排/);
  assert.match(text, /纸面没有固定外框/);
  assert.match(text, /点「译读」/);
  assert.doesNotMatch(text, /必须.*[A-I]卡|指定拓扑|填满/);
});

test('convoy explains simultaneous motion and ordering instead of just connecting tracks', async () => {
  const text = content(await loadGame('convoy:02'));
  assert.match(text, /同时出发，每拍前进一格/);
  assert.match(text, /A→B次序归队/);
  assert.match(text, /同拍占同格或迎面交换位置/);
  assert.match(text, /固定旧轨.*不能擦除/);
  assert.match(text, /汇口须从入口驶入/);
  assert.match(text, /不同拍可以共用轨道/);
  assert.match(text, /试运行/);
  assert.doesNotMatch(text, /最多使用/);
});
