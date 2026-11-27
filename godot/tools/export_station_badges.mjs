// Run only when adjusting the editable badge art. Runtime builds copy the PNGs.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch();
const stations = ['bridge', 'signal', 'chart', 'starport'];
const states = ['complete', 'current', 'locked', 'locked_checkpoint', 'action'];
try {
  const page = await browser.newPage();
  for (const station of stations) {
    const source = new URL(`../../art/ui/route/shared/godot/${station}.mjs`, import.meta.url);
    const png = await page.evaluate(async ({ program, states }) => {
      const module = URL.createObjectURL(new Blob([program], { type: 'text/javascript' }));
      const { paintBadge } = await import(module);
      URL.revokeObjectURL(module);
      const atlas = document.createElement('canvas');
      atlas.width = 192 * states.length;
      atlas.height = 192;
      const ctx = atlas.getContext('2d');
      for (const [column, state] of states.entries()) {
        ctx.setTransform(2, 0, 0, 2, column * 192 + 96, 86);
        paintBadge(ctx, state);
      }
      return atlas.toDataURL('image/png').split(',')[1];
    }, { program: await readFile(source, 'utf8'), states });
    const directory = new URL(`../../art/ui/route/${station}/`, import.meta.url);
    await mkdir(directory, { recursive: true });
    await writeFile(new URL('godot-badges.png', directory), Buffer.from(png, 'base64'));
  }
} finally {
  await browser.close();
}
