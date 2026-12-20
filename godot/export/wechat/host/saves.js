'use strict';

const legacy = new Set(['packing-p01.cfg', 'signal-s01.cfg']);
const allowed = /^(?:preferences\.cfg|onboarding\.cfg|home-journey\.cfg|packing-v2\.cfg|signal-weaving\.s(?:0[1-9]|[12]\d|30)\.cfg|(?:bridge-workshop\.b\d+|starport-convoy\.c\d+|star-chart-puzzle\/j(?:0?[1-9]|[12]\d|30))\.cfg(?:\.recovery(?:\.(?:[1-9]|1[0-5]))?)?(?:\.confirmed)?)$/;
// Restoration has a wider read-only history contract than the exact commit whitelist.
const restoreOnly = /^(?:(?:preferences|onboarding|home-journey|packing-v2|packing-p01|signal-s01)\.cfg|signal-weaving\.s(?:0[1-9]|[12]\d|30)\.cfg|bridge-workshop\.b\d+\.cfg|starport-convoy\.c\d+\.cfg|star-chart-puzzle\/j(?:0?[1-9]|[12]\d|30)\.cfg)(?:(?:\..+)?\.tmp|\.confirmed|\.recovery(?:\.(?:[1-9]|1[0-5]))?(?:\.confirmed)?)$/;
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

function isNotFoundError(error, path) {
  const { errno, code, errMsg, message } = error ?? {};
  if (errno != null && errno !== 1300002) return false;
  if (code != null && code !== 'ENOENT') return false;
  const coded = errno != null || code != null;
  const details = typeof error === 'string' ? [error] : [errMsg, message];
  let missing = coded;
  // A denial in either field must not be hidden by a missing-file code or the other field.
  for (const detail of details) {
    if (detail == null || detail === '') continue;
    if (typeof detail !== 'string') return false;
    const reason = detail.trim().replace(/^accessSync:fail\s+/i, '');
    if (coded && (reason === path || /^(?:accessSync failed|missing(?: directory)?)$/i.test(reason))) continue;
    if (!/^(?:ENOENT|(?:ENOENT:\s*)?no such file or directory)(?:\s+(?:\/|wxfile:\/\/|https?:\/\/)\S+)?$/i.test(reason)) return false;
    missing = true;
  }
  return missing;
}

function saveMirror(wx, report, { schedule = setTimeout, cancel = clearTimeout, now = Date.now } = {}) {
  const fs = wx.getFileSystemManager();
  const root = wx.env.USER_DATA_PATH + '/packabunchas-godot';
  const scanned = new Set();
  const pending = new Map();
  const reportedFailures = new WeakSet();
  const retryDelays = [300, 1000, 3000];
  let retryIndex = 0;
  let timer = null;
  let writeSequence = 0;
  let restored = false;
  const directoryExists = path => {
    try { fs.accessSync(path); return true; }
    catch (error) {
      if (isNotFoundError(error, path)) return false;
      // An unfamiliar access error is never proof of an empty save. Only
      // initialize an unlisted directory, then verify access before proceeding.
      if (path !== root) throw error;
      const split = path.lastIndexOf('/');
      const siblings = fs.readdirSync(path.slice(0, split));
      const name = path.slice(split + 1);
      if (!Array.isArray(siblings) || siblings.some(item => typeof item !== 'string' || item === name)) throw error;
      fs.mkdirSync(path, false);
      fs.accessSync(path);
      report('save_directory_initialized', { path: '.' });
      return true;
    }
  };
  function sanitizeError(error) {
    const text = error?.errMsg || (error instanceof Error ? String(error) : error?.message || error);
    return String(text).replaceAll(root, '<save-root>').replaceAll(wx.env.USER_DATA_PATH, '<user-data>')
      .replaceAll('/userfs/packabunchas', '<userfs>').slice(0, 160);
  }
  function restoreError(stage, key, error) {
    if (reportedFailures.has(error)) return error;
    const message = sanitizeError(error);
    report('save_restore_failed', { stage, path: key || '.', message });
    const failure = new Error(`Save restore failed during ${stage}: ${message}`);
    failure.code = 'SAVE_RESTORE_FAILED';
    reportedFailures.add(failure);
    return failure;
  }
  function readFolder(prefix, output) {
    const directory = root + (prefix ? '/' + prefix : '');
    let present;
    try { present = directoryExists(directory); }
    catch (error) { throw restoreError('access', prefix, error); }
    if (!present) {
      if (!prefix) return;
      throw restoreError('access', prefix, Error('Enumerated save directory is missing'));
    }
    let filenames;
    try { filenames = fs.readdirSync(directory); }
    catch (error) { throw restoreError('readdir', prefix, error); }
    if (!Array.isArray(filenames)) throw restoreError('readdir', prefix, Error('Invalid directory listing'));
    scanned.add(directory);
    for (const filename of filenames) {
      const key = prefix ? prefix + '/' + filename : filename;
      if (key === 'star-chart-puzzle') readFolder(key, output);
      else if (allowed.test(key) || legacy.has(key) || restoreOnly.test(key)) {
        try { output[key] = fs.readFileSync(root + '/' + key); }
        catch (error) { throw restoreError('readFile', key, error); }
      }
    }
  }
  function prepareWriteDirectory(directory) {
    if (scanned.has(directory)) return fs.accessSync(directory);
    // Missing at restore. Never overwrite a save that appeared before first write.
    // A previous attempt may have created the directory before listing failed.
    try { fs.mkdirSync(directory, false); }
    catch (error) {
      try { fs.accessSync(directory); } catch { throw error; }
    }
    const entries = fs.readdirSync(directory);
    if (!Array.isArray(entries) || entries.length) throw Error('Unverified save directory');
    scanned.add(directory);
  }
  function write(key, base64, checkpoint) {
    const started = now();
    const destination = root + '/' + key;
    const parent = destination.slice(0, destination.lastIndexOf('/'));
    try {
      if (parent !== root && !scanned.has(root)) prepareWriteDirectory(root);
      prepareWriteDirectory(parent);
      const bytes = decodeBase64(base64);
      let temporary;
      do {
        temporary = destination + '.commit-' + (++writeSequence) + '.tmp';
        const entries = fs.readdirSync(parent);
        if (!Array.isArray(entries)) throw new Error('Invalid directory listing');
        if (!entries.includes(temporary.slice(parent.length + 1))) break;
      } while (true);
      try {
        fs.writeFileSync(temporary, bytes.buffer);
        const staged = fs.readFileSync(temporary);
        const written = staged instanceof ArrayBuffer ? new Uint8Array(staged)
          : ArrayBuffer.isView(staged) ? new Uint8Array(staged.buffer, staged.byteOffset, staged.byteLength)
          : null;
        if (!written || written.length !== bytes.length || written.some((value, index) => value !== bytes[index])) {
          throw new Error('Staged save verification failed');
        }
        fs.renameSync(temporary, destination);
      } catch (error) {
        try { fs.unlinkSync?.(temporary); } catch (_) {}
        throw error;
      }
      if (checkpoint) report('save_file_committed', { path: key, bytes: bytes.length, durationMs: now() - started });
      return true;
    } catch (error) {
      report('save_sync_failed', { path: key, message: sanitizeError(error) });
      return false;
    }
  }
  function stopTimer() {
    if (timer !== null) cancel(timer);
    timer = null;
  }
  function flush() {
    stopTimer();
    if (!restored) {
      if (pending.size) report('save_write_rejected', { operation: 'flush', pending: pending.size });
      return false;
    }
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
      restored = false;
      scanned.clear();
      const files = {};
      let stage = 'scan';
      let key = '';
      try {
        readFolder('', files);
        stage = 'copy';
        for (const [name, bytes] of Object.entries(files)) {
          key = name;
          engine.copyToFS('/userfs/packabunchas/' + name, bytes);
        }
      } catch (error) {
        throw restoreError(stage, key, error);
      }
      restored = true;
      report('save_files_restored', { count: Object.keys(files).length });
    },
    commit(key, base64, checkpoint = true) {
      if (!allowed.test(key)) return false;
      if (!restored) {
        report('save_write_rejected', { operation: 'commit', path: key });
        return false;
      }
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

module.exports = { saveMirror, encodeBase64, decodeBase64, isNotFoundError };
