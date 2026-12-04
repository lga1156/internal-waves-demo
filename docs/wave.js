import { createPacketModel } from "./packet-model.mjs";

const canvas = document.querySelector("#wave");
const context = canvas.getContext("2d");
const play = document.querySelector("#play");
const playIcon = document.querySelector("#play-icon");
const playLabel = document.querySelector("#play-label");
const slider = document.querySelector("#time");
const clock = document.querySelector("#clock");
const status = document.querySelector("#status");
const reset = document.querySelector("#reset");
const form = document.querySelector("#model-form");
const feedback = document.querySelector("#model-feedback");
const upperDensity = document.querySelector("#upper-density");
const lowerDensity = document.querySelector("#lower-density");
const upperDepth = document.querySelector("#upper-depth");
const lowerDepth = document.querySelector("#lower-depth");

const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const secondsPerRealSecond = 60;
let spectrum;
let model;
let elapsed = 0;
let duration = 0;
let playing = false;
let lastTick = null;
let animationId;

function draw() {
  const { width, height } = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  const pixelWidth = Math.round(width * scale);
  const pixelHeight = Math.round(height * scale);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, width, height);

  const left = width < 460 ? 43 : 65;
  const right = width - 23;
  const top = 36;
  const bottom = height - 52;
  const plotWidth = right - left;
  const plotHeight = bottom - top;
  const y = (meters) => top + (0.6 - meters) / 1.2 * plotHeight;

  const frame = model.sample(elapsed);
  const boundary = new Path2D();
  for (let i = 0; i < frame.length; i++) {
    const x = left + i / (frame.length - 1) * plotWidth;
    const meters = frame[i];
    if (i === 0) boundary.moveTo(x, y(meters));
    else boundary.lineTo(x, y(meters));
  }

  context.save();
  context.beginPath();
  context.rect(left, top, plotWidth, plotHeight);
  context.clip();

  const upper = context.createLinearGradient(0, top, 0, bottom);
  upper.addColorStop(0, "#285965");
  upper.addColorStop(1, "#194754");
  context.fillStyle = upper;
  context.fillRect(left, top, plotWidth, plotHeight);

  const lower = new Path2D(boundary);
  lower.lineTo(right, bottom);
  lower.lineTo(left, bottom);
  lower.closePath();
  const deep = context.createLinearGradient(0, top, 0, bottom);
  deep.addColorStop(0, "#23495f");
  deep.addColorStop(1, "#142e48");
  context.fillStyle = deep;
  context.fill(lower);

  const xTicks = width < 460 ? 4 : 8;
  context.beginPath();
  for (let tick = 0; tick <= xTicks; tick++) {
    const x = left + tick * plotWidth / xTicks;
    context.moveTo(x, top);
    context.lineTo(x, bottom);
  }
  for (const meters of [-0.6, -0.3, 0.3, 0.6]) {
    context.moveTo(left, y(meters));
    context.lineTo(right, y(meters));
  }
  context.strokeStyle = "#ccdfe73b";
  context.lineWidth = 1;
  context.stroke();

  context.beginPath();
  context.moveTo(left, y(0));
  context.lineTo(right, y(0));
  context.setLineDash([5, 5]);
  context.strokeStyle = "#b9d1da";
  context.stroke();
  context.setLineDash([]);
  context.lineWidth = 2;
  context.lineJoin = "round";
  context.strokeStyle = "#7cf2db";
  context.stroke(boundary);
  context.restore();

  context.font = "11px system-ui";
  context.fillStyle = "#d6e6eb";
  context.textAlign = "left";
  context.fillText("Смещение, м", left, 22);
  context.textAlign = "right";
  for (const meters of [-0.6, -0.3, 0, 0.3, 0.6]) {
    context.fillText(number.format(meters), left - 8, y(meters) + 4);
  }
  context.textAlign = "center";
  for (let tick = 0; tick <= xTicks; tick++) {
    const fraction = tick / xTicks;
    const meters = spectrum.distanceMinM + fraction * (spectrum.distanceMaxM - spectrum.distanceMinM);
    context.fillText(number.format(meters / 1000), left + fraction * plotWidth, bottom + 19);
  }
  context.fillText("Горизонтальная координата, км", left + plotWidth / 2, bottom + 39);
}

function formatTime(seconds) {
  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const remainder = String(seconds % 60).padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function render() {
  const seconds = Math.floor(elapsed);
  slider.value = seconds;
  slider.setAttribute("aria-valuetext", `${Math.floor(seconds / 60)} мин ${seconds % 60} с`);
  clock.firstChild.textContent = `${formatTime(seconds)} `;
  draw();
}

function updateButton() {
  playIcon.textContent = playing ? "Ⅱ" : "▶";
  playLabel.textContent = playing ? "Пауза" : elapsed === duration ? "Повторить" : "Запустить";
}

function pause() {
  playing = false;
  cancelAnimationFrame(animationId);
  lastTick = null;
  updateButton();
}

function tick(now) {
  if (lastTick !== null) {
    elapsed = Math.min(duration, elapsed + (now - lastTick) * secondsPerRealSecond / 1000);
  }
  lastTick = now;
  render();
  if (elapsed >= duration) pause();
  else animationId = requestAnimationFrame(tick);
}

play.addEventListener("click", () => {
  if (playing) {
    pause();
    return;
  }
  if (elapsed >= duration) elapsed = 0;
  playing = true;
  updateButton();
  animationId = requestAnimationFrame(tick);
});

slider.addEventListener("input", () => {
  elapsed = Number(slider.value);
  pause();
  render();
});

form.addEventListener("input", () => {
  lowerDensity.setCustomValidity("");
  feedback.textContent = "";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const upper = { densityKgM3: upperDensity.valueAsNumber, depthM: upperDepth.valueAsNumber };
  const lower = { densityKgM3: lowerDensity.valueAsNumber, depthM: lowerDepth.valueAsNumber };
  if (lower.densityKgM3 <= upper.densityKgM3) {
    lowerDensity.setCustomValidity("Плотность нижнего слоя должна быть выше плотности верхнего.");
    lowerDensity.reportValidity();
    return;
  }
  pause();
  model.setLayers(upper, lower);
  render();
  feedback.textContent = "Параметры применены.";
});

reset.addEventListener("click", () => {
  form.reset();
  lowerDensity.setCustomValidity("");
  model.setLayers(spectrum.upperLayer, spectrum.lowerLayer);
  elapsed = 0;
  pause();
  render();
  feedback.textContent = "Исходные параметры восстановлены.";
});

async function loadPacket() {
  try {
    if (!context) throw new Error("Canvas 2D is unavailable");
    const response = await fetch("./data/spectrum.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    spectrum = await response.json();
    model = createPacketModel(spectrum);
    duration = spectrum.durationS;
    slider.max = duration;
    clock.querySelector(".muted").textContent = `/ ${formatTime(duration)}`;
    upperDensity.defaultValue = spectrum.upperLayer.densityKgM3;
    lowerDensity.defaultValue = spectrum.lowerLayer.densityKgM3;
    upperDepth.defaultValue = spectrum.upperLayer.depthM;
    lowerDepth.defaultValue = spectrum.lowerLayer.depthM;
    form.reset();
    render();
    new ResizeObserver(draw).observe(canvas);
    play.disabled = false;
    slider.disabled = false;
    reset.disabled = false;
    for (const fieldset of form.querySelectorAll("fieldset")) fieldset.disabled = false;
    document.querySelector("#apply").disabled = false;
    status.hidden = true;
  } catch (error) {
    console.error(error);
    status.textContent = "Не удалось открыть визуализацию. Обновите страницу, чтобы повторить попытку.";
  }
}

loadPacket();
