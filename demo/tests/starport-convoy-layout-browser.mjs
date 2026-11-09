import {runtimeCaptureDirectory} from './runtime-capture-output.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const captureOutput=await runtimeCaptureDirectory('convoy');
const browser = await chromium.launch({ headless: true });
const base =
  process.env.CONVOY_URL || 'http://127.0.0.1:8777/demo/starport-convoy/';
const errors = [];
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(e.message));
  const state = () => page.evaluate(() => JSON.parse(render_game_to_text()));
  const geometry = () =>
    page.evaluate(() => {
      const rect = (id) =>
        document.getElementById(id).getBoundingClientRect().toJSON();
      return {
        goal: rect('goal-header'),
        content: rect('game-content'),
        deck: rect('control-deck'),
        board: rect('board'),
        pageWidth: document.documentElement.scrollWidth,
        pageHeight: document.documentElement.scrollHeight,
      };
    });
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [430, 932],
    [1280, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(`${base}?level=24&test=layout-${width}`);
    await page.waitForSelector('#boot-status', { state: 'hidden' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(320);
    const before = await geometry(),
      s = await state();
    assert.ok(before.goal.bottom <= before.content.top);
    assert.ok(before.content.bottom <= before.deck.top);
    assert.ok(before.deck.bottom <= height);
    assert.ok(before.pageWidth <= width);
    assert.ok(
      before.pageHeight <= height + 1,
      'game scroll stays inside its own middle pane',
    );
    if (s.overview)
      assert.ok(
        before.board.bottom <= before.content.bottom + 1,
        'the entire read-only board fits above the controls',
      );
    if (width >= 390) {
      assert.equal(s.overview, false);
      assert.ok(s.layout.cell >= 49);
      assert.ok(before.board.width <= before.content.width);
    }
    if (width >= 1000)
      assert.ok(s.layout.cell >= 70, 'desktop uses the larger board width');
    await page
      .locator('#game-content')
      .evaluate((e) => (e.scrollTop = e.scrollHeight));
    const after = await geometry();
    assert.equal(after.goal.top, before.goal.top);
    assert.equal(after.deck.bottom, before.deck.bottom);
    const targets = await page
      .locator('#control-deck button:visible, #control-deck a:visible')
      .evaluateAll((es) =>
        es.map((e) => ({ id: e.id, ...e.getBoundingClientRect().toJSON() })),
      );
    for (const r of targets) {
      assert.ok(r.width >= 44 && r.height >= 44, JSON.stringify(r));
      assert.ok(
        r.top >= after.deck.top && r.bottom <= height,
        JSON.stringify(r),
      );
    }
    await page.locator('#hint').click();
    await page.waitForTimeout(60);
    const hint = await page.locator('#hint-panel').boundingBox(),
      area = (await geometry()).content;
    assert.ok(
      hint.y >= area.top - 1 && hint.y + hint.height <= area.bottom + 1,
      'hint is revealed inside the content viewport',
    );
    await page.locator('#hint-close').click();
    await page.locator('#game-content').evaluate((e) => (e.scrollTop = 0));
    await page.screenshot({
      path: new URL(
        `${width}-layout.png`,
        captureOutput,
      ).pathname,
    });
  }
  // A pause can expose multiple transport buttons without pushing them outside the thumb zone.
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(base + '?level=1&test=layout-paused');
  await page.waitForSelector('#boot-status', { state: 'hidden' });
  await page.locator('#run').click();
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  assert.equal((await state()).mode, 'paused');
  for (const id of [
    'tool-draw',
    'tool-erase',
    'undo',
    'hint',
    'run',
    'step',
    'edit',
    'exit',
  ]) {
    const r = await page.locator('#' + id).boundingBox();
    assert.ok(
      r.y >= 0 && r.y + r.height <= 568 && r.x >= 0 && r.x + r.width <= 320,
      JSON.stringify({ id, ...r }),
    );
  }
  await page.screenshot({
    path: new URL(
      '320-paused.png',
      captureOutput,
    ).pathname,
  });
  assert.deepEqual(errors, []);
  console.log(
    'Layout passed: anchored goal and controls, larger cells, 44px touch targets, hint reveal, pause, mobile and desktop.',
  );
} finally {
  await browser.close();
}
