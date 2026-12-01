const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav");

if (menuButton && nav) {
  menuButton.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });
  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Open navigation");
    });
  });
}

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();

// Small playable incremental door game. Progress is stored only in this browser.
(() => {
  const $ = (id) => document.getElementById(id);
  const game = $("spin-button");
  if (!game) return;

  const SAVE_KEY = "round-round-door-save-v1";
  const fresh = () => ({ cash: 0, visitors: 0, spins: 0, power: 1, auto: 0, capacity: 1, angle: 0 });
  let state = fresh();

  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (saved && typeof saved === "object") {
      for (const key of Object.keys(fresh())) {
        if (Number.isFinite(saved[key]) && saved[key] >= 0) state[key] = saved[key];
      }
    }
  } catch (_) { /* Ignore invalid or unavailable local saves. */ }

  const costs = () => ({
    blades: Math.floor(25 * Math.pow(1.65, state.power - 1)),
    motor: Math.floor(60 * Math.pow(1.85, state.auto)),
    lobby: Math.floor(80 * Math.pow(1.7, state.capacity - 1))
  });
  const format = (n) => Math.floor(n).toLocaleString();
  const save = () => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (_) {}
  };
  const render = () => {
    const c = costs();
    $("cash-stat").textContent = format(state.cash);
    $("visitor-stat").textContent = format(state.visitors);
    $("spin-stat").textContent = format(state.spins);
    $("rate-stat").innerHTML = format(state.auto * state.capacity) + "<span>/s</span>";
    $("blade-cost").textContent = format(c.blades);
    $("motor-cost").textContent = format(c.motor);
    $("lobby-cost").textContent = format(c.lobby);
    $("blade-desc").textContent = "Level " + state.power + " · " + state.power + " visitor(s) per tap";
    $("motor-desc").textContent = "Level " + state.auto + " · " + (state.auto * state.capacity) + " visitors / sec";
    $("lobby-desc").textContent = "Level " + state.capacity + " · " + state.capacity + " visitor(s) per rotation";
    $("buy-blades").disabled = state.cash < c.blades;
    $("buy-motor").disabled = state.cash < c.motor;
    $("buy-lobby").disabled = state.cash < c.lobby;
    const milestone = Math.ceil((state.visitors + 1) / 100) * 100;
    $("milestone-label").textContent = format(milestone) + " VISITORS";
    $("milestone-fill").style.width = ((state.visitors % 100) / 100 * 100) + "%";
  };
  const earn = (people, manual = false) => {
    state.visitors += people;
    state.cash += people;
    if (manual) state.spins += 1;
    state.angle += manual ? 135 : 28;
    $("game-door").style.transform = "rotate(" + state.angle + "deg)";
    const floater = $("game-float");
    floater.textContent = "+" + people + (people === 1 ? " VISITOR" : " VISITORS");
    floater.classList.remove("show");
    void floater.offsetWidth;
    floater.classList.add("show");
    render();
    save();
  };

  game.addEventListener("click", () => earn(state.power * state.capacity, true));
  $("buy-blades").addEventListener("click", () => {
    const cost = costs().blades;
    if (state.cash < cost) return;
    state.cash -= cost; state.power += 1; render(); save();
  });
  $("buy-motor").addEventListener("click", () => {
    const cost = costs().motor;
    if (state.cash < cost) return;
    state.cash -= cost; state.auto += 1; render(); save();
  });
  $("buy-lobby").addEventListener("click", () => {
    const cost = costs().lobby;
    if (state.cash < cost) return;
    state.cash -= cost; state.capacity += 1; render(); save();
  });
  $("reset-game").addEventListener("click", () => {
    if (!window.confirm("Reset your local door business and start over?")) return;
    state = fresh(); save(); render();
    $("game-door").style.transform = "rotate(0deg)";
  });

  window.setInterval(() => {
    if (state.auto > 0) earn(state.auto * state.capacity, false);
  }, 1000);
  render();
  save();
})();