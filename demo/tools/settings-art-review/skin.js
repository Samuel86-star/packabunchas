import {createSettingsPanel, settingsPreferenceText} from '../../settings-panel.js';

const settingsArtBase = new URL(".", import.meta.url);
const settingsRepo = new URL("../../../", settingsArtBase);
const artPath = file => new URL(file, settingsRepo).href;

function loadSettingsImage(file) {
  const img = new Image();
  img.src = artPath(file);
  return img.decode().then(() => img);
}

function materialCanvas(width, height, pixelWidth) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const scale = pixelWidth / width;
  canvas.width = pixelWidth;
  canvas.height = Math.round(height * scale);
  canvas.style.width = width + "px";
  canvas.style.height = height + "px";
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

function setLongScenes() {
  const [dock, packing] = document.querySelectorAll(".scene");
  for (const scene of [dock, packing]) scene.setAttribute("viewBox", "0 0 390 844");
  function setImage(image, file, x, y, width, height) {
    for (const [k, v] of Object.entries({ href: artPath(file), x, y, width, height })) image.setAttribute(k, v);
  }
  // Third 390-wide capture in the strip, below its caption and after two 12px gaps.
  setImage(dock.querySelector("image"), "docs/review/home/static-dock/390-states.webp", -804, -40, 1194, 884);
  const [sky, board, tools] = packing.querySelectorAll("image");
  const snapshot = "assets/art/reference/settings/p24-390.webp";
  setImage(sky, "assets/art/journal-source/play/handmade/watercolor-sky.png", 0, 0, 390, 844);
  setImage(board, snapshot, 0, 0, 390, 844);
  setImage(tools, snapshot, 0, 0, 390, 844);
  const mask = packing.querySelector("mask rect");
  mask.setAttribute("width", "390");
  mask.setAttribute("height", "844");
  const [opaque, clear] = packing.querySelectorAll("linearGradient stop");
  opaque.setAttribute("offset", String(695 / 844));
  clear.setAttribute("offset", String(704 / 844));
  // Keep the three edit tools from the captured board in the approved single-row footer.
  const crop = packing.querySelector("clipPath rect");
  for (const [k, v] of Object.entries({ x: 22, y: 705, width: 346, height: 62, rx: 10 })) crop.setAttribute(k, v);
  tools.parentElement.setAttribute("transform", "translate(0 30)");
}

async function loadMaterials() {
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = new URL("skin.css", settingsArtBase).href;
  const styled = new Promise((resolve, reject) => { sheet.onload = resolve; sheet.onerror = reject; });
  document.head.append(sheet);
  const material = name => loadSettingsImage("assets/art/journal-source/settings/handmade/" + name);
  const [frame, plaque, primary, secondary, saddleTrack, greenTrack, compassThumb, close, book, restart, rocket] = await Promise.all([
    material("recessed-compass-frame.webp"),
    material("compass-plaque.webp"),
    material("compass-primary.webp"),
    material("compass-secondary.webp"),
    material("saddle-switch-track.webp"),
    material("green-switch-track.webp"),
    material("compass-switch-thumb.webp"),
    material("close-key.webp"),
    material("action-book.webp"),
    material("action-restart.webp"),
    material("action-rocket.webp"),
    styled
  ]);
  await Promise.all([document.fonts.load("23px ShipyardDisplay"), document.fonts.load("17px ShipyardJournal", "音乐减少动态效果开启关闭")]);
  return {frame, plaque, primary, secondary, saddleTrack, greenTrack, compassThumb, close,
    actionIcons: {rules: book, restart, resume: rocket}};
}

function position(element, bounds) {
  Object.assign(element.style, {left: bounds.x + "px", top: bounds.y + "px", width: bounds.w + "px", height: bounds.h + "px"});
}

function mountReviewCard(screen, materials, preferences, master) {
  const mode = screen.dataset.mode;
  const panel = createSettingsPanel(screen.clientWidth, {
    mode: !master && mode === 'browse' ? 'lobby' : mode,
    resumeLabel: master ? undefined : '返回游戏',
    preferences,
    onAction(id) {
      const reference = screen.dataset[id];
      if (reference) window.open(reference, '_blank', 'noopener');
      else setOpen(false);
    },
  });
  const {layout} = panel;
  const card = document.createElement("section");
  card.className = "panel";
  card.setAttribute("aria-label", layout.title);
  card.style.width = layout.w + "px";
  card.style.height = layout.h + "px";
  const heading = document.createElement("h3");
  heading.textContent = layout.title;
  position(heading, layout.header);
  card.append(heading);

  const surface = materials && materialCanvas(layout.w, layout.h, master === '8k' && mode === 'play' ? 6144 : layout.w * 3);
  if (surface) {
    surface.canvas.className = "paper-surface";
    card.prepend(surface.canvas);
  }
  const scrim = screen.querySelector(".scrim");
  const reopen = document.createElement("button");
  reopen.className = "reopen";
  reopen.setAttribute("aria-label", "打开" + layout.title);
  reopen.hidden = true;
  function setOpen(open) {
    card.hidden = scrim.hidden = !open;
    reopen.hidden = open;
    (open ? card.querySelector("button") : reopen).focus({preventScroll: true});
  }
  reopen.onclick = () => setOpen(true);
  scrim.onclick = () => panel.activate("backdrop");
  card.onkeydown = event => {
    if (event.key === "Escape") {
      event.preventDefault();
      panel.activate("back");
    }
  };

  const rows = [];
  for (const control of layout.controls) {
    const {id, kind, label} = control;
    const reference = screen.dataset[id];
    const el = document.createElement("button");
    el.className = "control " + (kind === "primary" ? "action primary" : kind);
    el.dataset.id = id;
    el.setAttribute("aria-label", label);
    position(el, control);
    if (kind === "preference") {
      el.setAttribute("role", "switch");
      el.innerHTML = '<span class="pref-label"></span><span class="pref-state"><span class="value"></span><i class="switch" aria-hidden="true"></i></span>';
      el.querySelector(".pref-label").textContent = label;
      rows.push(el);
    } else {
      const caption = document.createElement("span");
      caption.textContent = kind === "close" ? "×" : label;
      el.append(caption);
      if (reference) el.title = "查看设计参考";
    }
    el.onclick = () => panel.activate(id);
    card.append(el);
  }
  screen.append(reopen, card, document.getElementById("system-areas").content.cloneNode(true));
  return () => {
    for (const row of rows) {
      const on = preferences.read()[row.dataset.id];
      row.setAttribute("aria-checked", String(on));
      row.querySelector(".value").textContent = settingsPreferenceText(on);
      row.querySelector(".switch").classList.toggle("on", on);
    }
    if (surface) {
      surface.ctx.clearRect(0, 0, layout.w, layout.h);
      panel.paint(surface.ctx, materials, {title: "ShipyardDisplay", body: "ShipyardJournal"});
    }
  };
}

async function showSettingsReview() {
  const params = new URLSearchParams(location.search);
  const materials = params.has("art") ? await loadMaterials() : null;
  if (materials) {
    const isLong = params.get("size") === "390";
    if (isLong) {
      document.documentElement.dataset.frame = "390";
      setLongScenes();
    }
    document.title = "设置美术 · 船坞与船舱";
    document.querySelector("main").setAttribute("aria-label", isLong ? "390 × 844 设置美术对照" : "320 × 568 设置美术对照");
  }
  // One isolated player for the side-by-side review. Only the real client owns persistent writes.
  const values = {music: false, sound: true, reducedMotion: false};
  const preferences = {
    read: () => values,
    toggle(id) {
      values[id] = !values[id];
      redraw.forEach(draw => draw());
    },
  };
  const redraw = Array.from(document.querySelectorAll(".screen"), screen =>
    mountReviewCard(screen, materials, preferences, params.get("master")));
  redraw.forEach(draw => draw());
}

window.settingsArtReady = showSettingsReview();
