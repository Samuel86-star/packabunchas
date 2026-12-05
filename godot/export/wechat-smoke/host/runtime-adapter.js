'use strict';
const { backingSize, contextAttributes } = require('./startup-screen');

function profileGlCalls(gl, now) {
  const metrics = {};
  const restore = [];
  for (const name of ['compileShader', 'linkProgram', 'getShaderParameter', 'getProgramParameter', 'texImage2D']) {
    const native = gl[name];
    if (typeof native !== 'function') continue;
    const stats = { count: 0, durationMs: 0 };
    const measure = function (...args) {
      const start = now();
      try { return native.apply(this, args); }
      finally {
        stats.count++;
        const duration = now() - start;
        stats.durationMs += duration;
        if (name === 'getProgramParameter') {
          const queries = stats.byParameter ||= {};
          const query = queries[args[1]] ||= { count: 0, durationMs: 0 };
          query.count++;
          query.durationMs += duration;
        }
      }
    };
    try {
      gl[name] = measure;
      if (gl[name] !== measure) continue;
      metrics[name] = stats;
      restore.push(() => { gl[name] = native; });
    } catch (_) {
      // Native Mini Game GL methods can be read-only.
    }
  }
  return {
    snapshot: () => JSON.parse(JSON.stringify(metrics)),
    finish: () => restore.forEach(reset => reset()),
  };
}

function trackEtc2Uploads(gl, report) {
  const upload = gl.compressedTexImage2D;
  if (typeof upload !== 'function') return () => {};
  const counts = { rgb: 0, rgba: 0 };
  const measured = function (...args) {
    if (args[2] === 0x9274) counts.rgb++;
    if (args[2] === 0x9278) counts.rgba++;
    return upload.apply(this, args);
  };
  try { gl.compressedTexImage2D = measured; } catch (_) {}
  return () => {
    const supported = gl.compressedTexImage2D === measured;
    if (supported) gl.compressedTexImage2D = upload;
    report('engine_etc2_uploads', { ...counts, instrumented: supported });
  };
}

function installEvents(target) {
  const listeners = new Map();
  target.addEventListener = (name, listener) => {
    if (!listeners.has(name)) listeners.set(name, new Set());
    listeners.get(name).add(listener);
  };
  target.removeEventListener = (name, listener) => listeners.get(name)?.delete(listener);
  return (name, event) => {
    for (const listener of listeners.get(name) || []) listener(event);
  };
}

function attachCanvas(host, canvas, bridge) {
  const dispatch = installEvents(canvas);
  const win = globalThis.window || globalThis;
  if (!globalThis.window) globalThis.window = win;
  win.WechatSmoke = bridge;
  if (typeof win.alert !== 'function') win.alert = message => bridge.report('engine_alert', { message });
  if (typeof win.addEventListener !== 'function') installEvents(win);
  if (!('ontouchstart' in win)) win.ontouchstart = null;
  // Godot queries screen size separately from the drawable window size.
  const screen = win.screen?.width > 0 && win.screen?.height > 0 ? null : (win.screen = {});

  // The exported engine accesses a few DOM interfaces even when no text is entered.
  const container = { appendChild() {}, removeChild() {} };
  const document = { body: container, head: container };
  installEvents(document);
  canvas.id = 'canvas';
  if (!canvas.style) canvas.style = {};
  canvas.focus = () => { document.activeElement = canvas; };
  canvas.blur = () => { document.activeElement = null; };
  let info = null;
  const resize = () => {
    info = host.getWindowInfo();
    const { windowWidth, windowHeight, pixelRatio } = info;
    const [width, height] = backingSize(info);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    if (screen) {
      screen.width = info.screenWidth || windowWidth;
      screen.height = info.screenHeight || windowHeight;
    }
    for (const [key, value] of Object.entries({ innerWidth: windowWidth, innerHeight: windowHeight, devicePixelRatio: pixelRatio })) {
      // DevTools provides some of these window properties as read-only getters.
      try { win[key] = value; } catch (_) {}
    }
  };
  canvas.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0,
    width: info.windowWidth, height: info.windowHeight, right: info.windowWidth, bottom: info.windowHeight });
  document.getElementById = id => id === canvas.id ? canvas : null;
  document.querySelector = selector => selector === '#canvas' || selector === 'canvas' ? canvas : null;
  document.createElement = tag => {
    if (tag === 'canvas') return host.createCanvas();
    const element = { style: {}, focus() {}, blur() {}, setAttribute() {} };
    installEvents(element);
    return element;
  };

  resize();
  host.onWindowResize?.(resize);
  for (const name of ['Start', 'Move', 'End', 'Cancel']) {
    host['onTouch' + name]?.(event => dispatch('touch' + name.toLowerCase(), { ...event, cancelable: false }));
  }
  return document;
}

function deviceNavigator(host) {
  const platform = host.getDeviceInfo?.()?.platform;
  const device = platform === 'ios' ? 'iPhone' : platform === 'android' ? 'Android' : 'WeChat MiniGame';
  // Godot reads the platform token to resolve web_ios/web_android feature flags.
  return { userAgent: device, platform: device, language: host.getAppBaseInfo?.()?.language || 'zh-CN' };
}

async function startRuntime(host, wasm, config, canvas, bridge, elapsedMs, { startup, entropy, pack: selectedPack } = {}) {
  const report = bridge.report;
  let stage;
  const advance = (next) => {
    stage = next;
    report('engine_start_stage', { stage });
  };
  let timer;
  let glProfile;
  let engineGl;
  let finishTextureTrace;
  let mainStartedAt;
  try {
    advance('attach_canvas');
    const factory = config.loadOfficialModule();
    if (config.requestEngineFrame) factory.setWechatMainLoopRequest(config.requestEngineFrame);
    report('engine_clock', { source: factory.setSmokeClock(elapsedMs) });
    report('engine_navigator', { source: factory.setSmokeNavigator(() => deviceNavigator(host)) });
    if (entropy) {
      factory.setSmokeCrypto(entropy.crypto);
      report('engine_entropy', { source: entropy.source });
    }
    factory.setSmokeDocument(attachCanvas(host, canvas, bridge));
    const getContext = canvas.getContext.bind(canvas);
    canvas.getContext = (name, attrs) => {
      const prepainted = name === 'webgl2' && startup;
      if (prepainted) startup.finish();
      const context = prepainted ? startup.gl : getContext(name, attrs);
      report('engine_gl_context', { api: name, present: !!context, reusedStartupCanvas: !!prepainted,
        ...contextAttributes(context, prepainted ? startup.requestedPreserveDrawingBuffer : attrs?.preserveDrawingBuffer ?? null) });
      if (context && name === 'webgl2' && !glProfile) {
        engineGl = context;
        glProfile = profileGlCalls(context, elapsedMs);
        if (config.measureGl) config.measureGl(context);
        else finishTextureTrace = trackEtc2Uploads(context, report);
      }
      return context;
    };

    advance('instantiate');
    const engine = await Promise.race([
      new Promise((resolve, reject) => {
        factory({
          noInitialRun: true,
          print(line) {
            console.log(line);
            const marker = line.match(/^WECHAT_SMOKE \{"event":"smoke_(project|shell)_entered"/);
            if (marker) {
              report(`engine_${marker[1]}_entered`, { sinceCallMainMs: elapsedMs() - mainStartedAt, gl: glProfile?.snapshot() });
            }
            if (line.startsWith('WECHAT_SMOKE {"event":"home_motion_attached"')) {
              finishTextureTrace?.();
              finishTextureTrace = undefined;
            }
          },
          locateFile: name => 'runtime/godot/' + name.replace(/^godot\./, 'game.'),
          instantiateWasm(imports, onReady) {
            wasm.instantiate(config.godotWasmPath, imports).then(({ instance, module }) => {
              onReady(instance, module);
              report('godot_wasm_instantiate_pass', { path: config.godotWasmPath });
            }).catch(reject);
            return {};
          },
        }).then(resolve, reject);
      }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Godot module timed out')), 12000); }),
    ]);

    advance('read_pack');
    await engine.initFS([]);
    const selected = await selectedPack;
    if (selected?.error) throw selected.error;
    const readStartedAt = elapsedMs();
    let pack = host.getFileSystemManager().readFileSync(selected?.path || config.packProfiles?.webp.path || 'runtime/godot/game.zip');
    const packBytes = pack.byteLength;
    report('engine_pack_read', { bytes: packBytes, durationMs: elapsedMs() - readStartedAt });
    advance('pack_mount');
    const copyStartedAt = elapsedMs();
    try { engine.copyToFS('game.pck', pack); }
    finally { pack = null; }
    report('engine_pack_copied', { bytes: packBytes, durationMs: elapsedMs() - copyStartedAt, jsPackReferenceReleased: true });
    advance('call_main');
    engine.initConfig({ canvas, canvasResizePolicy: 0, locale: 'zh_CN', virtualKeyboard: false, focusCanvas: true });
    // Web Audio Worklets are unavailable in the measured host. One track is played by wx InnerAudioContext.
    mainStartedAt = elapsedMs();
    engine.callMain(['--main-pack', 'game.pck', '--audio-driver', 'Dummy', '--benchmark']);
    report('engine_main_returned', { durationMs: elapsedMs() - mainStartedAt, gl: glProfile?.snapshot(),
      wasmHeapBytes: engine.HEAPU8?.byteLength });
    glProfile?.finish();
    glProfile = undefined;
    if (config.traceLateLinks && engineGl && typeof engineGl.getProgramParameter === 'function') {
      // First-use variants can also link after the loading screen. Preserve the
      // driver's actual result and log only waits long enough to miss a frame.
      const query = engineGl.getProgramParameter;
      try {
        engineGl.getProgramParameter = function (program, parameter) {
          if (parameter !== this.LINK_STATUS) return query.call(this, program, parameter);
          const started = elapsedMs();
          const result = query.call(this, program, parameter);
          const durationMs = elapsedMs() - started;
          if (durationMs >= 17) report('engine_late_link_wait', { durationMs, linked: result });
          return result;
        };
      } catch (_) { /* Native Mini Game contexts can expose read-only methods. */ }
    }
    if (!bridge.isSceneReady()) advance('first_scene');
    setTimeout(() => {
      if (!bridge.isSceneReady()) report('godot_scene_timeout', { waitAfterMainMs: 12000 });
    }, 12000);
  } catch (error) {
    finishTextureTrace?.();
    report('runtime_start_failed', { stage, message: String(error), godotStarted: false });
  } finally {
    glProfile?.finish();
    clearTimeout(timer);
  }
}

module.exports = { startRuntime };
