// Generated from art/motion/home/lobby/sky-painter.js. Do not edit.
const skyLoopSeconds = 32;

const turn = 2 * Math.PI;
const skyWidth = 942;
const openingHeight = 825 / 2560 * 1670;
const wrap = (value, length) => ((value % length) + length) % length;

function randomFrom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const cloudBands = [
  { sprite: 0, delay: 1.1, y: 260, w: 354, h: 96, angle: -.17, travel: 790, opacity: .86 },
  { sprite: 1, delay: 2.8, y: 339, w: 262, h: 59, angle: -.13, travel: 690, opacity: .70 },
  { sprite: 2, delay: 0, y: 311, w: 190, h: 42, angle: -.11, travel: 790, opacity: .64 },
  { sprite: 3, delay: 4.1, y: 252, w: 242, h: 55, angle: -.09, travel: 650, opacity: .65 },
  { sprite: 2, delay: 6.8, y: 390, w: 165, h: 37, angle: -.12, travel: 690, opacity: .42 },
].map(band => ({
  ...band,
  halfWidth: (band.w * Math.cos(band.angle) + band.h * Math.abs(Math.sin(band.angle))) / 2,
}));

function forVisibleCopies(x, travel, halfWidth, draw) {
  for (let center = wrap(x, travel) - travel; center < skyWidth + halfWidth; center += travel) {
    if (center + halfWidth > 0) draw(center);
  }
}

function drawStar(context, x, y, radius, alpha, accent) {
  const glowRadius = radius * (accent ? 4 : 2.3);
  const glow = context.createRadialGradient(x, y, 0, x, y, glowRadius);
  glow.addColorStop(0, `rgba(251,239,220,${alpha})`);
  glow.addColorStop(.30, `rgba(192,219,255,${alpha * .55})`);
  glow.addColorStop(1, 'rgba(144,194,255,0)');
  context.fillStyle = glow;
  context.fillRect(x - glowRadius, y - glowRadius, glowRadius * 2, glowRadius * 2);
  if (!accent) return;
  context.fillStyle = `rgba(255,240,223,${alpha * .89})`;
  context.beginPath();
  context.moveTo(x - radius * 2.6, y);
  context.quadraticCurveTo(x, y - radius * .3, x, y - radius * 2.9);
  context.quadraticCurveTo(x + radius * .3, y, x + radius * 2.6, y);
  context.quadraticCurveTo(x, y + radius * .3, x, y + radius * 2.9);
  context.quadraticCurveTo(x - radius * .3, y, x - radius * 2.6, y);
  context.fill();
}

const starBands = [
  { travel: 181, count: 12, top: 35, bottom: 275, alpha: .58, accentCount: 0 },
  { travel: 241, count: 10, top: 49, bottom: 257, alpha: .71, accentCount: 0 },
  { travel: 363, count: 7, top: 59, bottom: 243, alpha: .90, accentCount: 2 },
].map((band, i) => {
  const random = randomFrom(7142 + i * 842);
  return {
    travel: band.travel,
    stars: Array.from({ length: band.count }, (_, index) => {
      const accent = index < band.accentCount;
      return {
        x: random() * band.travel,
        y: band.top + random() * (band.bottom - band.top),
        phase: random() * turn,
        twinkles: 5 + Math.floor(random() * 5),
        radius: accent ? 2.3 + random() * .8 : 1.18 + random() * 1.1,
        alpha: band.alpha * (.67 + random() * .33),
        accent,
      };
    }),
  };
});

const meteorGroupSeconds = 4;

// Each time window has its own random group. Stagger the launches and
// keep the last tail inside the window so groups never restart mid-trail.
function meteorsAt(seconds, seed) {
  const group = Math.floor(seconds / meteorGroupSeconds);
  const time = seconds - group * meteorGroupSeconds;
  const random = randomFrom(seed ^ Math.imul(group + 1, 0x9e3779b9));
  const count = 1 + Math.floor(random() * 3);
  const firstCue = random();
  let startsAt = count === 1 ? .66 + firstCue * .62 : .42 + firstCue * .30;
  const events = [];
  for (let index = 0; index < count; index++) {
    const spacing = .70 + random() * .14;
    if (index > 0) startsAt += spacing;
    const age = time - startsAt;
    const life = 1.14 + random() * .39;
    const x = 559 + random() * 119 + index * 12;
    const y = 72 + random() * 23 + index * 40;
    const dx = -(211 + random() * 90);
    const dy = 102 + random() * 52;
    const tail = 111 + random() * 37;
    if (age >= 0 && age < life) {
      const progress = age / life;
      events.push({
        x: x + dx * progress, y: y + dy * progress,
        angle: Math.atan2(dy, dx),
        tail: Math.min(tail, Math.hypot(dx, dy) * progress),
        opacity: Math.sin(Math.PI * progress) ** .66,
      });
    }
  }
  return events;
}

function drawMeteor(context, meteor) {
  const { x, y, angle, tail, opacity } = meteor;
  if (opacity <= 0) return;
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  const streak = context.createLinearGradient(-tail, 0, 0, 0);
  streak.addColorStop(0, 'rgba(157,202,255,0)');
  streak.addColorStop(.29, `rgba(157,202,255,${opacity * .35})`);
  streak.addColorStop(.64, `rgba(175,216,255,${opacity * .78})`);
  streak.addColorStop(1, `rgba(255,243,213,${opacity * .98})`);
  context.fillStyle = streak;
  context.beginPath();
  context.moveTo(-tail, 0);
  context.quadraticCurveTo(-tail * .45, -1.1, -4, -2.5);
  context.quadraticCurveTo(3, -2.15, 2, 0);
  context.quadraticCurveTo(3, 2.15, -4, 2.5);
  context.quadraticCurveTo(-tail * .45, 1.1, -tail, 0);
  context.fill();
  drawStar(context, 0, 0, 2.8, opacity, false);
  context.restore();
}

const upperStars = [
  [225, -118, 1.8, .48], [300, -85, 1.5, .37], [350, -131, 1.6, .42],
  [416, -44, 1.8, .46], [489, -109, 2, .57], [543, -73, 1.5, .41],
  [623, -135, 1.7, .46], [665, -48, 1.7, .42], [706, -101, 1.8, .51],
  [785, -70, 1.6, .43], [871, -130, 1.7, .46],
];

function upperMeteorAt(seconds, seed) {
  const cycle = Math.floor(seconds / skyLoopSeconds);
  const random = randomFrom(seed ^ Math.imul(cycle + 1, 0x85ebca6b));
  // Head out just after the previous core group has finished. The next
  // group can begin only after this one is already in motion.
  const start = 8.03 + random() * .20;
  const life = 1.48 + random() * .16;
  const progress = (wrap(seconds, skyLoopSeconds) - start) / life;
  if (progress <= 0 || progress >= 1) return null;
  const x = 668 + random() * 20;
  const y = -127 + random() * 13;
  const dx = -(310 + random() * 22);
  const dy = 233 + random() * 12;
  return {
    x: x + dx * progress, y: y + dy * progress,
    angle: Math.atan2(dy, dx),
    tail: Math.min(150, Math.hypot(dx, dy) * progress),
    opacity: .78 * Math.sin(Math.PI * progress) ** .75,
  };
}

function createUpperSkyPainter(upperOpening, coreOpening, makeCanvas,
  meteorSeed = Math.floor(Math.random() * 2 ** 32)) {
  const coreRows = 288;
  const layoutWidth = 720;
  const upperHeight = upperOpening.height * 1670 / 2560;
  const visibleHeight = (upperOpening.height + coreRows) * 1670 / 2560;
  const height = Math.round((upperOpening.height + coreRows) * layoutWidth / upperOpening.width);
  const layer = makeCanvas(layoutWidth, height);
  const mask = makeCanvas(layoutWidth, height);
  const maskContext = mask.getContext('2d');
  const upperPixels = Math.round(height * upperHeight / visibleHeight);
  maskContext.drawImage(upperOpening, 0, 0, layoutWidth, upperPixels);
  maskContext.drawImage(coreOpening, 0, 0, coreOpening.width, coreRows,
    0, upperPixels, layoutWidth, height - upperPixels);
  const effect = layer.getContext('2d');

  return (context, seconds) => {
    effect.clearRect(0, 0, layoutWidth, height);
    effect.save();
    try {
      effect.setTransform(layoutWidth / skyWidth, 0, 0, height / visibleHeight, 0, upperPixels);
      const phase = wrap(seconds, skyLoopSeconds) / skyLoopSeconds * turn;
      for (const [i, [x, y, radius, brightness]] of upperStars.entries()) {
        const light = brightness * (.65 + .35 * Math.sin(phase * (4 + i % 4) + i * 2.37));
        drawStar(effect, x, y, radius, light, false);
      }
      const meteor = upperMeteorAt(seconds, meteorSeed);
      if (meteor) drawMeteor(effect, meteor);
    } finally {
      effect.restore();
    }
    effect.globalCompositeOperation = 'destination-in';
    effect.drawImage(mask, 0, 0);
    effect.globalCompositeOperation = 'source-over';
    context.drawImage(layer, 0, -upperHeight, skyWidth, visibleHeight);
  };
}

function createSkyPainter(assets, makeCanvas, meteorSeed = Math.floor(Math.random() * 2 ** 32), cloudWidth = assets['cloud-opening'].width) {
  const opening = assets['sky-opening'];
  const cloudOpening = assets['cloud-opening'];
  const clouds = [assets['cloud-1'], assets['cloud-2'], assets['cloud-3'], assets['cloud-4']];
  const cloudLayer = makeCanvas(cloudWidth, Math.round(cloudWidth * cloudOpening.height / cloudOpening.width));
  const cloudContext = cloudLayer.getContext('2d');
  cloudContext.scale(cloudLayer.width / skyWidth, cloudLayer.height / openingHeight);
  cloudContext.imageSmoothingQuality = 'high';

  return (context, seconds) => {
    const progress = wrap(seconds, skyLoopSeconds) / skyLoopSeconds;
    for (const { travel, stars } of starBands) {
      for (const { x, y, phase, twinkles, radius, alpha, accent } of stars) {
        const light = alpha * (.76 + .24 * Math.sin(progress * turn * twinkles + phase));
        forVisibleCopies(x + progress * travel, travel, radius * 4, center =>
          drawStar(context, center, y, radius, light, accent));
      }
    }
    for (const meteor of meteorsAt(seconds, meteorSeed)) drawMeteor(context, meteor);
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(opening, 0, 0, skyWidth, openingHeight);
    context.globalCompositeOperation = 'source-over';

    // Stars and meteors are behind the planet. The nearer cloud layer only
    // clips against the ring and buildings, so it can cross the planet's face.
    cloudContext.clearRect(0, 0, skyWidth, openingHeight);
    for (const { sprite, delay, y, w, h, angle, travel, opacity, halfWidth } of cloudBands) {
      const elapsed = seconds - delay;
      if (elapsed <= 0) continue;
      // Emit each copy off the left edge. Older copies keep moving right
      // across the cycle boundary until their entire sprite is off-screen.
      let copy = Math.floor(elapsed / skyLoopSeconds);
      const newest = (elapsed % skyLoopSeconds) / skyLoopSeconds * travel - halfWidth;
      cloudContext.globalAlpha = opacity;
      for (let center = newest; copy >= 0 && center < skyWidth + halfWidth; center += travel, copy--) {
        cloudContext.save();
        cloudContext.translate(center, y);
        cloudContext.rotate(angle);
        cloudContext.drawImage(clouds[sprite], -w / 2, -h / 2, w, h);
        cloudContext.restore();
      }
    }
    cloudContext.globalAlpha = 1;
    cloudContext.globalCompositeOperation = 'destination-in';
    cloudContext.drawImage(cloudOpening, 0, 0, skyWidth, openingHeight);
    cloudContext.globalCompositeOperation = 'source-over';
    context.drawImage(cloudLayer, 0, 0, skyWidth, openingHeight);
  };
}

module.exports={skyLoopSeconds,meteorsAt,upperMeteorAt,createUpperSkyPainter,createSkyPainter};
