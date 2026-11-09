import { art, cabin, boatHull } from './art.js';
// All positions are supplied by the controller in CSS pixels; no gameplay state lives here.
const PORTS = [
  [1, 0, -1],
  [2, 1, 0],
  [4, 0, 1],
  [8, -1, 0],
];
function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function stroke(ctx, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function text(ctx, value, x, y, size, color = '#573a28') {
  ctx.font = `bold ${size}px Journal, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  const metrics = ctx.measureText(value);
  ctx.fillText(
    value,
    x,
    y +
      (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2,
  );
}
function rail(ctx, x, y, cell, mask, fixed) {
  const ports = PORTS.filter(([bit]) => mask & bit);
  if (!ports.length) return;
  const radius = cell * 0.5;
  const path = () => {
    ctx.beginPath();
    if (ports.length === 2) {
      const [, ax, ay] = ports[0],
        [, bx, by] = ports[1];
      ctx.moveTo(x + ax * radius, y + ay * radius);
      if (ax === -bx && ay === -by)
        ctx.lineTo(x + bx * radius, y + by * radius);
      else ctx.quadraticCurveTo(x, y, x + bx * radius, y + by * radius);
    } else {
      for (const [, dx, dy] of ports) {
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx * radius, y + dy * radius);
      }
    }
  };
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  path();
  stroke(ctx, fixed ? '#654936' : '#734828', cell * 0.21);
  path();
  stroke(ctx, fixed ? '#ae9873' : '#dda85d', cell * 0.14);
  path();
  stroke(ctx, fixed ? '#e1cfaa' : '#ffe0a1', cell * 0.035);
  // A dashed seam distinguishes fixed rail without obscuring the ports.
  if (fixed) {
    ctx.setLineDash([cell * 0.07, cell * 0.11]);
    path();
    stroke(ctx, '#725b47', cell * 0.025);
  }
  ctx.restore();
}

function crate(ctx, x, y, c) {
  art(
    ctx,
    'crate',
    [0, 0, 192, 199],
    x - c * 0.37,
    y - c * 0.37,
    c * 0.74,
    (c * 0.74 * 199) / 192,
  );
}
function boat(ctx, x, y, c, ship, index, dir) {
  const identity = { a: 0, b: 1, c: 2 }[ship.id] ?? index % 3;
  const angle = { E: 0, S: Math.PI / 2, W: Math.PI, N: -Math.PI / 2 }[dir] || 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  boatHull(ctx, 0, 0, c * 0.94);
  // Keep the partner upright while the boat turns. Its identity comes from its ship ID's index.
  ctx.save();
  ctx.rotate(-angle);
  ctx.scale(1.2, 1.2);
  const color = ['#a9c3a0', '#dea98d', '#c3b2c8'][identity];
  ctx.fillStyle = color;
  ctx.strokeStyle = '#6b7456';
  ctx.lineWidth = c * 0.018;
  ctx.beginPath();
  if (identity === 1) {
    ctx.roundRect(-c * 0.2, -c * 0.05, c * 0.4, c * 0.1, c * 0.025);
  } else {
    const mirror = identity === 0 ? 1 : -1;
    const pts = [
      [-0.13, -0.18],
      [0.01, -0.18],
      [0.01, 0.06],
      [0.14, 0.06],
      [0.14, 0.18],
      [-0.13, 0.18],
    ].map(([x, y]) => [x * c * mirror, y * c]);
    const radius = c * 0.025;
    pts.forEach((p, i) => {
      const before = pts[(i + pts.length - 1) % pts.length],
        after = pts[(i + 1) % pts.length];
      const len0 = Math.hypot(before[0] - p[0], before[1] - p[1]),
        len1 = Math.hypot(after[0] - p[0], after[1] - p[1]);
      const entry = [
        p[0] + ((before[0] - p[0]) * radius) / len0,
        p[1] + ((before[1] - p[1]) * radius) / len0,
      ];
      const leave = [
        p[0] + ((after[0] - p[0]) * radius) / len1,
        p[1] + ((after[1] - p[1]) * radius) / len1,
      ];
      if (i === 0) ctx.moveTo(...entry);
      else ctx.lineTo(...entry);
      ctx.quadraticCurveTo(...p, ...leave);
    });
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  // Fine fabric marks are clipped to the continuous body, never a cell grid.
  ctx.save();
  ctx.clip();
  ctx.globalAlpha = 0.32;
  art(
    ctx,
    'fabric',
    [[0, 4, 2][identity] * 65, 0, 65, 65],
    -c * 0.2,
    -c * 0.2,
    c * 0.4,
    c * 0.4,
  );
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#fff6d070';
  ctx.lineWidth = Math.max(0.5, c * 0.012);
  for (const [fx, fy] of [
    [-0.11, -0.09],
    [-0.04, -0.12],
    [0.05, 0.08],
    [-0.1, 0.1],
    [0.09, -0.04],
  ]) {
    ctx.beginPath();
    ctx.moveTo(c * fx, c * fy);
    ctx.lineTo(c * (fx + 0.035), c * (fy - 0.018));
    ctx.stroke();
  }
  ctx.restore();
  const faceX = identity === 0 ? -c * 0.065 : identity === 2 ? c * 0.065 : 0,
    faceY = identity === 1 ? 0 : -c * 0.025;
  ctx.fillStyle = '#d7897b99';
  ctx.beginPath();
  ctx.arc(faceX - c * 0.055, faceY + c * 0.024, c * 0.018, 0, Math.PI * 2);
  ctx.arc(faceX + c * 0.055, faceY + c * 0.024, c * 0.018, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4c4736';
  ctx.beginPath();
  ctx.arc(faceX - c * 0.025, faceY, c * 0.011, 0, Math.PI * 2);
  ctx.arc(faceX + c * 0.025, faceY, c * 0.011, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(faceX, faceY + c * 0.015, c * 0.018, 0.2, Math.PI - 0.2);
  stroke(ctx, '#6f5d43', c * 0.012);
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#f7dfae';
  const tagW = Math.max(14, c * 0.24),
    tagH = Math.max(13, c * 0.2),
    tagY = y - c * 0.33;
  rounded(
    ctx,
    x - tagW / 2,
    tagY - tagH / 2,
    tagW,
    tagH,
    Math.max(2, c * 0.035),
  );
  ctx.fill();
  stroke(ctx, '#9d7147', c * 0.02);
  text(ctx, String(index + 1), x, tagY, Math.max(10, c * 0.14));
}
export function drawBoard(ctx, level, view, layout) {
  const { width, height, cell: c, ox, oy } = layout;
  ctx.clearRect(0, 0, width, height);
  // The playable area is a real cabin floor; hull strips preserve the painted portholes.
  art(ctx, 'play', [160, 435, 620, 370], ox, oy, level.w * c, level.h * c);
  ctx.fillStyle = '#264e5133';
  ctx.fillRect(ox, oy, level.w * c, level.h * c);
  for (let y = 0; y < level.h; y++)
    for (let x = 0; x < level.w; x++) {
      const px = ox + x * c,
        py = oy + y * c;
      ctx.strokeStyle = '#c6d4ca75';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, c - 1, c - 1);
      ctx.strokeStyle = '#173c432a';
      ctx.strokeRect(px + 1.5, py + 1.5, c - 3, c - 3);
    }
  cabin(ctx, ox, oy, level.w * c, level.h * c);
  for (const [x, y] of level.blocks || [])
    crate(ctx, ox + (x + 0.5) * c, oy + (y + 0.5) * c, c);
  const tracks = view.previewTracks || view.tracks || {};
  for (let y = 0; y < level.h; y++)
    for (let x = 0; x < level.w; x++) {
      const key = `${x},${y}`,
        j = level.junctions?.[key];
      let mask = level.fixed?.[key] || tracks[key] || 0;
      if (j) {
        mask = 0;
        for (const d of [...j.inputs, j.output])
          mask |= { N: 1, E: 2, S: 4, W: 8 }[d];
      }
      rail(
        ctx,
        ox + (x + 0.5) * c,
        oy + (y + 0.5) * c,
        c,
        mask,
        !!level.fixed?.[key] || !!j,
      );
      if (j) {
        const px = ox + (x + 0.5) * c,
          py = oy + (y + 0.5) * c;
        ctx.fillStyle = '#edc67e';
        ctx.beginPath();
        ctx.arc(px, py, c * 0.18, 0, 7);
        ctx.fill();
        stroke(ctx, '#77502c', c * 0.035);
        text(
          ctx,
          { N: '↑', E: '→', S: '↓', W: '←' }[j.output],
          px,
          py,
          c * 0.26,
        );
      }
    }
  const ex = ox + (level.exit.x + 0.5) * c,
    ey = oy + (level.exit.y + 0.5) * c;
  ctx.fillStyle = '#f6dba5';
  const exitW = Math.min(c * 0.88, 48),
    exitH = Math.max(14, c * 0.22),
    exitY = ey - c * 0.33;
  rounded(
    ctx,
    ex - exitW / 2,
    exitY - exitH / 2,
    exitW,
    exitH,
    Math.max(2, c * 0.04),
  );
  ctx.fill();
  stroke(ctx, '#a07143', c * 0.02);
  text(ctx, '出口', ex, exitY, Math.max(9, c * 0.14));
  for (const [x, y] of view.errorCells || []) {
    if (
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      x < 0 ||
      y < 0 ||
      x >= level.w ||
      y >= level.h
    )
      continue;
    ctx.fillStyle = '#c85f4680';
    ctx.fillRect(ox + x * c + 2, oy + y * c + 2, c - 4, c - 4);
    ctx.strokeStyle = '#ffe1a4';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + x * c + 3, oy + y * c + 3, c - 6, c - 6);
  }
  for (const attempt of view.errorAttempts || []) {
    if (!attempt.from || !attempt.to) continue;
    const [fx, fy] = attempt.from,
      [tx, ty] = attempt.to;
    if (tx < 0 || ty < 0 || tx >= level.w || ty >= level.h) continue;
    ctx.save();
    ctx.strokeStyle = '#ffccb2';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(ox + (fx + 0.5) * c, oy + (fy + 0.5) * c);
    ctx.lineTo(ox + (tx + 0.5) * c, oy + (ty + 0.5) * c);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(ox + (tx + 0.5) * c, oy + (ty + 0.5) * c, c * 0.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const cell of [...(view.guideCells || []), view.hoverCell].filter(
    Boolean,
  )) {
    const [x, y] = cell;
    if (
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      x < 0 ||
      y < 0 ||
      x >= level.w ||
      y >= level.h
    )
      continue;
    ctx.save();
    ctx.strokeStyle = '#f8e1adbb';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(ox + x * c + 4, oy + y * c + 4, c - 8, c - 8);
    ctx.restore();
  }
  if (view.selectedCell) {
    const [x, y] = view.selectedCell;
    ctx.strokeStyle = '#ffdfa1';
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + x * c + 3, oy + y * c + 3, c - 6, c - 6);
  }
  if (view.previewInvalid) {
    ctx.fillStyle = '#bb4d3d88';
    for (const [x, y] of view.cursorPath || [])
      ctx.fillRect(ox + x * c + 3, oy + y * c + 3, c - 6, c - 6);
  }
  const boats = view.boats || level.ships;
  for (const b of boats) {
    if (b.arrived) continue;
    const index = level.ships.findIndex((s) => s.id === b.id),
      ship = level.ships[index] || b;
    boat(
      ctx,
      ox + (b.x + 0.5) * c,
      oy + (b.y + 0.5) * c,
      c,
      ship,
      Math.max(0, index),
      b.dir,
    );
  }
}

// The exact same hull and partner remain visible after leaving the board.
export function drawQueue(ctx, level, arrivals) {
  ctx.clearRect(0, 0, 156, 38);
  for (let n = 0; n < level.order.length; n++) {
    const id = level.order[n],
      index = level.ships.findIndex((s) => s.id === id);
    const x = 78 + (n - (level.order.length - 1) / 2) * 46;
    ctx.save();
    ctx.globalAlpha = arrivals.includes(id) ? 1 : 0.28;
    boat(ctx, x, 24, 40, level.ships[index], index, 'E');
    ctx.restore();
  }
}

// A static illustration: the progress values belong to the caller's DOM, not the artwork.
export function drawHarbor(ctx, { width, height }) {
  ctx.clearRect(0, 0, width, height);
  const scale = Math.min(width / 340, height / 260);
  ctx.save();
  ctx.translate((width - 340 * scale) / 2, (height - 260 * scale) / 2);
  ctx.scale(scale, scale);
  ctx.save();
  ctx.beginPath();
  const points = [
    [0, 4],
    [39, 4],
    [41, 0],
    [59, 0],
    [61, 4],
    [100, 4],
    [100, 100],
    [0, 100],
  ];
  points.forEach(([x, y], i) =>
    i ? ctx.lineTo(7 + x * 3.26, y * 2.6) : ctx.moveTo(7 + x * 3.26, y * 2.6),
  );
  ctx.closePath();
  ctx.clip();
  art(ctx, 'home', [66, 286, 814, 650], 7, 0, 326, 260);
  ctx.restore();
  text(ctx, '一起出发', 170, 221, 17);
  ctx.restore();
}
