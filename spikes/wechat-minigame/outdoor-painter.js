// Generated from art/motion/home/lobby/painter.js. Do not edit.
// Shared Canvas composition for the approved outdoor lobby.
const {createSkyPainter, createUpperSkyPainter}=require('./outdoor-sky.js');
const {createRampPainter}=require('./outdoor-ramp.js');

const designWidth = 720;
const designHeight = 1280;

const loopSeconds = 16;
const freightCycleSeconds = 3 * loopSeconds;

const width = 942;
const height = 1670;
const turn = 2 * Math.PI;
const railPosition = [550, 1240];
const packingPosition = [39, 1070];
const skiffLeadSeconds = 3.1;
// Keep the station cue and cars behind the skiff's arrival at 10.75s.
const freightDelaySeconds = 7.38;
const returnDepartureSeconds = 15.25;
const returnTrackStart = 5.85;
const returnWaterFrame = [250, 545, 430, 390];
const startupFadeSeconds = .36;

const unit = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => unit(x) ** 2 * (3 - 2 * unit(x));
const fade = (x, low, high) => ease((x - low) / (high - low));
const pulse = (t, start, peak, end) => fade(t, start, peak) * (1 - fade(t, peak, end));
const isReturnWindow = seconds => Math.floor(seconds / loopSeconds) % 3 === 1;

const lakeRipples = [
  { x: 325, y: 909, radius: 23, offset: .07, color: '255,207,126', brightness: .78 },
  { x: 588, y: 917, radius: 26, offset: .43, color: '255,194,107', brightness: .74 },
  { x: 460, y: 967, radius: 33, offset: .24, color: '137,203,235', brightness: .61 },
  { x: 543, y: 1035, radius: 29, offset: .61, color: '131,199,231', brightness: .56 },
  { x: 565, y: 1502, radius: 21, offset: .33, color: '255,206,129', brightness: .59 },
  { x: 685, y: 1540, radius: 25, offset: .68, color: '255,196,110', brightness: .62 },
];

// Each cluster follows the nearby painted ripple direction. X and Y are
// fixed in the approved scene, with individual streaks nudged by the water.
const dockReflections = [
  {
    x: 510, y: 1087, color: '255,207,125', light: [.42, .43],
    timing: [2.22, 2.74, 3.66],
    streaks: [[-11, -11, 13, 1.6], [4, -7, 23, 2], [-5, 0, 34, 2.5],
      [15, 3, 12, 1.5], [-11, 9, 19, 2.1], [8, 14, 23, 1.6]],
  },
  {
    x: 571, y: 1127, color: '255,205,131', light: [.38, .43],
    timing: [2.60, 3.24, 4.13],
    streaks: [[7, -13, 15, 1.4], [-9, -6, 20, 1.9], [7, -1, 29, 2.3],
      [1, 5, 18, 1.9], [-15, 11, 11, 1.6], [14, 15, 17, 1.4]],
  },
  {
    x: 624, y: 1162, color: '255,209,132', light: [.40, .43],
    timing: [3.14, 3.92, 4.75],
    streaks: [[-13, -11, 12, 1.5], [6, -8, 22, 1.8], [-1, -1, 32, 2.3],
      [7, 4, 15, 1.7], [-11, 10, 21, 1.7], [-1, 16, 13, 1.3]],
  },
];

function dockLightAt(t) {
  return pulse(t - freightDelaySeconds, 3.44, 4.07, 4.76);
}

function glow(ctx, x, y, rx, ry, rgb, opacity, blend = 'screen', angle = 0) {
  if (opacity <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(rx, ry);
  ctx.globalCompositeOperation = blend;
  const lens = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  lens.addColorStop(0, `rgba(${rgb},${opacity})`);
  lens.addColorStop(.48, `rgba(${rgb},${opacity * .35})`);
  lens.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = lens;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function poseAt(seconds) {
  const t = ((seconds % loopSeconds) + loopSeconds) % loopSeconds;
  const seamWindow = .24;
  // Ease only the atmosphere near the join. The freight and packing beats keep their timing.
  const leadIn = (time) => {
    const progress = time / seamWindow;
    return time * progress * (2 - progress);
  };
  let atmosphereTime = t;
  if (t < seamWindow) atmosphereTime = leadIn(t);
  if (t > loopSeconds - seamWindow) atmosphereTime = loopSeconds - leadIn(loopSeconds - t);
  const phase = atmosphereTime / loopSeconds * turn;
  return {
    t,
    phase,
    atmosphereBlend: fade(Math.min(t, loopSeconds - t), 0, seamWindow),
    lampLeft: .14 * Math.sin(phase * 3) + .07 * Math.sin(phase * 4),
    lampRight: -.13 * Math.sin(phase * 3) + .05 * Math.sin(phase * 5),
  };
}

function createLobbyPainter({
  assets, rigs, spine, makeCanvas, meteorSeed,
  rasterWidth = assets.base.width, rasterHeight = assets.base.height,
}) {
  function loadRig(json, atlasText, animationName) {
    const atlas = new spine.TextureAtlas(atlasText);
    for (const page of atlas.pages) {
      const key = page.name.split('/').pop().replace(/\.png$/, '');
      page.setTexture(new spine.CanvasTexture(assets[key]));
    }
    const reader = new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas));
    const rig = new spine.Skeleton(reader.readSkeletonData(json));
    return { skeleton: rig, animation: rig.data.findAnimation(animationName) };
  }

  const { skeleton, animation } = loadRig(rigs.packingJson, rigs.packingAtlas, 'prepare-loading');
  const freight = loadRig(rigs.freightJson, rigs.freightAtlas, 'freight-loop');
  let skiff, skiffCourse, skiffHull, emptyReturn, paintSky, waterTexture;
  let upperSky, upperSkyStartedAt;
  const paintRamp = createRampPainter(assets['packing-ramp'], assets['packing-ramp-backfill'], glow);
  const buffer = makeCanvas(rasterWidth, rasterHeight);
  const sx = buffer.width / width;
  const sy = buffer.height / height;
  const effect = buffer.getContext('2d');
  effect.scale(sx, sy);
  const renderer = new spine.SkeletonRenderer(effect);

  function prepareAtmosphere() {
    skiff = loadRig(rigs.skiffJson, rigs.skiffAtlas, 'cargo-crossing');
    skiffCourse = skiff.skeleton.findBone('course');
    skiffHull = skiff.skeleton.findBone('hull');
    emptyReturn = skiff.skeleton.data.findAnimation('empty-return');
    const cloudWidth = Math.min(assets['cloud-opening'].width, rasterWidth);
    paintSky = createSkyPainter(assets, makeCanvas, meteorSeed, cloudWidth);
    waterTexture = makeCanvas(rasterWidth, rasterHeight);
    const waterContext = waterTexture.getContext('2d');
    waterContext.drawImage(assets.base, 0, 0, rasterWidth, rasterHeight);
    waterContext.globalCompositeOperation = 'destination-in';
    waterContext.drawImage(assets['water-mask'], 0, 0, rasterWidth, rasterHeight);
  }

  function maskWater(returning = false) {
    effect.globalCompositeOperation = 'destination-in';
    if (returning) {
      const [left, top, w, h] = returnWaterFrame;
      effect.drawImage(assets['skiff-return-water'], left * width / designWidth, top * height / designHeight,
        w * width / designWidth, h * height / designHeight);
    } else {
      effect.drawImage(assets['water-mask'], 0, 0, width, height);
    }
    effect.globalCompositeOperation = 'source-over';
  }

  function blendWaterLight(context, opacity = 1) {
    context.save();
    context.globalAlpha *= opacity;
    context.globalCompositeOperation = 'screen';
    context.drawImage(buffer, 0, 0, width, height);
    context.restore();
  }

  function paintDockReflections(t, phase) {
    for (const { x, y, color, light: [base, lift], timing, streaks } of dockReflections) {
      const response = pulse(t, ...timing);
      const strength = base + lift * response;
      for (const [index, [dx, dy, radius, thinness]] of streaks.entries()) {
        const wave = Math.sin(phase * 3 + index * 1.49) - Math.sin(index * 1.49);
        const alpha = strength * (.88 + .12 * wave);
        const centerX = x + dx + wave * 2, centerY = y + dy;
        glow(effect, centerX, centerY, radius, thinness * 1.36, color, alpha, 'source-over');
        if (index === 2) {
          glow(effect, centerX + 2, centerY, radius * .66, thinness * 1.25,
            '255,222,153', .44 + .44 * response, 'source-over');
        }
      }
    }
  }

  function paintRestReflections(context, opacity = 1) {
    effect.clearRect(0, 0, width, height);
    paintDockReflections(0, 0);
    maskWater();
    blendWaterLight(context, opacity);
  }

  function drawWater(context, pose, stationLight, startupBlend) {
    const { phase, lampLeft, lampRight } = pose;
    effect.clearRect(0, 0, width, height);
    for (let y = 770; y < height; y += 3) {
      const wave = Math.sin(phase * 3 + y * .066) - Math.sin(y * .066);
      const reflections = 1 + fade(y, 800, 1420) * .60;
      const band = Math.min(3, height - y);
      const dx = wave * reflections * 2.1;
      const edge = Math.max(0, Math.ceil(-dx));
      effect.drawImage(waterTexture, edge * sx, y * sy, (width - edge) * sx, band * sy, edge + dx, y, width - edge, band);
    }
    maskWater();
    context.globalAlpha = pose.atmosphereBlend * startupBlend;
    context.drawImage(buffer, 0, 0, width, height);
    context.globalAlpha = 1;

    effect.clearRect(0, 0, width, height);
    for (const [x, y, opacity] of [
      [327, 936, .26 * Math.sin(phase * 3) + lampLeft * .64],
      [586, 944, -.26 * Math.sin(phase * 3) + lampRight * .64],
      [430, 1487, .44 * Math.sin(phase * 2)],
      [566, 1519, .45 * Math.sin(phase * 3)],
      [686, 1565, -.44 * Math.sin(phase * 3) + .22 * stationLight],
      [908, 1620, -.45 * Math.sin(phase * 2)],
    ]) {
      if (opacity <= 0) continue;
      effect.fillStyle = `rgba(255,208,121,${opacity})`;
      for (let dy = -59; dy < 59; dy += 5) {
        if (Math.sin(dy * .68 + phase * 4) > -.26) effect.fillRect(x - 56, y + dy, 112, 3);
      }
    }
    effect.globalCompositeOperation = 'destination-in';
    effect.drawImage(assets['warm-reflections'], 0, 0, width, height);
    effect.globalCompositeOperation = 'source-over';
    const ripplePhase = phase / turn * 5;
    for (const { x, y, radius, offset, color, brightness } of lakeRipples) {
      for (let index = 0; index < 3; index++) {
        const travel = (ripplePhase + offset + index / 3) % 1;
        const pulse = Math.sin(travel * Math.PI) ** 1.75;
        const centerX = x + Math.sin(travel * turn + index) * 8 + (index - 1) * 7;
        const centerY = y + travel * 33 + index * 11;
        glow(effect, centerX, centerY, radius * (.65 + travel * .46), 3.5, color,
          brightness * pulse * pose.atmosphereBlend, 'source-over');
      }
    }
    paintDockReflections(pose.t, phase);
    maskWater();
    blendWaterLight(context, startupBlend);
  }

  function drawLamps(context, pose) {
    for (const [x, y, light] of [[325, 812, pose.lampLeft], [589, 812, pose.lampRight]]) {
      if (light > 0) {
        glow(context, x, y, 38, 35, '255,167,57', light * 1.1);
      } else {
        glow(context, x, y, 24, 28, '135,72,34', -light * .55, 'multiply');
      }
    }
    for (const [x, y, r, color, wave] of [
      [270, 414, 28, '255,188,85', Math.sin(pose.phase * 2)],
      [691, 498, 20, '255,166,67', -Math.sin(pose.phase * 2)],
      [314, 1251, 26, '255,161,56', -Math.sin(pose.phase)],
    ]) {
      glow(context, x, y, r, r, color, Math.max(0, wave) * .13);
    }
  }

  function drawSkiff(context, t, returning) {
    const animation = returning ? emptyReturn : skiff.animation;
    if (t < (returning ? returnTrackStart : 4.92) || t >= animation.duration) return;
    skiff.skeleton.setToSetupPose();
    animation.apply(skiff.skeleton, 0, t, false, [], 1, spine.MixBlend.setup, spine.MixDirection.mixIn);
    skiff.skeleton.updateWorldTransform(spine.Physics.none);
    const x = skiffCourse.worldX * width / designWidth;
    const y = -skiffCourse.worldY * height / designHeight;
    const left = Math.floor((x - 92) * sx);
    const top = Math.floor((y - 67) * sy);
    const patchWidth = Math.ceil((x + (returning ? 100 : 65)) * sx) - left;
    const patchHeight = Math.ceil((y + (returning ? 102 : 21)) * sy) - top;

    effect.clearRect((left - 1) / sx, (top - 1) / sy, (patchWidth + 2) / sx, (patchHeight + 2) / sy);
    if (returning) drawReturnWake(x, y, t);
    else drawCargoWake(x, y, t);
    effect.save();
    effect.scale(width / designWidth, -height / designHeight);
    renderer.draw(skiff.skeleton);
    effect.restore();
    if (returning) {
      const shadow = .56 * fade(t, 12.6, 14.3);
      effect.save();
      effect.globalCompositeOperation = 'source-atop';
      effect.fillStyle = `rgba(24,43,69,${shadow})`;
      effect.fillRect(left / sx, top / sy, patchWidth / sx, patchHeight / sy);
      effect.restore();
    }

    effect.save();
    effect.beginPath();
    effect.rect(left / sx, top / sy, patchWidth / sx, patchHeight / sy);
    effect.clip();
    maskWater(returning);
    effect.restore();
    context.drawImage(buffer, left, top, patchWidth, patchHeight,
      left / sx, top / sy, patchWidth / sx, patchHeight / sy);
  }

  function drawCargoWake(x, y, t) {
    const wake = pulse(t, 5.5, 8.4, 13.85);
    glow(effect, x, y + 1, 46, 6, '20,67,89', .45, 'source-over', .15);
    glow(effect, x - 55, y - 5, 28, 3.1, '153,211,225', .78 * wake, 'source-over', .22);
    glow(effect, x - 59, y + 5, 26, 3.4, '178,222,227', .79 * wake, 'source-over', -.10);
    effect.save();
    const wakeHighlight = effect.createLinearGradient(x - 84, y, x - 44, y);
    wakeHighlight.addColorStop(0, 'rgba(199,231,234,0)');
    wakeHighlight.addColorStop(.67, `rgba(199,231,234,${.82 * wake})`);
    wakeHighlight.addColorStop(1, `rgba(199,231,234,${.26 * wake})`);
    effect.strokeStyle = wakeHighlight;
    effect.lineWidth = 2.6;
    effect.lineCap = 'round';
    effect.beginPath();
    effect.moveTo(x - 84, y + 10);
    effect.quadraticCurveTo(x - 67, y + 5, x - 44, y + 4);
    effect.stroke();
    effect.restore();
  }

  function drawReturnWake(x, y, t) {
    const wake = pulse(t, 6.05, 8.8, 14.9);
    const scale = skiffCourse.scaleX;
    const heading = (32 - skiffHull.rotation) * Math.PI / 180;
    effect.save();
    effect.translate(x, y);
    effect.rotate(heading);
    effect.scale(scale, scale);
    glow(effect, 2, 4, 39, 7, '20,67,89', .40, 'source-over');
    glow(effect, 47, -4, 27, 3.0, '156,216,229', .68 * wake, 'source-over', -.18);
    glow(effect, 50, 7, 25, 3.3, '196,229,236', .82 * wake, 'source-over', .19);
    effect.restore();
  }

  function drawFreight(context, seconds) {
    context.save();
    context.translate(...railPosition);
    context.imageSmoothingQuality = 'high';
    context.drawImage(assets['platform-clean'], 0, 0, 392, 254);
    // The cars finish returning in the next dock cycle. Hold their setup pose on entry.
    const elapsed = Math.max(0, seconds - freightDelaySeconds);
    const local = isReturnWindow(elapsed) ? 0 : elapsed % loopSeconds;
    freight.skeleton.setToSetupPose();
    freight.animation.apply(freight.skeleton, 0, local, false, [], 1, spine.MixBlend.setup, spine.MixDirection.mixIn);
    freight.skeleton.updateWorldTransform(spine.Physics.none);
    for (const [name, centerX, axisY] of [
      ['cart-red', 274, 165], ['cart-gold', 151, 150],
    ]) {
      // Canvas places each shadow directly beneath its car. The HD rig owns the position.
      const slot = freight.skeleton.findSlot(name);
      const dx = slot.bone.worldX * width / designWidth;
      const dy = -slot.bone.worldY * height / designHeight;
      const sprite = slot.getAttachment().region.texture.getImage();
      glow(context, centerX + dx + 10, axisY + dy + 4, 61, 9, '76,49,40', .32, 'multiply', .13);
      context.drawImage(sprite, dx, dy, 392, 254);
    }
    context.restore();
  }

  function drawPacking(context, local) {
    skeleton.setToSetupPose();
    if (local > 0 && local < animation.duration) {
      animation.apply(skeleton, 0, local, false, [], 1, spine.MixBlend.setup, spine.MixDirection.mixIn);
    }
    skeleton.updateWorldTransform(spine.Physics.none);
    effect.clearRect(0, 0, width, height);
    effect.drawImage(assets['packing-actor-backfill'], 0, 0, 525, 330);
    paintRamp(effect, local);
    effect.save();
    effect.scale(1, -1);
    renderer.draw(skeleton);
    effect.restore();
    effect.drawImage(assets['packing-doorframe-occlusion'], 0, 0, 525, 330);
    context.save();
    context.imageSmoothingQuality = 'high';
    context.drawImage(buffer, 0, 0, 525 * sx, 330 * sy, ...packingPosition, 525, 330);
    context.restore();
  }

  return {
    paint(context, seconds) {
      const pose = poseAt(seconds);
      const startupBlend = fade(seconds, 0, startupFadeSeconds);
      const serviceTime = seconds % freightCycleSeconds;
      const returning = serviceTime >= returnDepartureSeconds && serviceTime < 2 * loopSeconds;
      const stationLight = isReturnWindow(seconds) ? 0 : dockLightAt(pose.t);
      context.save();
      try {
        context.drawImage(assets.base, 0, 0, designWidth, designHeight);
        context.scale(designWidth / width, designHeight / height);
        if (paintSky) {
          effect.clearRect(0, 0, width, height);
          paintSky(effect, seconds);
          context.save();
          context.globalAlpha *= startupBlend;
          context.drawImage(buffer, 0, 0, width, height);
          context.restore();
        }
        if (pose.t !== 0) {
          drawWater(context, pose, stationLight, startupBlend);
          drawLamps(context, pose);
        } else {
          paintRestReflections(context, startupBlend);
        }
        if (skiff) {
          // The return starts before the water and sky reach their next phase.
          const skiffTime = returning ? serviceTime - returnDepartureSeconds + returnTrackStart : pose.t + skiffLeadSeconds;
          drawSkiff(context, skiffTime, returning);
        }
        drawFreight(context, seconds);
        drawPacking(context, pose.t);
        glow(context, 670, 1265, 38, 30, '255,179,79', .55 * stationLight);
        glow(context, 670, 1265, 12, 13, '255,229,153', .64 * stationLight);
      } finally {
        context.restore();
      }
    },
    prepareAtmosphere,
    paintRest(context, showReflections = true) {
      context.save();
      try {
        context.drawImage(assets.base, 0, 0, designWidth, designHeight);
        context.scale(designWidth / width, designHeight / height);
        if (showReflections && waterTexture) paintRestReflections(context);
        drawFreight(context, 0);
        drawPacking(context, 0);
      } finally {
        context.restore();
      }
    },
    paintUpperSky(context, seconds) {
      if (!assets['sky-extension-opening']) return;
      upperSky ??= createUpperSkyPainter(assets['sky-extension-opening'], assets['sky-opening'], makeCanvas, meteorSeed);
      if (upperSkyStartedAt === undefined || seconds < upperSkyStartedAt) upperSkyStartedAt = seconds;
      context.save();
      try {
        context.globalAlpha *= fade(seconds, upperSkyStartedAt, upperSkyStartedAt + startupFadeSeconds);
        context.scale(designWidth / width, designHeight / height);
        upperSky(context, seconds);
      } finally {
        context.restore();
      }
    },
  };
}

module.exports={loopSeconds,dockLightAt,createLobbyPainter};
