'use strict';

const { decodeBase64, encodeBase64 } = require('./saves');
const MAX_JPEG_BYTES = 4 * 1024 * 1024;

// Godot encodes the JPEG. Check the transport and both markers without
// allocating a second full-size buffer on the JS heap.
function validJpeg(data) {
  if (typeof data !== 'string' || data.length < 12 || data.length % 4 !== 0
      || data.length > Math.ceil(MAX_JPEG_BYTES / 3) * 4 || !data.startsWith('/9j/')
      || /[^A-Za-z0-9+/]/.test(data.slice(0, -8))) return false;
  const tail = data.slice(-8);
  const bytes = decodeBase64(tail);
  return (data.length - 8) / 4 * 3 + bytes.length <= MAX_JPEG_BYTES
    && encodeBase64(bytes) === tail && bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;
}

function failureStatus(error) {
  const message = String(error?.errMsg || error?.message || error);
  if (/cancel|取消/i.test(message)) return 'cancelled';
  if (/privacy|隐私/i.test(message)) return 'privacy';
  if (/deny|denied|refuse|not authorized|拒绝/i.test(message)) return 'denied';
  return 'failed';
}

function createChartImages(wx, report = () => {}, options = {}) {
  const schedule = options.setTimeout || setTimeout;
  const cancel = options.clearTimeout || clearTimeout;
  let active = null;
  let serial = 0;

  function support() {
    const root = wx?.env?.USER_DATA_PATH;
    if (typeof wx?.showShareImageMenu !== 'function' || typeof root !== 'string' || !root.trim()
        || /[\\?#\0]|(?:^|\/)\.\.?(?:\/|$)/.test(root)) return null;
    const fs = wx.getFileSystemManager?.();
    if (typeof fs?.writeFileSync !== 'function' || typeof fs.unlinkSync !== 'function'
        || typeof fs.readdirSync !== 'function') return null;
    return { fs, root };
  }

  function chartImageAvailable() {
    try { return !active && !options.externalBusy?.() && Boolean(support()); }
    catch (_) { return false; }
  }

  function requestChartImage(jpgBase64, callback) {
    let runtime;
    let status;
    try {
      if (active || options.externalBusy?.()) status = 'busy';
      else {
        runtime = support();
        if (!runtime) status = 'unavailable';
        else if (!validJpeg(jpgBase64)) status = 'failed';
      }
    } catch (_) { status = 'failed'; }
    if (status) {
      callback(status);
      return;
    }

    const { fs, root } = runtime;
    const request = active = {};
    const path = root + '/packabunchas-chart-' + Date.now() + '-' + (++serial) + '.jpg';
    function remove(file) {
      try { fs.unlinkSync(file); return true; }
      catch (_) {
        report('chart_image_cleanup_failed', { action: 'share' });
        return false;
      }
    }
    function finish(status) {
      if (active !== request) return;
      active = null;
      try {
        cancel(request.timer);
        // The share menu may still read the image after its success callback.
        if (request.writing && status !== 'opened') remove(path);
        report('chart_image_result', { action: 'share', status });
      } finally { callback(status); }
    }
    function fail(error) { finish(failureStatus(error)); }

    try {
      request.timer = schedule(() => finish('timeout'), options.timeoutMs ?? 60000);
      // Also reap interrupted exports on the next request after a cold start.
      for (const name of fs.readdirSync(root)) {
        if (/^packabunchas-chart-\d+-\d+\.jpg$/.test(name) && !remove(root + '/' + name)) {
          return finish('failed'); // Never accumulate files when cleanup is refused.
        }
      }
      request.writing = true;
      fs.writeFileSync(path, jpgBase64, 'base64');
    } catch (_) { return finish('failed'); }
    try {
      wx.showShareImageMenu({ path, success: () => finish('opened'), fail });
    } catch (error) { fail(error); }
  }

  return { chartImageAvailable, chartImageBusy: () => active !== null, requestChartImage };
}

module.exports = { createChartImages };
