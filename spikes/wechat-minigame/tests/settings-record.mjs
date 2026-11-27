// Capture the released Canvas entry in its browser host with an isolated P24 save.
// Usage: node tests/settings-record.mjs <repo server URL> <evidence directory>
import assert from 'node:assert/strict';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {PACKING_CAMPAIGN as campaign} from '../../../demo/packing-campaign.js';
import {newAttempt, move, rotate} from '../../../demo/core.js';
import {waitForResources} from '../../../demo/tests/resource-ready.mjs';
import {driver} from '../../working-dock-static/convoy-check.mjs';
import {packingSnapshot} from '../../working-dock-static/draft-fixtures.mjs';

const [base, directory] = process.argv.slice(2);
assert(base && directory, 'Supply the local repo server URL and an evidence directory');
const out = path.resolve(directory);
await mkdir(out, {recursive: true});
const url = new URL('spikes/wechat-minigame/tests/browser-harness.html?production', base);
const {chromium} = await import(process.env.DOCK_PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({executablePath: process.env.DOCK_CHROME_PATH});
const seed = campaign.loadSave({getItem: () => null}, campaign).save;
for (const level of campaign.levels.slice(0, 23)) seed.cleared[level.id] = true;
const level = campaign.levels[23];
seed.current = newAttempt(level);
assert(rotate(level, seed.current, 'A'));
assert(move(level, seed.current, 'A', {x: 0, y: 0, r: 3}));
const fresh = newAttempt(level);
const freshSnapshot = {undo: 0, pieces: level.pieces.map(p => [p.id, fresh.rotations[p.id], fresh.placements[p.id] ?? null])};
const summaries = [];
try {
  for (const [width, height] of [[320, 568], [390, 844], [430, 932]]) {
    const context = await browser.newContext({viewport: {width, height}, hasTouch: true, isMobile: true, deviceScaleFactor: 1});
    try {
      const page = await context.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(([key, value]) => {
        if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
      }, [campaign.saveKey, JSON.stringify(seed)]);
      const {read, control, tap} = driver(page, out);
      const savedAttempt = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).current, campaign.saveKey);
      const captures = [];
      const preferences = async () => {
        const state = await read();
        return [state.audio.music, state.audio.sfx, state.ambient.reduced];
      };
      async function readyAtDock() {
        await waitForResources(page);
        await page.waitForFunction(() => JSON.parse(render_game_to_text()).buttons.some(b => b.id === 'dock-packing'));
      }
      async function enterPacking() {
        await control('dock-packing');
        await control('level-24');
        assert.equal((await read()).level.id, 24);
      }
      async function shot(name) {
        const state = await read(), viewport = await page.evaluate(() => wechatViewport());
        const controls = state.buttons.map(b => ({...b,
          x: viewport.offsetX + b.x * viewport.scale, y: viewport.offsetY + b.y * viewport.scale,
          w: b.w * viewport.scale, h: b.h * viewport.scale,
        }));
        for (const b of controls.filter(b => b.id.startsWith('modal-') && !b.id.startsWith('modal-outside-'))) {
          assert(b.w >= 43.99 && b.h >= 43.99, `${name}: ${b.id} keeps a 44px touch target`);
          assert(b.x >= 0 && b.y >= 0 && b.x + b.w <= width + .01 && b.y + b.h <= height + .01, `${name}: ${b.id} stays on screen`);
        }
        captures.push({name, mode: state.mode, modal: state.modal, viewport, controls});
        const surface = await page.evaluate(() => {
          const c = document.querySelector('#canvas'), v = wechatViewport();
          const row = JSON.parse(render_game_to_text()).buttons.find(b => b.id === 'modal-music');
          const rgba = row && c.getContext('2d').getImageData(
            Math.round((v.offsetX + (row.x + .40 * row.w) * v.scale) * v.pixelRatio),
            Math.round((v.offsetY + (row.y + .50 * row.h) * v.scale) * v.pixelRatio), 1, 1).data;
          return {size: [c.width, c.height], paper: rgba && Array.from(rgba)};
        });
        assert.deepEqual(surface.size, [width, height], 'offscreen drawing must not resize the screen');
        if (!name.includes('confirm')) {
          const [r, g, b] = surface.paper;
          assert(r > 160 && g > 125 && r - b > 35, 'the signed parchment card must be visible');
        }
        await page.screenshot({path: path.join(out, `${width}-${name}.png`)});
      }
      await page.goto(url.href);
      await readyAtDock();
      assert.equal((await read()).homeLobby.level, 24);
      await control('menu');
      assert.deepEqual(await preferences(), [true, true, false]);
      await control('modal-music');
      assert.deepEqual(await preferences(), [false, true, false]);
      await shot('home');
      const homeRow = captures.at(-1).controls.find(b => b.id === 'modal-music');
      assert(homeRow.w > 230, 'lobby settings grow beyond the old fixed 260px card');
      assert(homeRow.h > 44, 'lobby lettering and touch targets scale with its card');
      const savedBefore = await savedAttempt();
      await tap(3, height - 3);
      assert.equal((await read()).modal, null);
      // Exercise the user's actual first screen, not a test-only direct level entry.
      await control('dock-packing');
      assert.equal((await read()).mode, 'chapter');
      await control('menu');
      const chapterMenu = await read();
      for (const [id, label] of [['modal-rules', '玩法说明'], ['modal-restart-confirm', '重玩本关'], ['modal-resume', '返回游戏']]) {
        assert.equal(chapterMenu.buttons.find(b => b.id === id)?.label, label);
      }
      await shot('chapter');
      await page.keyboard.press('Escape');
      assert.equal((await read()).mode, 'chapter', 'Escape closes the menu without entering a puzzle');
      assert.equal((await read()).modal, null);
      assert.deepEqual(await savedAttempt(), savedBefore);
      await control('menu');
      await tap(3, height - 3);
      assert.equal((await read()).modal, 'menu', 'chapter game menu does not dismiss from the backdrop');
      await control('modal-restart-confirm');
      assert.equal((await read()).modal, 'restart-confirm');
      await shot('chapter-confirm');
      assert.deepEqual(await savedAttempt(), savedBefore, 'opening reset confirmation preserves the saved draft');
      await control('modal-0');
      assert.equal((await read()).modal, 'menu');
      assert.deepEqual(await savedAttempt(), savedBefore, 'canceling map reset preserves the saved draft');
      await control('modal-resume');
      assert.equal((await read()).mode, 'play');
      assert.equal((await read()).level.id, 24, 'map resume restores the actual saved P24');
      const before = packingSnapshot(await read());
      assert.equal(before.undo, 2);
      assert.deepEqual(before.pieces.find(([id]) => id === 'A')[2], {x: 0, y: 0, r: 3});
      await control('back');
      assert.equal((await read()).mode, 'chapter');
      await control('menu');
      await control('modal-rules');
      assert.equal((await read()).mode, 'play');
      assert.equal((await read()).level.id, 24);
      assert.equal((await read()).packing.guidance.mode, 'review');
      assert.deepEqual(packingSnapshot(await read()), before, 'map rules retain the draft');
      await control('menu');
      assert.deepEqual(await preferences(), [false, true, false]);
      await shot('p24');
      await tap(3, height - 3);
      assert.equal((await read()).modal, 'menu');
      await control('modal-restart-confirm');
      assert.equal((await read()).modal, 'restart-confirm');
      await shot('confirm');
      await control('modal-0');
      assert.equal((await read()).modal, 'menu');
      assert.deepEqual(packingSnapshot(await read()), before);
      await control('modal-rules');
      assert.equal((await read()).packing.guidance.mode, 'review');
      await control('menu');
      await control('modal-sound');
      await control('modal-motion');
      await control('modal-resume');
      assert.deepEqual(packingSnapshot(await read()), before);
      assert.deepEqual(await preferences(), [false, false, true]);
      await control('back');
      if ((await read()).mode === 'chapter') await control('page-home');
      await control('dock-convoy');
      await page.waitForFunction(() => JSON.parse(render_game_to_text()).buttons.some(b => b.id === 'convoy-menu'));
      await control('convoy-menu');
      assert.deepEqual(await preferences(), [false, false, true]);
      await control('modal-dismiss');
      await control('dock-home');
      await page.reload();
      await readyAtDock();
      await control('menu');
      assert.deepEqual(await preferences(), [false, false, true]);
      await control('modal-dismiss');
      await enterPacking();
      assert.deepEqual(packingSnapshot(await read()), before);
      await control('undo');
      assert.equal((await read()).undoCount, 1);
      assert.equal((await read()).pieces.find(p => p.id === 'A').placed, null);
      // Commit a real in-level restart only after all continuation/undo checks.
      await control('menu');
      await control('modal-restart-confirm');
      await control('modal-1');
      assert.equal((await read()).mode, 'play');
      assert.equal((await read()).level.id, 24);
      assert.equal((await read()).undoCount, 0);
      assert.deepEqual(packingSnapshot(await read()), freshSnapshot);
      // Add a new reversible action, then restart it through the first-screen menu.
      const piece = (await read()).pieces.find(p => p.id === 'A');
      const v = await page.evaluate(() => wechatViewport());
      await tap(v.offsetX + (piece.view.x + (piece.cells[0][0] + .5) * piece.view.u) * v.scale,
        v.offsetY + (piece.view.y + (piece.cells[0][1] + .5) * piece.view.u) * v.scale);
      await control('rotate');
      assert.equal((await read()).undoCount, 1);
      await control('back');
      await control('menu');
      await control('modal-restart-confirm');
      await control('modal-1');
      assert.equal((await read()).mode, 'play');
      assert.equal((await read()).level.id, 24);
      assert.equal((await read()).undoCount, 0);
      assert.deepEqual(packingSnapshot(await read()), freshSnapshot);
      await control('menu');
      await control('modal-resume');
      assert.equal((await read()).modal, null);
      await page.reload();
      await readyAtDock();
      await enterPacking();
      assert.equal((await read()).undoCount, 0, 'confirmed map restart persists across reload');
      assert.deepEqual(packingSnapshot(await read()), freshSnapshot);
      assert.deepEqual(errors, []);
      const panels = ['home', 'chapter', 'p24'].map(name => path.join(out, `${width}-${name}.png`));
      const composite = path.join(out, `settings-${width}.png`);
      execFileSync('ffmpeg', ['-y', '-v', 'error', ...panels.flatMap(file => ['-i', file]), '-filter_complex', 'hstack=inputs=3', '-frames:v', '1', composite]);
      const compositePixels = await page.evaluate(async ({sources, width, height}) => {
        const images = await Promise.all(sources.map(async src => {
          const image = new Image(); image.src = src; await image.decode(); return image;
        }));
        const canvas = document.createElement('canvas'); canvas.width = width * 3; canvas.height = height;
        const ctx = canvas.getContext('2d'); ctx.drawImage(images[0], 0, 0);
        const matches = images.slice(1).map((image, index) => {
          const segment = ctx.getImageData(index * width, 0, width, height).data;
          const original = document.createElement('canvas'); original.width = width; original.height = height;
          const c = original.getContext('2d'); c.drawImage(image, 0, 0);
          const pixels = c.getImageData(0, 0, width, height).data;
          return image.width === width && image.height === height && pixels.every((value, i) => value === segment[i]);
        });
        return {width: images[0].width, height: images[0].height, matches};
      }, {sources: await Promise.all([composite, ...panels].map(async file => 'data:image/png;base64,' + (await readFile(file)).toString('base64'))), width, height});
      assert.deepEqual(compositePixels, {width: width * 3, height, matches: [true, true, true]}, 'composite keeps all three complete captures pixel-for-pixel');
      summaries.push({width, height, resume: before, afterReload: await preferences(), composite: compositePixels, captures, errors});
      console.log(`${width}×${height}: home, chapter entry/actions, P24, convoy, cancel/reset protection, persistence and undo passed`);
    } finally { await context.close(); }
  }
  const buildFiles = ['game.js', 'dist/settings-panel.js', 'dist/controller.js', 'dist/render.js'];
  const build = Object.fromEntries(await Promise.all(buildFiles.map(async file => [file,
    createHash('sha256').update(await readFile(new URL('../' + file, import.meta.url))).digest('hex')])));
  await writeFile(path.join(out, 'settings-checks.json'), JSON.stringify({url: url.href, build, summaries}, null, 2));
} finally { await browser.close(); }
