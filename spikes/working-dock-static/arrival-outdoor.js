const { readWechatViewport } = require('./runtime.js');
const { homeGeometry } = require('./outdoor-view.js');
const { roundedRectPath } = require('./dist/canvas-path.js');

const designWidth = 720;
const plateTop = -176;
const plateHeight = 1656;
const center = designWidth / 2;
const compassY = 782;
const actionY = 1044;
const buttonWidth = 362;
const buttonHeight = 96;
const bearing = Math.atan2(450.19 - center, compassY - 622.37) * 180 / Math.PI;
const images = [
  ['porthole', 'porthole.jpg', 'arrival-assets'],
  ['button', 'retry.png', 'arrival-assets'],
  ['muted', 'retry-disabled.png', 'arrival-assets'],
  ['track', 'track.png', 'arrival-assets'],
];
const labels = {
  loading: '正在进入船坞',
  failed: '船坞暂未载入',
  retrying: '正在重试',
};

function viewport(wx) {
  const device = readWechatViewport(wx);
  // homeGeometry converts the navigation bounds back to screen units.
  // Before the renderer exists, screen units can serve as its logical units.
  return { ...device, pixelRatio: Math.min(device.pixelRatio, 2), scale: 1, offsetX: 0, offsetY: 0 };
}

function hit(touch, view) {
  const { left, top, scale } = homeGeometry(view);
  return Math.abs(touch.clientX - left - center * scale) <= Math.max(22, buttonWidth * scale / 2) &&
    Math.abs(touch.clientY - top - actionY * scale) <= Math.max(22, buttonHeight * scale / 2);
}

function label(ctx, family, text, y, size, color, finish = false) {
  ctx.font = `${size}px ${family}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(text);
  const offset = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  const baseline = y + (Number.isFinite(offset) ? offset : size * .33);
  if (finish) {
    ctx.fillStyle = '#101f22';
    ctx.fillText(text, center, baseline + 2.3);
    ctx.lineWidth = 1;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.strokeText(text, center, baseline);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, center, baseline);
}

function paintCompass(ctx, angle) {
  ctx.save();
  ctx.translate(center, compassY);
  for (const side of [-1, 1]) {
    const glaze = ctx.createLinearGradient(side * 122, 0, side * 37, 0);
    glaze.addColorStop(0, 'rgba(174,136,82,0)');
    glaze.addColorStop(1, 'rgba(197,154,94,.65)');
    ctx.strokeStyle = glaze;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(side * 122, 0);
    ctx.lineTo(side * 37, 0);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ae8c59';
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#d3aa68';
  for (let mark = 0; mark < 4; mark++) {
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(0, -21);
    ctx.stroke();
    ctx.rotate(Math.PI / 2);
  }
  ctx.rotate(angle * Math.PI / 180);
  ctx.fillStyle = '#e8c38b';
  ctx.beginPath();
  ctx.moveTo(0, -27);
  ctx.lineTo(6, 2);
  ctx.lineTo(0, 0);
  ctx.lineTo(-6, 2);
  ctx.fill();
  ctx.fillStyle = '#997141';
  ctx.beginPath();
  ctx.moveTo(0, 23);
  ctx.lineTo(-5, 1);
  ctx.lineTo(5, 1);
  ctx.fill();
  ctx.fillStyle = '#f8ddb0';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paint(ctx, view, { art, family, phase, fraction, pressed, angle, opacity }) {
  const { left, top, scale } = homeGeometry(view);
  ctx.save();
  try {
    ctx.setTransform(view.pixelRatio, 0, 0, view.pixelRatio, 0, 0);
    ctx.globalAlpha = opacity;
    ctx.fillStyle = '#253f42';
    if (art.porthole) {
      const y = top + plateTop * scale;
      const w = designWidth * scale, h = plateHeight * scale;
      // Fill only uncovered edges so the port scene is composited once during the fade.
      if (left > 0) ctx.fillRect(0, 0, left, view.height);
      if (left + w < view.width) ctx.fillRect(left + w, 0, view.width - left - w, view.height);
      if (y > 0) ctx.fillRect(left, 0, w, y);
      if (y + h < view.height) ctx.fillRect(left, y + h, w, view.height - y - h);
      ctx.drawImage(art.porthole, left, y, w, h);
    } else {
      ctx.fillRect(0, 0, view.width, view.height);
    }
    ctx.translate(left, top);
    ctx.scale(scale, scale);
    paintCompass(ctx, angle);
    label(ctx, family, '星际拼客', 864, 76, '#f2d3a0', true);
    label(ctx, family, labels[phase], 965, 34, '#f4e9d5');
    if (phase === 'loading') {
      if (art.track) ctx.drawImage(art.track, 175, actionY - 10, 370, 20);
      else {
        roundedRectPath(ctx, 175, actionY - 8, 370, 16, 8);
        ctx.fillStyle = '#3a342a';
        ctx.fill();
        ctx.strokeStyle = '#a08259';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      if (fraction > 0) {
        const glaze = ctx.createLinearGradient(184, 0, 536, 0);
        glaze.addColorStop(0, '#ddad69');
        glaze.addColorStop(1, '#f9dfaa');
        ctx.strokeStyle = glaze;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(184, actionY);
        ctx.lineTo(184 + 352 * fraction, actionY);
        ctx.stroke();
      }
    } else {
      const disabled = phase === 'retrying';
      const texture = disabled ? art.muted : art.button;
      const w = pressed ? buttonWidth - 8 : buttonWidth;
      const h = pressed ? buttonHeight - 4 : buttonHeight;
      if (texture) ctx.drawImage(texture, center - w / 2, actionY - h / 2, w, h);
      else {
        roundedRectPath(ctx, center - w / 2, actionY - h / 2, w, h, 40);
        ctx.fillStyle = disabled ? '#a9aa9d' : '#efc58f';
        ctx.fill();
      }
      label(ctx, family, '重新加载', actionY, 36, disabled ? '#15201c' : '#4b3222');
      label(ctx, family, '重试会保留游玩进度', 1142, 29, '#d3c5ab');
    }
  } finally {
    ctx.restore();
  }
}

module.exports = { bearing, hit, images, paint, viewport };
