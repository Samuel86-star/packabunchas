'use strict';

// Emscripten reads /dev/random synchronously in 1 KiB blocks. Bridge the
// asynchronous Mini Game API with a bounded, single-use secure reserve.
const RESERVE_BYTES = 65536;
const REFILL_AT = RESERVE_BYTES / 2;
const INTEGER_VIEWS = [Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array];
if (typeof BigInt64Array === 'function') INTEGER_VIEWS.push(BigInt64Array);
if (typeof BigUint64Array === 'function') INTEGER_VIEWS.push(BigUint64Array);

async function prepareEntropy(wx, nativeCrypto, report, timeoutMs = 1000) {
  if (typeof nativeCrypto?.getRandomValues === 'function') {
    try {
      const sample = new Uint8Array(1);
      nativeCrypto.getRandomValues(sample);
      sample.fill(0);
      return { crypto: nativeCrypto, source: 'Web Crypto' };
    } catch (_) {
      // A host may advertise Web Crypto without supplying working entropy.
    }
  }
  try {
    const manager = wx?.getUserCryptoManager?.();
    if (!manager || typeof manager.getRandomValues !== 'function') {
      throw new Error('wx.getUserCryptoManager().getRandomValues unavailable');
    }
    const request = length => new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error, bytes) => {
        if (settled) { bytes?.fill(0); return; }
        settled = true;
        clearTimeout(timer);
        if (error) reject(error); else resolve(bytes);
      };
      const timer = setTimeout(() => finish(new Error('Secure random reserve timed out')), timeoutMs);
      try {
        manager.getRandomValues({
          length,
          success({ randomValues }) {
            if (!(randomValues instanceof ArrayBuffer) || randomValues.byteLength !== length) {
              if (randomValues instanceof ArrayBuffer) new Uint8Array(randomValues).fill(0);
              finish(new Error('Secure random reserve length mismatch'));
              return;
            }
            finish(null, new Uint8Array(randomValues));
          },
          fail: error => finish(new Error(error?.errMsg || 'Secure random reserve request failed')),
        });
      } catch (error) { finish(error); }
    });
    const reserve = await request(RESERVE_BYTES);
    const source = 'wx.getUserCryptoManager';
    let available = reserve.length;
    let used = false;
    let pending = false;
    const refill = () => {
      if (pending || available > REFILL_AT) return;
      pending = true;
      request(RESERVE_BYTES - available).then(bytes => {
        reserve.set(bytes, available);
        available += bytes.length;
        bytes.fill(0);
      }).catch(error => report('engine_entropy_unavailable', { message: String(error) }))
        .finally(() => { pending = false; });
    };
    return { source, crypto: {
      getRandomValues(view) {
        if (!INTEGER_VIEWS.some(type => view instanceof type) ||
            view.byteLength > RESERVE_BYTES) {
          throw new Error('Secure random invalid integer view');
        }
        if (view.byteLength > available) {
          refill();
          throw new Error('Secure random reserve exhausted');
        }
        const target = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
        const start = available - target.length;
        target.set(reserve.subarray(start, available));
        reserve.fill(0, start, available);
        available = start;
        if (!used && target.length > 0) {
          used = true;
          report('engine_entropy_used', { source });
        }
        refill();
        return view;
      },
    } };
  } catch (error) {
    report('engine_entropy_unavailable', { message: String(error) });
    return null;
  }
}

module.exports = { prepareEntropy };
