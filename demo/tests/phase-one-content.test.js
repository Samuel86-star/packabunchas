import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {auditPhaseOneContent} from '../tools/check-phase-one-content.mjs';
import {phaseOneCatalog} from '../phase-one/catalog.js';
import {DEFAULT_SLICE_IDS} from '../phase-one/journey-storage.js';
import {OPENING_IDS, PRACTICE_IDS} from '../phase-one/opening.js';
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
import {LEVELS as CONVOY_LEVELS} from '../starport-convoy/levels.js';
import {BRIDGE_LEVELS} from '../phase-one/bridge-levels.js';
import {SIGNAL_LEVELS} from '../phase-one/signal-levels.js';
import {JIGSAW_FIXTURES} from '../phase-one/jigsaw-levels.js';

function fixture(overrides = {}) {
  const ids = ['bridge:01', 'bridge:02'];
  const entries = ids.map((id, index) => ({...phaseOneCatalog.get(id), globalNo: index + 1}));
  const load = async id => {
    if (id !== ids[0]) throw Error('No candidate');
    return {id, kind: 'bridge', level: {id}, createSession: () => ({state: {moves: 0}, assisted: false}),
      applyAction: session => ({session}), undoSession: session => session, complete: () => false,
      encode: session => JSON.stringify({id, session}),
      decode: raw => { const saved = JSON.parse(raw); if (saved.id !== id) throw Error('Wrong identity'); return saved.session; }};
  };
  return {entries, configurations: {bridge: [{id: ids[0]}]}, sliceIds: [ids[0]], openingIds: [], practiceIds: [], load, verifyRoute: () => {}, ...overrides};
}
const hasError = (report, code, id) => report.errors.some(error => error.code === code && (id === undefined || error.id === id));

test('real audit derives availability from source configurations and distinguishes slice, candidates and fixtures', async () => {
  const report = await auditPhaseOneContent();
  assert.equal(report.ok, true, JSON.stringify(report.errors));
  assert.equal(report.routeCurrent, true);
  assert.equal(report.entries.length, phaseOneCatalog.entries.length);
  const authoredIds = [...BRIDGE_LEVELS, ...SIGNAL_LEVELS, ...JIGSAW_FIXTURES].map(level => level.id);
  const availableIds = [...PRODUCTION_CAMPAIGN.levels.map(level => `packing:${String(level.id).padStart(2, '0')}`),
    ...CONVOY_LEVELS.map(level => `convoy:${String(level.id).padStart(2, '0')}`), ...authoredIds];
  assert.deepEqual(report.entries.filter(entry => entry.rulesReady).map(entry => entry.id).sort(), availableIds.sort());
  assert.deepEqual(report.entries.filter(entry => entry.developmentSlicePlayable).map(entry => entry.id).sort(), [...DEFAULT_SLICE_IDS].sort());
  assert.deepEqual(report.entries.filter(entry => entry.openingPlayable).map(entry => entry.id).sort(), [...OPENING_IDS].sort());
  assert.deepEqual(report.entries.filter(entry => entry.practicePlayable).map(entry => entry.id).sort(), [...PRACTICE_IDS].sort());
  const uiIds = new Set([...DEFAULT_SLICE_IDS, ...OPENING_IDS, ...PRACTICE_IDS]);
  assert.equal(report.totals.uiPlayable, uiIds.size);
  assert.equal(report.totals.rulesOnly, availableIds.length - uiIds.size);
  assert.equal(report.totals.developmentSlicePlayable, DEFAULT_SLICE_IDS.length);
  assert.equal(report.totals.openingPlayable, OPENING_IDS.length);
  assert.equal(report.totals.practicePlayable, PRACTICE_IDS.length);
  assert.equal(report.totals.notImplemented, phaseOneCatalog.entries.length - availableIds.length);
  assert.equal(report.entries.find(entry => entry.id === 'jigsaw:07').sourceType, 'rule-fixture');
  assert.equal(report.entries.find(entry => entry.id === 'bridge:04').sourceType, 'authored-candidate');
  assert.equal(report.entries.find(entry => entry.id === 'packing:60').sourceType, 'source-campaign');
  assert.equal(report.entries.find(entry => entry.id === 'bridge:05').status, 'not-implemented');
  assert.equal(report.entries.find(entry => entry.id === 'bridge:01').status, 'development-slice-playable');
  assert.equal(report.entries.find(entry => entry.id === 'bridge:02').status, 'opening-playable');
  assert.equal(report.entries.find(entry => entry.id === 'bridge:03').status, 'practice-playable');
  assert.equal(report.entries.find(entry => entry.id === 'signal:04').status, 'practice-playable');
  assert.equal(report.entries.find(entry => entry.id === 'packing:60').status, 'rules-ready');
  assert.match(report.scope, /not visual-ready, native-ready or production-ready/);
  assert.match(report.scope, /not input or art acceptance/);
});

test('opening and practice entries require configurations and do not inflate shared UI coverage', async () => {
  for (const group of ['opening', 'practice']) {
    const missing = await auditPhaseOneContent(fixture({[`${group}Ids`]: ['bridge:02']}));
    assert.equal(missing.ok, false);
    assert(hasError(missing, `${group}-configuration-missing`, 'bridge:02'));
    assert.equal(missing.totals[`${group}Playable`], 0);
    const invalid = await auditPhaseOneContent(fixture({[`${group}Ids`]: ['bridge:01', 'bridge:01', 'bridge:99']}));
    assert(hasError(invalid, `invalid-${group}`));
    assert(hasError(invalid, `${group}-outside-catalog`, 'bridge:99'));
  }
  const shared = await auditPhaseOneContent(fixture({openingIds: ['bridge:01'], practiceIds: ['bridge:01']}));
  assert.equal(shared.ok, true);
  assert.equal(shared.totals.uiPlayable, 1);
  assert.equal(shared.totals.rulesOnly, 0);
  assert.equal(shared.totals.developmentSlicePlayable, 1);
  assert.equal(shared.totals.openingPlayable, 1);
  assert.equal(shared.totals.practicePlayable, 1);
  assert.equal(shared.entries[0].status, 'development-slice-playable');
});

test('CLI emits deterministic JSON, succeeds with planned placeholders and works outside repository cwd', () => {
  const tool = fileURLToPath(new URL('../tools/check-phase-one-content.mjs', import.meta.url));
  const run = () => spawnSync(process.execPath, [tool], {cwd: '/tmp', encoding: 'utf8'});
  const first = run(), second = run();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(first.stdout, second.stdout);
  assert.equal(JSON.parse(first.stdout).ok, true);
});

test('authored configuration load failure is an integrity failure, planned placeholder is not', async () => {
  const baseline = await auditPhaseOneContent(fixture());
  assert.equal(baseline.ok, true);
  assert.equal(baseline.entries[1].status, 'not-implemented');
  const report = await auditPhaseOneContent(fixture({load: async () => { throw Error('Broken import'); }}));
  assert.equal(report.ok, false);
  assert.equal(hasError(report, 'configuration-load-failed', 'bridge:01'), true);
  assert.equal(report.entries[0].rulesReady, false);
  const absent = await auditPhaseOneContent(fixture({load: async () => undefined}));
  assert.equal(hasError(absent, 'configuration-load-failed', 'bridge:01'), true);
});

test('missing mapped source, duplicate configurations and configurations outside catalog are rejected', async () => {
  const mapped = fixture({entries: [{...phaseOneCatalog.get('packing:01'), globalNo: 1}], configurations: {}, sliceIds: ['packing:01'],
    load: async () => { throw Error('Missing'); }});
  const missing = await auditPhaseOneContent(mapped);
  assert.equal(hasError(missing, 'source-configuration-missing'), true);
  assert.equal(hasError(missing, 'slice-configuration-missing'), true);
  const report = await auditPhaseOneContent(fixture({configurations: {bridge: [{id: 'bridge:01'}, {id: 'bridge:01'}, {id: 'bridge:99'}, {id: 'signal:01'}]}}));
  assert.equal(hasError(report, 'duplicate-configuration', 'bridge:01'), true);
  assert.equal(hasError(report, 'configuration-outside-catalog', 'bridge:99'), true);
  assert.equal(hasError(report, 'invalid-configuration-id', 'signal:01'), true);
  assert.equal(report.entries[0].status, 'invalid');
});

test('catalog and slice identities cannot duplicate, escape the route or hide undeclared loadable data', async () => {
  const input = fixture();
  const duplicate = await auditPhaseOneContent({...input, entries: [input.entries[0], {...input.entries[0], globalNo: 2}]});
  assert.equal(hasError(duplicate, 'invalid-catalog'), true);
  assert.equal(duplicate.totals.rulesReady, 0);
  const slice = await auditPhaseOneContent({...input, sliceIds: ['bridge:01', 'bridge:01', 'bridge:99']});
  assert.equal(hasError(slice, 'invalid-slice'), true);
  assert.equal(hasError(slice, 'slice-outside-catalog', 'bridge:99'), true);
  const undeclared = await auditPhaseOneContent({...input, configurations: {bridge: []}});
  assert.equal(hasError(undeclared, 'undeclared-loadable-configuration', 'bridge:01'), true);
});

test('adapter mismatch, missing action method and broken or identity-blind session codecs cannot count as ready', async () => {
  for (const mutate of [
    game => ({...game, id: 'bridge:02'}),
    game => ({...game, kind: 'signal'}),
    game => ({...game, level: {id: 'bridge:02'}}),
    game => ({...game, applyAction: undefined}),
    game => ({...game, decode: () => ({state: {moves: 999}, assisted: false})}),
    game => ({...game, decode: raw => JSON.parse(raw).session}),
  ]) {
    const input = fixture();
    const report = await auditPhaseOneContent({...input, load: async id => mutate(await input.load(id))});
    assert.equal(hasError(report, 'invalid-game-contract', 'bridge:01'), true);
    assert.equal(report.totals.developmentSlicePlayable, 0);
  }
});

test('stale route data fails the audit without attempting regeneration', async () => {
  let checked = 0;
  const report = await auditPhaseOneContent(fixture({verifyRoute: () => { checked++; throw Error('Route metadata is stale; regenerate it'); }}));
  assert.equal(checked, 1);
  assert.equal(report.ok, false);
  assert.equal(report.routeCurrent, false);
  assert.equal(hasError(report, 'route-stale-or-invalid'), true);
});
