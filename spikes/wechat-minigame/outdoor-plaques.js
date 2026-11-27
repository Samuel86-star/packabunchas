// Generated from art/ui/home/lobby-plaques/plaques.js. Do not edit.
// Coordinates on the approved 720 × 1280 portrait layout, measured from the locked art.
const designWidth = 720;
const designHeight = 1280;

const plaques = [
  { id: 'star-letter', label: '星讯编织', x: 134.52, y: 313.49, w: 136.05, h: 66.68,
    cx: 201.02, cy: 348.00, font: 22, rotation: 0.118 },
  { id: 'star-chart', label: '拼合星图', x: 489.17, y: 315.78, w: 136.82, h: 54.42,
    cx: 556.43, cy: 345.10, font: 22, rotation: -0.022 },
  { id: 'meteor-bridge', label: '陨石立交', x: 251.46, y: 541.13, w: 198.73, h: 57.49,
    cx: 350.83, cy: 570.25, font: 25, rotation: 0 },
  { id: 'cabin-packing', label: '船舱拼装', x: 148.28, y: 807.09, w: 247.64, h: 81.25,
    cx: 245.35, cy: 849.99, font: 30, rotation: 0.04 },
  { id: 'starport-convoy', label: '星港编队', x: 520.51, y: 914.40, w: 170.45, h: 72.05,
    cx: 605.73, cy: 952.38, font: 27, rotation: -0.027 },
];

// The label and direction arrow share one centered line.
function paintPlaque(ctx, plaque, texture, family, pressed = false) {
  ctx.save();
  try {
    const alpha = ctx.globalAlpha;
    if (pressed) ctx.globalAlpha = alpha * .88;
    ctx.drawImage(texture, plaque.x, plaque.y, plaque.w, plaque.h);
    ctx.globalAlpha = alpha;
    ctx.translate(plaque.cx, plaque.cy);
    ctx.rotate(plaque.rotation);
    ctx.font = `${plaque.font}px ${family}`;
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#291709';
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = .7;
    ctx.lineJoin = 'round';
    const metrics = ctx.measureText(plaque.label);
    const arrowSpace = 18;
    const offset = -(metrics.width + arrowSpace) / 2;
    const ascent = metrics.actualBoundingBoxAscent;
    const descent = metrics.actualBoundingBoxDescent;
    const y = Number.isFinite(ascent) && Number.isFinite(descent) ? (ascent - descent) / 2 : plaque.font * .35;
    ctx.strokeText(plaque.label, offset, y);
    ctx.fillText(plaque.label, offset, y);
    const right = offset + metrics.width + 8;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(right, -6);
    ctx.lineTo(right + 5.5, 0);
    ctx.lineTo(right, 6);
    ctx.stroke();
  } finally {
    ctx.restore();
  }
}

module.exports={designWidth,designHeight,plaques,paintPlaque};
