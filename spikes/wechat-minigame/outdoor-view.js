const { designWidth, designHeight, plaques, paintPlaque } = require('./outdoor-plaques.js');
const { roundedRectPath } = require('./dist/canvas-path.js');
const { homeLobbyState } = require('./dist/journal-home.js');
const { journalNavigationLayout } = require('./dist/journal-navigation.js');
const { PACKING_CAMPAIGN: catalog } = require('./dist/packing-campaign.js');

// Bounds follow the footprints in the outdoor master. The bridge starts
// below both upper stations, and the lower wharves meet at the canal.
const stations = {
  'star-letter': { id: 'signal', bounds: [8, 245, 312, 488] },
  'star-chart': { id: 'chart', bounds: [434, 197, 712, 488], tag: [478, 369] },
  'meteor-bridge': { id: 'bridge', bounds: [55, 510, 666, 691], tag: [274, 594] },
  // Center the 150-wide tag on the visible plaque (x = 248.84), beneath its lower rim.
  'cabin-packing': { id: 'packing', bounds: [8, 740, 422, 1135], tag: [173.84, 866] },
  'starport-convoy': { id: 'convoy', bounds: [444, 846, 712, 1160], tag: [530, 980] },
};
const firstStationY = stations['star-chart'].bounds[1];
const lastStationY = stations['starport-convoy'].bounds[3];
const recommendation = { x: 320, y: 826, w: 80, h: 45 };
const continueBadge = { w: 150, h: 45 };
const settingsSize = 44;
const touchGap = 8;
const surround = '#172935';

function homeGeometry(v) {
  const availableWidth = v.width - v.insetLeft - v.insetRight;
  const scale = Math.min(availableWidth / designWidth, v.height / designHeight);
  const left = (v.width - designWidth * scale + v.insetLeft - v.insetRight) / 2;
  const menu = journalNavigationLayout({ ...v, insetLeft: left }, 1);
  const menuX = v.offsetX + menu.x * v.scale;
  const menuY = v.offsetY + menu.y * v.scale;
  const stationTop = menuY + settingsSize + touchGap;
  const stationBottom = v.height - v.insetBottom - touchGap;
  const safeScale = Math.min(scale, (stationBottom - stationTop) / (lastStationY - firstStationY));
  const safeLeft = (v.width - designWidth * safeScale + v.insetLeft - v.insetRight) / 2;
  const spare = v.height - designHeight * safeScale;
  const top = Math.max(stationTop - firstStationY * safeScale,
    Math.min(stationBottom - lastStationY * safeScale, spare * .43));
  return { left: safeLeft, top, scale: safeScale, menuX, menuY };
}

function sceneEdges(ctx, v, rest, extensions, { left, top, scale }) {
  const w = designWidth * scale, h = designHeight * scale;
  const right = v.width - left - w, bottom = v.height - top - h;
  const fadeColor = 'rgba(23,41,53,.76)';
  const clearColor = 'rgba(23,41,53,0)';
  function band(seam, extra, span, origin, horizontal, before) {
    if (extra <= 1) return;
    const direction = before ? -1 : 1;
    // Only a few source pixels extend past the edge. They disappear into
    // the viewport surround before the outline of scenery can repeat.
    const outer = Math.min(8, extra), inner = Math.min(20, extra * .45);
    const axisEnd = seam + direction * outer;
    const edge = 3;
    const sourceW = rest.width, sourceH = rest.height;
    const dw = horizontal ? outer : span, dh = horizontal ? span : outer;
    ctx.save();
    ctx.translate(horizontal ? Math.max(seam, axisEnd) : origin,
      horizontal ? origin : Math.max(seam, axisEnd));
    ctx.scale(horizontal ? -1 : 1, horizontal ? 1 : -1);
    if (horizontal) ctx.drawImage(rest, before ? 0 : sourceW - edge, 0, edge, sourceH, 0, 0, dw, dh);
    else ctx.drawImage(rest, 0, before ? 0 : sourceH - edge, sourceW, edge, 0, 0, dw, dh);
    ctx.restore();
    const axisStart = seam - direction * inner;
    const shade = horizontal ? ctx.createLinearGradient(axisStart, 0, axisEnd, 0) :
      ctx.createLinearGradient(0, axisStart, 0, axisEnd);
    shade.addColorStop(0, clearColor);
    shade.addColorStop(inner / (inner + outer), fadeColor);
    shade.addColorStop(1, surround);
    ctx.fillStyle = shade;
    const start = Math.min(axisStart, axisEnd);
    ctx.fillRect(horizontal ? start : origin, horizontal ? origin : start,
      horizontal ? inner + outer : span, horizontal ? span : inner + outer);
  }
  function extend(texture, seam, space, before) {
    if (!texture || space <= 1) return false;
    const imageScale = w / texture.width;
    const drawnHeight = texture.height * imageScale;
    const visibleHeight = Math.min(space, drawnHeight);
    const visibleSource = visibleHeight / imageScale;
    const outer = before ? seam - visibleHeight : seam + visibleHeight;
    ctx.drawImage(texture, 0, before ? texture.height - visibleSource : 0,
      texture.width, visibleSource, left, before ? outer : seam, w, visibleHeight);
    if (space > drawnHeight) {
      const inner = outer + (before ? 16 : -16);
      const shade = ctx.createLinearGradient(0, inner, 0, outer);
      shade.addColorStop(0, clearColor);
      shade.addColorStop(1, surround);
      ctx.fillStyle = shade;
      ctx.fillRect(left, Math.min(inner, outer), w, Math.abs(inner - outer));
    }
    return true;
  }
  band(left, left, h, top, true, true);
  band(left + w, right, h, top, true, false);
  if (!extend(extensions.sky, top, top, true)) band(top, top, w, left, false, true);
  if (!extend(extensions.ground, top + h, bottom, false)) band(top + h, bottom, w, left, false, false);
}

function fontFamily(font) {
  return font ? JSON.stringify(font.replace(/^["']|["']$/g, '')) : 'sans-serif';
}

function lettering(ctx, label, x, y, size, family, color) {
  ctx.font = `${size}px ${family}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const { actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = ctx.measureText(label);
  const shift = Number.isFinite(ascent) && Number.isFinite(descent) ? (ascent - descent) / 2 : size * .35;
  ctx.fillText(label, x, y + shift);
}

function drawPackingLinks(ctx, x, y, pressed) {
  ctx.save();
  if (pressed) ctx.globalAlpha *= .9;
  // These match the two loops in the 300 × 90 continuation-tag texture.
  for (const offset of [14, 135.5]) {
    const anchor = x + offset;
    const brass = ctx.createLinearGradient(anchor - 3, y, anchor + 3, y);
    brass.addColorStop(0, '#986134');
    brass.addColorStop(.42, '#efc483');
    brass.addColorStop(1, '#a06536');
    ctx.beginPath();
    ctx.moveTo(anchor, y - 15);
    ctx.lineTo(anchor, y + 5);
    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#64401f';
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = brass;
    ctx.stroke();
  }
  ctx.restore();
}

function createOutdoorHomeView({ rest, paintInitial, plaqueTextures, decorations = {}, extensions = {}, font, statusFont, journey, dockRoutes, reportFault }) {
  const view = { metrics: null, motion: null, silent: true, draw, routeFeedback, dockRoutes, nextOrder: journey.nextOrder };
  const badgeFamily = fontFamily(statusFont ?? font);
  const journalFamily = fontFamily(font);
  const bridgeFamily = statusFont ? `${journalFamily}, ${badgeFamily}` : journalFamily;
  let motionAvailableAt = null;
  let upperSkyFailed = false;

  function routeFeedback(command) {
    const entry = view.metrics?.routes.find(route => route.action === command && route.id !== 'packing' && !dockRoutes[route.id]);
    return entry ? `${entry.label} · 第 ${entry.level} 关 · 地图待接入` : null;
  }

  function draw(ctx, v, ui) {
    const packing = homeLobbyState(ui, catalog);
    // An existing packing save with no visit sequence ranks below an explicit visit.
    const order = ui.saveWarning ? 0 : journey.packingOrder() || ((packing.progress || packing.completed) ? .5 : 0);
    const orders = { packing: order };
    const targets = { packing: order && packing.progress ? packing.target : null };
    for (const [id, route] of Object.entries(dockRoutes)) {
      orders[id] = journey[id].order;
      targets[id] = orders[id] ? route.target() : null;
    }
    const recommended = !ui.saveWarning && !journey.issue && Object.values(orders).every(n => n === 0);
    const latest = Object.keys(targets).filter(id => targets[id] != null).sort((a, b) => orders[b] - orders[a])[0];
    const focus = latest ?? (recommended ? 'packing' : null);
    const level = targets[focus] ?? null;
    const visit = recommended ? 'first' : 'return';
    const choreography = focus === 'packing' ? 'first' : 'return';
    if (!view.arrival && view.motion && motionAvailableAt === null) motionAvailableAt = ui.ambientTime;
    const seconds = ui.reduced || motionAvailableAt === null ? 0 :
      Math.max(0, Math.min(ui.homeElapsed, ui.ambientTime - motionAvailableAt)) / 1000;
    view.frameSeconds = seconds;
    const scene = homeGeometry(v);
    const { left, top, scale, menuX, menuY } = scene;
    const controls = [], routes = [];
    function hit(id, label, action, x, y, w, h) {
      controls.push({ id, label, action, x: (x - v.offsetX) / v.scale, y: (y - v.offsetY) / v.scale, w: w / v.scale, h: h / v.scale });
    }
    function stationHit(id, label, action, x, y, w, h) {
      hit(id, label, action, left + x * scale, top + y * scale, w * scale, h * scale);
    }
    function drawScene() {
      ctx.save();
      try {
        ctx.beginPath();
        ctx.rect(0, 0, designWidth, designHeight);
        ctx.clip();
        const animated = view.motion && (seconds > 0 || (ui.reduced && view.motion.paintRest));
        if (animated || paintInitial) {
          ctx.save();
          try {
            if (!animated) paintInitial(ctx);
            else if (seconds > 0) view.motion.paint(ctx, seconds);
            else view.motion.paintRest(ctx);
            return;
          } catch (error) {
            view.motion = null;
            if (!animated) paintInitial = null;
            view.motionError = `scene @ ${seconds.toFixed(2)}s · ${String(error?.message ?? error)}`;
            reportFault?.(`${visit} · ${view.motionError}`);
          } finally {
            ctx.restore();
          }
        }
        ctx.drawImage(rest, 0, 0, designWidth, designHeight);
      } finally {
        ctx.restore();
      }
    }
    function drawBadge(kind, label, x, y, w, h, pressed) {
      ctx.save();
      try {
        if (pressed) ctx.globalAlpha *= .9;
        const packingContinue = kind === 'packing-continue';
        const texture = decorations[packingContinue ? 'continue' : kind];
        if (texture) ctx.drawImage(texture, x, y, w, h);
        else {
          ctx.fillStyle = kind === 'recommend' ? '#965127' : '#f0d9ad';
          ctx.fillRect(x, y, w, h);
        }
        if (packingContinue) {
          const face = ctx.createLinearGradient(x, y + 13, x, y + 41);
          face.addColorStop(0, '#53796d');
          face.addColorStop(1, '#304e49');
          ctx.save();
          ctx.beginPath();
          roundedRectPath(ctx, x + 5, y + 12.5, w - 10, 28.5, 4.5);
          ctx.globalCompositeOperation = 'multiply';
          ctx.fillStyle = face;
          ctx.fill();
          ctx.restore();
        }
        if (kind === 'recommend') {
          ctx.translate(x + w * .55, y + h * .53);
          ctx.rotate(.25);
          lettering(ctx, label, 0, 0, 22, badgeFamily, '#fff0cf');
        } else {
          lettering(ctx, label, x + w / 2, y + h * .61, 25, badgeFamily, packingContinue ? '#fff0ce' : '#52341f');
        }
      } finally {
        ctx.restore();
      }
    }

    ctx.save();
    try {
      ctx.setTransform(v.pixelRatio, 0, 0, v.pixelRatio, 0, 0);
      view.step = 'scene';
      ctx.fillStyle = surround;
      ctx.fillRect(0, 0, v.width, v.height);
      ctx.save();
      try {
        ctx.translate(left, top);
        ctx.scale(scale, scale);
        drawScene();
      } finally {
        ctx.restore();
      }
      sceneEdges(ctx, v, rest, extensions, scene);
      ctx.save();
      try {
        ctx.translate(left, top);
        ctx.scale(scale, scale);
        if (!upperSkyFailed && extensions.sky && top > 1 && seconds > 0) {
          try {
            view.motion?.paintUpperSky?.(ctx, seconds);
          } catch (error) {
            upperSkyFailed = true;
            view.motionError = `upper sky @ ${seconds.toFixed(2)}s · ${String(error?.message ?? error)}`;
            reportFault?.(`${visit} · ${view.motionError}`);
          }
        }
        for (const plaque of plaques) {
          const { id, bounds, tag } = stations[plaque.id];
          const controlId = `dock-${id}`;
          view.step = id;
          const node = id === 'packing' ? packing.target ?? catalog.levels[catalog.levels.length - 1].id : targets[id] ?? 1;
          const action = id === 'packing' ? `chapter:${catalog.chapterFor(node).id}` : `dock-route:${id}`;
          routes.push({ id, label: plaque.label, level: node, action });
          const pressed = ui.pressedControl === controlId || (id === 'packing' && ui.pressedControl === 'dock-recommend');
          const packingContinue = id === 'packing' && id === focus && !recommended;
          if (packingContinue) drawPackingLinks(ctx, ...tag, pressed);
          paintPlaque(ctx, plaque, plaqueTextures[plaque.id], id === 'bridge' ? bridgeFamily : journalFamily, pressed);
          let suffix = '';
          if (id === focus && recommended) {
            const { x, y, w, h } = recommendation;
            suffix = '推荐';
            drawBadge('recommend', suffix, x, y, w, h, pressed);
            const hitSize = settingsSize / scale;
            // A tag inside the packing station routes to the same chapter.
            stationHit('dock-recommend', `${plaque.label} · ${suffix}`, action, x + (w - hitSize) / 2, y + (h - hitSize) / 2, hitSize, hitSize);
          } else if (id === focus && tag) {
            suffix = `续玩第 ${level} 关`;
            drawBadge(packingContinue ? 'packing-continue' : 'continue', suffix, ...tag, continueBadge.w, continueBadge.h, pressed);
          }
          const [x, y, right, bottom] = bounds;
          stationHit(controlId, plaque.label + (suffix ? ` · ${suffix}` : ''), action, x, y, right - x, bottom - y);
        }
      } finally {
        ctx.restore();
      }

      view.step = 'settings';
      const diameter = 34;
      const centerX = menuX + settingsSize / 2;
      const centerY = Math.max(menuY + diameter / 2,
        Math.min(menuY + settingsSize - diameter / 2, v.navigation?.center ?? menuY + settingsSize / 2));
      if (ui.pressedControl === 'menu') ctx.globalAlpha *= .9;
      if (decorations.settings) ctx.drawImage(decorations.settings, centerX - diameter / 2, centerY - diameter / 2, diameter, diameter);
      else {
        ctx.beginPath();
        ctx.arc(centerX, centerY, diameter / 2, 0, Math.PI * 2);
        ctx.fillStyle = '#55422b';
        ctx.fill();
        lettering(ctx, '⚙', centerX, centerY, 23, 'sans-serif', '#fff0cf');
      }
      hit('menu', '设置', 'menu', menuX, menuY, settingsSize, settingsSize);
    } finally {
      ctx.restore();
    }
    view.step = 'complete';
    view.metrics = {
      focus, level, recommended, routes, scene: { left, top, scale, width: designWidth, height: designHeight },
      motion: { ready: !!view.motion, visit, choreography, seconds, reduced: ui.reduced, error: view.motionError ?? null },
    };
    if (view.arrival) {
      if (view.arrival.overlay(ctx, v, ui.reduced)) return [];
      view.arrival = null;
    }
    return controls;
  }
  return view;
}

module.exports = { createOutdoorHomeView, homeGeometry };
