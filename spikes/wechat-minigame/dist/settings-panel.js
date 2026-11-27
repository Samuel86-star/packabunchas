// Generated from demo/settings-panel.js by build.mjs. Do not edit.
const {roundedRectPath}=require('./canvas-path.js');

const preferences = [
  ['music', '音乐'],
  ['sound', '音效'],
  ['reducedMotion', '减少动态效果'],
];

function settingsPreferenceText(on) {
  return on ? '开启' : '关闭';
}

// Keep the approved optical centre unless a capsule or gesture inset would cover the card.
// Coordinates are screen pixels, before the host applies its device pixel ratio.
function settingsPanelPosition(layout, viewport) {
  const {width, height, insetLeft = 0, insetRight = 0, insetTop = 0, insetBottom = 0} = viewport;
  const top = Math.max(insetTop, viewport.navigation?.bottom ?? 0) + 8;
  const lastTop = height - insetBottom - 8 - layout.h;
  return {
    x: insetLeft + (width - insetLeft - insetRight - layout.w) / 2,
    y: Math.max(top, Math.min((height - layout.h) / 2, lastTop)),
  };
}

// Coordinates are local to the card, in logical pixels. The host centers the card
// in its available area and supplies the effective preferences from its own save.
function settingsPanelLayout(availableWidth, {mode = 'browse', restartLabel = '重玩本关', resumeLabel = '继续游戏'} = {}) {
  const w = Math.min(260, availableWidth - 32);
  const left = 15, rowWidth = w - left * 2, gap = 8;
  const header = {x: left, y: 11, w: rowWidth, h: 44};
  const controls = preferences.map(([id, label], index) => ({
    id, label, kind: 'preference', x: left, y: 63 + index * (44 + gap), w: rowWidth, h: 44,
  }));
  const playing = mode === 'play';
  const rowsEnd = controls[controls.length - 1].y + 44;
  let bottom = rowsEnd;
  if (playing) {
    const secondaryY = rowsEnd + 10;
    const secondaryWidth = restartLabel ? (rowWidth - gap) / 2 : rowWidth;
    controls.push({id: 'rules', label: '玩法说明', kind: 'action', x: left, y: secondaryY, w: secondaryWidth, h: 44});
    if (restartLabel) {
      controls.push({id: 'restart', label: restartLabel, kind: 'action', x: left + secondaryWidth + gap, y: secondaryY, w: secondaryWidth, h: 44});
    }
    const y = secondaryY + 44 + gap;
    controls.push({id: 'resume', label: resumeLabel, kind: 'primary', x: left, y, w: rowWidth, h: 46});
    bottom = y + 46;
  } else {
    // Only the browsing card has a close key on its upper-right shoulder.
    controls.push({id: 'close', label: '关闭', kind: 'close', x: w - 61, y: header.y, w: 44, h: 44});
  }
  // The portrait artwork is 3:4. On narrower displays the control stack sets the minimum height.
  const h = playing ? Math.max(bottom + 16, w * 4 / 3) : bottom + 34;
  return {w, h, title: playing ? '菜单' : '航行设置', header, controls, dismissOutside: !playing};
}

// Register layout.controls as native touch targets. The caller supplies one
// application-wide preference owner and a handler bound to the opening scene.
function createSettingsPanel(availableWidth, {mode, restartLabel, resumeLabel, availableHeight = Infinity, preferences, onAction}) {
  // Lobby enlarges the approved 260 × 245 card as one object, including lettering,
  // fasteners and touch targets. Other scenes retain their existing compact layout.
  // The host supplies height after safe areas, navigation and outer margins.
  const artworkLayout = settingsPanelLayout(mode === 'lobby' ? 292 : availableWidth, {mode, restartLabel, resumeLabel});
  const scale = mode === 'lobby' ? Math.min(420, availableWidth - 32, availableHeight * artworkLayout.w / artworkLayout.h) / artworkLayout.w : 1;
  const scaleRect = rect => ({...rect, x: rect.x * scale, y: rect.y * scale, w: rect.w * scale, h: rect.h * scale});
  const layout = scale === 1 ? artworkLayout : {
    ...artworkLayout, w: artworkLayout.w * scale, h: artworkLayout.h * scale,
    header: scaleRect(artworkLayout.header), controls: artworkLayout.controls.map(scaleRect),
  };
  return {
    layout,
    paint(ctx, art, fonts) {
      ctx.save();
      ctx.scale(scale, scale);
      paintSettingsPanel(ctx, artworkLayout, preferences.read(), art, fonts);
      ctx.restore();
    },
    activate(id) {
      if (id === 'back') {
        onAction(layout.dismissOutside ? 'close' : 'resume');
        return;
      }
      if (id === 'backdrop') {
        if (layout.dismissOutside) onAction('close');
        return;
      }
      const control = layout.controls.find(item => item.id === id);
      if (!control) return;
      if (control.kind === 'preference') preferences.toggle(control.id);
      else onAction(control.id);
    },
  };
}

function slice(ctx, img, sx, sy, dx, dy) {
  for (let row = 0; row < sy.length - 1; row++) {
    for (let col = 0; col < sx.length - 1; col++) {
      ctx.drawImage(img, sx[col], sy[row], sx[col + 1] - sx[col], sy[row + 1] - sy[row],
        dx[col], dy[row], dx[col + 1] - dx[col], dy[row + 1] - dy[row]);
    }
  }
}

function textAt(ctx, text, x, cy, size, face, ink, align = 'center') {
  ctx.font = `${size}px ${face}`;
  ctx.fillStyle = ink;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const metrics = ctx.measureText(text);
  const left = metrics.actualBoundingBoxLeft ?? 0;
  const right = metrics.actualBoundingBoxRight ?? metrics.width;
  const ascent = metrics.actualBoundingBoxAscent ?? size * .8;
  const descent = metrics.actualBoundingBoxDescent ?? size * .2;
  const start = align === 'left' ? x + left : x + (left - right) / 2;
  ctx.fillText(text, start, cy + (ascent - descent) / 2);
}

function brassLettering(ctx, text, x, cy, size, face) {
  const foil = ctx.createLinearGradient(0, cy - size / 2, 0, cy + size / 2);
  foil.addColorStop(0, '#fff0c2');
  foil.addColorStop(.56, '#f5d595');
  foil.addColorStop(1, '#e3bd7e');
  textAt(ctx, text, x, cy + .8, size, face, '#312217');
  textAt(ctx, text, x, cy, size, face, foil);
}

function paintActionCaption(ctx, control, icon, fonts) {
  const primary = control.kind === 'primary';
  const size = primary ? 20 : 16, face = primary ? fonts.title : fonts.body;
  const iconScale = Math.min((primary ? 21 : 17.5) / icon.width, (primary ? 21 : 14.5) / icon.height);
  const iconWidth = icon.width * iconScale, iconHeight = icon.height * iconScale;
  const gap = primary ? 6 : 3.5;
  ctx.save();
  ctx.font = `${size}px ${face}`;
  ctx.textAlign = 'left';
  const ink = ctx.measureText(control.label);
  const labelWidth = (ink.actualBoundingBoxLeft ?? 0) + (ink.actualBoundingBoxRight ?? ink.width);
  const groupWidth = iconWidth + gap + labelWidth;
  // Keep the visible icon and lettering centred between the fasteners, including shorter restart labels.
  const fit = Math.min(1, (control.w - (primary ? 44 : 35)) / groupWidth);
  ctx.translate(control.x + control.w / 2, control.y + control.h / 2);
  ctx.scale(fit, fit);
  ctx.drawImage(icon, -groupWidth / 2, -iconHeight / 2, iconWidth, iconHeight);
  brassLettering(ctx, control.label, (iconWidth + gap) / 2, 0, size, face);
  ctx.restore();
}

function debossedLettering(ctx, text, x, cy, size, face, align = 'center') {
  const cut = ctx.createLinearGradient(0, cy - size / 2, 0, cy + size / 2);
  cut.addColorStop(0, '#2e1a0f');
  cut.addColorStop(.48, '#442919');
  cut.addColorStop(1, '#60402a');
  // A pressed groove catches the upper-left lamp on its lower-right lip.
  textAt(ctx, text, x + .42, cy + .68, size, face, 'rgba(255,228,178,.82)', align);
  textAt(ctx, text, x - .18, cy - .3, size, face, '#382014', align);
  textAt(ctx, text, x, cy, size, face, cut, align);
}

// Canvas shadow lengths are measured in backing pixels, including on the 8K proof.
function contactShadow(ctx, density, lift) {
  ctx.shadowColor = 'rgba(38,21,10,.65)';
  ctx.shadowBlur = (1 + lift) * density;
  ctx.shadowOffsetX = .65 * lift * density;
  ctx.shadowOffsetY = 1.2 * lift * density;
}

function mountedImage(ctx, image, x, y, w, h, density, lift) {
  ctx.save();
  contactShadow(ctx, density, lift);
  ctx.drawImage(image, x, y, w, h);
  ctx.restore();
}

function buttonSeat(ctx, x, y, w, h, radius, density) {
  ctx.save();
  contactShadow(ctx, density, 1.35);
  ctx.fillStyle = '#56391f';
  ctx.beginPath();
  roundedRectPath(ctx, x + 2, y + 2, w - 4, h - 4, radius);
  ctx.fill();
  ctx.restore();
}

function paintLeatherSwitch(ctx, art, cx, cy, on, density) {
  const track = on ? art.greenTrack : art.saddleTrack;
  const width = 52, height = width * track.height / track.width;
  mountedImage(ctx, track, cx - width / 2, cy - height / 2, width, height, density, .4);

  const thumb = art.compassThumb;
  const thumbHeight = height + 1, thumbWidth = thumbHeight * thumb.width / thumb.height;
  const travel = (width - height) / 2;
  const thumbX = on ? cx + travel : cx - travel;
  mountedImage(ctx, thumb, thumbX - thumbWidth / 2, cy - thumbHeight / 2, thumbWidth, thumbHeight, density, .65);
}

function paintFrame(ctx, frame, w, h) {
  const top = 9, scale = w / frame.width;
  // Keep the curved brass, rivets and their cast shadows round. Only the straight middle shortens.
  const sourceScale = frame.width / 1086;
  const upper = 268 * sourceScale, lower = frame.height - 223 * sourceScale;
  slice(ctx, frame, [0, frame.width], [0, upper, lower, frame.height], [0, w],
    [top, top + upper * scale, h - (frame.height - lower) * scale, h]);
}

// Paints a single, unscaled card at the current origin. UI assets and fonts are
// injected so the same renderer works with a browser or a WeChat canvas.
function paintSettingsPanel(ctx, panel, values, art, fonts) {
  const {w, h, header} = panel;
  const density = Math.abs(ctx.getTransform?.().a ?? 1);
  ctx.save();
  paintFrame(ctx, art.frame, w, h);
  const plaqueWidth = Math.min(136, w - 102);
  const plaqueHeight = plaqueWidth * art.plaque.height / art.plaque.width;
  const plaqueTop = header.y - 10;
  mountedImage(ctx, art.plaque, (w - plaqueWidth) / 2, plaqueTop, plaqueWidth, plaqueHeight, density, 1.35);
  // The compass sits above the writing field. Centre the title in the leather below it.
  const titleY = plaqueTop + plaqueHeight * .734;
  brassLettering(ctx, panel.title, w / 2, titleY, 19, fonts.title);

  const firstPreference = panel.controls[0];
  for (const control of panel.controls) {
    const {id, kind, label, x, y, w: cw, h: ch} = control;
    const cx = x + cw / 2, cy = y + ch / 2;
    if (kind === 'preference') {
      if (control !== firstPreference) {
        ctx.fillStyle = 'rgba(97,62,34,.36)';
        ctx.fillRect(x + 19, y - 4, cw - 38, .55);
        ctx.fillStyle = 'rgba(255,225,177,.65)';
        ctx.fillRect(x + 19, y - 3.45, cw - 38, .5);
      }
      const nameX = x + 19, stateX = x + cw - 83;
      ctx.font = `17px ${fonts.body}`;
      const nameSpace = stateX - 14 - 6 - nameX;
      const nameSize = 17 * Math.min(1, Math.max(1, nameSpace) / ctx.measureText(label).width);
      debossedLettering(ctx, label, nameX, cy, nameSize, fonts.body, 'left');
      const on = values[id];
      debossedLettering(ctx, settingsPreferenceText(on), stateX, cy, 14, fonts.body);
      paintLeatherSwitch(ctx, art, x + cw - 38, cy, on, density);
    } else if (kind === 'close') {
      mountedImage(ctx, art.close, cx - 15, cy - 15, 30, 30, density, 1);
    } else if (kind === 'primary') {
      buttonSeat(ctx, x + 9, y + 1, cw - 18, ch - 2, 16, density);
      slice(ctx, art.primary, [0, 84, 628, 712], [0, 150],
        [x + 9, x + 34, x + cw - 34, x + cw - 9], [y + 1, y + ch - 1]);
      paintActionCaption(ctx, control, art.actionIcons[id], fonts);
    } else {
      buttonSeat(ctx, x + 8, y + 5, cw - 16, ch - 10, 6, density);
      slice(ctx, art.secondary, [0, 46, 331, 377], [0, 116],
        [x + 8, x + 22, x + cw - 22, x + cw - 8], [y + 5, y + ch - 5]);
      paintActionCaption(ctx, control, art.actionIcons[id], fonts);
    }
  }
  ctx.restore();
}

module.exports={settingsPreferenceText,settingsPanelPosition,createSettingsPanel};
