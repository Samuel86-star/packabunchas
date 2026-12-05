'use strict';

async function loadSubpackage(wx, name, report, timeoutMs = 10000, updateProgress) {
  if (!wx || typeof wx.loadSubpackage !== 'function') throw new Error('wx.loadSubpackage unavailable');
  report('subpackage_requested', { name });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Subpackage load timed out: ${name}`)), timeoutMs);
    const settle = (fn, arg) => { clearTimeout(timer); fn(arg); };
    try {
      const task = wx.loadSubpackage({ name,
        success: () => settle(resolve), fail: (error) => settle(reject, new Error(`Subpackage load failed: ${error.errMsg || error}`)) });
      if (updateProgress) task?.onProgressUpdate?.(updateProgress);
    } catch (error) { settle(reject, error); }
  });
  report('subpackage_loaded', { name });
}

async function probeLocalWasm(wx, wasm, report, timeoutMs = 10000, updateProgress) {
  report('engine_start_stage', { stage: 'subpackage' });
  if (!wx || typeof wx.loadSubpackage !== 'function') throw new Error('wx.loadSubpackage unavailable');
  if (!wasm || typeof wasm.instantiate !== 'function') throw new Error('WXWebAssembly.instantiate unavailable');
  await loadSubpackage(wx, 'smoke-runtime', report, timeoutMs, updateProgress);
  let timer;
  try {
    report('engine_start_stage', { stage: 'probe_wasm' });
    const result = await Promise.race([
      wasm.instantiate('runtime/probe.wasm', {}),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('WXWebAssembly instantiate timed out')), timeoutMs); }),
    ]);
    const value = result.instance.exports.answer();
    if (value !== 42) throw new Error(`Wasm probe returned ${value}`);
    report('wx_wasm_probe_pass', { value, path: 'runtime/probe.wasm', godotStarted: false });
    return value;
  } finally { clearTimeout(timer); }
}

function probeEtc2(gl, report) {
  const result = { extension: false, formats: [], upload: false };
  const rgb = 0x9274;
  const rgba = 0x9278;
  if (gl) {
    try {
      result.extension = !!gl.getExtension('WEBGL_compressed_texture_etc');
      result.formats = Array.from(gl.getParameter(gl.COMPRESSED_TEXTURE_FORMATS) || []);
      if (result.extension || (result.formats.includes(rgb) && result.formats.includes(rgba))) {
        const original = gl.getParameter(gl.TEXTURE_BINDING_2D);
        const probe = gl.createTexture();
        try {
          gl.bindTexture(gl.TEXTURE_2D, probe);
          gl.compressedTexImage2D(gl.TEXTURE_2D, 0, rgb, 4, 4, 0, new Uint8Array(8));
          result.rgbError = gl.getError();
          gl.compressedTexImage2D(gl.TEXTURE_2D, 0, rgba, 4, 4, 0, new Uint8Array(16));
          result.rgbaError = gl.getError();
          result.upload = result.rgbError === gl.NO_ERROR && result.rgbaError === gl.NO_ERROR;
        } finally {
          gl.bindTexture(gl.TEXTURE_2D, original);
          gl.deleteTexture(probe);
        }
      }
    } catch (error) { result.error = String(error); }
  }
  report('etc2_capability', result);
  return result.upload;
}

async function selectPack(wx, profiles, etc2Available, report, updateProgress) {
  let profile = etc2Available ? 'etc2' : 'webp';
  try {
    await loadSubpackage(wx, profiles[profile].subpackage, report, undefined, updateProgress);
  } catch (error) {
    if (profile === 'webp') throw error;
    report('etc2_package_fallback', { message: String(error) });
    profile = 'webp';
    await loadSubpackage(wx, profiles.webp.subpackage, report, undefined, updateProgress);
  }
  report('texture_pack_selected', { profile, path: profiles[profile].path });
  return profiles[profile].path;
}

function inspectEnvironment(root, wx) {
  return {
    wxPresent: !!wx,
    documentPresent: typeof root.document !== 'undefined',
    htmlCanvasElementPresent: typeof root.HTMLCanvasElement !== 'undefined',
    responsePresent: typeof root.Response !== 'undefined',
    fetchPresent: typeof root.fetch === 'function',
    wxWasmPresent: !!root.WXWebAssembly,
    realWechatVerified: false, // API presence alone cannot establish DevTools versus device provenance.
    godotStarted: false,
  };
}

async function probeGodotCompile(wasm, path, report, timeoutMs = 30000) {
  if (!/^runtime\/godot\/[a-zA-Z0-9_.-]+\.wasm(?:\.br)?$/.test(path)) throw new Error('Godot probe must use a packaged local wasm path');
  if (!wasm || typeof wasm.compile !== 'function') {
    report('godot_wasm_compile_unavailable', { path, godotStarted: false });
    return false;
  }
  let timer;
  try {
    await Promise.race([wasm.compile(path), new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Godot wasm compile timed out')), timeoutMs);
    })]);
    report('godot_wasm_compile_pass', { path, instantiated: false, godotStarted: false });
    return true;
  } catch (error) {
    report('godot_wasm_compile_failed', { path, message: String(error), godotStarted: false });
    return false;
  } finally { clearTimeout(timer); }
}

async function probeOfficialShell(loadEngine, report) {
  let stage = 'require';
  let timer;
  try {
    const Engine = loadEngine();
    stage = 'construct';
    const engine = new Engine({ executable: 'runtime/godot/game' });
    stage = 'startGame';
    await Promise.race([
      Promise.resolve().then(() => engine.startGame()),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Engine.startGame timed out')), 8000); }),
    ]);
    report('official_web_shell_start_resolved', { sceneReadinessFromBridge: true });
  } catch (error) {
    report('official_web_shell_start_failed', { stage, message: String(error), godotStarted: false });
  } finally { clearTimeout(timer); }
}

function probeWebGL(wx, report) {
  const result = { webgl2: false, webgl: false, version: null, shaderVersion: null,
    secondaryCanvas: true, godotStarted: false };
  try {
    if (!wx || typeof wx.createCanvas !== 'function') throw new Error('wx.createCanvas unavailable');
    const canvas = wx.createCanvas();
    canvas.width = 1;
    canvas.height = 1;
    let gl = null;
    try { gl = canvas.getContext('webgl2'); }
    catch (error) { result.webgl2Error = String(error); }
    result.webgl2 = !!gl;
    if (!gl) {
      try { gl = canvas.getContext('webgl'); }
      catch (error) { result.webglError = String(error); }
      result.webgl = !!gl;
    }
    if (gl) {
      result.version = gl.getParameter(gl.VERSION);
      result.shaderVersion = gl.getParameter(gl.SHADING_LANGUAGE_VERSION);
      // The probe owns no engine graphics resources and never paints a mock game.
      const release = gl.getExtension('WEBGL_lose_context');
      if (release) release.loseContext();
    }
  } catch (error) { result.error = String(error); }
  report('webgl_capability', result);
  return result;
}
module.exports = { probeLocalWasm, probeGodotCompile, inspectEnvironment, probeWebGL, probeOfficialShell, probeEtc2, selectPack };
