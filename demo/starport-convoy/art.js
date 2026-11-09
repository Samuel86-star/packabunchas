// Source coordinates are the original production atlas coordinates, not export pixels.
const sources = {
  play: [
    '../../assets/art/journal-source/starport-convoy/runtime/play-single.webp',
    941,
    1672,
  ],
  home: [
    '../../assets/art/journal-source/starport-convoy/runtime/home-ui.webp',
    941,
    1672,
  ],
  friends: [
    '../../assets/art/journal-source/starport-convoy/runtime/friends-ui.webp',
    112,
    112,
  ],
  paper: [
    '../../assets/art/journal-source/starport-convoy/runtime/settings-panel.webp',
    941,
    1671,
  ],
  cabin: [
    '../../assets/art/journal-source/starport-convoy/runtime/cabin-complete.webp',
    1536,
    1024,
  ],
  fabric: [
    '../../assets/art/journal-source/starport-convoy/runtime/washes.webp',
    390,
    65,
  ],
  boat: [
    '../../assets/art/journal-source/starport-convoy/runtime/boat-hull.webp',
    256,
    151,
  ],
  crate: [
    '../../assets/art/journal-source/starport-convoy/runtime/cargo-crate.webp',
    192,
    199,
  ],
};
const images = {};
export async function loadArt() {
  await Promise.all(
    Object.entries(sources).map(async ([id, [src]]) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      images[id] = image;
    }),
  );
  await installSkins();
}
export function art(ctx, id, source, x, y, w, h) {
  const image = images[id];
  const [, sw, sh] = sources[id];
  const [sx, sy, cw, ch] = source;
  ctx.drawImage(
    image,
    (sx * image.width) / sw,
    (sy * image.height) / sh,
    (cw * image.width) / sw,
    (ch * image.height) / sh,
    x,
    y,
    w,
    h,
  );
}
function slice(ctx, id, xs, ys, dx, dy) {
  for (let j = 0; j < ys.length - 1; j++)
    for (let i = 0; i < xs.length - 1; i++)
      art(
        ctx,
        id,
        [xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j]],
        dx[i],
        dy[j],
        dx[i + 1] - dx[i],
        dy[j + 1] - dy[j],
      );
}
// Use only the narrow painted inner rim. Heavy portholes and the launch ramp no longer consume touch area.
export function cabin(ctx, x, y, w, h, side = 10) {
  const xs = [352, 384, 1152, 1184],
    ys = [316, 348, 752, 784];
  const dx = [x - side, x, x + w, x + w + side],
    dy = [y - side, y, y + h, y + h + side];
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      if (row === 1 && col === 1) continue;
      art(
        ctx,
        'cabin',
        [xs[col], ys[row], xs[col + 1] - xs[col], ys[row + 1] - ys[row]],
        dx[col],
        dy[row],
        dx[col + 1] - dx[col],
        dy[row + 1] - dy[row],
      );
    }
}
export function boatHull(ctx, x, y, size) {
  art(
    ctx,
    'boat',
    [0, 0, 256, 151],
    x - size / 2,
    y - (size * 151) / 512,
    size,
    (size * 151) / 256,
  );
}
async function installSkins() {
  const skins = {
    title: [
      360,
      74,
      (c, w, h) =>
        slice(
          c,
          'play',
          [300, 340, 600, 640],
          [65, 155],
          [0, 18, w - 18, w],
          [0, h],
        ),
    ],
    panel: [
      360,
      320,
      (c, w, h) =>
        slice(
          c,
          'paper',
          [28, 138, 800, 912],
          [199, 309, 1457, 1567],
          [0, 22, w - 22, w],
          [0, 22, h - 22, h],
        ),
    ],
    tray: [
      350,
      100,
      (c, w, h) =>
        slice(
          c,
          'play',
          [0, 160, 781, 941],
          [988, 1090, 1310, 1405],
          [0, 40, w - 40, w],
          [0, 26, h - 24, h],
        ),
    ],
    tool: [
      86,
      58,
      (c, w, h) =>
        slice(
          c,
          'play',
          [25, 80, 263, 318],
          [1456, 1602],
          [0, 16, w - 16, w],
          [0, h],
        ),
    ],
    action: [
      256,
      62,
      (c, w, h) =>
        slice(
          c,
          'home',
          [60, 225, 720, 885],
          [950, 1215],
          [0, 39, w - 39, w],
          [0, h],
        ),
    ],
    round: [
      48,
      48,
      (c, w, h) => art(c, 'friends', [0, 0, 112, 112], 0, 0, w, h),
    ],
    heading: [
      360,
      138,
      (c, w, h) => {
        c.save();
        c.beginPath();
        const points = [
          [0, 35],
          [5, 23],
          [35, 15],
          [42, 0],
          [55, 0],
          [63, 17],
          [96, 27],
          [99, 41],
          [97, 90],
          [93, 99],
          [73, 91],
          [52, 86],
          [32, 90],
          [6, 99],
          [2, 87],
        ];
        points.forEach(([x, y], i) =>
          i
            ? c.lineTo((x * w) / 100, (y * h) / 100)
            : c.moveTo((x * w) / 100, (y * h) / 100),
        );
        c.closePath();
        c.clip();
        art(c, 'home', [130, 35, 680, 270], 0, 0, w, h);
        c.restore();
      },
    ],
  };
  for (const [name, [w, h, draw]] of Object.entries(skins)) {
    const image = document.createElement('canvas');
    image.width = w * 2;
    image.height = h * 2;
    const ctx = image.getContext('2d');
    ctx.scale(2, 2);
    draw(ctx, w, h);
    // Blob encoding yields to input; URLs live for the document, with a fixed seven-skin budget.
    const blob = await new Promise((resolve) =>
      image.toBlob(resolve, 'image/png'),
    );
    document.documentElement.style.setProperty(
      `--art-${name}`,
      `url("${URL.createObjectURL(blob)}")`,
    );
  }
}
