'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { probeEtc2, selectPack } = require('../bootstrap');

test('ETC2 selection requires a real RGB and RGBA upload and restores the texture binding', () => {
  const previous = {};
  const temporary = {};
  const calls = [];
  const gl = {
    NO_ERROR: 0, COMPRESSED_TEXTURE_FORMATS: 1, TEXTURE_BINDING_2D: 2, TEXTURE_2D: 3,
    getExtension: name => name === 'WEBGL_compressed_texture_etc' ? {} : null,
    getParameter: key => key === 1 ? [0x9274, 0x9278] : previous,
    createTexture: () => temporary,
    bindTexture: (_, texture) => calls.push(texture),
    compressedTexImage2D: (_, level, format, width, height, border, bytes) => calls.push([format, bytes.length]),
    getError: () => 0,
    deleteTexture: texture => calls.push(['delete', texture]),
  };
  assert.equal(probeEtc2(gl, () => {}), true);
  assert.deepEqual(calls, [temporary, [0x9274, 8], [0x9278, 16], previous, ['delete', temporary]]);
  gl.getError = () => 1280;
  assert.equal(probeEtc2(gl, () => {}), false);
});

test('Only the selected texture subpackage loads and ETC2 download failure falls back', async () => {
  const profiles = {
    webp: { subpackage: 'smoke-webp', path: 'art-webp/game.zip' },
    etc2: { subpackage: 'smoke-etc2', path: 'art-etc2/game.zip' },
  };
  const requests = [];
  const host = { loadSubpackage({ name, success, fail }) {
    requests.push(name);
    if (name === 'smoke-etc2') fail({ errMsg: 'offline' });
    else success();
  } };
  assert.equal(await selectPack(host, profiles, false, () => {}), profiles.webp.path);
  assert.deepEqual(requests.splice(0), ['smoke-webp']);
  assert.equal(await selectPack(host, profiles, true, () => {}), profiles.webp.path);
  assert.deepEqual(requests, ['smoke-etc2', 'smoke-webp']);
});
