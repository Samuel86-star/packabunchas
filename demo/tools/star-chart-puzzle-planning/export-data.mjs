import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { puzzles, states, projectState, initialState, DATA_VERSION } from '../../../assets/art/journal-source/play/star-chart-puzzle/design-data.mjs';
import { validateDesign } from '../../../assets/art/journal-source/play/star-chart-puzzle/design-validation.mjs';
import { hintKey, initialHintLedger, hintRequirement, applyHintEvent, initialSessionFlow, applySessionEvent } from '../../../assets/art/journal-source/play/star-chart-puzzle/design-transactions.mjs';
import { PANELS } from './planning-panels.mjs';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const sourceRoot = 'assets/art/journal-source/play/star-chart-puzzle';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const require = (truth, message) => { if (!truth) throw new Error(message); };

async function info(relative) {
  const bytes = await fs.readFile(root + relative);
  const result = { file: relative, bytes: bytes.length, sha256: hash(bytes) };
  if (relative.endsWith('.png')) Object.assign(result, { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) });
  return result;
}

function hintScenes() {
  const puzzle = puzzles.J21, state = initialState('J21');
  const targets = ['J21-r1c2', 'J21-r0c0', 'J21-r3c3'];
  const [one, two, three] = targets.map(id => hintKey(puzzle, state, id));
  const changedState = { ...state, turns: { ...state.turns, 'J21-r1c2': 2 } };
  const changed = hintKey(puzzle, changedState, 'J21-r1c2');
  const scenes = {};
  const add = (id, status, key, events, options = {}) => {
    let ledger = initialHintLedger('J21');
    for (const event of events) ledger = applyHintEvent(ledger, event);
    const pendingGate = ledger.pending?.gate ?? null;
    scenes[id] = {
      id, kind: 'hint', puzzle: 'J21', stateId: options.stateId ?? 'j21-initial', targetId: options.targetId ?? targets[0],
      status, actions: events, ledger,
      // The requirement is what this step still needs; a pending entitlement means it is already paid for.
      requirement: pendingGate ?? (key ? hintRequirement(ledger, key) : null),
      pendingGate,
      ...(options.shareCard ? { shareCard: options.shareCard } : {}),
    };
  };
  add('commercial-free', 'free', one, [{ type: 'request', key: one }]);
  add('commercial-share', 'share', two, [{ type: 'reveal', key: one }, { type: 'request', key: two }], { targetId: targets[1], shareCard: { title: '拼合星图', text: '一起慢慢拼回这段旅途。', includesAnswer: false } });
  add('commercial-ad', 'ad', three, [{ type: 'reveal', key: one }, { type: 'reward', key: two, gate: 'share' }, { type: 'reveal', key: two }, { type: 'request', key: three }], { targetId: targets[2] });
  add('commercial-pending', 'pending', two, [{ type: 'reveal', key: one }, { type: 'reward', key: two, gate: 'share' }], { targetId: targets[1] });
  add('commercial-reissued', 'reissued', two, [{ type: 'reveal', key: one }, { type: 'reward', key: two, gate: 'share' }, { type: 'interrupt' }, { type: 'resume' }, { type: 'reveal', key: two }], { targetId: targets[1] });
  add('commercial-cancelled', 'cancelled', two, [{ type: 'reveal', key: one }, { type: 'cancel', key: two }], { targetId: targets[1] });
  add('commercial-host-unavailable', 'host-unavailable', three, [{ type: 'reveal', key: one }, { type: 'reward', key: two, gate: 'share' }, { type: 'reveal', key: two }, { type: 'host-unavailable', key: three }], { targetId: targets[2] });
  add('commercial-review', 'review', one, [{ type: 'reveal', key: one }, { type: 'request', key: one }]);
  add('commercial-changed-review', 'changed-board-review', changed, [{ type: 'reveal', key: one }, { type: 'reward', key: two, gate: 'share' }, { type: 'review-after-reward', key: changed }], { stateId: 'j21-index-other' });
  add('commercial-no-valid', 'no-valid-step', null, [{ type: 'request', key: null }]);
  return scenes;
}

function sessionScenes() {
  const scenes = {};
  const add = (id, events, stateId = 'system-before', extra = {}) => {
    let flow = initialSessionFlow();
    const actions = [];
    for (const event of events) {
      // Materialize the receipt identity at the moment it is issued so the scene is replayable.
      const action = event.type === 'save-confirmed'
        ? { ...event, attemptId: flow.attemptId, ...(flow.phase === 'complete' ? { completionId: flow.completionId } : {}) }
        : event;
      flow = applySessionEvent(flow, action);
      actions.push(action);
    }
    scenes[id] = { id, kind: 'session', puzzle: 'J04', stateId, status: id, flow, actions, ...extra };
  };
  // A confirmed write is what advances the recovery point, so each leaving scene records one explicitly.
  add('session-restarted', [{ type: 'edit', board: '7/12' }, { type: 'save-confirmed' }, { type: 'restart-request' }, { type: 'restart-confirm' }]);
  add('session-restart-failed', [{ type: 'edit', board: '7/12' }, { type: 'save-confirmed' }, { type: 'restart-request' }, { type: 'restart-confirm' }, { type: 'save-failed' }]);
  add('session-restored-old', [{ type: 'edit', board: '7/12' }, { type: 'save-confirmed' }, { type: 'restart-request' }, { type: 'restart-confirm' }, { type: 'save-failed' }, { type: 'restore-old' }]);
  add('session-leave', [{ type: 'edit', board: '7/12' }, { type: 'save-confirmed' }, { type: 'edit', board: '8/12' }, { type: 'save-failed' }, { type: 'leave' }], 'system-before', { boardLabel: '7/12' });
  add('session-corrupt', [{ type: 'edit', board: '8/12' }, { type: 'corrupt-open', raw: '{broken-json', attemptId: 9 }]);
  add('completion-pending', [{ type: 'edit', board: '11/12' }, { type: 'save-confirmed' }, { type: 'complete', board: '12/12' }], 'complete-reveal');
  add('completion-unknown', [{ type: 'edit', board: '11/12' }, { type: 'save-confirmed' }, { type: 'complete', board: '12/12' }, { type: 'save-unknown' }], 'complete-reveal');
  add('completion-failed', [{ type: 'edit', board: '11/12' }, { type: 'save-confirmed' }, { type: 'complete', board: '12/12' }, { type: 'save-failed' }], 'complete-reveal');
  add('completion-confirmed', [{ type: 'edit', board: '11/12' }, { type: 'save-confirmed' }, { type: 'complete', board: '12/12' }, { type: 'save-confirmed' }], 'complete-result');
  add('completion-exit-unknown', [{ type: 'edit', board: '11/12' }, { type: 'save-confirmed' }, { type: 'complete', board: '12/12' }, { type: 'save-unknown' }, { type: 'leave' }], 'complete-reveal', { boardLabel: '11/12' });
  add('completion-late', [{ type: 'edit', board: '11/12' }, { type: 'save-confirmed' }, { type: 'complete', board: '12/12' }, { type: 'save-unknown' }, { type: 'save-confirmed' }, { type: 'save-confirmed' }], 'complete-result');
  return scenes;
}

export async function buildExportData() {
  const validation = validateDesign(puzzles, states);
  require(validation.passed, `design validation failed:\n${validation.failures.join('\n')}`);
  const cutRelative = `${sourceRoot}/cut-config.json`;
  const cutBytes = await fs.readFile(root + cutRelative), cutSha256 = hash(cutBytes), cut = JSON.parse(cutBytes);
  require(cut.version === DATA_VERSION, 'cut config and design data versions differ');
  const sources = {};
  for (const puzzle of Object.values(puzzles)) {
    const image = await info(`${sourceRoot}/${puzzle.image}`), cutPuzzle = cut.puzzles[puzzle.id];
    require(cutPuzzle, `${puzzle.id}: missing cut config`);
    require(cutPuzzle.sourceSha256 === image.sha256, `${puzzle.id}: source image hash differs from cut config`);
    require(cutPuzzle.cols === puzzle.cols && cutPuzzle.rows === puzzle.rows, `${puzzle.id}: grid differs`);
    require(same(cutPuzzle.preset, puzzle.preset) && same(cutPuzzle.trayOrder, puzzle.trayOrder), `${puzzle.id}: preset or tray order differs`);
    require(same(cutPuzzle.pieces.map(piece => [piece.id, piece.initialTurn, piece.edges]), puzzle.pieces.map(piece => [piece.id, piece.initialTurn, piece.edges])), `${puzzle.id}: piece identities, turns or edges differ`);
    sources[puzzle.id] = { ...image, version: DATA_VERSION, cutConfigSha256: cutSha256 };
  }
  sources._contracts = await Promise.all([
    `${sourceRoot}/design-data.mjs`, `${sourceRoot}/design-validation.mjs`, `${sourceRoot}/design-transactions.mjs`,
    'demo/tools/star-chart-puzzle-planning/planning-panels.mjs',
    'demo/tools/star-chart-puzzle-planning/export-data.mjs',
    'demo/tools/star-chart-puzzle-planning/render.py', cutRelative,
  ].map(info));
  const transactions = { ...hintScenes(), ...sessionScenes() };
  const statuses = new Set(Object.values(transactions).filter(scene => scene.kind === 'hint').map(scene => scene.status));
  for (const status of ['free', 'share', 'ad', 'pending', 'reissued', 'cancelled', 'host-unavailable', 'review', 'changed-board-review', 'no-valid-step']) require(statuses.has(status), `missing transaction scene: ${status}`);
  return {
    version: DATA_VERSION, puzzles,
    states: Object.fromEntries(states.map(state => [state.id, { ...state, derived: projectState(state) }])),
    transactions, panels: PANELS, sources,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const data = await buildExportData();
    process.stdout.write(`${JSON.stringify(data)}\n`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
