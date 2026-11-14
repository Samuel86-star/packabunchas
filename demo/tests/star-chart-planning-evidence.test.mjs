import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildExportData } from '../tools/star-chart-puzzle-planning/export-data.mjs';
import { initialState, replayTransition } from '../../assets/art/journal-source/play/star-chart-puzzle/design-data.mjs';
import { initialHintLedger, applyHintEvent, initialSessionFlow, applySessionEvent, hintKey, hintRequirement } from '../../assets/art/journal-source/play/star-chart-puzzle/design-transactions.mjs';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-planning-evidence-'));
let data, manifest;

function replayState(state, actions) {
  return actions.reduce((current, action) => replayTransition(current, action), initialState(state.puzzle));
}

function semantic(state) {
  const keys = ['puzzle', 'placed', 'turns', 'page', 'selected', 'history', 'revision', 'hint', 'assisted', 'drag', 'overlay', 'guidePage', 'teaching', 'teachingMode', 'error', 'save', 'phase', 'routeExit'];
  return Object.fromEntries(keys.map(key => [key, state[key]]));
}

function stateChains(states) {
  const chains = {}, queue = [];
  for (const [id, state] of Object.entries(states)) {
    if (state.setup) { chains[id] = state.setup; queue.push(id); }
  }
  while (queue.length) {
    const source = queue.shift();
    for (const edge of states[source].transitions) {
      if (!(edge.to in chains)) {
        chains[edge.to] = [...chains[source], edge.input];
        queue.push(edge.to);
      }
    }
  }
  return chains;
}

before(async () => {
  const result = spawnSync(process.env.PYTHON ?? 'python', ['-B', 'demo/tools/star-chart-puzzle-planning/render.py', '--output', temp], { cwd: process.cwd(), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  data = await buildExportData();
  manifest = JSON.parse(fs.readFileSync(path.join(temp, 'lowfi-manifest.json'), 'utf8'));
});

after(() => { fs.rmSync(temp, { recursive: true, force: true }); });

test('every manifest frame has a replayable gameplay state chain', () => {
  const chains = stateChains(data.states);
  for (const file of manifest.files) {
    for (const frame of file.frames) {
      const expected = data.states[frame.stateId];
      assert.ok(expected, frame.id);
      const actual = replayState(expected, frame.stateActions);
      assert.deepEqual(semantic(actual), semantic(expected), frame.id);
      assert.deepEqual(frame.stateActions, chains[frame.stateId], frame.id);
    }
  }
});

test('transaction frames replay independently to their exact ledger or session flow', () => {
  for (const file of manifest.files) {
    for (const frame of file.frames.filter(frame => frame.transactionId)) {
      const scene = data.transactions[frame.transactionId];
      assert.ok(scene, frame.id);
      if (scene.kind === 'hint') {
        const ledger = scene.actions.reduce((current, action) => applyHintEvent(current, action), initialHintLedger(scene.ledger.levelId));
        assert.deepEqual(ledger, scene.ledger, frame.id);
      } else {
        const flow = scene.actions.reduce((current, action) => applySessionEvent(current, action), initialSessionFlow());
        assert.deepEqual(flow, scene.flow, frame.id);
      }
      assert.ok(frame.stateId && frame.stateActions && frame.transactionActions);
    }
  }
});

test('guide close actions return to the declared state rather than the crop source', () => {
  for (const frame of manifest.files.find(file => file.file === 'session-menu/gameplay-guide-lowfi.png').frames) {
    const source = data.states[frame.stateId];
    const expected = data.states[frame.guide.closeStateId];
    const closed = frame.guide.returnActions.reduce((current, action) => replayTransition(current, action), replayState(source, frame.stateActions));
    assert.deepEqual(semantic(closed), semantic(expected), frame.id);
    assert.equal(closed.overlay, null, frame.id);
  }
});

test('real design rotations inherit the revealed entitlement without a second charge', () => {
  const before = data.states['hint-turn-3'], after = data.states['hint-turn-2'];
  const target = 'J21-r4c0';
  const previousKey = hintKey(data.puzzles.J21, before, target), key = hintKey(data.puzzles.J21, after, target);
  assert.notEqual(previousKey, key);
  let ledger = applyHintEvent(initialHintLedger('J21'), { type: 'reveal', key: previousKey });
  ledger = applyHintEvent(ledger, { type: 'rotate-revealed', previousKey, key });
  assert.equal(hintRequirement(ledger, key), 'review');
  const reviewed = applyHintEvent(ledger, { type: 'reveal', key });
  assert.equal(reviewed.revealedKeys.length, 1);
  assert.deepEqual(reviewed.revealedAliases[key], previousKey);
  assert.deepEqual(semantic(replayTransition(before, { type: 'rotate' })), semantic(after));
  const placed = { ...after, placed: [...after.placed, target] };
  const placedKey = hintKey(data.puzzles.J21, placed, target);
  const rejected = applyHintEvent(ledger, { type: 'rotate-revealed', previousKey: key, key: placedKey });
  assert.equal(hintRequirement(rejected, placedKey), 'share');
});
