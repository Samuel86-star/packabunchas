'use strict';

// Starts at JS entry, excluding launcher/package download before this script runs.
const clockSource = typeof performance !== 'undefined' && typeof performance.now === 'function'
  ? 'performance.now' : 'Date.now-clamped';
const now = clockSource === 'performance.now' ? () => performance.now() : () => Date.now();
const bootStartedAt = now();
let lastElapsedMs = 0;
const elapsedMs = () => { lastElapsedMs = Math.max(lastElapsedMs, now() - bootStartedAt); return Math.round(lastElapsedMs * 1000) / 1000; };
const { createBootStatus } = require('./boot-status');
const host = typeof wx !== 'undefined' ? wx : null;
const log = row => console.log('[wechat-smoke]', JSON.stringify(row));
const boot = createBootStatus(host, { elapsedMs, log });
try { start(); } catch (error) { boot.fail(error); }

function start() {
  const { createBridge } = require('./bridge');
  const { probeLocalWasm, probeGodotCompile, inspectEnvironment, probeWebGL, probeOfficialShell, probeEtc2, selectPack } = require('./bootstrap');
  const { startRuntime } = require('./runtime-adapter');
  const { paintStartupScreen } = require('./startup-screen');
  const { prepareEntropy } = require('./entropy');
  const { createMusic } = require('./music');
  const probeConfig = require('./probe.config');
  const root = typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis;
  let startup;
  const music = probeConfig.audioPath ? createMusic(host, probeConfig.audioPath, (...args) => bridge.report(...args)) : null;
  const bridge = createBridge(host, { elapsedMs, audio: music, log: row => {
    log(row);
    boot.observe(row);
    if (row.event === 'engine_start_stage') startup?.stage(row.payload.stage);
  } });
  root.WechatSmoke = bridge;
  globalThis.WechatSmoke = bridge;
  bridge.report('environment', { ...inspectEnvironment(globalThis, host), clockSource, engineVariant: probeConfig.engineVariant || 'host-only',
    timingScope: 'JS game.js entry to event; excludes platform launcher and initial download' });

  // This canvas is a clearly labelled host diagnostic, never a screenshot of a Godot scene.
  let draw = () => {};
  boot.advance('canvas');
  const screen = host?.createCanvas();
  if (screen && !probeConfig.loadOfficialModule) {
    try {
      const canvas = screen;
      const ctx = canvas.getContext('2d');
      draw = () => {
        const info = JSON.parse(bridge.getWindowInfoJson());
        const ratio = info.pixelRatio;
        canvas.width = Math.round(info.windowWidth * ratio);
        canvas.height = Math.round(info.windowHeight * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.fillStyle = '#f2e6ce';
        ctx.fillRect(0, 0, info.windowWidth, info.windowHeight);
        ctx.fillStyle = '#423628';
        ctx.font = '16px sans-serif';
        const left = Math.max(20, info.adjustedSafeArea.left + 12);
        const top = Math.max(32, info.adjustedSafeArea.top + 24);
        const lines = ['微信宿主诊断 · 非 Godot 场景', 'Godot 4.7.2 官方 Web shell 待适配', '触摸验证：点按下方四种广告 Mock', 'completed / cancelled / failed / timeout', '结果仅写诊断日志，不发业务奖励'];
        lines.forEach((line, i) => ctx.fillText(line, left, top + i * 30, info.windowWidth - left - 20));
        ['completed', 'cancelled', 'failed', 'timeout'].forEach((label, i) => {
          const y = top + 170 + i * 52;
          ctx.strokeRect(left, y, info.windowWidth - left - 24, 42);
          ctx.fillText(label, left + 12, y + 27);
        });
        bridge.getReports().slice(-3).forEach((row, i) => ctx.fillText(row.event, left, top + 405 + i * 24, info.windowWidth - left - 20));
      };
      bridge.subscribe((json) => {
        const { event, payload } = JSON.parse(json);
        if (event === 'window_resize' || event === 'lifecycle_show') draw();
        if (event !== 'touch_end') return;
        const info = JSON.parse(bridge.getWindowInfoJson());
        const point = payload.changedTouches[0];
        const left = Math.max(20, info.adjustedSafeArea.left + 12);
        const top = Math.max(32, info.adjustedSafeArea.top + 24) + 170;
        if (!point || point.x < left || point.x > info.windowWidth - 24) return;
        const index = Math.floor((point.y - top) / 52);
        if (index < 0 || index > 3 || (point.y - top) % 52 > 42) return;
        bridge.requestReward(['completed', 'cancelled', 'failed', 'timeout'][index], () => draw());
      });
      draw();
    } catch (error) { bridge.report('diagnostic_canvas_error', { message: String(error) }); }
  }

  startup = screen && probeConfig.loadOfficialModule
    ? paintStartupScreen(host, screen, JSON.parse(bridge.getWindowInfoJson()), bridge.report)
    : null;
  if (!startup) probeWebGL(host, bridge.report);
  const wasm = typeof WXWebAssembly !== 'undefined' ? WXWebAssembly : root.WXWebAssembly;
  const entropy = probeConfig.loadOfficialModule
    ? prepareEntropy(host, globalThis.crypto || root.crypto, bridge.report)
    : null;
  const progress = { engine: 0, art: 0 };
  function update(part, value) {
    progress[part] = Math.max(value, progress[part]);
    startup?.update({ progress: progress.engine * 0.6 + progress.art * 0.4 });
  }
  const pack = probeConfig.packProfiles ? selectPack(host, probeConfig.packProfiles,
    probeEtc2(startup?.gl, bridge.report), bridge.report, ({ progress: percent }) => update('art', percent))
    .then(path => { update('art', 100); return { path }; }, error => ({ error })) : null;
  const engineProgress = pack ? ({ progress: percent }) => update('engine', percent) : startup?.update;
  probeLocalWasm(host, wasm, bridge.report, undefined, engineProgress)
    .then(async () => {
      if (pack) update('engine', 100);
      if (!probeConfig.godotWasmPath) return;
      if (probeConfig.diagnoseOfficialShell) {
        await probeGodotCompile(wasm, probeConfig.godotWasmPath, bridge.report);
        await probeOfficialShell(() => probeConfig.loadOfficialModule().smokeEngine, bridge.report);
      }
      await startRuntime(host, wasm, probeConfig, screen, bridge, elapsedMs, { startup, entropy: await entropy, pack });
    })
    .catch((error) => bridge.report('wx_wasm_probe_failed', { message: String(error) }))
    .finally(() => {
      startup?.finish();
      if (!probeConfig.loadOfficialModule) {
        boot.ready(false);
        draw();
      }
    });
}
