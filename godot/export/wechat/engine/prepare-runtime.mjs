import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {brotliCompressSync, brotliDecompressSync, constants, gunzipSync} from 'node:zlib';

export const runtimeHash = '131c6bf6ad752e33fed0061093f07cc96dd24151602c86466803b1bb442cfe79';
const stockHash = 'e2903213d82ca289e2c7e8c2548196358b149b8f5ce8422c1d67426d1ec69d9a';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

export function prepareRuntime(stockCompressed, cacheDir) {
  const cache = path.join(cacheDir, runtimeHash + '-lg24.wasm.br');
  if (existsSync(cache)) {
    try {
      const bytes = readFileSync(cache);
      if (digest(brotliDecompressSync(bytes, {maxOutputLength: 40_000_000})) === runtimeHash) return bytes;
    } catch { /* Regenerate an incomplete or damaged build cache. */ }
  }
  const stock = brotliDecompressSync(stockCompressed);
  if (digest(stock) !== stockHash) throw new Error('Unexpected r2 WASM contents');
  mkdirSync(cacheDir, {recursive: true});
  const work = mkdtempSync(path.join(cacheDir, 'build-'));
  try {
    const wasmPath = path.join(work, 'godot.wasm');
    writeFileSync(wasmPath, stock);
    const patch = gunzipSync(readFileSync(new URL('web-gles3.wasm.patch.gz', import.meta.url)));
    execFileSync('git', ['apply', '--binary', '--no-index', '-'], {
      cwd: work, input: patch, env: {...process.env, GIT_CEILING_DIRECTORIES: path.resolve(cacheDir)},
    });
    const wasm = readFileSync(wasmPath);
    if (digest(wasm) !== runtimeHash) throw new Error('Unexpected rebuilt WeChat WASM contents');
    const bytes = brotliCompressSync(wasm, {params: {
      [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 24,
      [constants.BROTLI_PARAM_SIZE_HINT]: wasm.length,
    }});
    const temp = path.join(work, 'game.wasm.br');
    writeFileSync(temp, bytes);
    renameSync(temp, cache);
    return bytes;
  } finally {
    rmSync(work, {recursive: true, force: true});
  }
}
