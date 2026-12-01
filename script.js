const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");

if (menuButton && nav) {
  menuButton.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });
  nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation");
  }));
}

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();

// Door simulator: manual circular cranking, hold-to-turn assist, stored flywheel
// energy, gulp charge, temporary overdrive and visitor fling combos.
(() => {
  const $ = (id) => document.getElementById(id);
  const spinButton = $("spin-button");
  if (!spinButton) return;

  const SAVE_KEY = "round-round-door-save-v2";
  const fresh = () => ({
    cash: 0, visitors: 0, spins: 0, power: 1, auto: 0, capacity: 1,
    gear: 0, flywheel: 0, gulp: 0, combo: 0, bestCombo: 0,
    angle: 0, boostUntil: 0, totalFlung: 0
  });
  let state = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || localStorage.getItem("round-round-door-save-v1") || "null");
    if (saved && typeof saved === "object") {
      for (const key of Object.keys(fresh())) {
        if (Number.isFinite(saved[key]) && saved[key] >= 0) state[key] = saved[key];
      }
    }
  } catch (_) {}

  const door = $("game-door");
  const ring = $("crank-ring");
  const wrap = document.querySelector(".game-door-wrap") || document.querySelector(".door-world");
  const assist = $("assist-toggle");
  const boostButton = $("boost-button");
  let pointerDown = false, pointerId = null, lastPointerAngle = null;
  let assistHeld = false, lastTick = performance.now(), lastCrank = 0;
  let rotationSpeed = 0, tickHandle = 0, boostTimer = 0, paused = false;\n  const pauseButton = $("pause-button");\n  if (pauseButton) pauseButton.addEventListener("click", () => { paused = !paused; pauseButton.textContent = paused ? "▶" : "Ⅱ"; pauseButton.setAttribute("aria-label", paused ? "Resume game" : "Pause game"); });
  const costs = () => ({
    blades: Math.floor(25 * Math.pow(1.65, state.power - 1)),
    motor: Math.floor(60 * Math.pow(1.85, state.auto)),
    lobby: Math.floor(80 * Math.pow(1.7, state.capacity - 1))
  });
  const fmt = (n) => Math.floor(n).toLocaleString();
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (_) {} };
  const boosted = () => Date.now() < state.boostUntil;
  const maxSpeed = () => 240 + state.gear * 18;
  const render = () => {
    const c = costs();
    $("cash-stat").textContent = fmt(state.cash);
    $("visitor-stat").textContent = fmt(state.visitors);
    $("spin-stat").textContent = fmt(state.spins);
    $("rate-stat").innerHTML = fmt(state.auto * state.capacity) + "<span>/s</span>";
    $("blade-cost").textContent = fmt(c.blades);
    $("motor-cost").textContent = fmt(c.motor);
    $("lobby-cost").textContent = fmt(c.lobby);
    $("blade-desc").textContent = "Level " + state.power + " · " + state.power + " visitor(s) per crank";
    $("motor-desc").textContent = "Level " + state.auto + " · " + (state.auto * state.capacity) + " visitors / sec";
    $("lobby-desc").textContent = "Level " + state.capacity + " · " + state.capacity + " visitor(s) per turn";
    $("buy-blades").disabled = state.cash < c.blades;
    $("buy-motor").disabled = state.cash < c.motor;
    $("buy-lobby").disabled = state.cash < c.lobby;
    const milestone = Math.ceil((state.visitors + 1) / 100) * 100;
    $("milestone-label").textContent = fmt(milestone) + " VISITORS";
    $("milestone-fill").style.width = ((state.visitors % 100)) + "%";
    $("gulp-value").textContent = Math.floor(state.gulp) + "%";
    $("gulp-fill").style.width = state.gulp + "%";
    $("flywheel-value").textContent = Math.floor(state.flywheel) + "%";
    $("flywheel-fill").style.width = state.flywheel + "%";
    $("combo-readout").innerHTML = "FLING COMBO <b>×" + state.combo + "</b>";
    boostButton.disabled = boosted() || state.cash < 100;
    boostButton.innerHTML = boosted() ? "OVERDRIVE ACTIVE <small>1.4× · " + Math.ceil((state.boostUntil-Date.now())/1000) + " SEC</small>" : "SPEED BOOST <small>1.4× · 30 SEC · 100 CREDITS</small>";
    ring.classList.toggle("visible", pointerDown || assistHeld);
  };
  const showFloat = (text) => {
    const floater = $("game-float");
    floater.textContent = text;
    floater.classList.remove("show"); void floater.offsetWidth; floater.classList.add("show");
  };
  const addVisitors = (people, manual = false) => {
    if (people <= 0) return;
    state.visitors += people;
    state.cash += people;
    if (manual) state.spins += 1;
    render();
  };
  const fling = () => {
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.totalFlung += 1;
    const bonus = Math.max(1, Math.floor(state.combo / 5));
    state.cash += bonus;
    showFloat("FLING! +" + bonus + " BONUS");
    $("game-door").classList.add("flinging");
    setTimeout(() => door.classList.remove("flinging"), 250);
  };
  const crank = (delta, manual = true) => {
    if (!Number.isFinite(delta) || Math.abs(delta) < 0.05) return;
    const gearFactor = 1 + state.gear * 0.05;
    const boostFactor = boosted() ? 1.4 : 1;
    const velocity = Math.min(maxSpeed(), Math.abs(delta) * 2.4 * gearFactor * boostFactor);
    rotationSpeed = Math.min(maxSpeed(), rotationSpeed + velocity * 0.38);
    state.angle += delta * gearFactor * 1.15;
    door.style.setProperty("--door-angle", state.angle + "deg");
    state.flywheel = Math.min(100, state.flywheel + Math.abs(delta) * 0.32);
    state.gulp = Math.min(100, state.gulp + Math.abs(delta) * 0.22);
    if (manual && Math.abs(delta) > 2) {
      const people = Math.max(1, Math.floor(Math.abs(delta) / 35 * state.power * state.capacity));
      addVisitors(people, true);
      lastCrank = Date.now();
      showFloat("+" + people + " VISITORS");
    }
    if (velocity > 180) fling();
    render();
  };
  const pointerAngle = (event) => {
    const r = wrap.getBoundingClientRect();
    return Math.atan2(event.clientY - (r.top+r.height/2), event.clientX - (r.left+r.width/2)) * 180 / Math.PI;
  };
  wrap.addEventListener("pointerdown", (event) => {
    pointerDown = true; pointerId = event.pointerId;
    lastPointerAngle = pointerAngle(event);
    wrap.setPointerCapture(pointerId);
    ring.style.left = (event.clientX - wrap.getBoundingClientRect().left) + "px";
    ring.style.top = (event.clientY - wrap.getBoundingClientRect().top) + "px";
    render();
  });
  wrap.addEventListener("pointermove", (event) => {
    if (!pointerDown || event.pointerId !== pointerId) return;
    const next = pointerAngle(event);
    let delta = next - lastPointerAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    lastPointerAngle = next;
    ring.style.left = (event.clientX - wrap.getBoundingClientRect().left) + "px";
    ring.style.top = (event.clientY - wrap.getBoundingClientRect().top) + "px";
    crank(delta, true);
  });
  const endPointer = (event) => {
    if (event.pointerId !== pointerId) return;
    pointerDown = false; pointerId = null; lastPointerAngle = null; render();
  };
  wrap.addEventListener("pointerup", endPointer);
  wrap.addEventListener("pointercancel", endPointer);
  // The button remains a simple, accessible alternative to drawing circles.
  spinButton.addEventListener("click", () => {
    const amount = 35 * state.power * state.capacity;
    crank(amount, true);
  });
  const setAssist = (held) => {
    assistHeld = held && assist.checked;
    render();
  };
  assist.addEventListener("change", () => render());
  window.addEventListener("keydown", (event) => {
    if (event.code === "Space" && !event.repeat && !/INPUT|BUTTON|TEXTAREA/.test(document.activeElement.tagName)) {
      event.preventDefault(); setAssist(true);
    }
  });
  window.addEventListener("keyup", (event) => { if (event.code === "Space") setAssist(false); });
  window.addEventListener("blur", () => { pointerDown = false; assistHeld = false; rotationSpeed *= 0.5; render(); });
  $("buy-blades").addEventListener("click", () => {
    const cost = costs().blades; if (state.cash < cost) return;
    state.cash -= cost; state.power += 1; render(); save();
  });
  $("buy-motor").addEventListener("click", () => {
    const cost = costs().motor; if (state.cash < cost) return;
    state.cash -= cost; state.auto += 1; render(); save();
  });
  $("buy-lobby").addEventListener("click", () => {
    const cost = costs().lobby; if (state.cash < cost) return;
    state.cash -= cost; state.capacity += 1; render(); save();
  });
  boostButton.addEventListener("click", () => {
    if (boosted() || state.cash < 100) return;
    state.cash -= 100; state.boostUntil = Date.now() + 30000; render(); save();
  });
  $("reset-game").addEventListener("click", () => {
    if (!window.confirm("Reset your local door business and start over?")) return;
    state = fresh(); rotationSpeed = 0; save(); render(); door.style.setProperty("--door-angle", "0deg");
  });

  // Fixed-step simulation: flywheel coasts down, auto-drive contributes energy,
  // gulp charge releases a short crowd surge, and very high speed flings visitors.
  tickHandle = window.setInterval(() => {
    const now = performance.now();
    const dt = Math.min(0.1, (now-lastTick)/1000); lastTick = now;
    const activeAssist = assist.checked && assistHeld;
    if (activeAssist) {
      rotationSpeed = Math.min(maxSpeed(), rotationSpeed + maxSpeed() * 0.6 * dt);
      state.angle += rotationSpeed * dt * 0.35;
    } else if (state.auto > 0) {
      rotationSpeed = Math.min(maxSpeed(), rotationSpeed + state.auto * 8 * dt);
      state.angle += rotationSpeed * dt * 0.2;
    } else if (state.flywheel > 0.5) {
      rotationSpeed = Math.max(0, rotationSpeed - 34 * dt);
      state.angle += rotationSpeed * dt * 0.22;
      state.flywheel = Math.max(0, state.flywheel - 4.5 * dt);
    } else {
      rotationSpeed = Math.max(0, rotationSpeed - 90 * dt);
    }
    if (rotationSpeed > 0.5) {
      door.style.setProperty("--door-angle", state.angle + "deg");
      state.flywheel = Math.min(100, state.flywheel + rotationSpeed * dt * 0.012);
      state.gulp = Math.min(100, state.gulp + 3.3 * dt);
    }
    if (state.gulp >= 100) {
      state.gulp = 0;
      const crowd = Math.max(3, state.power * state.capacity * 3);
      addVisitors(crowd, false); showFloat("GULP! +" + crowd);
    }
    if (!pointerDown && !activeAssist && state.auto > 0) {
      addVisitors(state.auto * state.capacity * dt, false);
    }
    if (state.combo > 0 && now-lastCrank > 2200) state.combo = 0;
    if (Date.now() > state.boostUntil && state.boostUntil !== 0) state.boostUntil = 0;
    render();
  }, 100);
  render(); save();
})();