import {createServer} from 'node:http';
import {readFile, writeFile} from 'node:fs/promises';
import {resolve, extname, relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const output = 'assets/art/journal-source/home/handmade/working-dock/environment/';
const cuts = JSON.parse(await readFile(resolve(repo, output, 'source/cuts.json'), 'utf8'));
const {chromium} = await import(process.env.DOCK_PLAYWRIGHT_MODULE ?? 'playwright');
const server = createServer(async (request, response) => {
  const name = resolve(repo, '.' + new URL(request.url, 'http://localhost').pathname);
  if (relative(repo, name).startsWith('..')) {
    response.writeHead(404).end();
    return;
  }
  try {
    const bytes = await readFile(name);
    response.setHeader('Content-Type', extname(name) === '.png' ? 'image/png' : 'application/json');
    response.end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({headless: true, executablePath: process.env.DOCK_CHROME_PATH});
try {
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/${cuts.master}`);
  const images = await page.evaluate(async ({cuts, output}) => {
    const surface = (width, height) => Object.assign(document.createElement('canvas'), {width, height});
    async function image(path) {
      const result = new Image();
      result.src = new URL('/' + path, location.href);
      await result.decode();
      return result;
    }
    const original = await image(cuts.master);
    const extension = await image(output + 'source/sky-extension.png');
    const calmWater = await image(output + 'source/water-cleanup.png');
    const result = {};
    const save = (name, canvas) => { result[name] = canvas.toDataURL().split(',')[1]; };
    const fullCrop = crop => {
      const [x, y, width, height] = crop;
      const canvas = surface(width, height);
      canvas.getContext('2d').drawImage(original, x, y, width, height, 0, 0, width, height);
      return canvas;
    };
    function maskFor(config) {
      const [x, y, width, height] = config.crop;
      const high = surface(width * 3, height * 3);
      const brush = high.getContext('2d');
      brush.scale(3, 3);
      brush.translate(-x, -y);
      for (const path of config.openings) brush.fill(new Path2D(path));
      brush.globalCompositeOperation = 'destination-out';
      for (const path of config.occluders ?? []) brush.fill(new Path2D(path));
      const mask = surface(width, height);
      mask.getContext('2d').drawImage(high, 0, 0, width, height);
      return mask;
    }
    function cut(source, mask, inverted = false) {
      const canvas = surface(source.width, source.height);
      const brush = canvas.getContext('2d');
      brush.drawImage(source, 0, 0);
      brush.globalCompositeOperation = inverted ? 'destination-out' : 'destination-in';
      brush.drawImage(mask, 0, 0);
      return canvas;
    }

    function protectSkyForeground(mask, reference) {
      const brush = mask.getContext('2d', {willReadFrequently: true});
      const pixels = brush.getImageData(0, 0, mask.width, mask.height);
      const colors = reference.getContext('2d').getImageData(0, 0, mask.width, mask.height).data;
      const distance = new Float32Array(mask.width * mask.height);
      for (let y = 0; y < mask.height; y++) {
        for (let x = 0; x < mask.width; x++) {
          const index = y * mask.width + x;
          distance[index] = pixels.data[index * 4 + 3] < 250 ? 0 : Math.min(
            x > 0 ? distance[index - 1] + 1 : 1,
            y > 0 ? distance[index - mask.width] + 1 : 1
          );
        }
      }
      for (let y = mask.height - 1; y >= 0; y--) {
        for (let x = mask.width - 1; x >= 0; x--) {
          const index = y * mask.width + x;
          distance[index] = Math.min(distance[index],
            x + 1 < mask.width ? distance[index + 1] + 1 : 1,
            y + 1 < mask.height ? distance[index + mask.width] + 1 : 1);
        }
      }
      for (let index = 0; index < pixels.data.length; index += 4) {
        const [red, green, blue] = colors.subarray(index, index + 3);
        const coolSky = blue > red + 6 && blue > green + 2;
        const star = blue > 170 && blue >= red - 4 && green >= red - 4;
        if (distance[index / 4] <= 10 && !coolSky && !star) pixels.data[index + 3] = 0;
      }
      brush.putImageData(pixels, 0, 0);
    }

    const sky = fullCrop(cuts.sky.crop);
    const skyMask = maskFor(cuts.sky);
    protectSkyForeground(skyMask, sky);
    save('sky-openings.png', skyMask);
    const planetsMask = surface(sky.width, sky.height);
    const planetBrush = planetsMask.getContext('2d');
    for (const [x, y, radius] of cuts.sky.planets) {
      planetBrush.beginPath();
      planetBrush.arc(x, y, radius, 0, Math.PI * 2);
      planetBrush.fill();
    }
    const foreground = cut(sky, skyMask, true);
    const planets = cut(sky, planetsMask);
    save('sky-foreground.png', foreground);
    save('sky-planets.png', planets);
    const padding = cuts.sky.padding;
    const depth = surface(sky.width + padding * 2, sky.height + padding * 2);
    const depthBrush = depth.getContext('2d');
    depthBrush.drawImage(extension, 0, 0, depth.width, depth.height);
    save('sky-depth.png', depth);
    const skyReassembled = surface(sky.width, sky.height);
    const skyBrush = skyReassembled.getContext('2d');
    skyBrush.drawImage(depth, -padding, -padding);
    skyBrush.drawImage(planets, 0, 0);
    skyBrush.drawImage(foreground, 0, 0);
    save('sky-reassembled.png', skyReassembled);

    const water = fullCrop(cuts.water.crop);
    const waterMask = maskFor(cuts.water);
    const waterForeground = cut(water, waterMask, true);
    save('water-openings.png', waterMask);
    save('water-foreground.png', waterForeground);
    const waterBase = surface(water.width, water.height);
    waterBase.getContext('2d').drawImage(calmWater, 0, 0, water.width, water.height);
    save('water-base.png', cut(waterBase, waterMask));

    const reflections = surface(water.width, water.height);
    const reflectionBrush = reflections.getContext('2d');
    const source = water.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, water.width, water.height).data;
    const mirrored = reflectionBrush.createImageData(water.width, water.height);
    const waterTop = cuts.water.crop[1];
    for (const bank of cuts.water.banks) {
      for (let i = 1; i < bank.length; i++) {
        const [left, y] = bank[i - 1];
        const [right, next] = bank[i];
        for (let x = left; x < right; x++) {
          const shore = Math.round(y + (next - y) * (x - left) / (right - left));
          for (let depth = 1; depth < 84; depth++) {
            const sampleY = shore - waterTop - Math.round(depth * 0.65);
            const targetY = shore - waterTop + depth;
            if (sampleY < 0 || targetY >= water.height) continue;
            const from = (sampleY * water.width + x) * 4;
            const to = (targetY * water.width + x) * 4;
            for (let channel = 0; channel < 3; channel++) mirrored.data[to + channel] = source[from + channel] * 0.61;
            mirrored.data[to + 3] = 105 * Math.pow(1 - depth / 84, 1.8);
          }
        }
      }
    }
    reflectionBrush.putImageData(mirrored, 0, 0);
    reflectionBrush.globalCompositeOperation = 'destination-in';
    reflectionBrush.drawImage(waterMask, 0, 0);
    save('water-reflections.png', reflections);

    const glints = surface(water.width, water.height);
    const glowBrush = glints.getContext('2d');
    const random = n => ((Math.sin(n * 78.233 + 4.93) * 43758.5453) % 1 + 1) % 1;
    for (let i = 0; i < 1500; i++) {
      const x = random(i * 5) * water.width;
      const y = random(i * 5 + 1) * water.height;
      const length = 10 + random(i * 5 + 2) * 18;
      const height = 2.8 + random(i * 5 + 3) * 1.4;
      const gradient = glowBrush.createRadialGradient(x, y, 0, x, y, length / 2);
      const warm = random(i * 5 + 4) < 0.3;
      gradient.addColorStop(0, warm ? '#e0b571e6' : '#b9d7d6e6');
      gradient.addColorStop(1, warm ? '#bfa47700' : '#9ebec600');
      glowBrush.save();
      glowBrush.translate(x, y);
      glowBrush.scale(1, height / length);
      glowBrush.translate(-x, -y);
      glowBrush.fillStyle = gradient;
      glowBrush.fillRect(x - length, y - length, length * 2, length * 2);
      glowBrush.restore();
    }
    glowBrush.globalCompositeOperation = 'destination-in';
    glowBrush.drawImage(waterMask, 0, 0);
    save('water-glints.png', glints);

    const waterReassembled = surface(water.width, water.height);
    const waterBrush = waterReassembled.getContext('2d');
    waterBrush.drawImage(cut(waterBase, waterMask), 0, 0);
    waterBrush.drawImage(reflections, 0, 0);
    waterBrush.drawImage(waterForeground, 0, 0);
    save('water-reassembled.png', waterReassembled);
    save('sky-reference.png', sky);
    save('water-reference.png', water);
    const preview = surface(1000, 570);
    const previewBrush = preview.getContext('2d');
    previewBrush.fillStyle = '#1b2027';
    previewBrush.fillRect(0, 0, preview.width, preview.height);
    const tiles = [
      ['深空延展', depth], ['窗口遮罩', skyMask], ['窗框与前景', foreground], ['星空回拼', skyReassembled],
      ['水体底色', cut(waterBase, waterMask)], ['水面遮罩', waterMask], ['石岸与前景', waterForeground], ['水面回拼', waterReassembled],
    ];
    tiles.forEach(([label, image], index) => {
      const x = (index % 4) * 250 + 12;
      const y = Math.floor(index / 4) * 280 + 14;
      previewBrush.fillStyle = '#eadfc9';
      previewBrush.font = '18px system-ui';
      previewBrush.fillText(label, x, y + 18);
      const scale = Math.min(226 / image.width, 225 / image.height);
      previewBrush.drawImage(image, x, y + 34, image.width * scale, image.height * scale);
    });
    save('layer-preview.png', preview);
    return result;
  }, {cuts, output});
  for (const [name, data] of Object.entries(images)) {
    await writeFile(resolve(repo, output, name), Buffer.from(data, 'base64'));
  }
  const files = ['source/cuts.json', 'source/prompts.md', 'source/sky-extension.png', 'source/water-cleanup.png', ...Object.keys(images)];
  const manifest = {
    kind: 'working-dock-independent-environment',
    master: {file: cuts.master, sha256: createHash('sha256').update(await readFile(resolve(repo, cuts.master))).digest('hex')},
    crops: {sky: cuts.sky.crop, water: cuts.water.crop},
    build: 'demo/tools/working-dock-environment/build-assets.mjs',
    method: '内置 ImageGen 补绘与手工路径遮罩。窗外采用完整连续的深空底图，水体采用局部清理素材，前景与独立行星沿用母版。',
    files: await Promise.all(files.map(async file => ({file, sha256: createHash('sha256').update(await readFile(resolve(repo, output, file))).digest('hex')}))),
  };
  await writeFile(resolve(repo, output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Exported ${Object.keys(images).length} layers and manifest.`);
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
