'use strict';

const PREFIX = 'packabunchas:packing-hint:v1:';
const TERMINAL = new Set(['share_return', 'video_complete', 'cancel', 'failed']);
const EARNED = new Set(['share_return', 'video_complete']);

// Godot owns entitlement/board validation and the durable reward ledger. This
// host owns only one user-invoked SDK operation and its keyed, durable receipt.
function createHintChannels(wx, config = {}, report = () => {}, options = {}) {
  const schedule = options.setTimeout || setTimeout;
  const cancel = options.clearTimeout || clearTimeout;
  // Some desktop hosts keep the game running and emit no panel events.
  const foregroundFallbackMs = 1500;
  const videoStartTimeoutMs = options.videoStartTimeoutMs ?? 15000;
  const records = new Map();
  let active = null;
  let hidden = false;
  // A callback can settle the order before the panel hides the game.
  // Retain lifecycle recovery until the next real game touch, independently of the receipt.
  let awaitingShareTouch = false;
  const valid = (channel, id) => ['share', 'video'].includes(channel)
    && typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,160}$/.test(id);
  const keyOf = (channel, id) => PREFIX + channel + ':' + id;
  const storageAvailable = () => typeof wx.getStorageSync === 'function'
    && typeof wx.setStorageSync === 'function';

  function sanitizeError(error, key, id) {
    const text = error?.errMsg || (error instanceof Error ? String(error) : error?.message || error);
    return String(text).replaceAll(key, '<receipt-key>').replaceAll(id, '<request-id>')
      .replaceAll(PREFIX, '<receipt-prefix>').slice(0, 160);
  }
  function persist(record) {
    try {
      const value = JSON.stringify(record.launched && record.status === 'waiting'
        ? { status: 'waiting', launched: true } : { status: record.status });
      wx.setStorageSync(record.key, value);
      if (wx.getStorageSync(record.key) !== value) throw Error('Hint receipt read-back mismatch');
      record.dirty = false;
      return true;
    } catch (error) {
      record.dirty = true;
      const id = record.key.slice((PREFIX + record.channel + ':').length);
      report('hint_receipt_write_failed', { channel: record.channel, message: sanitizeError(error, record.key, id) });
      return false;
    }
  }
  function corrupt(key, channel, reason) {
    report('hint_receipt_corrupt', { channel, reason });
    const record = { key, channel, status: 'failed', dirty: false, corrupt: true };
    records.set(key, record);
    return record;
  }
  function read(channel, id) {
    const key = keyOf(channel, id);
    if (records.has(key)) return records.get(key);
    let raw;
    try { raw = wx.getStorageSync(key); }
    catch (error) {
      report('hint_receipt_read_failed', { channel, message: sanitizeError(error, key, id) });
      return undefined; // Storage API failures remain retryable.
    }
    if (raw === undefined || raw === null || raw === '') return null;
    if (typeof raw !== 'string') return corrupt(key, channel, 'invalid_type');
    let stored;
    try { stored = JSON.parse(raw); }
    catch (_) { return corrupt(key, channel, 'invalid_json'); }
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)
        || !['waiting', 'acked', ...TERMINAL].includes(stored.status)
        || ('launched' in stored && (stored.launched !== true || channel !== 'share' || stored.status !== 'waiting'))
        || (stored.status === 'share_return' && channel !== 'share')
        || (stored.status === 'video_complete' && channel !== 'video')) {
      return corrupt(key, channel, 'invalid_schema');
    }
    // A cold return may redeem a dispatched share, never an unconfirmed
    // start marker (including legacy waiting receipts) or an unfinished ad.
    const interrupted = stored.status === 'waiting';
    const record = { key, channel, status: interrupted
      ? (stored.launched ? 'share_return' : 'cancel') : stored.status, dirty: interrupted };
    records.set(key, record);
    return record;
  }
  function result(channel, id) {
    if (!valid(channel, id)) return 'unavailable';
    const record = read(channel, id);
    if (record === undefined) return 'waiting';
    if (record === null) return 'missing';
    // Only earned rewards wait for durable evidence. Safe no-reward terminals
    // remain dirty for retry/ack but close Godot polling during storage refusal.
    if (record.dirty && !persist(record) && EARNED.has(record.status)) return 'waiting';
    return record.status === 'acked' ? 'missing' : record.status;
  }
  function cleanup(request) {
    if (request.timer !== undefined) cancel(request.timer);
    if (request.ad) {
      for (const [method, fn] of [['offClose', request.onClose], ['offError', request.onError]]) {
        try { request.ad[method]?.(fn); } catch (_) {}
      }
    }
    if (active === request) active = null;
  }
  function finish(request, status) {
    if (active !== request || request.record.status !== 'waiting') return;
    request.record.status = status;
    persist(request.record); // Keep dirty terminal evidence in memory for retry.
    cleanup(request);
    report('hint_channel_result', { channel: request.record.channel, status });
  }
  function configured(channel) {
    if (!storageAvailable()) return false;
    if (channel === 'share') return config.shareEnabled === true && typeof wx.shareAppMessage === 'function';
    return channel === 'video' && /^adunit-[A-Za-z0-9_-]+$/.test(config.rewardedAdUnitId || '')
      && typeof wx.createRewardedVideoAd === 'function';
  }
  function available(channel) {
    return configured(channel) && !hidden && active === null && !options.externalBusy?.();
  }
  function returnFromShare(request) {
    if (active !== request || request?.record.channel !== 'share') return;
    request.returned = true;
    if (request.record.launched && !hidden) finish(request, 'share_return');
  }
  function launchShare(request, id) {
    // A synchronous throw means the SDK did not dispatch the panel. Buffer
    // reentrant callbacks until the call has actually returned.
    const returned = () => returnFromShare(request);
    let result;
    try {
      result = wx.shareAppMessage({ title: '星际拼客 · 一起送伙伴回家',
        success: returned, fail: returned, cancel: returned, complete: returned });
    } catch (error) {
      report('hint_share_failed', { message: sanitizeError(error, request.record.key, id) });
      finish(request, 'failed');
      return;
    }
    request.record.launched = true;
    awaitingShareTouch = true;
    if (typeof result?.then === 'function') Promise.resolve(result).then(returned, returned);
    if (request.returned || result === false || result?.errMsg) returned();
    if (active !== request) return;
    persist(request.record);
    if (!hidden && typeof wx.onTouchStart !== 'function') request.timer = schedule(returned, foregroundFallbackMs);
  }
  function start(channel, id) {
    if (!valid(channel, id) || !storageAvailable()) return 'unavailable';
    const previous = result(channel, id);
    const prior = records.get(keyOf(channel, id));
    if (prior?.status === 'acked') return 'cancel';
    if (previous !== 'missing') return previous;
    if (!available(channel)) return 'unavailable';
    const record = { key: keyOf(channel, id), channel, status: 'waiting', dirty: true };
    // Refuse external UI unless a synchronous start marker reached storage.
    if (!persist(record)) return 'failed';
    records.set(record.key, record);
    const request = active = { record };
    if (channel === 'share') {
      launchShare(request, id);
    } else {
      try {
        const ad = request.ad = wx.createRewardedVideoAd({ adUnitId: config.rewardedAdUnitId });
        if (!ad || !['onClose', 'offClose', 'onError', 'offError', 'load', 'show']
          .every(method => typeof ad[method] === 'function')) throw Error('Incomplete rewarded video API');
        request.onClose = value => finish(request, value?.isEnded === true ? 'video_complete' : 'cancel');
        request.onError = error => {
          if (active !== request) return;
          report('hint_video_failed', { message: String(error?.errMsg || error) });
          finish(request, 'failed');
        };
        ad.onClose(request.onClose);
        ad.onError(request.onError);
        // One deadline covers startup only. Viewing may outlast it by any amount.
        request.timer = schedule(() => {
          if (request.timer !== undefined) request.onError(Error('Rewarded video startup timed out'));
        }, videoStartTimeoutMs);
        Promise.resolve(ad.load()).then(() => {
          if (active === request) return ad.show();
        }).then(() => {
          if (active !== request) return;
          cancel(request.timer);
          request.timer = undefined;
        }).catch(request.onError);
      } catch (error) {
        report('hint_video_failed', { message: String(error) });
        finish(request, 'failed');
      }
    }
    return result(channel, id);
  }
  // Installed before the input bridge. Only a subsequent game touch can
  // signal a return, including hosts which missed the matching onShow.
  function resume() {
    hidden = false;
    returnFromShare(active);
  }
  wx.onTouchStart?.(() => {
    if (!awaitingShareTouch) return;
    awaitingShareTouch = false;
    const missedShow = hidden;
    resume();
    if (missedShow) options.onMissingShow?.();
  });
  wx.onHide?.(() => {
    hidden = true;
    if (active?.record.channel === 'share' && active.timer !== undefined) cancel(active.timer);
  });
  wx.onShow?.(resume);
  return {
    hintChannelConfigured: configured,
    hintChannelAvailable: available,
    hintChannelBusy: () => active !== null,
    startHintChannel: start,
    hintChannelResult: result,
    ackHintChannel(channel, id) {
      if (!valid(channel, id)) return false;
      const record = read(channel, id);
      if (!record || record.corrupt || (!TERMINAL.has(record.status) && record.status !== 'acked')) return false;
      if (record.dirty && !persist(record)) return false;
      // Small tombstones prevent the same request ID from ever relaunching SDK
      // UI. Godot calls this only after its own reward/no-reward save succeeds.
      record.status = 'acked';
      if (persist(record)) return true;
      // Storage may have committed the ack before read-back failed. Re-read
      // on retry, never overwrite a possible tombstone with the old reward.
      records.delete(record.key);
      return false;
    },
  };
}

module.exports = { createHintChannels };
