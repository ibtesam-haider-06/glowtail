// Screen, keyboard, touch and sound for Glowtail. Rules are in core.js.
(function () {
  "use strict";

  const { createGame, MOTH_STEPS } = window.Glowtail;
  const $ = (id) => document.getElementById(id);
  const canvas = $("board");
  const ctx = canvas.getContext("2d");
  const overlay = $("overlay");

  const SIZES = { classic: [50, 25], pocket: [22, 26] };
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const KEYS = {
    ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down",
    ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right",
  };

  // Storage can be blocked (private windows); the game must still run.
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* not saved */ } },
  };

  let game, cell = 16, backdrop;
  let state = "ready"; // ready | playing | paused | over
  let lastStep = 0;
  let bestAtStart = 0;
  let sparks = [];

  // ---------- settings ----------

  const settings = ["level", "walls", "speed", "size"];
  const portrait = window.matchMedia("(max-width: 620px)").matches;
  if (portrait) $("size").value = "pocket";
  for (const id of settings) {
    const saved = store.get("glowtail:" + id);
    if (saved && [...$(id).options].some((o) => o.value === saved)) $(id).value = saved;
    $(id).addEventListener("change", () => {
      store.set("glowtail:" + id, $(id).value);
      $(id).blur();
      newGame();
    });
  }

  const bestKey = () => "glowtail:best:" + settings.map((id) => $(id).value).join(":");
  const best = () => Number(store.get(bestKey())) || 0;

  // ---------- sound: everything is synthesised here ----------

  let audio = null, musicTimer = null, noteIndex = 0, nextNoteAt = 0;
  let soundOn = store.get("glowtail:sound") !== "off";

  // An original 32-step night tune (frequencies in Hz, 0 = rest).
  const MELODY = [
    440, 0, 523, 659, 0, 587, 523, 0, 392, 0, 440, 523, 0, 440, 0, 0,
    349, 0, 440, 523, 0, 659, 587, 0, 523, 0, 392, 440, 0, 0, 330, 0,
  ];
  const BASS = [110, 98, 87, 98];

  function tone(freq, at, length, volume, type) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type || "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  function startAudio() {
    if (!soundOn) return;
    if (!audio) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audio = new Ctx();
    }
    audio.resume();
    if (musicTimer) return;
    nextNoteAt = audio.currentTime + 0.1;
    musicTimer = setInterval(() => {
      while (nextNoteAt < audio.currentTime + 0.4) {
        const note = MELODY[noteIndex % MELODY.length];
        if (note) tone(note, nextNoteAt, 0.5, 0.028, "triangle");
        if (noteIndex % 8 === 0) tone(BASS[(noteIndex / 8) % BASS.length], nextNoteAt, 1.6, 0.045);
        noteIndex++;
        nextNoteAt += 0.24;
      }
    }, 100);
  }

  function stopMusic() {
    clearInterval(musicTimer);
    musicTimer = null;
  }

  function effect(kind) {
    if (!soundOn || !audio) return;
    const t = audio.currentTime;
    if (kind === "ate") { tone(880, t, 0.12, 0.12); tone(1319, t + 0.07, 0.18, 0.1); }
    if (kind === "moth") [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.2, 0.11));
    if (kind === "crashed") { tone(196, t, 0.3, 0.16, "sawtooth"); tone(98, t + 0.12, 0.5, 0.14, "square"); }
  }

  function showSound() {
    $("soundBtn").textContent = soundOn ? "Sound on" : "Sound off";
    $("soundBtn").setAttribute("aria-pressed", String(soundOn));
  }

  function toggleSound() {
    soundOn = !soundOn;
    store.set("glowtail:sound", soundOn ? "on" : "off");
    showSound();
    if (!soundOn) stopMusic();
    else if (state === "playing") startAudio();
  }

  // ---------- game flow ----------

  function newGame() {
    const [width, height] = SIZES[$("size").value];
    game = createGame({
      width, height,
      level: $("level").value,
      wrap: $("walls").value === "wrap",
      speed: $("speed").value,
    });
    state = "ready";
    bestAtStart = best();
    sparks = [];
    stopMusic();
    resize();
    showOverlay("Ready?", "Arrow keys, WASD, swipe, or the pad.", "Play");
    updateHud();
  }

  function play() {
    if (state === "over") newGame();
    state = "playing";
    overlay.hidden = true;
    $("pauseBtn").textContent = "Pause";
    lastStep = performance.now();
    startAudio();
  }

  function pause() {
    if (state !== "playing") return;
    state = "paused";
    stopMusic();
    showOverlay("Paused", "Your glowworm is waiting.", "Carry on");
    $("pauseBtn").textContent = "Resume";
  }

  function togglePause() {
    if (state === "playing") pause();
    else if (state === "paused") play();
  }

  function showOverlay(title, text, button) {
    $("overlayTitle").textContent = title;
    $("overlayText").textContent = text;
    $("playBtn").textContent = button;
    overlay.hidden = false;
    $("pauseBtn").textContent = "Pause";
  }

  function finish(won) {
    state = "over";
    stopMusic();
    const record = game.score > bestAtStart;
    showOverlay(
      won ? "You filled the garden!" : record ? "New best!" : "Game over",
      `${game.score} points, length ${game.worm.length}. Press Enter or R to go again.`,
      "Play again"
    );
  }

  function updateHud() {
    $("score").textContent = game.score;
    $("best").textContent = Math.max(best(), game.score);
    $("length").textContent = game.worm.length;
  }

  function direct(name) {
    const [dx, dy] = DIRS[name];
    if (state === "over" || state === "paused") return;
    if (state === "ready") play();
    game.turn(dx, dy);
  }

  function step() {
    const target = game.food;
    const moth = game.moth && { ...game.moth };
    const result = game.step();
    if (result === "waiting") return;
    if (result === "ate" || result === "won") burst(target, "#ffe27a");
    if (result === "moth") burst(moth, "#ffb347");
    effect(result === "won" ? "moth" : result);
    if (game.score > best()) store.set(bestKey(), String(game.score));
    updateHud();
    if (result === "crashed") {
      burst(game.worm[0], "#ff7a6b");
      finish(false);
    } else if (result === "won") {
      finish(true);
    }
  }

  // ---------- drawing ----------

  function resize() {
    const stage = $("stage");
    const maxW = stage.clientWidth || 800;
    // Leave room for the header, score and (on phones) the pad.
    const maxH = Math.max(280, window.innerHeight - (portrait ? 290 : 190));
    cell = Math.max(5, Math.floor(Math.min(maxW / game.width, maxH / game.height) * 2) / 2);
    const w = cell * game.width, h = cell * game.height;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    paintBackdrop(w, h, ratio);
  }

  // Grass, walls and rocks never change, so they are painted once.
  function paintBackdrop(w, h, ratio) {
    backdrop = document.createElement("canvas");
    backdrop.width = canvas.width;
    backdrop.height = canvas.height;
    const g = backdrop.getContext("2d");
    g.scale(ratio, ratio);

    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#10251f");
    sky.addColorStop(1, "#0c1a1c");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);

    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    g.strokeStyle = "rgba(120, 180, 110, .20)";
    g.lineWidth = Math.max(1, cell * 0.08);
    for (let i = 0; i < game.width * game.height * 0.14; i++) {
      const x = cell + rand() * (w - 2 * cell);
      const y = cell + rand() * (h - 2 * cell);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x - cell * 0.05, y - cell * 0.25, x - cell * 0.22, y - cell * 0.42);
      g.moveTo(x, y);
      g.quadraticCurveTo(x + cell * 0.05, y - cell * 0.3, x + cell * 0.2, y - cell * 0.5);
      g.stroke();
    }

    const stone = (x, y, base) => {
      const pad = cell * 0.06;
      g.fillStyle = base;
      roundRect(g, x * cell + pad, y * cell + pad, cell - 2 * pad, cell - 2 * pad, cell * 0.28);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.14)";
      roundRect(g, x * cell + cell * 0.2, y * cell + cell * 0.16, cell * 0.45, cell * 0.18, cell * 0.09);
      g.fill();
    };

    for (let x = 0; x < game.width; x++) {
      for (let y = 0; y < game.height; y++) {
        if (x && y && x !== game.width - 1 && y !== game.height - 1) continue;
        if (game.wrap) {
          g.fillStyle = "rgba(150, 190, 255, .16)";
          g.beginPath();
          g.arc((x + 0.5) * cell, (y + 0.5) * cell, cell * 0.22, 0, Math.PI * 2);
          g.fill();
        } else {
          stone(x, y, (x + y) % 2 ? "#4a5a68" : "#556674");
        }
      }
    }
    for (const r of game.rocks) stone(r.x, r.y, "#6b6a5c");
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function glow(x, y, radius, colour) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, colour);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function disc(x, y, r, colour) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function insect(p, time, body, light, size) {
    const bob = Math.sin(time / 260 + p.x) * cell * 0.1;
    const x = (p.x + 0.5) * cell, y = (p.y + 0.5) * cell + bob;
    const pulse = 0.75 + 0.25 * Math.sin(time / 180);
    glow(x, y, cell * 1.7 * size * pulse, light);
    const flap = Math.abs(Math.sin(time / 60)) * cell * 0.14;
    ctx.fillStyle = "rgba(220, 240, 255, .75)";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + side * cell * 0.24 * size, y - cell * 0.16 - flap / 2,
        cell * 0.22 * size, cell * 0.12 * size, side * -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    disc(x, y, cell * 0.24 * size, body);
  }

  function drawWorm(progress) {
    const parts = game.worm.map((p, i) => {
      const from = game.previous[i] || game.previous[game.previous.length - 1] || p;
      // Slide between cells, but jump when teleporting across the board.
      const near = Math.abs(from.x - p.x) + Math.abs(from.y - p.y) <= 1;
      const t = near ? progress : 1;
      return {
        x: (from.x + (p.x - from.x) * t + 0.5) * cell,
        y: (from.y + (p.y - from.y) * t + 0.5) * cell,
      };
    });

    for (let i = parts.length - 1; i >= 0; i--) {
      const fade = 1 - (i / Math.max(parts.length, 8)) * 0.6;
      const r = cell * (i ? 0.34 + 0.14 * fade : 0.56);
      if (i % 2 === 0) glow(parts[i].x, parts[i].y, cell * 1.25, `rgba(190, 255, 110, ${0.2 * fade})`);
      disc(parts[i].x, parts[i].y, r, `hsl(${84 - (1 - fade) * 40}, 74%, ${34 + fade * 28}%)`);
    }

    const head = parts[0], neck = parts[1];
    let fx = 0, fy = -1;
    if (neck && (head.x !== neck.x || head.y !== neck.y)) {
      const len = Math.hypot(head.x - neck.x, head.y - neck.y);
      if (len <= cell * 1.5) { fx = (head.x - neck.x) / len; fy = (head.y - neck.y) / len; }
    } else if (game.previous[0] && progress < 1) {
      const dx = game.worm[0].x - game.previous[0].x, dy = game.worm[0].y - game.previous[0].y;
      if (Math.abs(dx) + Math.abs(dy) === 1) { fx = dx; fy = dy; }
    }
    ctx.strokeStyle = "#cdee8a";
    ctx.lineWidth = Math.max(1, cell * 0.09);
    for (const side of [-1, 1]) {
      const tx = head.x + fx * cell * 0.82 - fy * side * cell * 0.42;
      const ty = head.y + fy * cell * 0.82 + fx * side * cell * 0.42;
      ctx.beginPath();
      ctx.moveTo(head.x + fx * cell * 0.3, head.y + fy * cell * 0.3);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      disc(tx, ty, cell * 0.11, "#fff6b0");
      const ex = head.x + fx * cell * 0.18 - fy * side * cell * 0.22;
      const ey = head.y + fy * cell * 0.18 + fx * side * cell * 0.22;
      disc(ex, ey, cell * 0.16, "#fff");
      disc(ex + fx * cell * 0.05, ey + fy * cell * 0.05, cell * 0.08, "#10251f");
    }
  }

  function burst(p, colour) {
    if (!p) return;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      sparks.push({
        x: (p.x + 0.5) * cell, y: (p.y + 0.5) * cell,
        vx: Math.cos(a) * cell * 0.12, vy: Math.sin(a) * cell * 0.12,
        life: 1, colour,
      });
    }
  }

  function draw(time) {
    ctx.drawImage(backdrop, 0, 0, cell * game.width, cell * game.height);
    if (game.food) insect(game.food, time, "#ffd84d", "rgba(255, 224, 90, .5)", 1);
    if (game.moth) {
      insect(game.moth, time, "#ff9f43", "rgba(255, 150, 60, .6)", 1.35);
      ctx.strokeStyle = "#ffb347";
      ctx.lineWidth = Math.max(1.5, cell * 0.12);
      ctx.beginPath();
      ctx.arc((game.moth.x + 0.5) * cell, (game.moth.y + 0.5) * cell, cell * 0.85,
        -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (game.moth.steps / MOTH_STEPS));
      ctx.stroke();
    }
    const progress = state === "playing" && game.moving()
      ? Math.min(1, (time - lastStep) / game.delay())
      : 1;
    drawWorm(progress);

    sparks = sparks.filter((s) => s.life > 0);
    for (const s of sparks) {
      s.x += s.vx; s.y += s.vy; s.life -= 0.04;
      ctx.globalAlpha = Math.max(0, s.life);
      disc(s.x, s.y, cell * 0.14, s.colour);
      ctx.globalAlpha = 1;
    }
  }

  function frame(time) {
    if (state === "playing" && time - lastStep >= game.delay()) {
      lastStep = time;
      step();
    }
    draw(time);
    requestAnimationFrame(frame);
  }

  // ---------- input ----------

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.tagName === "SELECT") return;
    if (KEYS[e.code]) { e.preventDefault(); direct(KEYS[e.code]); }
    else if (e.code === "KeyP" || e.code === "Space") {
      e.preventDefault();
      if (state === "ready" || state === "over") play(); else togglePause();
    }
    else if (e.code === "KeyR") newGame();
    else if (e.code === "KeyM") toggleSound();
    else if (e.code === "Enter" && state !== "playing" && e.target.tagName !== "BUTTON") play();
  });

  $("playBtn").addEventListener("click", () => { $("playBtn").blur(); play(); });
  $("pauseBtn").addEventListener("click", (e) => { e.currentTarget.blur(); togglePause(); });
  $("soundBtn").addEventListener("click", (e) => { e.currentTarget.blur(); toggleSound(); });

  for (const button of $("pad").querySelectorAll("button")) {
    button.addEventListener("pointerdown", (e) => { e.preventDefault(); direct(button.dataset.dir); });
  }

  let touch = null;
  canvas.addEventListener("pointerdown", (e) => { touch = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener("pointermove", (e) => {
    if (!touch) return;
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    direct(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    touch = { x: e.clientX, y: e.clientY };
  });
  window.addEventListener("pointerup", () => { touch = null; });

  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("resize", resize);

  showSound();
  newGame();
  requestAnimationFrame(frame);
})();
