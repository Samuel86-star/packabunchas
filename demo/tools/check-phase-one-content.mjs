import {spawnSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {createRouteCatalog, phaseOneCatalog} from '../phase-one/catalog.js';
import {loadGame} from '../phase-one/games.js';
import {DEFAULT_SLICE_IDS} from '../phase-one/journey-storage.js';
import {OPENING_IDS, PRACTICE_IDS} from '../phase-one/opening.js';
import {PRODUCTION_CAMPAIGN} from '../production-campaign.js';
import {LEVELS as CONVOY_LEVELS} from '../starport-convoy/levels.js';
import {BRIDGE_LEVELS} from '../phase-one/bridge-levels.js';
import {SIGNAL_LEVELS} from '../phase-one/signal-levels.js';
import {JIGSAW_FIXTURES} from '../phase-one/jigsaw-levels.js';

const sources = {
  packing: PRODUCTION_CAMPAIGN.levels,
  convoy: CONVOY_LEVELS,
  bridge: BRIDGE_LEVELS,
  signal: SIGNAL_LEVELS,
  jigsaw: JIGSAW_FIXTURES,
};
const sourceTypes = {packing: 'source-campaign', convoy: 'source-campaign', bridge: 'authored-candidate', signal: 'authored-candidate', jigsaw: 'rule-fixture'};
const sourceId = (kind, level) => ['packing', 'convoy'].includes(kind)
  ? `${kind}:${String(level.id).padStart(2, '0')}` : level.id;

function checkRoute() {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('./generate-phase-one-route.mjs', import.meta.url)), '--check'], {encoding: 'utf8'});
  if (result.error || result.status !== 0) throw Error(result.error?.message ?? result.stderr.trim());
}

// Build-time evidence only: never writes route data or reads player storage.
// Injectable inputs exercise integrity failures without modifying authored data.
export async function auditPhaseOneContent({entries = phaseOneCatalog.entries, configurations = sources,
  sliceIds = DEFAULT_SLICE_IDS, openingIds = OPENING_IDS, practiceIds = PRACTICE_IDS, load = loadGame, verifyRoute = checkRoute} = {}) {
  const errors = [];
  const fail = (code, id, detail) => errors.push({code, id, detail});
  let routeCurrent = true, catalogValid = true;
  try { await verifyRoute(); }
  catch (error) { routeCurrent = false; fail('route-stale-or-invalid', null, error.message); }
  try { createRouteCatalog(entries); }
  catch (error) { catalogValid = false; fail('invalid-catalog', null, error.message); }
  const catalogIds = new Set(entries.map(entry => entry.id));
  const configs = new Map();
  for (const [kind, levels] of Object.entries(configurations)) {
    for (const level of levels) {
      const id = sourceId(kind, level);
      if (!Object.hasOwn(sourceTypes, kind) || typeof id !== 'string' || !new RegExp(`^${kind}:\\d{2}$`).test(id) || Number(id.split(':')[1]) < 1 ||
        (['packing', 'convoy'].includes(kind) && !Number.isSafeInteger(level.id))) {
        fail('invalid-configuration-id', id ?? null, `Invalid source identity for ${kind}`);
        continue;
      }
      if (configs.has(id)) fail('duplicate-configuration', id, 'Multiple source configurations share this identity');
      else configs.set(id, {kind, level});
      if (!catalogIds.has(id)) fail('configuration-outside-catalog', id, 'Source configuration has no route slot');
    }
  }
  const slice = new Set(sliceIds), opening = new Set(openingIds), practice = new Set(practiceIds);
  for (const [name, ids, selected] of [['slice', sliceIds, slice], ['opening', openingIds, opening], ['practice', practiceIds, practice]]) {
    if ((name === 'slice' && !ids.length) || selected.size !== ids.length) fail(`invalid-${name}`, null, 'Development coverage must contain unique identities; the default slice cannot be empty');
    for (const id of selected) {
      if (!catalogIds.has(id)) fail(`${name}-outside-catalog`, id, 'Development coverage identity has no route slot');
      if (!configs.has(id)) fail(`${name}-configuration-missing`, id, 'Development coverage requires a source configuration');
    }
  }

  const results = [];
  for (const entry of entries) {
    const config = configs.get(entry.id);
    const reasons = [];
    if (entry.sourceId && !config) fail('source-configuration-missing', entry.id, 'Mapped source level is missing');
    let game, rulesReady = false;
    try {
      game = await load(entry.id);
      if (!game) throw Error('Dispatcher returned no game');
    }
    catch (error) {
      if (config) fail('configuration-load-failed', entry.id, error.message);
    }
    if (!config && game) fail('undeclared-loadable-configuration', entry.id, 'Dispatcher loads a configuration absent from the inspected sources');
    if (config && game) {
      try {
        if (game.id !== entry.id || game.kind !== entry.kind || game.level?.id !== config.level.id) throw Error('Dispatcher or level identity does not match its source');
        for (const method of ['createSession', 'applyAction', 'undoSession', 'complete', 'encode', 'decode']) {
          if (typeof game[method] !== 'function') throw Error(`Missing adapter method: ${method}`);
        }
        const session = game.createSession(), encoded = game.encode(session);
        if (typeof encoded !== 'string' || !isDeepStrictEqual(game.decode(encoded), session)) throw Error('Initial session does not roundtrip');
        if (game.complete(session) !== false) throw Error('Initial session is already complete or has an invalid completion result');
        // Roundtrip alone would let an identity-blind decoder pass.
        const wrongIdentity = {...JSON.parse(encoded), id: '__content-audit-wrong-identity__'};
        let rejected = false;
        try { game.decode(JSON.stringify(wrongIdentity)); } catch { rejected = true; }
        if (!rejected) throw Error('Decoder accepts a different level identity');
        rulesReady = true;
      } catch (error) { fail('invalid-game-contract', entry.id, error.message); }
    }
    const entryErrors = errors.filter(error => error.id === entry.id);
    if (!catalogValid || entryErrors.length) rulesReady = false;
    const developmentSlicePlayable = rulesReady && slice.has(entry.id);
    const openingPlayable = rulesReady && opening.has(entry.id), practicePlayable = rulesReady && practice.has(entry.id);
    const uiPlayable = developmentSlicePlayable || openingPlayable || practicePlayable;
    const status = !catalogValid || entryErrors.length ? 'invalid'
      : developmentSlicePlayable ? 'development-slice-playable' : openingPlayable ? 'opening-playable'
      : practicePlayable ? 'practice-playable' : rulesReady ? 'rules-ready' : 'not-implemented';
    if (!config) reasons.push('No configuration in the current source arrays; route metadata alone is not implementation.');
    if (config) reasons.push(sourceTypes[config.kind]);
    if (rulesReady) reasons.push('Adapter identity, action API and initial session codec checks passed.');
    if (developmentSlicePlayable) reasons.push('Included in DEFAULT_SLICE_IDS; development browser slice only.');
    if (openingPlayable) reasons.push('Included in OPENING_IDS; separate sixteen-station development browser route.');
    if (practicePlayable) reasons.push('Included in PRACTICE_IDS; explicit development practice entry.');
    if (rulesReady && !uiPlayable) reasons.push('Not included in a declared development browser entry.');
    reasons.push(...entryErrors.map(error => `${error.code}: ${error.detail}`));
    results.push({id: entry.id, kind: entry.kind, globalNo: entry.globalNo, sourceType: config ? sourceTypes[config.kind] : null,
      configurationAvailable: Boolean(config), rulesReady, inDevelopmentSlice: slice.has(entry.id), developmentSlicePlayable,
      inOpening: opening.has(entry.id), openingPlayable, inPractice: practice.has(entry.id), practicePlayable, uiPlayable, status, reasons});
  }
  const count = items => ({catalogEntries: items.length, configurations: items.filter(item => item.configurationAvailable).length,
    rulesReady: items.filter(item => item.rulesReady).length, developmentSlicePlayable: items.filter(item => item.developmentSlicePlayable).length,
    openingPlayable: items.filter(item => item.openingPlayable).length, practicePlayable: items.filter(item => item.practicePlayable).length,
    uiPlayable: items.filter(item => item.uiPlayable).length,
    rulesOnly: items.filter(item => item.status === 'rules-ready').length,
    notImplemented: items.filter(item => item.status === 'not-implemented').length, invalid: items.filter(item => item.status === 'invalid').length});
  return {schema: 1, ok: errors.length === 0, routeCurrent,
    scope: 'Phase-one configuration, adapter and declared development browser coverage; rules-ready is not visual-ready, native-ready or production-ready. UI coverage is entry membership with a valid adapter, not input or art acceptance.',
    unchecked: ['solution replay and mechanism necessity', 'browser input acceptance', 'visual acceptance', 'native device behavior', 'production route integration', 'human playtest'],
    sliceIds: [...sliceIds], openingIds: [...openingIds], practiceIds: [...practiceIds], totals: count(results),
    byKind: Object.fromEntries(Object.keys(sourceTypes).map(kind => [kind, count(results.filter(item => item.kind === kind))])),
    entries: results, errors};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const report = await auditPhaseOneContent();
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = report.ok ? 0 : 1;
  } catch (error) {
    console.log(JSON.stringify({schema: 1, ok: false, errors: [{code: 'audit-failed', id: null, detail: error.message}]}, null, 2));
    process.exitCode = 1;
  }
}
