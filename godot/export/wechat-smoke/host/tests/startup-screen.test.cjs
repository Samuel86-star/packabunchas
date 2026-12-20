'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { paintStartupScreen, plateViewport } = require('../startup-screen');
const { probeLocalWasm } = require('../bootstrap');

test('foldable covers keep station names and progress inside the safe area', () => {
  for (const [windowWidth, windowHeight] of [[327,327], [460,672], [717,781], [940,665]]) {
    const safe = { left: 0, top: 64, right: windowWidth, bottom: windowHeight - 16, width: windowWidth };
    const [left, top, width, height] = plateViewport({ windowWidth, windowHeight, adjustedSafeArea: safe });
    const zoom = width / 720;
    assert(Math.abs(2 * left + width - windowWidth) < 0.01);
    assert(Math.abs(height - 1656 * zoom) < 0.01);
    assert(top + (176 + 298) * zoom >= safe.top);
    assert(top + (176 + 1109) * zoom <= safe.bottom);
  }
});

test('tablet startup and station cover fill the width without hiding the percentage or lobby plaques', () => {
  for (const [windowWidth, windowHeight] of [[744, 1133], [768, 1024]]) {
    const safe = { left: 0, top: 98, right: windowWidth, bottom: windowHeight - 24, width: windowWidth };
    const [left, top, width, height] = plateViewport({ windowWidth, windowHeight, adjustedSafeArea: safe });
    const scale = width / 720;
    assert.equal(left, 0);
    assert.equal(width, windowWidth);
    assert.equal(height, 1656 * scale);
    assert(top <= 0 && top + height >= windowHeight);
    assert(top + (176 + 298) * scale >= safe.top);
    assert(top + 1285 * scale <= safe.bottom);
  }
});

test('The startup JPEG paints independently of the subpackage and releases GL objects at handoff', async () => {
  const info = { windowWidth: 430, windowHeight: 932, pixelRatio: 3,
    adjustedSafeArea: { left: 0, top: 100, right: 430, bottom: 898, width: 430 } };
  const events = [];
  const image = {};
  let draws = 0;
  let deleted = 0;
  const methods = ['clearColor', 'clear', 'viewport', 'shaderSource', 'compileShader', 'attachShader',
    'deleteShader', 'linkProgram', 'bindTexture', 'useProgram', 'uniform1f', 'texParameteri', 'flush'];
  const gl = Object.fromEntries(methods.map(key => [key, () => {}]));
  Object.assign(gl, {
    createProgram: () => ({}), createShader: () => ({}), createTexture: () => ({}),
    getProgramParameter: () => true, getUniformLocation: () => ({}),
    texImage2D(...args) { assert.equal(args.at(-1), image); },
    drawArrays() { draws++; }, deleteProgram() { deleted++; }, deleteTexture() { deleted++; },
  });
  const canvas = { getContext(api, options) {
    assert.equal(api, 'webgl2');
    assert.equal(options.preserveDrawingBuffer, true);
    return gl;
  } };
  let release;
  const host = {
    createImage: () => image,
    loadSubpackage({ success }) {
      release = success;
      return { onProgressUpdate(update) { update({ progress: 33 }); } };
    },
  };
  const startup = paintStartupScreen(host, canvas, info, event => events.push(event));
  const wasm = { instantiate: async () => ({ instance: { exports: { answer: () => 42 } } }) };
  const probe = probeLocalWasm(host, wasm, event => events.push(event), 500, startup.update);
  assert.equal(image.src, 'startup.jpg');
  assert.deepEqual([canvas.width, canvas.height], [645, 1398]);
  assert.equal(plateViewport(info)[2], 430);
  image.onload();
  assert.equal(draws, 1);
  assert.ok(events.includes('host_startup_painted'));
  assert.ok(!events.includes('subpackage_loaded'));
  release();
  assert.equal(await probe, 42);
  startup.stage('call_main');
  startup.finish();
  startup.update({ progress: 100 });
  assert.equal(draws, 2);
  assert.equal(deleted, 2);
  assert.equal(startup.gl, gl);
});

test('context diagnostics distinguish the first requested attributes from the host result', () => {
  const { contextAttributes } = require('../startup-screen');
  const hostOverride = { getContextAttributes: () => ({ preserveDrawingBuffer: true }) };
  assert.deepEqual(contextAttributes(hostOverride, false),
    { requestedPreserveDrawingBuffer: false, preserveDrawingBuffer: true });
  assert.deepEqual(contextAttributes({}, false),
    { requestedPreserveDrawingBuffer: false, preserveDrawingBuffer: null });
});
