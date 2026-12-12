'use strict';
const { loadSubpackage } = require('./bootstrap');
const { sha256 } = require('./sha256');

function stationPackLoader(wx, catalog, report, { timeoutMs = 30000, schedule = setTimeout, cancel = clearTimeout } = {}) {
  const mounted = new Set();
  const loading = new Map();
  const downloads = new Map();
  const fs = wx.getFileSystemManager();
  // A new host can still open a manifest containing the previous whole pack.
  const resolveStation = station => station === 'packing-board' && !catalog[station] ? 'packing' : station;
  async function remote(entry) {
    if (!/^https:\/\/[^/]+\//.test(entry.url) || !/^[a-f0-9]{64}$/.test(entry.sha256)) throw new Error('Invalid CDN pack manifest');
    const path = wx.env.USER_DATA_PATH + '/station-' + entry.sha256 + '.pck';
    function verify(bytes) {
      return bytes.byteLength === entry.bytes && sha256(bytes) === entry.sha256;
    }
    try {
      const cached = fs.readFileSync(path);
      if (verify(cached)) return path;
    } catch (_) {}
    const result = await new Promise((resolve, reject) => {
      let settled = false;
      let timer = null;
      let task = null;
      const settle = (callback, value) => {
        if (settled) return;
        settled = true;
        if (timer !== null) cancel(timer);
        callback(value);
      };
      timer = schedule(() => {
        settle(reject, new Error('CDN download timed out'));
        try { task?.abort?.(); } catch (_) {}
      }, timeoutMs);
      try {
        task = wx.downloadFile({
          url: entry.url,
          success: result => result.statusCode === 200 ? settle(resolve, result) : settle(reject, new Error('CDN HTTP ' + result.statusCode)),
          fail: error => settle(reject, error),
        });
      } catch (error) { settle(reject, error); }
    });
    const data = fs.readFileSync(result.tempFilePath);
    if (!verify(data)) throw new Error('CDN pack SHA-256 or length mismatch');
    fs.writeFileSync(path + '.tmp', data);
    fs.renameSync(path + '.tmp', path);
    return path;
  }
  async function download(station) {
    const entry = catalog[station];
    if (!entry) throw new Error('Unknown station: ' + station);
    if (!entry.url || entry.audioLocal) await loadSubpackage(wx, entry.subpackage, report, 30000);
    return entry.url ? remote(entry) : entry.path;
  }
  function prepare(station) {
    if (!downloads.has(station)) {
      const pending = download(station).catch(error => {
        downloads.delete(station);
        throw error;
      });
      downloads.set(station, pending);
    }
    return downloads.get(station);
  }
  async function install(station, engine) {
    const before = Date.now();
    const source = await prepare(station);
    const data = fs.readFileSync(source);
    const entry = catalog[station];
    if (data.byteLength !== entry.bytes) throw new Error('Station PCK length mismatch');
    const path = '/wechat-packs/' + station + '.pck';
    engine.copyToFS(path, data);
    report('station_pack_staged', { station, bytes: data.byteLength, durationMs: Date.now() - before });
    return path;
  }
  return {
    isMounted: station => mounted.has(resolveStation(station)),
    markMounted: station => mounted.add(resolveStation(station)),
    async prefetch(station) {
      station = resolveStation(station);
      if (mounted.has(station)) return true;
      try {
        await prepare(station);
        return true;
      } catch (error) {
        report('station_pack_prefetch_failed', { station, message: String(error.errMsg || error) });
        return false;
      }
    },
    request(station, engine) {
      station = resolveStation(station);
      if (!loading.has(station)) {
        const job = install(station, engine).catch(error => {
          loading.delete(station);
          downloads.delete(station);
          report('station_pack_failed', { station, message: String(error.errMsg || error) });
          return '';
        });
        loading.set(station, job);
      }
      return loading.get(station);
    },
  };
}
module.exports = { stationPackLoader };
