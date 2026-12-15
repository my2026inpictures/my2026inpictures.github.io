"use strict";
const {
  canvas,
  files,
  stage,
  empty,
  strip,
  hint,
  format,
  quality,
  fit,
  effect,
  seconds,
  interval,
  speed,
  step,
  stepLabel,
  zoom,
  a,
  b,
  sound,
  music,
  track,
  song,
  removeTrack,
  help,
  progress,
  state,
  detail,
  download,
  cancel,
  play,
  seek,
  clock,
  count,
  duration,
  resolution,
  ratio,
  message,
  exportBtn,
  settings,
  sampleBadge,
  dropBar,
  clearPhotos,
  sampleBtn,
  themeToggle,
  themeLabel,
} = Object.fromEntries(
  [...document.querySelectorAll("[id]")].map((el) => [el.id, el]),
);
const ctx = canvas.getContext("2d", { alpha: false }),
  photos = [];
let w,
  h,
  t = 0,
  frame,
  source,
  context,
  buffer,
  recording,
  dragged,
  loading = false;
const total = () => photos.length * speed.value;
const stamp = (s) =>
  [Math.floor(s / 60), Math.floor(s % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
// The top navigation links to the page sections below the editor.
sound.onclick = () => {
  stop();
  music.showModal();
};
document
  .querySelectorAll(".close")
  .forEach((btn) => (btn.onclick = () => btn.closest("dialog").close()));
document.addEventListener("click", (e) => {
  if (e.target.closest(".add")) files.click();
});
files.onchange = () => {
  add([...files.files]);
  files.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  if (e.dataTransfer.files.length && !document.querySelector("dialog[open]"))
    add([...e.dataTransfer.files]);
};
const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)");
const activeTheme = () =>
  document.documentElement.dataset.theme ||
  (systemDark?.matches ? "dark" : "light");
function syncThemeButton() {
  if (!themeToggle) return;
  const dark = activeTheme() === "dark";
  if (themeLabel) themeLabel.textContent = dark ? "Light" : "Dark";
  themeToggle.setAttribute(
    "aria-label",
    dark ? "Switch to light mode" : "Switch to dark mode",
  );
}
if (themeToggle) {
  syncThemeButton();
  themeToggle.onclick = () => {
    const next = activeTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
    syncThemeButton();
  };
  systemDark?.addEventListener("change", syncThemeButton);
}
const SAMPLE_COLORS = [
  "#7d415b",
  "#943062",
  "#286662",
  "#1e459e",
  "#4e7331",
  "#4c3599",
  "#2b6d99",
  "#914d6a",
  "#8a3460",
  "#2b6964",
  "#9e4d34",
  "#997d2c",
];
const isSample = () => photos.length > 0 && photos.every((p) => p.sample);
function makeSamplePhoto(hex, index) {
  const picture = document.createElement("canvas");
  picture.width = 480;
  picture.height = 480;
  const pctx = picture.getContext("2d");
  pctx.fillStyle = hex;
  pctx.fillRect(0, 0, 480, 480);
  const thumb = document.createElement("canvas");
  thumb.width = 64;
  thumb.height = 64;
  const tctx = thumb.getContext("2d");
  tctx.fillStyle = hex;
  tctx.fillRect(0, 0, 64, 64);
  return {
    picture,
    thumb,
    url: thumb.toDataURL("image/png"),
    name: "Sample " + (index + 1),
    sample: true,
  };
}
function loadSample() {
  stop();
  photos.length = 0;
  photos.push(...SAMPLE_COLORS.map(makeSamplePhoto));
  t = Math.min(total(), 0.58);
  timeline();
}
async function add(list) {
  if (loading) return;
  stop();
  loading = true;
  update();
  let failed = 0;
  const added = [];
  for (const file of list) {
    message.textContent = "Reading " + file.name;
    try {
      const img = new Image();
      const url = URL.createObjectURL(file);
      try {
        img.src = url;
        await img.decode();
        added.push({ ...fromImage(img), name: file.name });
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      failed++;
    }
  }
  if (added.length) {
    if (isSample()) {
      photos.length = 0;
      t = 0;
    }
    photos.push(...added);
  }
  loading = false;
  message.textContent = failed
    ? failed + " files could not be read. Try JPEG or PNG."
    : "";
  if (photos.length) stage.classList.remove("demo");
  timeline();
}
// Downscale any drawable image (a photo) to a
// working canvas plus a small timeline thumbnail.
function makePhoto(source) {
  const sw = source.naturalWidth || source.width,
    sh = source.naturalHeight || source.height;
  const scale = Math.min(1, 2400 / Math.max(sw, sh));
  const picture = document.createElement("canvas");
  picture.width = Math.max(1, Math.round(sw * scale));
  picture.height = Math.max(1, Math.round(sh * scale));
  picture
    .getContext("2d")
    .drawImage(source, 0, 0, picture.width, picture.height);
  const thumb = document.createElement("canvas");
  thumb.width = 220;
  thumb.height = Math.max(
    1,
    Math.min(440, (220 * picture.height) / picture.width),
  );
  thumb.getContext("2d").drawImage(picture, 0, 0, 220, thumb.height);
  return { picture, thumb, url: thumb.toDataURL("image/jpeg") };
}
function fromImage(img) {
  return makePhoto(img);
}
function move(i, j) {
  stop();
  const [item] = photos.splice(i, 1);
  if (j !== null) photos.splice(j, 0, item);
  t = (j ?? 0) * speed.value;
  timeline();
}
function timeline() {
  const sampleMode = isSample();
  strip.classList.toggle("sample-grid", sampleMode);
  strip.replaceChildren();
  photos.forEach(({ url, name }, i) => {
    const box = document.createElement("div"),
      img = new Image();
    if (sampleMode) box.className = "sample-tile";
    img.src = url;
    img.alt = name;
    img.title = name;
    img.ondragstart = (e) => {
      dragged = i;
      e.dataTransfer.setData("text/plain", String(i));
    };
    img.ondragend = () => (dragged = null);
    box.ondrop = (e) => {
      if (dragged != null) {
        e.preventDefault();
        move(dragged, i);
        dragged = null;
      }
    };
    img.onclick = () => {
      stop();
      t = i * speed.value;
      draw();
    };
    if (sampleMode) {
      const badge = document.createElement("span");
      badge.className = "tile-num";
      badge.textContent = String(i + 1);
      box.append(img, badge);
    } else {
      box.append(img, document.createElement("br"));
      for (const [text, label, j] of [
        ["←", "Move earlier", i - 1],
        ["→", "Move later", i + 1],
        ["×", "Remove", null],
      ]) {
        const btn = document.createElement("button");
        btn.textContent = text;
        btn.ariaLabel = label + " " + name;
        btn.disabled = j < 0 || j >= photos.length;
        btn.onclick = () => move(i, j);
        box.append(btn);
      }
    }
    strip.append(box);
  });
  hint.textContent = sampleMode
    ? "Sample preview — click any color or press Play. Add 10–15 photos to replace it."
    : photos.length
      ? "Drag to reorder or select a photo to preview."
      : "Try 10–15 photos for a short recap.";
  update();
}
function update() {
  const sampleMode = isSample();
  const [x, y] = format.value.split(":").map(Number),
    unit = quality.value / Math.min(x, y);
  w = canvas.width = x * unit;
  h = canvas.height = y * unit;
  ratio.textContent = format.value;
  resolution.textContent = w + " × " + h;
  count.textContent = photos.length;
  const tenths = Math.round(total() * 10);
  duration.textContent =
    stamp(tenths / 10) + (tenths % 10 ? "." + (tenths % 10) : "");
  seconds.value = speed.value;
  interval.value = step.value;
  stepLabel.hidden = effect.selectedIndex !== 0;
  seek.max = total() || 1;
  t = Math.min(t, total());
  play.disabled =
    seek.disabled =
    exportBtn.disabled =
      loading || !photos.length;
  empty.hidden = !!photos.length;
  sampleBadge.hidden = !sampleMode;
  dropBar.hidden = !sampleMode;
  clearPhotos.hidden = !photos.length;
  sampleBtn.hidden = !!photos.length;
  draw();
}
settings.oninput = () => {
  stop();
  update();
};
function layer(i, scale = 1, offset = 0, opacity = 1) {
  const img = photos[i].picture;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(w * (0.5 + offset), h / 2);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.clip();
  function paint(s) {
    let x = img.width * s,
      y = img.height * s;
    ctx.drawImage(img, -x / 2, -y / 2, x, y);
  }
  const cover = Math.max(w / img.width, h / img.height);
  if (fit.selectedIndex) {
    ctx.filter = "blur(25px) brightness(65%)";
    paint(cover * 1.2);
    ctx.filter = "none";
    paint(Math.min(w / img.width, h / img.height));
  } else paint(cover);
  ctx.restore();
}
// Shrink the entire previous composition, including its inset photos.
// Normalized frame centers sampled from the rewind clip. Each beat
// keeps about 80% of the previous width, ending at 17.5%.
const shrinkPaths = [
  [[.50,.53],[.55,.47],[.57,.42],[.63,.38],[.66,.32],[.72,.28],[.75,.22],[.80,.18]],
  [[.48,.50],[.43,.51],[.41,.55],[.39,.58],[.38,.61],[.36,.63],[.34,.66],[.31,.67]],
  [[.51,.50],[.54,.46],[.58,.40],[.62,.36],[.65,.31],[.68,.25],[.70,.20],[.72,.15]],
  [[.50,.53],[.45,.54],[.42,.54],[.38,.52],[.34,.50],[.30,.48],[.26,.46],[.22,.44]],
  [[.48,.50],[.50,.53],[.52,.55],[.54,.60],[.56,.63],[.58,.67],[.60,.70],[.62,.74]],
  [[.52,.49],[.55,.45],[.59,.40],[.61,.35],[.64,.30],[.67,.25],[.69,.20],[.71,.15]],
  [[.48,.51],[.45,.55],[.41,.59],[.38,.63],[.34,.66],[.30,.69],[.26,.72],[.22,.75]],
];
const beats = shrinkPaths[0].length;

function stack(index, beat, depth = 0) {
  layer(index, zoom.checked ? 1 + 0.12 * (1 - beat / beats) : 1);
  if (!index || depth === 3) return;
  const path = shrinkPaths[(index - 1) % shrinkPaths.length];
  const [x, y] = path[beat - 1];
  const size = Math.pow(0.175, beat / beats);
  ctx.save();
  ctx.translate(w * (x - size / 2), h * (y - size / 2));
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  stack(index - 1, beats, depth + 1);
  ctx.restore();
}

function drawStack(i, p) {
  // Reserve a full-size beat before revealing the next background.
  const duration = Number(speed.value);
  const tick = Math.min(Number(step.value), duration / (beats + 1));
  const remaining = (1 - p) * duration;
  const beat = beats + 1 - Math.ceil(remaining / tick - 1e-9);
  if (i === photos.length - 1 || beat < 1) stack(i, beats);
  else stack(i + 1, Math.min(beat, beats));
}
function draw() {
  seek.value = t;
  clock.textContent = stamp(t) + " / " + stamp(total());
  if (!photos.length) {
    captions.forEach((c) => (c.handle.hidden = true));
    stage.classList.add("demo");
    ctx.clearRect(0, 0, w, h);
    canvas.hidden = true;
    return;
  }
  stage.classList.remove("demo");
  canvas.hidden = false;
  const pos = Math.min(photos.length - 0.000001, t / speed.value),
    i = Math.floor(pos),
    p = pos - i;
  renderFrame(i, p);
}

function renderFrame(i, p = 0) {
  const z = zoom.checked ? 1 + p * 0.12 : 1;
  const f = Math.max(
    0,
    1 - ((1 - p) * speed.value) / Math.min(0.55, speed.value * 0.5),
  );
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  if (effect.selectedIndex === 0) drawStack(i, p);
  else if (!f || i === photos.length - 1 || effect.selectedIndex === 4)
    layer(i, z);
  else
    switch (effect.selectedIndex) {
      case 1:
        layer(i, z);
        layer(i + 1, 1, 0, f);
        break;
      case 2:
        layer(i, z, -f);
        layer(i + 1, 1, 1 - f);
        break;
      case 3:
        layer(i, z + f * 0.45);
        layer(i + 1, 1.3 - 0.3 * f, 0, f);
        break;
    }
  paintCaptions();
}

const captions = [a, b].map((input) => {
  const handle = document.createElement("div");
  handle.className = "captionHandle";
  handle.hidden = true;
  stage.append(handle);
  const axes = ["x", "y"].map((axis) =>
    document.getElementById(input.id + axis),
  );
  function readout() {
    for (const control of axes)
      document.getElementById(control.id + "o").value = control.value + "%";
  }
  axes.forEach((control) =>
    control.addEventListener("input", (e) => {
      e.stopPropagation();
      stop();
      readout();
      draw();
    }),
  );
  let drag;
  handle.onpointerdown = (e) => {
    if (e.button !== 0 || recording) return;
    stop();
    handle.setPointerCapture(e.pointerId);
    drag = {
      x: e.clientX,
      y: e.clientY,
      cx: parseFloat(handle.style.left),
      cy: parseFloat(handle.style.top),
    };
  };
  handle.onlostpointercapture = () => (drag = null);
  handle.onpointermove = (e) => {
    if (!drag || !handle.hasPointerCapture(e.pointerId)) return;
    const { width, height, left, top } = videoRect();
    axes[0].value = Math.round(
      (100 * (drag.cx + e.clientX - drag.x - left)) / width,
    );
    axes[1].value = Math.round(
      (100 * (drag.cy + e.clientY - drag.y - top)) / height,
    );
    readout();
    draw();
  };
  return { input, axes, handle, readout };
});
document.getElementById("resetPositions").onclick = () => {
  stop();
  for (const { axes, readout } of captions) {
    axes.forEach((control) => (control.value = control.defaultValue));
    readout();
  }
  draw();
};
function videoRect() {
  const scale = Math.min(canvas.clientWidth / w, canvas.clientHeight / h);
  const width = w * scale,
    height = h * scale;
  return {
    scale,
    width,
    height,
    left: (stage.clientWidth - width) / 2,
    top: (stage.clientHeight - height) / 2,
  };
}
function paintCaptions() {
  ctx.save();
  ctx.font = "600 " + w * 0.037 + "px system-ui";
  ctx.textAlign = "center";
  ctx.fillStyle = "white";
  ctx.shadowColor = "black";
  ctx.shadowBlur = 10;
  const rect = videoRect();
  for (const { input, axes, handle } of captions) {
    const text = input.value.trim();
    handle.hidden = !text;
    if (!text) continue;
    const m = ctx.measureText(text);
    const width = Math.min(m.width, w * 0.43);
    const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const edge = (percent, extent, size) =>
      Math.max(
        size / 2 + 3,
        Math.min(extent - size / 2 - 3, (percent * extent) / 100),
      );
    const x = edge(axes[0].value, w, width),
      y = edge(axes[1].value, h, height);
    ctx.fillText(
      text,
      x,
      y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
      w * 0.43,
    );
    Object.assign(handle.style, {
      left: rect.left + x * rect.scale + "px",
      top: rect.top + y * rect.scale + "px",
      width: width * rect.scale + 14 + "px",
      height: height * rect.scale + 16 + "px",
    });
  }
  ctx.restore();
}
new ResizeObserver(() => {
  if (photos.length && !frame && !recording) draw();
}).observe(stage);
seek.oninput = () => {
  stop();
  t = +seek.value;
  draw();
};
function stop() {
  cancelAnimationFrame(frame);
  frame = null;
  source?.stop();
  source = null;
  play.textContent = "▶";
  play.ariaLabel = "Play preview";
}
track.onchange = async () => {
  const file = track.files[0];
  if (!file) return;
  try {
    context ??= new AudioContext();
    await context.resume();
    buffer = await context.decodeAudioData(await file.arrayBuffer());
    song.textContent = file.name;
    sound.textContent = "♫　Change music";
  } catch {
    song.textContent = "Could not read this audio. Try MP3.";
    buffer = null;
    sound.textContent = "♫　Add music";
  }
};
removeTrack.onclick = () => {
  buffer = null;
  track.value = "";
  song.textContent = "";
  sound.textContent = "♫　Add music";
};
function run(exporting = false) {
  if (t >= total() || exporting) t = 0;
  draw();
  let destination;
  if (buffer) {
    context.resume();
    source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    destination = exporting
      ? context.createMediaStreamDestination()
      : context.destination;
    source.connect(destination);
  }
  if (exporting) {
    const stream = canvas.captureStream(30);
    if (destination) stream.addTrack(destination.stream.getAudioTracks()[0]);
    const mimeType = [
      "video/mp4;codecs=avc1.42E028" + (buffer ? ",mp4a.40.2" : ""),
      "video/mp4",
      "video/webm",
    ].find((type) => MediaRecorder.isTypeSupported(type));
    // Scale the bit rate with the frame area so 720p exports stay small.
    const rec = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: Math.min(9000000, Math.round(w * h * 6.6)),
    });
    const chunks = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    rec.onerror = () => abort("Encoding failed. Try 720p.");
    rec.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (recording !== rec) return;
      recording = null;
      if (!chunks.length)
        return abort("No video recorded. Try another browser.");
      const blob = new Blob(chunks, { type: rec.mimeType });
      const ext = rec.mimeType.includes("mp4") ? "mp4" : "webm";
      download.href = URL.createObjectURL(blob);
      download.download = "my-2026-in-pictures." + ext;
      download.hidden = false;
      state.textContent = "Your video is ready";
      detail.textContent =
        ext.toUpperCase() + " · " + (blob.size / 1e6).toFixed(1) + " MB";
      cancel.textContent = "Close";
    };
    recording = rec;
    rec.start();
  }
  source?.start(0, t % buffer.duration);
  play.textContent = "Ⅱ";
  play.ariaLabel = "Pause preview";
  const start = performance.now() - t * 1000;
  function tick() {
    t = Math.min(total(), (performance.now() - start) / 1000);
    draw();
    if (exporting)
      detail.textContent =
        Math.floor((t / total()) * 100) + "% · Keep this tab visible.";
    if (t < total()) frame = requestAnimationFrame(tick);
    else {
      stop();
      if (exporting) recording.stop();
    }
  }
  tick();
}
function abort(reason) {
  stop();
  const rec = recording;
  recording = null;
  if (rec?.state === "recording") rec.stop();
  state.textContent = "Export stopped";
  detail.textContent = reason;
  cancel.textContent = "Close";
}
play.onclick = () => (frame ? stop() : run());
exportBtn.onclick = () => {
  stop();
  progress.showModal();
  state.textContent = "Creating video";
  cancel.textContent = "Cancel";
  download.hidden = true;
  try {
    run(true);
  } catch {
    abort("Recording unavailable. Try a current Chrome or Safari browser.");
  }
};
cancel.onclick = () => progress.close();
progress.onclose = () => {
  if (recording) abort("Cancelled");
  if (download.href) URL.revokeObjectURL(download.href);
  download.removeAttribute("href");
};
document.onvisibilitychange = () => {
  if (document.hidden) {
    if (recording) abort("Keep this tab visible and try again.");
    else stop();
  }
};
clearPhotos.onclick = () => {
  stop();
  photos.length = 0;
  t = 0;
  timeline();
};
sampleBtn.onclick = () => loadSample();
loadSample();
