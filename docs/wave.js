const canvas = document.querySelector("#wave");
const context = canvas.getContext("2d");
const play = document.querySelector("#play");
const playIcon = document.querySelector("#play-icon");
const playLabel = document.querySelector("#play-label");
const slider = document.querySelector("#time");
const timeMarks = document.querySelectorAll(".time-marks button");
const compare = document.querySelector("#compare");
const referenceKey = document.querySelector("#reference-key");
const clock = document.querySelector("#clock");
const status = document.querySelector("#status");
const reset = document.querySelector("#reset");
const form = document.querySelector("#model-form");
const apply = document.querySelector("#apply");
const feedback = document.querySelector("#model-feedback");
const upperDensity = document.querySelector("#upper-density");
const lowerDensity = document.querySelector("#lower-density");
const upperDepth = document.querySelector("#upper-depth");
const lowerDepth = document.querySelector("#lower-depth");

const number = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const secondsPerRealSecond = 60;
let defaultPacket;
let packet;
let worker;
let elapsed = 0;
let duration = 0;
let playing = false;
let lastTick = null;
let animationId;

function boundaryPath(data, left, width, y) {
  const framePosition = elapsed / data.timeStepS;
  const frame = data.frames[Math.floor(framePosition)];
  const nextFrame = data.frames[Math.ceil(framePosition)];
  const blend = framePosition % 1;
  const boundary = new Path2D();
  for (let i = 0; i < frame.length; i++) {
    const x = left + i / (frame.length - 1) * width;
    const meters = frame[i] + (nextFrame[i] - frame[i]) * blend;
    if (i === 0) boundary.moveTo(x, y(meters));
    else boundary.lineTo(x, y(meters));
  }
  return boundary;
}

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

  const boundary = boundaryPath(packet, left, plotWidth, y);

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
  if (compare.checked) {
    context.setLineDash([6, 4]);
    context.strokeStyle = "#ffd798";
    context.stroke(packet === defaultPacket ? boundary : boundaryPath(defaultPacket, left, plotWidth, y));
  }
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
    const meters = packet.distanceMinM + fraction * (packet.distanceMaxM - packet.distanceMinM);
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

function seek(seconds) {
  elapsed = seconds;
  pause();
  render();
}

slider.addEventListener("input", () => seek(Number(slider.value)));

for (const mark of timeMarks) {
  mark.addEventListener("click", () => seek(Number(mark.dataset.seconds)));
}

function updateComparison() {
  referenceKey.hidden = !compare.checked;
  draw();
}

compare.addEventListener("change", updateComparison);

form.addEventListener("input", () => {
  lowerDensity.setCustomValidity("");
  feedback.textContent = "";
});

function setCalculating(calculating) {
  for (const fieldset of form.querySelectorAll("fieldset")) fieldset.disabled = calculating;
  apply.disabled = calculating;
  play.disabled = calculating;
}

function calculationFailed(error) {
  console.error(error);
  worker?.terminate();
  worker = null;
  setCalculating(false);
  feedback.textContent = "Не удалось выполнить расчёт. Проверьте подключение и попробуйте ещё раз.";
}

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
  setCalculating(true);
  feedback.textContent = "Выполняется расчёт на Python…";
  try {
    if (!worker) {
      worker = new Worker(new URL("./python-worker.js", import.meta.url));
      worker.onmessage = ({ data }) => {
        if (data.error) {
          calculationFailed(data.error);
          return;
        }
        packet = data.packet;
        render();
        setCalculating(false);
        feedback.textContent = "Параметры применены.";
      };
      worker.onerror = (error) => calculationFailed(error.message);
    }
    worker.postMessage({ upper, lower });
  } catch (error) {
    calculationFailed(error);
  }
});

reset.addEventListener("click", () => {
  if (apply.disabled) {
    worker?.terminate();
    worker = null;
    setCalculating(false);
  }
  form.reset();
  lowerDensity.setCustomValidity("");
  packet = defaultPacket;
  elapsed = 0;
  pause();
  render();
  feedback.textContent = "Исходные параметры восстановлены.";
});

async function loadPacket() {
  try {
    if (!context) throw new Error("Canvas 2D is unavailable");
    const response = await fetch("./data/packet.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    defaultPacket = await response.json();
    packet = defaultPacket;
    duration = packet.durationS;
    slider.max = duration;
    clock.querySelector(".muted").textContent = `/ ${formatTime(duration)}`;
    upperDensity.defaultValue = packet.upperLayer.densityKgM3;
    lowerDensity.defaultValue = packet.lowerLayer.densityKgM3;
    upperDepth.defaultValue = packet.upperLayer.depthM;
    lowerDepth.defaultValue = packet.lowerLayer.depthM;
    form.reset();
    render();
    referenceKey.hidden = !compare.checked;
    new ResizeObserver(draw).observe(canvas);
    setCalculating(false);
    slider.disabled = false;
    compare.disabled = false;
    for (const mark of timeMarks) mark.disabled = false;
    reset.disabled = false;
    status.hidden = true;
  } catch (error) {
    console.error(error);
    status.textContent = "Не удалось открыть визуализацию. Обновите страницу, чтобы повторить попытку.";
  }
}

loadPacket();
