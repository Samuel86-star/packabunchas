'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { brotliDecompressSync } = require('node:zlib');

const generated = path.resolve(__dirname, '../../generated/wechat-compatible');
const { startRuntime } = require(path.join(generated, 'runtime-adapter'));
const { createBridge } = require(path.join(generated, 'bridge'));
const config = require(path.join(generated, 'probe.config'));
const read = name => fs.readFileSync(path.join(generated, name));
const viewport = { windowWidth: 390, windowHeight: 844, pixelRatio: 3 };
const host = {
  getWindowInfo: () => viewport,
  getDeviceInfo: () => ({ platform: 'ios' }),
  createCanvas: () => ({ getContext: () => null }),
  getFileSystemManager: () => ({ readFileSync: read }),
};
const wasm = {
  instantiate: (name, imports) => WebAssembly.instantiate(brotliDecompressSync(read(name)), imports),
};

// Match the missing or partial browser APIs in the iPhone log.
delete globalThis.performance;
delete globalThis.screen;
Object.defineProperty(globalThis, 'navigator', { value: { platform: 'iPhone' }, configurable: true });
assert.equal(typeof globalThis.performance, 'undefined');
const events = [];
const bridge = createBridge(host, { log: row => events.push(row) });
const started = Date.now();
let last = 0;
const now = () => { last = Math.max(last, Date.now() - started); return last; };

async function verify() {
  await startRuntime(host, wasm, config, host.createCanvas(), bridge, now);
  const failure = events.find(row => row.event === 'runtime_start_failed');
  assert.equal(failure, undefined, JSON.stringify(failure));
  assert.equal(events.find(row => row.event === 'engine_clock').payload.source, 'Date.now-clamped');
  assert.equal(events.find(row => row.event === 'engine_navigator').payload.source, 'wx.getDeviceInfo');
  assert.equal(globalThis.navigator.userAgent, undefined);
  assert.deepEqual(globalThis.screen, { width: 390, height: 844 });
  const indexOf = name => events.findIndex(row => row.event === name);
  assert(indexOf('engine_project_entered') >= 0);
  assert(indexOf('engine_shell_entered') > indexOf('engine_project_entered'));
  assert(indexOf('loading_frame_drawn') > indexOf('engine_shell_entered'));
  assert(indexOf('engine_main_returned') >= indexOf('loading_frame_drawn'));
  const deadline = Date.now() + 5000;
  while (indexOf('resources_loaded') < 0 && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert(indexOf('smoke_resource_loaded') > indexOf('engine_main_returned'));
  assert(indexOf('resources_loaded') > indexOf('smoke_resource_loaded'));
  console.log('Compatible engine loaded the scene resources with the reduced iPhone host APIs.');
}

verify().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
