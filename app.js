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
  sizeOutput,
  speed,
  endSize,
  sizeLabel,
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
  resolution,
  ratio,
  message,
  exportBtn,
  choosePhotos,
  settings,
  sampleBadge,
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
const fps = 24;
function total() {
  if (effect.selectedIndex !== 0 || photos.length < 2) return photos.length * speed.value;
  // The final photo is revealed under the preceding one, then held briefly.
  return Math.round((photos.length - 1) * speed.value * fps + 4) / fps;
}
const stamp = (s) =>
  [Math.floor(s / 60), Math.floor(s % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
// Give quick taps and keyboard activation the same feedback without
// delaying the action or changing the layout.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
document.addEventListener("click", (event) => {
  const button = event.target.closest("button, #download, #strip img");
  if (!button?.animate || reducedMotion.matches) return;
  button.animate(
    [{ scale: "1" }, { scale: "0.965", offset: 0.32 }, { scale: "1" }],
    { duration: 210, easing: "ease-out" },
  );
}, true);

document.querySelectorAll("[data-panel]").forEach((button) => {
  button.onclick = () => {
    stop();
    document.getElementById(button.dataset.panel).showModal();
  };
});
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
  "#5269c9",
  "#d47860",
  "#349e9b",
  "#9265bc",
  "#d49b42",
  "#4387b9",
  "#c35680",
  "#5e986f",
  "#ce6749",
  "#6960b1",
  "#3393a9",
  "#b86b9d",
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
  releasePhotos();
  photos.push(...SAMPLE_COLORS.map(makeSamplePhoto));
  t = Math.min(total(), 0.58);
  timeline();
}
async function add(list) {
  if (loading || recording || progress.open || !list.length) return;
  stop();
  loading = true;
  update();
  let failed = 0;
  const added = [];
  for (const file of list) {
    message.textContent = "Reading " + file.name;
    const src = URL.createObjectURL(file);
    try {
      const picture = new Image();
      picture.src = src;
      await picture.decode();
      added.push({ picture, src, name: file.name, url: thumbnail(picture) });
    } catch {
      URL.revokeObjectURL(src);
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
// Retain the file URL for the lifetime of the photo. Browsers can
// reclaim decoded pixels in a background tab and decode them again.
function thumbnail(picture) {
  const thumb = document.createElement("canvas");
  thumb.width = 220;
  thumb.height = Math.max(1, Math.min(440, Math.round(220 * picture.height / picture.width)));
  const context = thumb.getContext("2d");
  context.drawImage(picture, 0, 0, thumb.width, thumb.height);
  const url = thumb.toDataURL("image/jpeg");
  thumb.width = thumb.height = 0;
  return url;
}
function releasePhotos() {
  for (const photo of photos) if (photo.src) URL.revokeObjectURL(photo.src);
  photos.length = 0;
}
function move(i, j) {
  stop();
  const [item] = photos.splice(i, 1);
  if (j !== null) photos.splice(j, 0, item);
  else if (item.src) URL.revokeObjectURL(item.src);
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
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", "Preview " + name);
    img.onkeydown = (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        img.click();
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
    ? "Select a tile to preview it."
    : photos.length
      ? "Drag to reorder or select a photo to preview."
      : "Try 10–15 photos for a short recap.";
  update();
}
function update() {
  const sampleMode = isSample();
  const [x, y] = format.value.split(":").map(Number),
    unit = quality.value / Math.min(x, y);
  w = x * unit;
  h = y * unit;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  ratio.textContent = format.value;
  resolution.textContent = w + " × " + h;
  count.textContent = photos.length;
  stage.style.aspectRatio = x + " / " + y;
  seconds.value = speed.value;
  sizeOutput.value = endSize.value + "%";
  zoom.parentElement.hidden = effect.selectedIndex === 0;
  sizeLabel.hidden = effect.selectedIndex !== 0;
  seek.max = total() || 1;
  t = Math.min(t, total());
  play.disabled =
    seek.disabled =
    exportBtn.disabled =
      loading || !photos.length;
  empty.hidden = !!photos.length;
  choosePhotos.disabled = loading;
  sampleBadge.hidden = !sampleMode;
  clearPhotos.hidden = !photos.length;
  sampleBtn.hidden = !!photos.length;
  draw();
}
settings.oninput = () => {
  stop();
  update();
};
function layer(i, scale = 1, offset = 0, opacity = 1, vertical = 0) {
  const img = photos[i].picture;
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.translate(w * (0.5 + offset), h * (0.5 + vertical));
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
// Outgoing top-left positions measured in the 960 × 720 reference.
// Each row describes one transition, with a new pose every four frames.
const shrinkPaths = [
  [[94, 92], [217, 107], [291, 114], [399, 126], [471, 111], [558, 108], [616, 82], [684, 67]],
  [[75, 71], [125, 143], [157, 181], [193, 247], [199, 277], [218, 327], [213, 350], [219, 386]],
  [[113, 78], [185, 98], [284, 112], [373, 137], [418, 123], [489, 122], [515, 104], [573, 90]],
  [[94, 92], [122, 140], [154, 198], [170, 210], [165, 242], [162, 245], [143, 267], [129, 268]],
  [[75, 71], [170, 152], [219, 219], [306, 272], [343, 329], [410, 368], [438, 414], [485, 445]],
  [[113, 78], [153, 126], [205, 139], [270, 154], [270, 164], [301, 158], [291, 165], [307, 149]],
  [[94, 92], [218, 150], [302, 179], [388, 234], [470, 255], [539, 293], [606, 303], [663, 327]],
  [[75, 71], [106, 161], [117, 216], [136, 298], [121, 345], [123, 412], [98, 452], [85, 504]],
  [[113, 78], [165, 102], [243, 105], [322, 118], [343, 104], [395, 91], [401, 75], [441, 51]],
  [[94, 92], [210, 165], [300, 201], [370, 267], [450, 300], [505, 349], [572, 373], [618, 406]],
  [[75, 71], [117, 98], [175, 112], [174, 130], [200, 124], [185, 129], [193, 115], [174, 110]],
  [[113, 78], [207, 159], [244, 231], [261, 274], [312, 337], [317, 381], [356, 426], [351, 465]],
  [[94, 92], [223, 124], [302, 139], [408, 169], [487, 167], [573, 181], [638, 168], [707, 169]],
  [[75, 71], [101, 136], [123, 169], [127, 231], [118, 253], [106, 300], [85, 315], [63, 346]],
];
// The incoming crop alternates direction. Distances are measured from
// the near edge, before mirroring, in the same reference coordinates.
const cropX = [
  [135, 139, 86, 101, 68, 62, 16, 0],
  [85, 89, 101, 75, 78, 35, 29, 0],
  [235, 166, 175, 131, 120, 76, 54, 0],
];
const cropY = [
  [326, 293, 259, 182, 156, 88, 25, 0],
  [307, 291, 211, 198, 130, 110, 50, 0],
  [401, 360, 301, 194, 145, 119, 57, 0],
];

function stack(index, pose, end, depth = 0) {
  const [x, y] = shrinkPaths[index % shrinkPaths.length][pose - 1];
  const size = Math.pow(end, pose / 8);
  const distance = (1 - size) / (1 - Math.pow(0.175, pose / 8));
  ctx.save();
  ctx.translate(w * x / 960 * distance, h * y / 720 * distance);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  layer(index);
  if (index && depth < 5) stack(index - 1, 8, end, depth + 1);
  ctx.restore();
}

function drawStack(i, p) {
  const end = Number(endSize.value) / 100;
  const pose = Math.min(8, Math.floor(p * 1.4 * fps / 4 + 1e-8));
  if (!pose || i === photos.length - 1) {
    layer(i);
    if (i) stack(i - 1, 8, end);
    return;
  }
  const scale = Math.pow(1.1278, 8 - pose);
  const pad = (scale - 1) / 2;
  const x = (pad - cropX[i % 3][pose - 1] / 960) * (i % 2 ? 1 : -1);
  const y = (pad - cropY[i % 3][pose - 1] / 720) * (i % 4 === 0 || i % 4 === 3 ? 1 : -1);
  layer(i + 1, scale, x, 1, y);
  stack(i, pose, end);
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
  const time = effect.selectedIndex === 0 ? Math.floor(t * fps + 1e-8) / fps : t;
  const pos = Math.min(photos.length - 0.000001, time / speed.value),
    i = Math.floor(pos),
    p = pos - i;
  const current = strip.children[Math.min(photos.length - 1, Math.floor(t / speed.value + 1e-8))]?.firstElementChild;
  if (current && !current.hasAttribute("aria-current")) {
    strip.querySelector("[aria-current]")?.removeAttribute("aria-current");
    current.setAttribute("aria-current", "true");
    if (!recording && !strip.classList.contains("sample-grid")) {
      const left = current.parentElement.offsetLeft;
      if (left < strip.scrollLeft || left + current.width > strip.scrollLeft + strip.clientWidth)
        strip.scrollLeft = left - (strip.clientWidth - current.width) / 2;
    }
  }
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
  ctx.font = effect.selectedIndex === 0 ? "300 " + w * 0.04 + "px system-ui" : "600 " + w * 0.037 + "px system-ui";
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
    sound.textContent = "Edit music";
  } catch {
    song.textContent = "Could not read this audio. Try MP3.";
    buffer = null;
    sound.textContent = "Music";
  }
};
removeTrack.onclick = () => {
  buffer = null;
  track.value = "";
  song.textContent = "";
  sound.textContent = "Music";
};
function showDownload(blob) {
  const ext = blob.type.includes("mp4") ? "mp4" : "webm";
  download.href = URL.createObjectURL(blob);
  download.download = "my-2026-in-pictures." + ext;
  download.hidden = false;
  state.textContent = "Your video is ready";
  detail.textContent =
    ext.toUpperCase() + " · " + (blob.size / 1e6).toFixed(1) + " MB";
  cancel.textContent = "Back to editor";
  download.focus();
}
// Encode the silent rewind on a fixed clock. MediaRecorder remains the
// fallback for music, unsupported encoders and other transitions.
async function exportRewind() {
  const job = {};
  recording = job;
  let encoder;
  try {
    if (!window.Mp4Muxer) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.onload = resolve;
        script.onerror = reject;
        script.src = "mp4-muxer.js";
        document.head.append(script);
      });
      if (recording !== job) return;
    }
    const config = {
      codec: w * h > 2097152 ? "avc1.420033" : "avc1.42002a",
      width: w, height: h, framerate: fps,
      bitrate: Math.min(9000000, Math.round(w * h * 6.6)),
    };
    const { supported } = await VideoEncoder.isConfigSupported(config);
    if (recording !== job) return;
    if (!supported) throw new Error("Encoder unavailable");
    const target = new Mp4Muxer.ArrayBufferTarget();
    const mux = new Mp4Muxer.Muxer({
      target, fastStart: "in-memory",
      video: { codec: "avc", width: w, height: h, frameRate: fps },
    });
    let failure;
    encoder = new VideoEncoder({
      output(chunk, metadata) { mux.addVideoChunk(chunk, metadata); },
      error(error) { failure = error; },
    });
    encoder.configure(config);
    const count = Math.round(total() * fps);
    const stampUs = (n) => Math.round(n * 1e6 / fps);
    for (let n = 0; n < count; n++) {
      if (document.hidden) await new Promise((resolve) =>
        document.addEventListener("visibilitychange", resolve, { once: true }));
      if (recording !== job) return;
      if (failure) throw failure;
      t = n / fps;
      draw();
      const image = new VideoFrame(canvas, {
        timestamp: stampUs(n), duration: stampUs(n + 1) - stampUs(n),
      });
      try {
        encoder.encode(image, { keyFrame: n % (fps * 2) === 0 });
      } finally {
        image.close();
      }
      if (n % 8 === 0 || encoder.encodeQueueSize > 12) {
        detail.textContent = Math.floor(n * 100 / count) + "% complete";
        do {
          await new Promise((resolve) => setTimeout(resolve, 5));
        } while (recording === job && encoder.encodeQueueSize > 12);
      }
    }
    await encoder.flush();
    if (recording !== job) return;
    mux.finalize();
    t = total();
    draw();
    showDownload(new Blob([target.buffer], { type: "video/mp4" }));
    recording = null;
  } catch {
    if (recording !== job) return;
    recording = null;
    try { run(true); } catch { abort("Recording unavailable. Try a current Chrome or Safari browser."); }
  } finally {
    if (encoder && encoder.state !== "closed") encoder.close();
  }
}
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
    const stream = canvas.captureStream(effect.selectedIndex === 0 ? fps : 30);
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
      showDownload(blob);
    };
    recording = rec;
    rec.start();
  }
  source?.start(0, t % buffer.duration);
  play.textContent = "Ⅱ";
  play.ariaLabel = "Pause preview";
  let start = performance.now() - t * 1000;
  if (exporting) {
    const recorder = recording;
    let pausedAt;
    recorder.onVisibility = () => {
      if (document.hidden && recorder.state === "recording") {
        pausedAt = performance.now();
        cancelAnimationFrame(frame);
        recorder.pause();
        if (source) context.suspend();
        detail.textContent = "Export paused";
      } else if (!document.hidden && recorder.state === "paused") {
        start += performance.now() - pausedAt;
        if (source) context.resume();
        recorder.resume();
        frame = requestAnimationFrame(tick);
      }
    };
  }
  function tick() {
    t = Math.min(total(), (performance.now() - start) / 1000);
    draw();
    if (exporting)
      detail.textContent =
        Math.floor((t / total()) * 100) + "% complete";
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
  if (rec?.state === "recording" || rec?.state === "paused") rec.stop();
  state.textContent = "Export stopped";
  detail.textContent = reason;
  cancel.textContent = "Close";
}
play.onclick = () => (frame ? stop() : run());
let editTime = 0;
exportBtn.onclick = () => {
  stop();
  editTime = t;
  detail.textContent = "Preparing your video…";
  progress.showModal();
  state.textContent = "Creating video";
  cancel.textContent = "Cancel";
  download.hidden = true;
  try {
    if (!buffer && effect.selectedIndex === 0 && window.VideoEncoder) {
      exportRewind();
    } else run(true);
  } catch {
    abort("Recording unavailable. Try a current Chrome or Safari browser.");
  }
};
cancel.onclick = () => progress.close();
progress.onclose = () => {
  if (recording) abort("Cancelled");
  if (download.href) URL.revokeObjectURL(download.href);
  download.removeAttribute("href");
  t = Math.min(editTime, total());
  draw();
};
function refreshPreview() {
  if (!document.hidden && !recording && !frame) draw();
}
canvas.addEventListener("contextrestored", refreshPreview);
window.addEventListener("pageshow", refreshPreview);
document.addEventListener("visibilitychange", () => {
  if (recording) {
    recording.onVisibility?.();
  } else if (document.hidden) {
    stop();
  } else {
    refreshPreview();
    requestAnimationFrame(refreshPreview);
  }
});
clearPhotos.onclick = () => {
  stop();
  releasePhotos();
  files.value = "";
  t = 0;
  timeline();
};
sampleBtn.onclick = () => loadSample();
loadSample();
