'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { prepareEntropy } = require('../entropy');

test('Mini Game entropy is copied into engine views once, with no fallback on exhaustion', async () => {
  const reports = [];
  let supplied;
  const wx = { getUserCryptoManager: () => ({
    getRandomValues({ length, success }) {
      supplied = Uint8Array.from({ length }, (_, i) => i % 251);
      success({ randomValues: supplied.buffer });
    },
  }) };
  const nativeCrypto = { getRandomValues() { throw new Error('Unavailable in this host'); } };
  const result = await prepareEntropy(wx, nativeCrypto, (...row) => reports.push(row));
  assert.equal(result.source, 'wx.getUserCryptoManager');
  const target = new Uint8Array(1026);
  const view = target.subarray(1, 1025);
  assert.equal(result.crypto.getRandomValues(view), view);
  assert.deepEqual(view, Uint8Array.from({ length: 1024 }, (_, i) => i % 251));
  assert.equal(target[1025], 0);
  assert.ok(supplied.subarray(0, 1024).every(byte => byte === 0));
  result.crypto.getRandomValues(new Uint8Array(3072));
  assert.ok(supplied.every(byte => byte === 0));
  assert.throws(() => result.crypto.getRandomValues(new Uint8Array(1)), /reserve exhausted/);
  assert.equal(reports[0][0], 'engine_entropy_used');
});

test('A missing or invalid secure random response is exposed to the startup diagnostic', async () => {
  const reports = [];
  const wx = { getUserCryptoManager: () => ({
    getRandomValues({ success }) { success({ randomValues: new ArrayBuffer(1) }); },
  }) };
  assert.equal(await prepareEntropy(wx, null, (...row) => reports.push(row)), null);
  assert.match(reports[0][1].message, /length mismatch/);
});
