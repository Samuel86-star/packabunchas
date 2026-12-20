'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { createChartImages } = require('../host/chart-images');
const { createHintChannels } = require('../host/hint-channels');

const jpeg = readFileSync(path.join(__dirname, '../../wechat-smoke/host/startup.jpg'));
const encoded = jpeg.toString('base64');
const root = 'wxfile://usr';

function fixture(files = new Map()) {
  const shares = [], events = [], results = [];
  const timers = new Set();
  const fs = {
    readdirSync(dir) { return [...files.keys()].map(name => name.slice(dir.length + 1).split('/')[0]); },
    writeFileSync(name, data, encoding) { files.set(name, Buffer.from(data, encoding)); },
    unlinkSync(name) { files.delete(name); },
  };
  const wx = {
    env: { USER_DATA_PATH: root },
    getFileSystemManager: () => fs,
    showShareImageMenu: args => shares.push(args),
  };
  const options = {
    setTimeout(fn) { timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const host = createChartImages(wx, (event, value) => events.push([event, value]), options);
  function request(data = encoded) {
    host.requestChartImage(data, (...args) => results.push(args));
  }
  return { wx, fs, files, host, request, shares, events, timers, options, results };
}

test('image menu only reports opened and keeps its image until the next share, even across restarts', () => {
  const original = new Map([
    [root + '/packabunchas-godot/star-chart-puzzle/j01.cfg', 'save'],
    [root + '/packabunchas-chart-1-2.jpg.bak', 'backup'],
    [root + '/station-1.pck', 'station'],
  ]);
  const f = fixture(new Map(original));
  assert(f.host.chartImageAvailable());
  f.request();
  const menu = f.shares[0];
  assert.deepEqual(Object.keys(menu).sort(), ['fail', 'path', 'success']);
  assert.match(menu.path, /^wxfile:\/\/usr\/packabunchas-chart-\d+-\d+\.jpg$/);
  assert(f.host.chartImageBusy());
  assert.deepEqual(f.results, []);
  menu.success(); menu.fail({ errMsg: 'cancel' }); menu.success();
  assert.deepEqual(f.files.get(menu.path), jpeg);
  assert.deepEqual(f.results, [['opened']]);
  assert.deepEqual(f.events, [['chart_image_result', { action: 'share', status: 'opened' }]]);
  assert.equal(f.timers.size, 0);
  assert(!f.host.chartImageBusy());
  f.files.set(root + '/packabunchas-chart-1-2.jpg', 'interrupted');
  const cold = fixture(f.files);
  cold.request();
  assert.equal(cold.files.size, original.size + 1);
  cold.shares[0].fail({ errMsg: 'cancel' });
  assert.deepEqual(cold.files, original);
});

test('menu failures release the JPEG once and leave sharing available for a new request', () => {
  for (const [reason, status] of [['auth deny', 'denied'], ['privacy permission is not authorized', 'privacy'],
    ['cancel', 'cancelled'], ['unknown', 'failed']]) {
    const f = fixture();
    f.request();
    const menu = f.shares[0];
    menu.fail({ errMsg: 'showShareImageMenu:fail ' + reason });
    menu.success(); menu.fail({ errMsg: 'cancel' });
    assert.equal(f.files.size + f.timers.size, 0);
    assert.equal(f.shares.length, 1);
    assert.deepEqual(f.events, [['chart_image_result', { action: 'share', status }]]);
    assert(f.host.chartImageAvailable());
    f.request();
    f.shares[1].success();
    assert.deepEqual(f.results, [[status], ['opened']]);
  }
});

test('image and hint requests exclude each other and only a hint can create a reward receipt', () => {
  const f = fixture();
  const store = new Map();
  let hide, show;
  Object.assign(f.wx, {
    getStorageSync: key => store.get(key), setStorageSync: (key, value) => store.set(key, value),
    onHide(fn) { hide = fn; }, onShow(fn) { show = fn; }, shareAppMessage() {},
  });
  const hints = createHintChannels(f.wx, { shareEnabled: true }, undefined,
    { ...f.options, externalBusy: f.host.chartImageBusy });
  f.options.externalBusy = hints.hintChannelBusy;
  f.request();
  assert.equal(hints.startHintChannel('share', 'blocked'), 'unavailable');
  hide(); show(); f.shares[0].success();
  assert.equal(store.size, 0);
  assert.equal(hints.startHintChannel('share', 'hint'), 'waiting');
  assert(!f.host.chartImageAvailable());
  f.request();
  assert(!f.host.chartImageBusy());
  hide(); show();
  assert.equal(hints.hintChannelResult('share', 'hint'), 'share_return');
  f.request();
  assert(!f.host.chartImageAvailable());
  f.request();
  assert.equal(f.shares.length, 2);
  assert.equal(f.files.size, 1);
  f.shares[1].fail({ errMsg: 'cancelled' });
  assert.deepEqual(f.results, [['opened'], ['busy'], ['busy'], ['cancelled']]);
});

test('timeout releases the image and late callbacks cannot affect a new request', () => {
  const f = fixture();
  f.request();
  const old = f.shares[0];
  const [timeout] = f.timers;
  timeout();
  assert(!f.host.chartImageBusy());
  assert.equal(f.files.size + f.timers.size, 0);
  f.request();
  old.success(); old.fail({ errMsg: 'cancel' }); timeout();
  assert(f.host.chartImageBusy());
  assert.deepEqual(f.files.get(f.shares[1].path), jpeg);
  f.shares[1].success();
  assert.deepEqual(f.results, [['timeout'], ['opened']]);
});

test('invalid data, unsafe paths and missing SDK features never launch a fallback or write files', () => {
  const f = fixture();
  for (const data of [null, '', 5, 'data:image/jpeg;base64,' + encoded, encoded.slice(0, -1),
    'a'.repeat(40), encoded.slice(0, -4) + 'AAAA', '/9j/====AAAA', '/9j/!!!!' + encoded.slice(8),
    '/9j/' + 'A'.repeat(6 * 1024 * 1024) + encoded.slice(-8)]) {
    f.request(data);
    assert.deepEqual(f.results.pop(), ['failed']);
  }
  f.wx.env.USER_DATA_PATH = root + '/../private';
  f.request();
  f.wx.env.USER_DATA_PATH = root;
  const { showShareImageMenu } = f.wx;
  delete f.wx.showShareImageMenu;
  assert(!f.host.chartImageAvailable());
  f.request();
  f.wx.showShareImageMenu = showShareImageMenu;
  delete f.fs.unlinkSync;
  assert(!f.host.chartImageAvailable());
  f.request();
  assert.deepEqual(f.results, [['unavailable'], ['unavailable'], ['unavailable']]);
  assert.equal(f.files.size + f.timers.size + f.shares.length, 0);
});

test('the 4 MiB boundary counts decoded bytes, including the last padded quartet', () => {
  const f = fixture();
  const limit = 4 * 1024 * 1024;
  for (const size of [limit - 2, limit - 1, limit, limit + 1]) {
    const bytes = Buffer.alloc(size);
    jpeg.copy(bytes, 0, 0, 3);
    bytes.writeUInt16BE(0xffd9, size - 2);
    f.request(bytes.toString('base64'));
    if (size <= limit) {
      const menu = f.shares.at(-1);
      assert.deepEqual(f.files.get(menu.path), bytes);
      menu.success();
    }
  }
  assert.deepEqual(f.results, [['opened'], ['opened'], ['opened'], ['failed']]);
});

test('synchronous exceptions and SDK errors keep paths and image data out of logs; failed cleanup is retried', () => {
  const f = fixture();
  const { writeFileSync, unlinkSync } = f.fs;
  const { showShareImageMenu } = f.wx;
  const refuse = () => { throw Error('permission denied ' + root + ' ' + encoded); };
  f.fs.writeFileSync = refuse;
  f.request();
  f.fs.writeFileSync = writeFileSync;
  f.wx.showShareImageMenu = () => { throw Error('SDK error'); };
  f.request();
  f.wx.showShareImageMenu = showShareImageMenu;
  f.request();
  f.fs.unlinkSync = refuse;
  f.shares[0].fail({ errMsg: 'share failed ' + root });
  assert.equal(f.files.size, 1);
  f.request();
  assert.equal(f.files.size, 1);
  assert.equal(f.shares.length, 1);
  f.fs.unlinkSync = unlinkSync;
  f.request();
  assert.equal(f.files.size, 1);
  f.shares[1].success();
  assert.equal(f.timers.size, 0);
  assert.deepEqual(f.results, [['failed'], ['failed'], ['failed'], ['failed'], ['opened']]);
  assert(f.events.some(([event, value]) => event === 'chart_image_cleanup_failed' && value.action === 'share'));
  assert(!JSON.stringify(f.events).includes(root));
  assert(!JSON.stringify(f.events).includes(encoded));
});
