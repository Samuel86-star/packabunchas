'use strict';

const started = Date.now();
const elapsedMs = () => Date.now() - started;
const wxHost = wx;
const { createBootStatus } = require('./boot-status');
const { createBridge } = require('./bridge');
const { paintStartupScreen } = require('./startup-screen');
const { prepareEntropy } = require('./entropy');
const { loadSubpackage, probeLocalWasm } = require('./bootstrap');
const { startRuntime } = require('./runtime-adapter');
const { saveMirror } = require('./saves');
const { hostAudio } = require('./audio');
const { stationPackLoader } = require('./station-packs');
const { createFrameGate } = require('./frame-gate');
const { createPerformance } = require('./performance');
const { createHintChannels } = require('./hint-channels');
const { createChartImages } = require('./chart-images');
const manifest = require('./production-manifest');
const root = typeof GameGlobal === 'undefined' ? globalThis : GameGlobal;
const log = row => {
  if (!manifest.quietPreview || /failed|error|unavailable|rejection|timeout/i.test(row.event)) {
    console.log('[wechat-stage1b]', JSON.stringify(row));
  }
};
const clock = typeof globalThis.performance?.now === 'function'
  ? globalThis.performance.now.bind(globalThis.performance)
  : (() => { let last = 0; return () => (last = Math.max(last, elapsedMs())); })();
const nativeFrame = typeof requestAnimationFrame === 'function'
  ? requestAnimationFrame.bind(root) : fn => setTimeout(() => fn(clock()), 1000 / 60);
const boot = createBootStatus(wxHost, { elapsedMs, log });
let splash;
let engine;
// Register before the lifecycle bridge so return receipts are durable before
// Godot receives lifecycle_show and reconciles its pending request.
const hints = createHintChannels(wxHost, manifest.hints, (event, value) => {
  gate.wake();
  bridge.report(event, value);
}, {
  externalBusy: () => images.chartImageBusy(),
  onMissingShow() {
    bridge.resumeAfterShare();
    resumeGame();
  },
});
const bridge = createBridge(wxHost, { elapsedMs, onTouch: (name, count) => gate.touch(name, count),
  onWindowResize: () => gate.wake(),
  traceTouches: false, audio: hostAudioProxy(), log(row) {
  if (row.event === 'packing_interaction' || row.event === 'signal_interaction' || row.event === 'chart_interaction') {
    perf.interaction(row.payload, row.event);
    return;
  }
  log(row);
  boot.observe(row);
  if (row.event === 'engine_start_stage') splash?.stage(row.payload.stage);
  if (row.event === 'godot_scene_ready') perf.resetWindow();
  if (manifest.qa && row.event === 'qa_perf_start') perf.startProbe(row.payload.name);
  if (manifest.qa && row.event === 'qa_perf_end') perf.endProbe(row.payload.name);
} });
const traceInteractions = Boolean(manifest.qa || manifest.perfTrace);
const perf = createPerformance(clock, bridge.report, traceInteractions);
let skiffVisible = false;
const gate = createFrameGate({ request: nativeFrame, now: clock,
  sample: (callback, timestamp, active) => perf.frame(callback, timestamp, active),
  onSleep: () => perf.markIdle() });
const audio = hostAudio(wxHost, manifest.audio, bridge.report);
const saves = saveMirror(wxHost, bridge.report);
const images = createChartImages(wxHost, bridge.report, { externalBusy: () => hints.hintChannelBusy() });
const stations = stationPackLoader(wxHost, manifest.stations, bridge.report);

function hostAudioProxy() {
  return {
    setHidden: value => audio.setHidden(value),
    getState: () => audio.getState(),
  };
}

Object.assign(bridge, {
  ...hints,
  traceInteractions,
  chartImageAvailable: images.chartImageAvailable,
  requestChartImage(data, callback) {
    images.requestChartImage(data, status => {
      gate.wake();
      callback(status);
    });
  },
  commitSave: saves.commit,
  flushSaves: saves.flush,
  scheduleSaveRetry(milliseconds, callback) {
    setTimeout(() => {
      gate.wake();
      callback('ready');
    }, milliseconds);
  },
  setFrameActivity(page, busy, skiff) {
    skiffVisible = skiff;
    perf.skiff(skiff);
    if (!manifest.baseline) gate.setActivity(page, busy);
  },
  setRenderMemory: perf.setMemory,
  setAudioPreference: audio.setPreference,
  playAudio: audio.play,
  updateAudio: audio.update,
  stopAudio: audio.stop,
  isStationMounted: stations.isMounted,
  markStationMounted: stations.markMounted,
  prefetchStationPack: stations.prefetch,
  requestStationPack(station, callback) {
    stations.request(station, engine).then(result => {
      gate.wake();
      callback(result);
    });
  },
});
// Only acceptance builds expose a wall-clock driver. Static production pages
// keep their 0 Hz policy; each QA timer/frame request wakes at most one frame.
if (manifest.qa) {
  bridge.wakeQA = () => gate.wake();
  bridge.waitQA = (milliseconds, callback) => setTimeout(() => {
    gate.wake();
    callback();
  }, milliseconds);
}
root.WechatSmoke = bridge;
globalThis.WechatSmoke = bridge;
wxHost.onTouchStart?.(audio.unlock);
wxHost.onHide?.(() => {
  perf.skiff(false, 'background');
  perf.interaction({ phase: 'end', name: 'drag', reason: 'background' });
  saves.flush();
  gate.setHidden(true);
});
function resumeGame() {
  perf.resetWindow();
  perf.skiff(skiffVisible);
  gate.setHidden(false);
}
wxHost.onShow?.(resumeGame);

if (manifest.quietPreview && typeof wxHost.setEnableDebug === 'function') {
  try { wxHost.setEnableDebug({ enableDebug: false }); } catch (_) {}
}

async function start() {
  bridge.report("preview_build", { id: manifest.buildId, source: manifest.source || null });
  try { wxHost.setPreferredFramesPerSecond?.(60); } catch (_) {}
  const progress = { core: 0, engine: 0 };
  const update = key => row => {
    if (Number.isFinite(row.progress)) progress[key] = Math.max(progress[key], row.progress);
    splash?.update({ progress: progress.core * 0.35 + progress.engine * 0.65 });
  };
  const core = loadSubpackage(wxHost, 'core', bridge.report, 30000, update('core'))
    .then(() => { update('core')({ progress: 100 }); return { path: 'core/game.zip' }; }, error => ({ error }));
  const entropy = prepareEntropy(wxHost, globalThis.crypto || root.crypto, bridge.report);
  const wasm = typeof WXWebAssembly !== 'undefined' ? WXWebAssembly : root.WXWebAssembly;
  // Start independent IO before synchronous canvas/context setup. Keep the
  // rejection handled even if canvas setup fails before we await the probe.
  const runtime = probeLocalWasm(wxHost, wasm, bridge.report, 30000, update('engine'))
    .then(() => null, error => error);
  const canvas = wxHost.createCanvas();
  splash = paintStartupScreen(wxHost, canvas, JSON.parse(bridge.getWindowInfoJson()), bridge.report,
    { preserveDrawingBuffer: manifest.baseline === true });
  update('core')({ progress: progress.core });
  const runtimeError = await runtime;
  if (runtimeError) throw runtimeError;
  update('engine')({ progress: 100 });
  await startRuntime(wxHost, wasm, {
    godotWasmPath: 'runtime/godot/game.wasm.br',
    loadOfficialModule: () => require('./godot-engine'),
    requestEngineFrame: gate.request,
    measureGl: perf.attach,
    traceLateLinks: Boolean(manifest.qa || manifest.perfTrace),
    configureEngine(value) {
      engine = value;
      saves.restore(engine);
    },
  }, canvas, bridge, elapsedMs, { startup: splash, entropy: await entropy, pack: core });
}
start().catch(boot.fail).finally(() => splash?.finish());
