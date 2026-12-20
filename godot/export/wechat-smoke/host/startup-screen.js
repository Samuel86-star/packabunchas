'use strict';
const progressShader = require('./progress-shader');

const ENTRY_PROGRESS = 0.72;
const STAGES = {
  probe_wasm: 0.61, attach_canvas: 0.63, instantiate: 0.65, pack_mount: 0.69, call_main: ENTRY_PROGRESS,
};
const VERTEX = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D plate;
uniform float progress;
uniform float margin;
out vec4 color;
${progressShader}
void main() {
  if (uv.x < margin || uv.x > 1.0 - margin) {
    float side = min(uv.x, 1.0 - uv.x) / margin * 0.18;
    color = texture(plate, vec2(uv.x < 0.5 ? side : 1.0 - side, 0.55 + 0.35 * uv.y));
  } else {
    color = smoke_progress(plate, vec2((uv.x - margin) / (1.0 - 2.0 * margin), uv.y), progress, true);
  }
}`;

function backingSize(info) {
  const ratio = Math.min(1.5, info.pixelRatio);
  return [Math.floor(info.windowWidth * ratio), Math.floor(info.windowHeight * ratio)];
}

function plateViewport(info) {
  const safe = info.adjustedSafeArea;
  // Keep the native startup image and all travel covers aligned with PortraitLayout.fit.
  if (info.windowHeight < 1.30 * info.windowWidth && safe.bottom > safe.top) {
    const zoom = Math.min(safe.width / 720, (safe.bottom - safe.top) / 963);
    return [(safe.left + safe.right - 720 * zoom) / 2,
      (safe.top + safe.bottom - (197 + 1160 + 352) * zoom) / 2, 720 * zoom, 1656 * zoom];
  }
  if (info.windowHeight < 1.75 * info.windowWidth) {
    const zoom = info.windowWidth / 720;
    const offset = Math.max(safe.top - 286 * zoom,
      Math.min((info.windowHeight - 1280 * zoom) * 0.43, safe.bottom - 1173 * zoom));
    return [0, offset - 176 * zoom, info.windowWidth, 1656 * zoom];
  }
  const stationTop = safe.top + 60 * info.windowWidth / 720;
  const stationBottom = safe.bottom - 8 * info.windowWidth / 720;
  const factor = Math.min(safe.width / 720, info.windowHeight / 1280, (stationBottom - stationTop) / 963);
  const left = (safe.left + safe.right - 720 * factor) / 2;
  const top = Math.min(stationBottom - 1160 * factor,
    Math.max(stationTop - 197 * factor, (info.windowHeight - 1280 * factor) * 0.43));
  return [left, top - 176 * factor, 720 * factor, 1656 * factor];
}

function startupPixelRect(info) {
  const [width, height] = backingSize(info);
  const [left, top, plateWidth, plateHeight] = plateViewport(info);
  const xScale = width / info.windowWidth;
  const yScale = height / info.windowHeight;
  const w = Math.round(plateWidth * xScale);
  const h = Math.round(plateHeight * yScale);
  const bottom = Math.round(height - (top + plateHeight) * yScale);
  return [Math.round(left * xScale), height - bottom - h, w, h];
}

function contextAttributes(gl, requested) {
  let actual = null;
  try {
    actual = gl?.getContextAttributes?.()?.preserveDrawingBuffer ?? null;
  } catch (_) {}
  return { requestedPreserveDrawingBuffer: requested, preserveDrawingBuffer: actual };
}

function paintStartupScreen(host, canvas, info, report, { preserveDrawingBuffer = true } = {}) {
  const [width, height] = backingSize(info);
  canvas.width = width;
  canvas.height = height;
  let gl;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: false, depth: true, stencil: false, antialias: false,
      premultipliedAlpha: true, preserveDrawingBuffer,
    });
    if (!gl) throw new Error('Primary WebGL2 context unavailable');
    report("host_startup_context", contextAttributes(gl, preserveDrawingBuffer));
    gl.clearColor(0.145, 0.247, 0.259, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.flush();
  } catch (error) {
    report('host_startup_unavailable', { message: String(error) });
    return null;
  }

  let active = true;
  let image;
  let program;
  let texture;
  let uniform;
  let marginUniform;
  let frame;
  let target = 0;
  let displayed = target;
  const [left, top, w, h] = startupPixelRect(info);
  const extend = info.windowHeight < 1.30 * info.windowWidth && left > 0;
  const requestFrame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : fn => setTimeout(fn, 16);
  const cancelFrame = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : clearTimeout;

  function draw() {
    if (!preserveDrawingBuffer) gl.clear(gl.COLOR_BUFFER_BIT);
    gl.viewport(extend ? 0 : left, height - top - h, extend ? width : w, h);
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1f(uniform, displayed);
    gl.uniform1f(marginUniform, extend ? left / width : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.flush();
  }

  function animate() {
    frame = undefined;
    if (!active || !texture) return;
    displayed = Math.min(target, displayed + Math.max((target - displayed) * 0.22, 0.003));
    draw();
    if (!preserveDrawingBuffer || displayed < target) frame = requestFrame(animate);
  }

  function setProgress(next) {
    if (!active || next <= target) return;
    target = next;
    if (texture && frame === undefined) frame = requestFrame(animate);
  }

  function finish() {
    if (!active) return;
    active = false;
    image = null;
    if (frame !== undefined) cancelFrame(frame);
    if (texture) {
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.deleteTexture(texture);
      texture = null;
    }
    if (program) {
      gl.useProgram(null);
      gl.deleteProgram(program);
      program = null;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  try {
    image = host.createImage();
    image.onerror = () => {
      if (active) report('host_startup_unavailable', { message: 'startup.jpg decode failed' });
      image = null;
    };
    image.onload = () => {
      if (!active) return;
      report('host_startup_image_decoded', {});
      try {
        program = gl.createProgram();
        for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
          const shader = gl.createShader(kind);
          gl.shaderSource(shader, source);
          gl.compileShader(shader);
          gl.attachShader(program, shader);
          gl.deleteShader(shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
        uniform = gl.getUniformLocation(program, 'progress');
        marginUniform = gl.getUniformLocation(program, 'margin');
        texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
        displayed = target;
        draw();
        if (!preserveDrawingBuffer && frame === undefined) frame = requestFrame(animate);
        report('host_startup_painted', { width, height });
      } catch (error) {
        finish();
        report('host_startup_unavailable', { message: String(error) });
      } finally {
        image = null;
      }
    };
    image.src = 'startup.jpg';
    report('host_startup_image_requested', {});
  } catch (error) {
    report('host_startup_unavailable', { message: String(error) });
  }

  return {
    gl, requestedPreserveDrawingBuffer: preserveDrawingBuffer,
    update({ progress }) {
      if (Number.isFinite(progress)) setProgress(0.60 * Math.max(0, Math.min(100, progress)) / 100);
    },
    stage(name) {
      if (STAGES[name]) setProgress(STAGES[name]);
      if (name === 'call_main' && active && texture) {
        // Freeze at the Godot shell's initial value before handing over the canvas.
        displayed = ENTRY_PROGRESS;
        draw();
      }
    },
    finish,
  };
}

module.exports = { contextAttributes, backingSize, paintStartupScreen, plateViewport, startupPixelRect };
