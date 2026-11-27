import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newAttempt } from '../../../demo/core.js';
import { PACKING_CAMPAIGN as catalog } from '../../../demo/packing-campaign.js';

const root = fileURLToPath(new URL('../', import.meta.url));
assert(process.argv[2], 'Supply a verification output directory');
const dest = path.resolve(process.argv[2]);
await mkdir(dest, { recursive: true });
const { chromium } = await import(process.env.DOCK_PLAYWRIGHT_MODULE ?? 'playwright');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
    assert(file.startsWith(root));
    const data = await readFile(file);
    response.writeHead(200, { 'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream' }).end(data);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});
const url = `http://127.0.0.1:${server.address().port}/tests/browser-harness.html?production&clock=manual`;
const allPlaques = /^(dock-(packing|chart|bridge|signal|convoy))$/;
const record = process.argv.includes('--record');

function gate() {
  let open;
  const promise = new Promise(resolve => { open = resolve; });
  return { open, promise };
}

async function verify(browser, width, height, mode) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const slow = mode !== 'fast', fault = mode === 'retry';
  const required = gate(), retry = gate(), optional = gate();
  const failures = [];
  let requests = 0, plaqueRequests = 0;
  const name = `${width}x${height}-${mode}`;
  const capture = suffix => page.screenshot({ path: path.join(dest, name + '-' + suffix + '.png') });
  page.on('pageerror', error => failures.push(error.message));
  page.on('request', request => { if (request.url().endsWith('/outdoor-assets/cabin-packing.png')) plaqueRequests++; });
  const save = catalog.loadSave({ getItem: () => null }, catalog).save;
  if (fault) {
    for (const level of catalog.levels.slice(0, 23)) save.cleared[level.id] = true;
    save.current = newAttempt(catalog.levels[23]);
  }
  const reduced = mode === 'reduced';
  save.reducedMotion = reduced;
  const raw = JSON.stringify(save);
  await page.addInitScript(({ key, raw, putSave }) => {
    if (putSave) localStorage.setItem(key, raw);
    Math.random = () => .45;
    const arrival = window.__arrival = { labels: [], paint: null, alphas: [], lamp: null, firstFrame: null };
    const proto = CanvasRenderingContext2D.prototype;
    const text = proto.fillText, image = proto.drawImage;
    const labels = ['正在进入船坞', '船坞暂未载入', '正在重试'];
    function sample(ctx, x, y) {
      const scale = arrival.paint.width / 720;
      const left = Math.round(arrival.paint.x + x * scale), top = Math.round(arrival.paint.y + (y + 176) * scale);
      return [...ctx.getImageData(left - 3, top - 3, 7, 7).data];
    }
    window.__arrivalHomeSample = () => sample(document.querySelector('canvas').getContext('2d'), 450.19, 622.37);
    proto.fillText = function (label, ...args) {
      if (this.canvas.id === 'canvas' && labels.includes(label) && this.globalAlpha === 1 && arrival.labels.at(-1) !== label) {
        arrival.labels.push(label);
        arrival.firstFrame ??= performance.now();
      }
      return text.call(this, label, ...args);
    };
    proto.drawImage = function (img, ...args) {
      const result = image.call(this, img, ...args);
      if (this.canvas.id === 'canvas' && img.src?.endsWith('/arrival-assets/porthole.jpg')) {
        const [x, y, width, height] = args;
        if (this.globalAlpha === 1 && !arrival.lamp) {
          arrival.paint = { x, y, width, height };
          arrival.lamp = sample(this, 450.19, 622.37);
        }
        if (this.globalAlpha < 1) arrival.alphas.push(this.globalAlpha);
      }
      return result;
    };
  }, { key: catalog.saveKey, raw, putSave: fault || reduced });
  if (slow) {
    await page.route('**/outdoor-base/base.jpg', async route => {
      if (++requests === 1) {
        await required.promise;
        if (fault) return route.fulfill({ status: 503, body: 'Loading recovery test' });
      } else {
        await retry.promise;
      }
      return route.continue();
    });
    await page.route('**/outdoor-motion/cloud-1.png', async route => {
      await optional.promise;
      return route.continue();
    });
  }
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    if (slow) {
      await page.waitForFunction(() => window.__arrival?.paint);
      if (record && !reduced) await page.evaluate(() => {
        const stream = document.querySelector('canvas').captureStream(30);
        const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 2800000 });
        const chunks = [];
        recorder.ondataavailable = event => chunks.push(event.data);
        recorder.start();
        window.__arrivalStopClip = () => new Promise(resolve => {
          recorder.onstop = () => {
            stream.getTracks().forEach(track => track.stop());
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.readAsDataURL(new Blob(chunks));
          };
          recorder.stop();
        });
      });
      // Let the settled needle and actual pre-progress state enter the record.
      if (!reduced) await page.waitForTimeout(1710);
      await capture('loading');
      required.open();
    }
    if (fault) {
      await page.waitForFunction(() => window.__arrival.labels.at(-1) === '船坞暂未载入');
      await capture('failed');
      if (record) await page.waitForTimeout(420);
      const plate = await page.evaluate(() => window.__arrival.paint);
      const x = plate.x + plate.width / 2, y = plate.y + 1220 * plate.width / 720;
      await page.touchscreen.tap(x, y);
      await page.waitForFunction(() => window.__arrival.labels.at(-1) === '正在重试');
      await page.touchscreen.tap(x, y);
      assert.equal(await page.evaluate(() => typeof window.render_game_to_text), 'undefined');
      await capture('retrying');
      if (record) await page.waitForTimeout(300);
      retry.open();
    }
    await page.waitForFunction(pattern => {
      if (!window.render_game_to_text) return false;
      advanceTime(0);
      const state = JSON.parse(render_game_to_text());
      return state.buttons.filter(button => new RegExp(pattern).test(button.id)).length === 5;
    }, allPlaques.source);
    const captured = await page.evaluate(() => {
      const { labels, firstFrame, alphas, paint, lamp } = window.__arrival;
      return { labels, firstFrame, firstClickable: performance.now(), alphas, paint, lamp,
        homeLamp: paint && window.__arrivalHomeSample(), home: JSON.parse(render_game_to_text()).homeLobby };
    });
    await capture('home');
    assert.deepEqual(failures, []);
    assert.equal(captured.home.recommended, !fault);
    if (slow) {
      const { left, top, scale } = captured.home.scene;
      assert(Math.abs(captured.paint.x - left) < .01);
      assert(Math.abs(captured.paint.y - (top - 176 * scale)) < .01);
      assert(Math.abs(captured.paint.width - 720 * scale) < .01);
      assert.equal(captured.home.motion.seconds, 0);
      assert.equal(captured.home.motion.ready, false);
      assert(reduced ? captured.alphas.length === 0 : captured.alphas.length >= 2);
      const delta = captured.lamp.reduce((sum, value, i) => sum + Math.abs(value - captured.homeLamp[i]), 0) / captured.lamp.length;
      assert(delta < 12, `Window and lobby lamp differ by ${delta.toFixed(2)} RGB levels`);
      captured.lampMeanDelta = +delta.toFixed(2);
      optional.open();
      await page.waitForFunction(() => { advanceTime(0); return JSON.parse(render_game_to_text()).homeLobby.motion.ready; });
      assert.equal(await page.evaluate(() => JSON.parse(render_game_to_text()).homeLobby.motion.seconds), 0);
    }
    if (fault) {
      assert.deepEqual(captured.labels, ['正在进入船坞', '船坞暂未载入', '正在重试']);
      assert.equal(requests, 2);
      assert.equal(plaqueRequests, 1);
      assert.equal(captured.home.focus, 'packing');
      assert.equal(captured.home.level, 24);
      assert.equal(await page.evaluate(key => localStorage.getItem(key), catalog.saveKey), raw);
    }
    if (record && slow && !reduced) {
      await page.evaluate(() => advanceTime(500));
      await page.waitForTimeout(430);
      const clip = await page.evaluate(() => window.__arrivalStopClip());
      await writeFile(path.join(dest, name + '.webm'), Buffer.from(clip, 'base64'));
    }
    const { lampMeanDelta, home } = captured;
    return { name, labels: captured.labels, alphaFrames: captured.alphas.length, lampMeanDelta, requests, plaqueRequests,
      firstPaintMs: Math.round(captured.firstFrame), firstClickableMs: Math.round(captured.firstClickable),
      focus: home.focus, level: home.level, scene: home.scene };
  } finally {
    required.open(); retry.open(); optional.open();
    await context.close();
  }
}

let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.DOCK_CHROME_PATH });
  const results = [];
  for (const [width, height] of [[320, 568], [390, 844]]) {
    for (const mode of ['fast', 'normal', 'retry', 'reduced']) {
      results.push(await verify(browser, width, height, mode));
      console.log(results.at(-1));
    }
  }
  await writeFile(path.join(dest, 'checks.json'), JSON.stringify(results, null, 2) + '\n');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
