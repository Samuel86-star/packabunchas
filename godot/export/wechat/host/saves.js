'use strict';

const legacy = new Set(['packing-p01.cfg', 'signal-s01.cfg']);
const allowed = /^(?:preferences\.cfg|home-journey\.cfg|packing-v2\.cfg|signal-weaving\.s(?:0[1-9]|[12]\d|30)\.cfg|(?:bridge-workshop\.b\d+|starport-convoy\.c\d+|star-chart-puzzle\/j(?:0?[1-9]|[12]\d|30))\.cfg(?:\.recovery(?:\.(?:[1-9]|1[0-5]))?)?(?:\.confirmed)?)$/;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeBase64(encoded) {
  if (typeof encoded !== 'string' || encoded.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(encoded)) {
    throw new Error('Invalid base64 save data');
  }
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  if (encoded.slice(0, encoded.length - padding).includes('=')) throw new Error('Invalid base64 padding');
  const bytes = new Uint8Array(encoded.length / 4 * 3 - padding);
  for (let i = 0, at = 0; i < encoded.length; i += 4) {
    const a = alphabet.indexOf(encoded[i]);
    const b = alphabet.indexOf(encoded[i + 1]);
    const c = Math.max(0, alphabet.indexOf(encoded[i + 2]));
    const d = Math.max(0, alphabet.indexOf(encoded[i + 3]));
    bytes[at++] = (a << 2) | (b >> 4);
    if (at < bytes.length) bytes[at++] = (b << 4) | (c >> 2);
    if (at < bytes.length) bytes[at++] = (c << 6) | d;
  }
  return bytes;
}

function encodeBase64(bytes) {
  let encoded = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1] || 0;
    const c = bytes[i + 2] || 0;
    encoded += alphabet[a >> 2] + alphabet[((a & 3) << 4) | (b >> 4)];
    encoded += i + 1 < bytes.length ? alphabet[((b & 15) << 2) | (c >> 6)] : '=';
    encoded += i + 2 < bytes.length ? alphabet[c & 63] : '=';
  }
  return encoded;
}

function saveMirror(wx, report, { schedule = setTimeout, cancel = clearTimeout, now = Date.now } = {}) {
  const fs = wx.getFileSystemManager();
  const root = wx.env.USER_DATA_PATH + '/packabunchas-godot';
  const pending = new Map();
  const retryDelays = [300, 1000, 3000];
  let retryIndex = 0;
  let timer = null;
  const exists = path => { try { fs.accessSync(path); return true; } catch (_) { return false; } };
  function readFolder(prefix, output) {
    const directory = root + (prefix ? '/' + prefix : '');
    if (!exists(directory)) return;
    for (const filename of fs.readdirSync(directory)) {
      const key = prefix ? prefix + '/' + filename : filename;
      if (key === 'star-chart-puzzle') readFolder(key, output);
      else if (allowed.test(key) || legacy.has(key)) output[key] = fs.readFileSync(root + '/' + key);
    }
  }
  function write(key, base64, checkpoint) {
    const started = now();
    const destination = root + '/' + key;
    const parent = destination.slice(0, destination.lastIndexOf('/'));
    try {
      if (!exists(parent)) fs.mkdirSync(parent, true);
      const bytes = decodeBase64(base64);
      fs.writeFileSync(destination + '.tmp', bytes.buffer);
      fs.renameSync(destination + '.tmp', destination);
      if (checkpoint) report('save_file_committed', { path: key, bytes: bytes.length, durationMs: now() - started });
      return true;
    } catch (error) {
      report('save_sync_failed', { path: key, message: String(error) });
      return false;
    }
  }
  function stopTimer() {
    if (timer !== null) cancel(timer);
    timer = null;
  }
  function flush() {
    stopTimer();
    for (const [key, base64] of pending) {
      if (write(key, base64, false)) pending.delete(key);
    }
    if (!pending.size) {
      retryIndex = 0;
      return true;
    }
    if (retryIndex < retryDelays.length) {
      timer = schedule(flush, retryDelays[retryIndex]);
      retryIndex++;
    }
    return false;
  }
  return {
    flush,
    restore(engine) {
      const files = {};
      readFolder('', files);
      for (const [key, bytes] of Object.entries(files)) engine.copyToFS('/userfs/packabunchas/' + key, bytes);
      report('save_files_restored', { count: Object.keys(files).length });
    },
    commit(key, base64, checkpoint = true) {
      if (!allowed.test(key)) return false;
      if (checkpoint) {
        if (!write(key, base64, true)) return false;
        pending.delete(key);
        if (!pending.size) {
          retryIndex = 0;
          stopTimer();
        }
      } else {
        pending.set(key, base64);
        retryIndex = 0;
        stopTimer();
        timer = schedule(flush, 300);
      }
      return true;
    },
  };
}

module.exports = { saveMirror, encodeBase64, decodeBase64 };
