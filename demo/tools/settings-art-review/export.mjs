import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium} = await import(process.env.DOCK_PLAYWRIGHT_MODULE ?? 'playwright');
const output = process.argv[2];
if (!output) throw new Error('Pass the output directory for the settings artwork.');
await mkdir(output, {recursive: true});
const root = fileURLToPath(new URL('../../../', import.meta.url));
const url = process.env.SETTINGS_REVIEW_URL ?? 'http://settings-art.test/demo/tools/settings-art-review/settings-context.html';
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});

try {
  const page = await browser.newPage({viewport: {width: 920, height: 960}, deviceScaleFactor: 1});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('requestfailed', request => errors.push(request.url()));
  await page.context().route('http://settings-art.test/**', async route => {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(route.request().url()).pathname));
    assert(file.startsWith(root));
    await route.fulfill({path: file});
  });

  async function openReview(query) {
    await page.goto(url + query);
    await page.waitForFunction(() => !!window.settingsArtReady);
    await page.evaluate(async () => {
      await window.settingsArtReady;
      await document.fonts.ready;
      const files = new Set(Array.from(document.querySelectorAll('.scene image'), i => i.getAttribute('href')));
      await Promise.all(Array.from(files, file => { const img = new Image(); img.src = file; return img.decode(); }));
    });
  }

  await openReview('');
  await page.locator('main').screenshot({path: path.join(output, 'settings-context-320.png')});
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await openReview('?art&size=' + w);
    const screens = page.locator('.screen');
    const [browse, play] = await screens.all();
    for (const [i, screen] of [browse, play].entries()) {
      const frame = await screen.boundingBox(), card = await screen.locator('.panel').boundingBox();
      const capsule = await screen.locator('.capsule').boundingBox(), gesture = await screen.locator('.gesture').boundingBox();
      const cardWidth = i ? 260 : w - 32, ratio = cardWidth / 260;
      assert.deepEqual([frame.width, frame.height, card.width], [w, h, cardWidth]);
      assert(Math.abs(card.height - (i ? 260 * 4 / 3 : 245 * ratio)) < .02);
      assert(Math.abs(card.y - frame.y - (h - card.height) / 2) <= .5);
      assert.equal(card.x - frame.x, (w - card.width) / 2);
      assert(card.y > capsule.y + capsule.height + 8 && card.y + card.height < gesture.y - 8);
      const rows = screen.getByRole('switch');
      assert.deepEqual(await rows.evaluateAll(rs => rs.map(r => [r.ariaLabel, r.getAttribute('aria-checked')])),
        [['音乐', 'false'], ['音效', 'true'], ['减少动态效果', 'false']]);
      const boxes = await Promise.all((await rows.all()).map(r => r.boundingBox()));
      boxes.forEach((box, index) => {
        assert(Math.abs(box.height - 44 * ratio) < .02);
        assert(Math.abs(box.width - 230 * ratio) < .02);
        if (index) assert(Math.abs(box.y - boxes[index - 1].y - boxes[index - 1].height - 8 * ratio) < .03);
      });
    }
    await page.locator('main').screenshot({path: path.join(output, 'settings-states-' + w + '.png')});

    // Verify both the accessible state and the pixels. A changed label alone
    // would miss a painter still using a second, stale copy of the preferences.
    const canvases = page.locator('.paper-surface');
    const pixels = () => canvases.evaluateAll(cs => cs.map(c => c.toDataURL()));
    const start = await pixels();
    if (w === 320) {
      // Export the navigation master at its authoring size, before lobby scaling.
      await openReview('?art&size=320&master=base');
      const navigation = await browse.locator('.paper-surface').evaluate(c => c.toDataURL('image/png').split(',')[1]);
      await writeFile(path.join(output, 'navigation-settings-panel.png'), Buffer.from(navigation, 'base64'));
      await openReview('?art&size=320');
    }
    // Sample both ends and the exposed leather at phone scale, independently of the text.
    const switches = () => canvases.evaluateAll(cs => cs.map(c => {
      const crop = document.createElement('canvas');
      crop.width = 52;
      crop.height = 22;
      const ctx = crop.getContext('2d', {willReadFrequently: true});
      const scale = c.width / c.clientWidth;
      function materialAt(x) {
        // Sample the face above its engraved compass, where the cream material is exposed.
        const data = ctx.getImageData(x, 5, 4, 4).data;
        let red = 0, green = 0, blue = 0;
        for (let i = 0; i < data.length; i += 4) {
          red += data[i]; green += data[i + 1]; blue += data[i + 2];
        }
        return {red: red / 16, green: green / 16, blue: blue / 16};
      }
      return Array.from(c.parentElement.querySelectorAll('[role=switch]'), row => {
        const bounds = row.getBoundingClientRect(), card = c.getBoundingClientRect(), ratio = card.width / 260;
        const x = bounds.right - card.left - 64 * ratio, y = bounds.top - card.top + bounds.height / 2 - 11 * ratio;
        ctx.drawImage(c, x * scale, y * scale, 52 * ratio * scale, 22 * ratio * scale, 0, 0, 52, 22);
        return {
          text: row.querySelector('.value').textContent,
          checked: row.getAttribute('aria-checked'),
          left: materialAt(8), middle: materialAt(24), right: materialAt(38),
        };
      });
    }));
    function checkState(sample, on) {
      assert.equal(sample.text, on ? '开启' : '关闭');
      assert.equal(sample.checked, String(on));
      const thumb = on ? sample.right : sample.left;
      const exposedEnd = on ? sample.left : sample.right;
      assert(thumb.red > 205 && thumb.green > exposedEnd.green + 25, 'cream thumb must sit at the selected end: ' + JSON.stringify(sample));
      for (const leather of [exposedEnd, sample.middle]) {
        if (on) assert(leather.green > leather.red + 15 && leather.green > leather.blue + 10, 'green leather must be exposed');
        else assert(leather.red > leather.green + 25 && leather.green > leather.blue + 20, 'tan leather must be exposed');
      }
    }
    const resting = await switches();
    resting.forEach(card => card.forEach((sample, j) => checkState(sample, j === 1)));
    for (const [i, label] of ['音乐', '音效', '减少动态效果'].entries()) {
      await browse.getByRole('switch', {name: label}).click();
      const changed = await switches();
      changed.forEach((card, side) => card.forEach((sample, j) => {
        if (i === j) {
          checkState(sample, i !== 1);
        } else {
          assert.deepEqual(sample, resting[side][j]);
        }
      }));
      await play.getByRole('switch', {name: label}).click();
      assert.deepEqual(await switches(), resting);
    }
    assert.deepEqual(await pixels(), start);
    await play.locator('.scrim').click({position: {x: 8, y: 90}});
    assert(await play.locator('.panel').isVisible());
    await browse.locator('.scrim').click({position: {x: 8, y: 90}});
    assert(await browse.locator('.panel').isHidden());
    // Click the leading pictogram on each plate; it belongs to the same action as the lettering.
    for (const [id, label] of [['rules', '玩法说明'], ['restart', '重玩本关']]) {
      const reference = await play.getAttribute('data-' + id);
      const [popup] = await Promise.all([
        page.waitForEvent('popup'),
        play.getByRole('button', {name: label}).click({position: {x: 24, y: 22}}),
      ]);
      await popup.waitForURL(new URL(reference, page.url()).href);
      await popup.close();
      assert(await play.locator('.panel').isVisible());
    }
    await play.getByRole('button', {name: '返回游戏'}).click({position: {x: 72, y: 23}});
    assert(await play.locator('.panel').isHidden());
    await play.getByRole('button', {name: '打开菜单'}).click();
    await browse.getByRole('button', {name: '打开航行设置'}).click();
    assert.deepEqual(await pixels(), start);
    console.log(w + ' × ' + h + ' · 皮革滑钮两态正确，三个图标所在位置均能触发对应按钮');
  }
  if (process.argv.includes('--master')) {
    await openReview('?art&size=320&master=8k');
    const play = page.locator('.screen[data-mode="play"]');
    assert.deepEqual(await play.locator('.panel .action').allTextContents(), ['玩法说明', '重玩本关', '继续游戏']);
    const canvas = play.locator('.paper-surface');
    assert.deepEqual(await canvas.evaluate(c => [c.width, c.height]), [6144, 8192]);
    const [master] = await Promise.all([
      page.waitForEvent('download', {timeout: 90000}),
      canvas.evaluate(async c => {
        const blob = await new Promise(resolve => c.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('8K PNG encoding failed');
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'gameplay-settings-panel-8k.png';
        link.click();
      }),
    ]);
    await master.saveAs(path.join(output, 'gameplay-settings-panel-8k.png'));
    console.log('6144 × 8192 · 已从共用组件重新排印母稿');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
