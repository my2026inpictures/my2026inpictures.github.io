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
async function add(list) {
  if (loading) return;
  stop();
  loading = true;
  update();
  let failed = 0;
  for (const file of list) {
    message.textContent = "Reading " + file.name;
    try {
      const img = new Image();
      const url = URL.createObjectURL(file);
      try {
        img.src = url;
        await img.decode();
      } finally {
        URL.revokeObjectURL(url);
      }
      photos.push({ ...fromImage(img), name: file.name });
    } catch {
      failed++;
    }
  }
  loading = false;
  message.textContent = failed
    ? failed + " files could not be read. Try JPEG or PNG."
    : "";
  if (photos.length) {
    forgetPoster();
    posterShown = false;
    stage.classList.remove("demo");
  }
  timeline();
}
// Downscale any drawable image (a photo, or a generated demo frame) to a
// working canvas plus a small timeline thumbnail.
function makePhoto(source) {
  const scale = Math.min(1, 2400 / Math.max(source.width, source.height));
  const picture = document.createElement("canvas");
  picture.width = Math.max(1, Math.round(source.width * scale));
  picture.height = Math.max(1, Math.round(source.height * scale));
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
  strip.replaceChildren();
  photos.forEach(({ url, name }, i) => {
    const box = document.createElement("div"),
      img = new Image();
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
    strip.append(box);
  });
  hint.textContent = photos.length
    ? "Drag to reorder or select a photo to preview."
    : "Try 10–15 photos for a short recap.";
  update();
}
function update() {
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
  empty.hidden = !!(photos.length || showPoster());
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
function stack(index, progress, depth = 0) {
  layer(index, zoom.checked ? 1 + 0.12 * (1 - progress) : 1);
  if (!index || depth === 3) return;
  const direction = index % 2 ? -1 : 1;
  const size = Math.pow(0.175, progress);
  const travel = Math.min(0.32 * progress, (1 - size) / 2 - 0.025);
  const rise = 0.25 * progress + 0.015 * Math.sin(progress * Math.PI * 4);
  ctx.save();
  ctx.translate(
    w * (0.5 + direction * travel - size / 2),
    h * (0.5 - rise - size / 2),
  );
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  stack(index - 1, 1, depth + 1);
  ctx.restore();
}

function drawStack(i, p) {
  const tick = Math.min(Number(step.value), Number(speed.value) / 8);
  const remaining = (1 - p) * Number(speed.value);
  if (i === photos.length - 1 || remaining > 8 * tick) {
    stack(i, 1);
    return;
  }
  const phase = Math.min(8, Math.max(1, 9 - Math.ceil(remaining / tick)));
  stack(i + 1, phase / 8);
}
function draw() {
  seek.value = t;
  clock.textContent = stamp(t) + " / " + stamp(total());
  if (!photos.length) {
    captions.forEach((c) => (c.handle.hidden = true));
    showPoster();
    demoDraw(ctx);
    return;
  }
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
// Demo poster: until real photos are added, the preview shows one generated
// sample frame ("a 2026 memory") so first-time visitors see the editor at work.
// Optional preview only: if this block is missing, the empty state still works.
// ?poster=0… picks a frame; adding photos turns the poster off for this visit.
var posterData = {
  "photos": [
    {"cap": "March", "sky": ["#f3b3a0", "#8f4b7a"], "ground": "#1d2b4a", "accent": "#ffd9a0"},
    {"cap": "April", "sky": ["#fbd3e0", "#c76d99"], "ground": "#2a2235", "accent": "#ffffff"},
    {"cap": "June", "sky": ["#ffe29a", "#f59e5b"], "ground": "#4a2c18", "accent": "#ffffff"},
    {"cap": "August", "sky": ["#5fd1d6", "#1f7a8c"], "ground": "#e9cf9a", "accent": "#ffd166"},
    {"cap": "October", "sky": ["#ffb26b", "#b5521f"], "ground": "#3a2114", "accent": "#fff3c4"},
    {"cap": "December", "sky": ["#0b1026", "#3b1d5c"], "ground": "#05060d", "accent": "#ffd60a"}
  ]
};
const posterKey = "my2026inpictures:poster:v1";
const memory = posterData ? posterData.photos[0] : null;
function forgetPoster() {
  try {
    sessionStorage.setItem(posterKey, "off");
  } catch {}
}
function paintMemory(c, frameW, frameH, { cap, sky, ground, accent }) {
  const W = Math.round(frameW * 0.46),
    H = Math.round(frameH * 0.5),
    x0 = (frameW - W) / 2,
    y0 = (frameH - H) / 2;
  c.save();
  c.translate(x0, y0);
  c.beginPath();
  c.roundRect(0, 0, W, H, Math.min(W, H) * 0.06);
  c.clip();
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, sky[0]);
  g.addColorStop(1, sky[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  if (ground) {
    c.fillStyle = ground;
    c.beginPath();
    c.moveTo(0, H);
    c.lineTo(0, H * 0.72);
    c.lineTo(W * 0.3, H * 0.58);
    c.lineTo(W * 0.58, H * 0.74);
    c.lineTo(W, H * 0.6);
    c.lineTo(W, H);
    c.fill();
  }
  c.fillStyle = accent;
  c.beginPath();
  c.arc(W * 0.74, H * 0.26, H * 0.09, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#000a";
  c.beginPath();
  c.roundRect(W * 0.07, H * 0.8, W * 0.3, H * 0.1, H * 0.05);
  c.fill();
  c.fillStyle = "#fff";
  c.font = `600 ${Math.round(H * 0.06)}px system-ui, sans-serif`;
  c.textAlign = "left";
  c.fillText("2026", W * 0.1, H * 0.87);
  c.textAlign = "right";
  c.fillText(cap, W * 0.93, H * 0.87);
  c.restore();
}
function demoPhoto() {
  const frame = document.createElement("canvas");
  frame.width = 1600;
  frame.height = 1200;
  paintMemory(frame.getContext("2d"), frame.width, frame.height, memory);
  return makePhoto(frame);
}
const posterPhoto = memory ? demoPhoto() : null;
stage.addEventListener("click", (e) => {
  if (stage.classList.contains("demo") && !e.target.closest("button"))
    files.click();
});
const demoSlots = memory ? Array.from({ length: 4 }, () => posterPhoto) : [];
var posterShown = false;
// `live` is the intent (paint on the demo stack); "off" only suppresses the
// paint, so the flag never desyncs from what is on screen.
function showPoster() {
  const list = posterData.photos;
  if (posterShown) return true;
  if (!posterPhoto) return false;
  const q = new URLSearchParams(location.search).get("poster");
  const index = q === null ? 0 : (Math.abs(parseInt(q, 10)) || 0) % list.length;
  demoSlots[0] = index
    ? (() => {
        const c = document.createElement("canvas");
        c.width = 1600;
        c.height = 1200;
        paintMemory(c.getContext("2d"), c.width, c.height, list[index]);
        return makePhoto(c);
      })()
    : posterPhoto;
  let off = false;
  try {
    off = sessionStorage.getItem(posterKey) === "off";
  } catch {}
  posterShown = true;
  stage.classList.toggle("demo", !off);
  for (const c of captions) c.handle.hidden = off;
  return !off;
}

// The sample frame the preview shows before any photo is added: the real
// frame is drawn if the layout is on screen, otherwise a thumbnail is used.
function demoDraw(target) {
  const frame = demoSlots[0] || posterPhoto;
  if (!frame) return false;
  if (!demoSlots.drawn) {
    target.fillStyle = "#111114";
    target.fillRect(0, 0, w, h);
    const scale = Math.max(w / frame.thumb.width, h / frame.thumb.height);
    const dw = frame.thumb.width * scale,
      dh = frame.thumb.height * scale;
    target.drawImage(frame.thumb, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }
  demoSlots.drawn = true;
  if (target === ctx) target.canvas.removeAttribute("hidden");
  return true;
}
function tiled(target, image) {
  const box = target.canvas.getBoundingClientRect(),
    rect = canvas.getBoundingClientRect();
  if (!box.width || !box.height || !rect.width || !rect.height) return false;
  const scale = Math.min(rect.width / w, rect.height / h);
  const dw = w * scale,
    dh = h * scale;
  const left = rect.left - box.left + (rect.width - dw) / 2;
  const top = rect.top - box.top + (rect.height - dh) / 2;
  target.fillStyle = "#000";
  target.fillRect(0, 0, box.width, box.height);
  target.drawImage(image, left, top, dw, dh);
  return true;
}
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
// Always try to paint: the first render runs before the poster API exists.
try {
  update();
} catch (error) {
  console.error(error);
}
