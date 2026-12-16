import {
  buildFlowGrid,
  createNoise,
  createVortices,
  fractalNoise,
  randomFrom,
  sampleFlowGrid
} from "./src/generator.js";

(() => {
  "use strict";

  const canvas = document.querySelector("#art-canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const stage = document.querySelector("#canvas-stage");
  const densityInput = document.querySelector("#density");
  const speedInput = document.querySelector("#speed");
  const scaleInput = document.querySelector("#scale");
  const trailInput = document.querySelector("#trail");
  const modeSelect = document.querySelector("#mode-select");
  const pointerToggle = document.querySelector("#pointer-toggle");
  const pauseButton = document.querySelector("#pause-button");
  const pauseState = document.querySelector("#canvas-state");
  const pauseLabel = document.querySelector("#state-label");
  const pauseIcon = document.querySelector("#state-icon");
  const simTimeDisplay = document.querySelector("#sim-time");
  const fieldLabelDisplay = document.querySelector("#field-label");
  const fieldResolutionDisplay = document.querySelector("#field-resolution");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const palettes = {
    moss: { name: "Nebula", colors: ["#a6ebee", "#70b8ff", "#aa9bff", "#f49acb"], accent: "#83e7e5", rgb: "131, 231, 229" },
    dusk: { name: "Pulsar", colors: ["#fff0ad", "#ffbd7d", "#ff8ba6", "#bb9cff"], accent: "#ffc985", rgb: "255, 201, 133" },
    tide: { name: "Aurora", colors: ["#c2f2c6", "#6fe0cc", "#70c5ff", "#b8a6ff"], accent: "#9cebc2", rgb: "156, 235, 194" },
    ember: { name: "Quasar", colors: ["#f5efb0", "#ffd080", "#ff8c71", "#f078a8"], accent: "#ffd080", rgb: "255, 208, 128" }
  };

  const presets = {
    meadow: { name: "Emission nebula / 01", mode: "flow", palette: "moss", density: 1000, speed: 7, scale: 10, trail: 12, pointer: true },
    afterglow: { name: "Binary system / 02", mode: "orbit", palette: "dusk", density: 1100, speed: 6, scale: 12, trail: 15, pointer: true },
    deepwater: { name: "Event horizon / 03", mode: "contour", palette: "tide", density: 1300, speed: 5, scale: 8, trail: 10, pointer: false }
  };
  const storageKey = "soft-signals-settings-v1";
  const defaults = { ...presets.meadow, seed: randomSeed() };
  const pointer = { x: -1000, y: -1000, active: false, down: false };
  const flowSampleA = new Float32Array(3);
  const flowSampleB = new Float32Array(3);
  const flowSampleC = new Float32Array(3);
  const flowSampleD = new Float32Array(3);
  let state = loadInitialState();
  let particles = [];
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let noise = createNoise(state.seed);
  let vortices = [];
  let stars = [];
  let animationId = 0;
  let lastFrame = 0;
  let lastTelemetryUpdate = 0;
  let elapsed = 0;
  let playing = !reduceMotion.matches;
  let resizeObserver;
  let toastTimer;
  let saveTimer;

  function randomSeed() {
    if (window.crypto?.getRandomValues) {
      const value = new Uint32Array(1);
      window.crypto.getRandomValues(value);
      return value[0] || 1;
    }
    return Math.floor(Math.random() * 0xffffffff) || 1;
  }

  function normalizeState(candidate) {
    const validMode = ["flow", "orbit", "contour"].includes(candidate.mode);
    const validPalette = Object.hasOwn(palettes, candidate.palette);
    const clamp = (value, min, max, fallback) => {
      const numeric = Number(value);
      return Number.isFinite(numeric) ? Math.min(max, Math.max(min, Math.round(numeric))) : fallback;
    };
    const seed = Number(candidate.seed);
    return {
      mode: validMode ? candidate.mode : defaults.mode,
      palette: validPalette ? candidate.palette : defaults.palette,
      density: clamp(candidate.density, 300, 2200, defaults.density),
      speed: clamp(candidate.speed, 2, 16, defaults.speed),
      scale: clamp(candidate.scale, 5, 20, defaults.scale),
      trail: clamp(candidate.trail, 2, 18, defaults.trail),
      pointer: typeof candidate.pointer === "boolean" ? candidate.pointer : defaults.pointer,
      seed: Number.isSafeInteger(seed) && seed >= 0 && seed <= 0xffffffff ? seed : randomSeed()
    };
  }

  function readSharedState() {
    const encoded = new URLSearchParams(location.search).get("scene");
    if (!encoded || encoded.length > 500) return null;
    try {
      const parsed = JSON.parse(encoded);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
      return normalizeState(parsed);
    } catch (error) {
      console.warn("Could not read the shared artwork settings.", error);
      return null;
    }
  }

  function loadInitialState() {
    const shared = readSharedState();
    if (shared) return shared;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return normalizeState(parsed);
        }
      }
    } catch (error) {
      console.warn("Saved artwork settings could not be loaded.", error);
    }
    return normalizeState(defaults);
  }

  function setAccent() {
    const palette = palettes[state.palette];
    document.documentElement.style.setProperty("--accent", palette.accent);
    document.documentElement.style.setProperty("--accent-rgb", palette.rgb);
  }

  function reflectControls() {
    densityInput.value = String(state.density);
    speedInput.value = String(state.speed);
    scaleInput.value = String(state.scale);
    trailInput.value = String(state.trail);
    modeSelect.value = state.mode;
    pointerToggle.checked = state.pointer;
    updateRange(densityInput, document.querySelector("#density-output"), value => Number(value).toLocaleString());
    updateRange(speedInput, document.querySelector("#speed-output"), value => `${(Number(value) / 10).toFixed(1)}×`);
    updateRange(scaleInput, document.querySelector("#scale-output"), value => `${(Number(value) / 10).toFixed(1)}×`);
    updateRange(trailInput, document.querySelector("#trail-output"), value => String(value));
    setAccent();
    document.querySelectorAll(".palette-option").forEach(button => {
      const active = button.dataset.palette === state.palette;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll(".preset-card").forEach(button => {
      const preset = presets[button.dataset.preset];
      const active = preset.mode === state.mode
        && preset.palette === state.palette
        && preset.density === state.density
        && preset.speed === state.speed
        && preset.scale === state.scale
        && preset.trail === state.trail
        && preset.pointer === state.pointer;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const activePreset = Object.values(presets).find(preset => (
      preset.mode === state.mode
      && preset.palette === state.palette
      && preset.density === state.density
      && preset.speed === state.speed
      && preset.scale === state.scale
      && preset.trail === state.trail
      && preset.pointer === state.pointer
    ));
    document.querySelector("#study-name").textContent = activePreset?.name ?? "A study in motion";
    document.querySelector("#seed-value").textContent = state.seed.toString(16).toUpperCase().padStart(6, "0").slice(-6);
  }

  function updateRange(input, output, formatter) {
    const min = Number(input.min);
    const max = Number(input.max);
    const current = Number(input.value);
    const progress = ((current - min) / (max - min)) * 100;
    input.style.setProperty("--range-progress", `${progress}%`);
    output.value = formatter(current);
    output.textContent = output.value;
  }

  function saveSettings() {
    clearTimeout(saveTimer);
    document.querySelector("#save-status").textContent = "Saving…";
    saveTimer = window.setTimeout(() => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(state));
        document.querySelector("#save-status").textContent = "Saved on this device";
      } catch (error) {
        document.querySelector("#save-status").textContent = "Settings not saved";
        console.warn("Artwork settings could not be saved in this browser.", error);
      }
    }, 140);
  }

  function updateAll({ reseed = false, clear = false } = {}) {
    if (reseed) {
      noise = createNoise(state.seed);
      elapsed = 0;
      vortices = createVortices(state.seed, width, height);
      seedStars();
      seedParticles();
    }
    reflectControls();
    if (clear) {
      clearCanvas();
      if (!playing) drawPreview();
    }
    saveSettings();
    renderPlayState();
    if (playing) start();
  }

  function seedParticles() {
    const random = randomFrom(state.seed ^ 0xa53c9e17);
    particles = Array.from({ length: state.density }, () => {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random());
      const phase = random() * Math.PI * 2;
      let x = random() * Math.max(width, 1);
      let y = random() * Math.max(height, 1);
      if (state.mode === "orbit") {
        const centerX = width * (0.5 + noise(state.seed * 0.0007, elapsed * 0.08) * 0.055);
        const centerY = height * (0.5 + noise(state.seed * 0.0007 + 10, elapsed * 0.08) * 0.055);
        const orbitNoise = noise(angle * 0.5 + phase, elapsed * 0.15 + radius * 5);
        const orbitRadius = (0.08 + radius * 0.49) * Math.min(width, height) * (0.58 + orbitNoise * 0.08);
        x = centerX + Math.cos(angle + phase * 0.04) * orbitRadius;
        y = centerY + Math.sin(angle + phase * 0.04) * orbitRadius * 0.72;
      }
      return {
        x,
        y,
        life: 45 + random() * 180,
        speed: 0.45 + random() * 0.8,
        tint: Math.floor(random() * palettes[state.palette].colors.length),
        angle,
        radius: 0.08 + radius * 0.49,
        orbitSpeed: 0.002 + random() * 0.005,
        phase
      };
    });
  }

  function seedStars() {
    const random = randomFrom(state.seed ^ 0x27d4eb2f);
    const count = Math.min(280, Math.max(70, Math.round(width * height / 2400)));
    stars = Array.from({ length: count }, () => ({
      x: random() * width,
      y: random() * height,
      radius: 0.35 + random() * 1.05,
      opacity: 0.18 + random() * 0.5,
      phase: random() * Math.PI * 2,
      tint: random() > 0.76 ? "#a6c7ff" : "#e4f0ff"
    }));
  }

  function createCurrentFlowGrid(time) {
    const cellSize = Math.max(20, Math.min(42, Math.min(width, height) / 18));
    return buildFlowGrid(noise, width, height, time, state.scale / 10, cellSize, vortices);
  }

  function drawStarfield(time) {
    for (const star of stars) {
      ctx.globalAlpha = star.opacity * (0.78 + Math.sin(time * 0.7 + star.phase) * 0.22);
      ctx.fillStyle = star.tint;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function clearCanvas() {
    if (!width || !height) return;
    ctx.save();
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#070a12";
    ctx.fillRect(0, 0, width, height);
    drawStarfield(elapsed);
    ctx.restore();
  }

  function resizeCanvas() {
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width = rect.width;
    height = rect.height;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    vortices = createVortices(state.seed, width, height);
    seedStars();
    clearCanvas();
    seedParticles();
    document.querySelector("#canvas-dimensions").textContent = `${Math.round(width)} × ${Math.round(height)} canvas`;
    if (playing) start();
    else drawPreview();
  }

  function getPointerForce(x, y, radius) {
    if (!state.pointer || !pointer.active) return { x: 0, y: 0 };
    const dx = x - pointer.x;
    const dy = y - pointer.y;
    const distance = Math.hypot(dx, dy);
    if (!distance || distance >= radius) return { x: 0, y: 0 };
    const strength = (1 - distance / radius) * 0.9;
    return { x: (dx / distance) * strength, y: (dy / distance) * strength };
  }

  function drawContours(time, opacity) {
    const palette = palettes[state.palette].colors;
    const spacing = Math.max(12, Math.min(20, height / 30));
    const step = Math.max(6, Math.min(10, width / 120));
    const amplitude = height * 0.035;
    const frequency = 0.005 * (state.scale / 10);
    for (let row = -2; row < height / spacing + 2; row++) {
      const baseY = row * spacing;
      ctx.beginPath();
      for (let x = -step; x <= width + step; x += step) {
        const dx = x - pointer.x;
        const dy = baseY - pointer.y;
        const distance = Math.hypot(dx, dy);
        const influence = state.pointer && pointer.active && distance < Math.min(width, height) * 0.23
          ? (1 - distance / (Math.min(width, height) * 0.23)) * 12 * (dy / (distance || 1))
          : 0;
        const wave = fractalNoise(
          noise,
          x * frequency + state.seed * 0.001,
          row * 0.09 + state.seed * 0.0002,
          time * 0.23
        );
        const detail = noise(x * frequency * 2.4 - time * 0.09, row * 0.17 + state.seed * 0.0002);
        const y = baseY + wave * amplitude * 2.1 + detail * amplitude * 0.45 + influence;
        if (x === -step) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = palette[(row + palette.length * 20) % palette.length];
      ctx.globalAlpha = opacity * (0.25 + (Math.sin(row * 0.3) + 1) * 0.13);
      ctx.lineWidth = row % 5 === 0 ? 1.15 : 0.7;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawPreview() {
    if (!width || !height) return;
    clearCanvas();
    if (state.mode === "contour") {
      drawContours(elapsed, 1);
      updateTelemetry(null, true);
      return;
    }
    const colors = palettes[state.palette].colors;
    const flowGrid = state.mode === "flow" ? createCurrentFlowGrid(elapsed) : null;
    updateTelemetry(flowGrid, true);
    particles.forEach(particle => updateParticle(particle, 16, elapsed, colors, flowGrid));
    if (state.mode === "orbit") drawOrbitGlow(elapsed);
  }

  function updateParticle(particle, dt, time, colors, flowGrid) {
    const oldX = particle.x;
    const oldY = particle.y;
    const speed = state.speed / 10;
    const forceRadius = Math.min(width, height) * 0.25;
    const force = getPointerForce(particle.x, particle.y, forceRadius);
    let flowStrength = 0.5;

    if (state.mode === "orbit") {
      const centerX = width * (0.5 + noise(state.seed * 0.0007, time * 0.08) * 0.055);
      const centerY = height * (0.5 + noise(state.seed * 0.0007 + 10, time * 0.08) * 0.055);
      particle.angle += particle.orbitSpeed * speed * (dt / 16.67);
      const orbitNoise = noise(particle.angle * 0.5 + particle.phase, time * 0.15 + particle.radius * 5);
      const orbitRadius = particle.radius * Math.min(width, height) * (0.58 + orbitNoise * 0.08);
      particle.x = centerX + Math.cos(particle.angle + particle.phase * 0.04) * orbitRadius;
      particle.y = centerY + Math.sin(particle.angle + particle.phase * 0.04) * orbitRadius * 0.72;
      if (state.pointer && pointer.active) {
        particle.x += force.x * dt * 0.45;
        particle.y += force.y * dt * 0.45;
      }
    } else {
      sampleFlowGrid(flowGrid, particle.x, particle.y, flowSampleA);
      const velocity = Math.hypot(flowSampleA[0], flowSampleA[1]);
      const proposedStep = dt * speed * flowGrid.cellSize * 4.5 * particle.speed;
      const step = velocity > 0
        ? Math.min(proposedStep, flowGrid.cellSize * 0.45 / velocity)
        : proposedStep;
      sampleFlowGrid(
        flowGrid,
        particle.x + flowSampleA[0] * step * 0.5,
        particle.y + flowSampleA[1] * step * 0.5,
        flowSampleB
      );
      sampleFlowGrid(
        flowGrid,
        particle.x + flowSampleB[0] * step * 0.5,
        particle.y + flowSampleB[1] * step * 0.5,
        flowSampleC
      );
      sampleFlowGrid(
        flowGrid,
        particle.x + flowSampleC[0] * step,
        particle.y + flowSampleC[1] * step,
        flowSampleD
      );
      particle.x += step * (flowSampleA[0] + 2 * flowSampleB[0] + 2 * flowSampleC[0] + flowSampleD[0]) / 6
        + force.x * dt * 0.16;
      particle.y += step * (flowSampleA[1] + 2 * flowSampleB[1] + 2 * flowSampleC[1] + flowSampleD[1]) / 6
        + force.y * dt * 0.16;
      flowStrength = (flowSampleA[2] + 2 * flowSampleB[2] + 2 * flowSampleC[2] + flowSampleD[2]) / 6;
    }

    particle.life -= dt * (0.018 + particle.speed * 0.006);
    if (particle.life <= 0 || particle.x < -12 || particle.x > width + 12 || particle.y < -12 || particle.y > height + 12) {
      const random = randomFrom((state.seed + Math.floor(time * 1000) + particle.tint * 997) >>> 0);
      particle.life = 45 + random() * 180;
      particle.tint = Math.floor(random() * colors.length);
      particle.phase = random() * Math.PI * 2;
      if (state.mode === "orbit") {
        particle.angle = random() * Math.PI * 2;
        particle.radius = 0.08 + Math.sqrt(random()) * 0.49;
        const centerX = width * (0.5 + noise(state.seed * 0.0007, time * 0.08) * 0.055);
        const centerY = height * (0.5 + noise(state.seed * 0.0007 + 10, time * 0.08) * 0.055);
        const orbitNoise = noise(particle.angle * 0.5 + particle.phase, time * 0.15 + particle.radius * 5);
        const orbitRadius = particle.radius * Math.min(width, height) * (0.58 + orbitNoise * 0.08);
        particle.x = centerX + Math.cos(particle.angle + particle.phase * 0.04) * orbitRadius;
        particle.y = centerY + Math.sin(particle.angle + particle.phase * 0.04) * orbitRadius * 0.72;
      } else {
        particle.x = random() * width;
        particle.y = random() * height;
      }
      return;
    }

    ctx.beginPath();
    ctx.moveTo(oldX, oldY);
    ctx.lineTo(particle.x, particle.y);
    ctx.strokeStyle = colors[particle.tint];
    ctx.globalAlpha = Math.min(0.7, 0.25 + particle.life * 0.0017)
      * (0.78 + flowStrength * 0.28);
    ctx.lineWidth = particle.tint === 0 ? 1.1 + flowStrength * 0.45 : 0.75 + flowStrength * 0.3;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function render(timestamp) {
    if (!playing) return;
    if (!lastFrame) lastFrame = timestamp;
    const dt = Math.min(34, timestamp - lastFrame);
    lastFrame = timestamp;
    elapsed += dt / 1000;

    const trailRetention = (state.trail - 2) / 16;
    const fade = 0.24 - trailRetention * 0.205;
    ctx.fillStyle = `rgba(7, 10, 18, ${fade})`;
    ctx.fillRect(0, 0, width, height);
    drawStarfield(elapsed);
    const colors = palettes[state.palette].colors;
    if (state.mode === "contour") {
      drawContours(elapsed, 1);
    } else {
      const flowGrid = state.mode === "flow" ? createCurrentFlowGrid(elapsed) : null;
      updateTelemetry(flowGrid);
      for (let index = 0; index < particles.length; index++) {
        updateParticle(particles[index], dt, elapsed, colors, flowGrid);
      }
      if (state.mode === "orbit") drawOrbitGlow(elapsed);
    }
    if (state.mode === "contour") updateTelemetry(null);
    animationId = requestAnimationFrame(render);
  }

  function updateTelemetry(flowGrid, force = false) {
    const now = performance.now();
    if (!force && now - lastTelemetryUpdate < 250) return;
    lastTelemetryUpdate = now;
    simTimeDisplay.textContent = `T+ ${elapsed.toFixed(1).padStart(5, "0")} s`;
    if (state.mode === "flow" && flowGrid) {
      fieldLabelDisplay.textContent = "FIELD NODES";
      fieldResolutionDisplay.textContent = `${flowGrid.columns} × ${flowGrid.rows}`;
    } else if (state.mode === "orbit") {
      fieldLabelDisplay.textContent = "ORBITAL TRACERS";
      fieldResolutionDisplay.textContent = particles.length.toLocaleString();
    } else {
      const interval = Math.max(12, Math.min(20, height / 30));
      fieldLabelDisplay.textContent = "ISOLINES";
      fieldResolutionDisplay.textContent = String(Math.ceil(height / interval + 4));
    }
  }

  function drawOrbitGlow(time) {
    const x = width * (0.5 + noise(state.seed * 0.0007, time * 0.08) * 0.055);
    const y = height * (0.5 + noise(state.seed * 0.0007 + 10, time * 0.08) * 0.055);
    const radius = Math.min(width, height) * 0.32;
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * 0.72, 0, 0, Math.PI * 2);
    ctx.strokeStyle = palettes[state.palette].colors[0];
    ctx.globalAlpha = 0.11;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function start() {
    cancelAnimationFrame(animationId);
    lastFrame = 0;
    if (playing) animationId = requestAnimationFrame(render);
  }

  function renderPlayState() {
    const icon = playing ? "Ⅱ" : "▶";
    const label = playing ? "Playing" : "Paused";
    pauseButton.setAttribute("aria-label", playing ? "Pause animation" : "Resume animation");
    pauseButton.title = playing ? "Pause animation (Space)" : "Resume animation (Space)";
    pauseButton.innerHTML = playing
      ? '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7 4.5v11m6-11v11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
      : '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m7 4.5 9 5.5-9 5.5z" fill="currentColor"/></svg>';
    pauseState.classList.toggle("is-visible", !playing);
    pauseIcon.textContent = icon;
    pauseLabel.textContent = label;
    document.querySelector("#canvas-dimensions").textContent = playing
      ? `${Math.round(width)} × ${Math.round(height)} canvas`
      : "Paused · ready when you are";
  }

  function togglePlay() {
    playing = !playing;
    renderPlayState();
    if (playing) start();
    else cancelAnimationFrame(animationId);
  }

  function applyPreset(name) {
    const preset = presets[name];
    if (!preset) return;
    state = normalizeState({ ...preset, seed: randomSeed() });
    updateAll({ reseed: true, clear: true });
    showToast(`${preset.name} is ready`);
  }

  function changeSetting(key, value) {
    state = normalizeState({ ...state, [key]: value });
    if (key === "density" || key === "palette" || key === "mode" || key === "scale") {
      if (key === "palette") {
        const random = randomFrom(state.seed ^ 0xa53c9e17);
        particles.forEach(particle => { particle.tint = Math.floor(random() * palettes[state.palette].colors.length); });
      } else if (key !== "scale") {
        seedParticles();
      }
      clearCanvas();
    }
    reflectControls();
    saveSettings();
    renderPlayState();
    if (!playing) drawPreview();
    if (playing) start();
  }

  function randomize() {
    state = normalizeState({ ...state, seed: randomSeed() });
    updateAll({ reseed: true, clear: true });
    showToast("A new variation, just for you");
  }

  function resetSettings() {
    state = normalizeState({ ...presets.meadow, seed: randomSeed() });
    playing = !reduceMotion.matches;
    updateAll({ reseed: true, clear: true });
    showToast("Back to the beginning");
  }

  function showToast(message) {
    const toast = document.querySelector("#toast");
    toast.textContent = message;
    toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
  }

  function exportArtwork() {
    canvas.toBlob(blob => {
      if (!blob) {
        showToast("This browser couldn't export the canvas. Please try again.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `soft-signals-${state.mode}-${state.seed.toString(16).slice(-6)}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("Your artwork was saved as a PNG");
    }, "image/png");
  }

  async function shareArtwork() {
    const shareState = {
      mode: state.mode,
      palette: state.palette,
      density: state.density,
      speed: state.speed,
      scale: state.scale,
      trail: state.trail,
      pointer: state.pointer,
      seed: state.seed
    };
    const url = new URL(location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("scene", JSON.stringify(shareState));
    try {
      await navigator.clipboard.writeText(url.toString());
      showToast("A link to this exact study has been copied");
    } catch (error) {
      const field = document.createElement("textarea");
      field.value = url.toString();
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.append(field);
      field.select();
      const copied = document.execCommand("copy");
      field.remove();
      if (copied) showToast("A link to this exact study has been copied");
      else {
        console.warn("Clipboard access was unavailable.", error);
        showToast("Clipboard access is unavailable in this browser");
      }
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(error => {
        console.warn("Could not exit fullscreen mode.", error);
        showToast("Fullscreen could not be closed");
      });
      return;
    }
    if (!stage.requestFullscreen) {
      showToast("Fullscreen is not supported in this browser");
      return;
    }
    stage.requestFullscreen().catch(error => {
      console.warn("Could not enter fullscreen mode.", error);
      showToast("Fullscreen could not be opened");
    });
  }

  function isTypingTarget(target) {
    return target instanceof HTMLElement
      && (target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(target.tagName));
  }

  document.querySelectorAll(".preset-card").forEach(button => {
    button.addEventListener("click", () => applyPreset(button.dataset.preset));
  });
  document.querySelectorAll(".palette-option").forEach(button => {
    button.addEventListener("click", () => changeSetting("palette", button.dataset.palette));
  });
  densityInput.addEventListener("input", () => changeSetting("density", densityInput.value));
  speedInput.addEventListener("input", () => changeSetting("speed", speedInput.value));
  scaleInput.addEventListener("input", () => changeSetting("scale", scaleInput.value));
  trailInput.addEventListener("input", () => changeSetting("trail", trailInput.value));
  modeSelect.addEventListener("change", () => changeSetting("mode", modeSelect.value));
  pointerToggle.addEventListener("change", () => changeSetting("pointer", pointerToggle.checked));
  pauseButton.addEventListener("click", togglePlay);
  document.querySelector("#randomize-button").addEventListener("click", randomize);
  document.querySelector("#export-button").addEventListener("click", exportArtwork);
  document.querySelector("#share-button").addEventListener("click", shareArtwork);
  document.querySelector("#reset-button").addEventListener("click", resetSettings);
  document.querySelector("#fullscreen-button").addEventListener("click", toggleFullscreen);
  document.querySelector("#help-button").addEventListener("click", () => document.querySelector("#help-dialog").showModal());
  document.querySelector("#help-dialog").addEventListener("click", event => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") return;
    const dialog = document.querySelector("#help-dialog");
    if (dialog.open) return;
    if (!isTypingTarget(event.target) && event.code === "Space") {
      event.preventDefault();
      togglePlay();
    } else if (!isTypingTarget(event.target) && event.key.toLowerCase() === "r") {
      randomize();
    } else if (!isTypingTarget(event.target) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      exportArtwork();
    } else if (event.key === "?") {
      dialog.showModal();
    }
  });

  function updatePointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.active = true;
  }
  canvas.addEventListener("pointermove", updatePointer);
  canvas.addEventListener("pointerdown", event => {
    pointer.down = true;
    updatePointer(event);
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener("pointerup", () => { pointer.down = false; });
  canvas.addEventListener("pointerleave", () => {
    if (!pointer.down) pointer.active = false;
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAnimationFrame(animationId);
    else if (playing) start();
  });
  document.addEventListener("fullscreenchange", () => {
    const isFullscreen = document.fullscreenElement === stage;
    const button = document.querySelector("#fullscreen-button");
    button.setAttribute("aria-label", isFullscreen ? "Exit fullscreen" : "Enter fullscreen");
    button.title = isFullscreen ? "Exit fullscreen" : "Enter fullscreen";
    window.setTimeout(resizeCanvas, 50);
  });
  reduceMotion.addEventListener?.("change", event => {
    if (event.matches && playing) {
      playing = false;
      renderPlayState();
      cancelAnimationFrame(animationId);
      showToast("Animation paused to respect your reduced-motion setting");
    }
  });
  if ("ResizeObserver" in window) {
    resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(stage);
  } else {
    window.addEventListener("resize", resizeCanvas);
  }

  reflectControls();
  renderPlayState();
  resizeCanvas();
  if (playing) start();
  if (new URLSearchParams(location.search).has("scene")) {
    showToast("Shared study loaded");
    saveSettings();
  }
})();
