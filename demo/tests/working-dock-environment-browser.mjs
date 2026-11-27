import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const {chromium} = await import(process.env.DOCK_PLAYWRIGHT_MODULE ?? 'playwright');
const url = process.env.DOCK_ENVIRONMENT_URL ?? 'http://127.0.0.1:8774/demo/tools/working-dock-environment/?paused';
const browser = await chromium.launch({headless: true, executablePath: process.env.DOCK_CHROME_PATH});
try {
  const page = await browser.newPage({viewport: {width: 360, height: 820}, deviceScaleFactor: 1});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.setCacheDisabled', {cacheDisabled: true});
  await page.goto(url);
  await page.waitForFunction(() => document.body.dataset.ready === 'true' || document.querySelector('#status').textContent.includes('失败'));
  assert.equal(await page.locator('body').getAttribute('data-ready'), 'true', await page.locator('#status').textContent());

  const result = await page.evaluate(async () => {
    const canvases = ['sky', 'water'].map(name => document.querySelector('#' + name));
    const read = () => canvases.map(canvas => {
      const gl = canvas.getContext('webgl2');
      const pixels = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels;
    });
    function changed(a, b, canvas, box, threshold = 0) {
      const [x, y, width, height] = box;
      let count = 0;
      for (let row = y; row < y + height; row++) {
        for (let column = x; column < x + width; column++) {
          const pixel = ((canvas.height - row - 1) * canvas.width + column) * 4;
          const difference = Math.max(Math.abs(a[pixel] - b[pixel]), Math.abs(a[pixel + 1] - b[pixel + 1]), Math.abs(a[pixel + 2] - b[pixel + 2]));
          if (difference > threshold) count++;
        }
      }
      return count;
    }
    dockEnvironment.seek(0);
    const before = read();
    dockEnvironment.seek(5);
    const after = read();
    const movement = [
      changed(before[0], after[0], canvases[0], [135, 10, 70, 65], 12),
      changed(before[1], after[1], canvases[1], [73, 222, 120, 38], 12),
    ];
    const fixed = [
      changed(before[0], after[0], canvases[0], [200, 122, 79, 37]),
      changed(before[1], after[1], canvases[1], [40, 70, 112, 42]),
      changed(before[1], after[1], canvases[1], [195, 135, 88, 25]),
      changed(before[0], after[0], canvases[0], [60, 84, 12, 4]),
      changed(before[0], after[0], canvases[0], [155, 139, 25, 2]),
      changed(before[0], after[0], canvases[0], [251, 72, 2, 2]),
    ];
    const reduced = document.querySelector('#reduce');
    reduced.checked = true;
    reduced.dispatchEvent(new Event('change'));
    dockEnvironment.seek(2);
    const calm = canvases.map(canvas => canvas.toDataURL());
    dockEnvironment.seek(9);
    const steady = canvases.every((canvas, index) => canvas.toDataURL() === calm[index]);
    reduced.checked = false;
    reduced.dispatchEvent(new Event('change'));
    dockEnvironment.seek(0);
    const assetRoot = '/assets/art/journal-source/home/handmade/working-dock/environment/';
    async function image(name) {
      const loaded = new Image();
      loaded.src = assetRoot + name;
      await loaded.decode();
      return loaded;
    }
    const [depth, continuous] = await Promise.all([image('sky-depth.png'), image('source/sky-extension.png')]);
    const proof = document.createElement('canvas');
    proof.width = depth.width;
    proof.height = depth.height;
    const brush = proof.getContext('2d');
    brush.drawImage(continuous, 0, 0, proof.width, proof.height);
    const expected = brush.getImageData(0, 0, proof.width, proof.height).data;
    brush.clearRect(0, 0, proof.width, proof.height);
    brush.drawImage(depth, 0, 0);
    const actual = brush.getImageData(0, 0, proof.width, proof.height).data;
    let textureError = 0;
    let unexpectedTexturePixels = 0;
    for (let index = 0; index < actual.length; index++) {
      const difference = Math.abs(actual[index] - expected[index]);
      textureError += difference;
      if (difference > 8) unexpectedTexturePixels++;
    }
    textureError /= actual.length;
    const cleanSky = textureError < 0.3 && unexpectedTexturePixels < actual.length * 0.001;
    return {movement, fixed, steady, cleanSky, textureError, unexpectedTexturePixels, widths: canvases.map(canvas => canvas.getBoundingClientRect().width), renderer: dockEnvironment.renderers};
  });
  // Coverage varies with the plate's star density. Texture continuity has its
  // own check, so torn image edges cannot substitute for actual sky movement.
  assert.ok(result.movement[0] > 300, `Sky movement sample: ${result.movement[0]}`);
  assert.ok(result.movement[1] > 60, 'The water highlights remain visible at the lobby scale');
  assert.ok(result.fixed.every(count => count === 0), `Fixed props changed: ${JSON.stringify(result.fixed)}`);
  assert.ok(result.steady, 'Reduced motion is stable');
  assert.ok(result.cleanSky, `Unexpected content in moving sky texture: ${JSON.stringify(result)}`);
  assert.ok(result.widths.every(width => width === 320), 'The samples match the lobby width');
  assert.deepEqual(errors, []);

  const destination = process.env.DOCK_ENVIRONMENT_CAPTURE;
  if (destination) {
    for (const kind of ['sky', 'water']) await mkdir(resolve(destination, kind), {recursive: true});
    const frames = Number(process.env.DOCK_ENVIRONMENT_FRAMES ?? 192);
    for (let frame = 0; frame < frames; frame++) {
      const images = await page.evaluate(seconds => {
        dockEnvironment.seek(seconds);
        return ['sky', 'water'].map(kind => document.querySelector('#' + kind).toDataURL().split(',')[1]);
      }, frame / 24);
      for (const [index, kind] of ['sky', 'water'].entries()) {
        await writeFile(resolve(destination, kind, `${String(frame).padStart(3, '0')}.png`), Buffer.from(images[index], 'base64'));
      }
    }
    await page.screenshot({path: resolve(destination, 'page-small.png'), fullPage: true});
  }
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
}
