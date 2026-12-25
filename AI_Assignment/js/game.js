const ALL_COLORS = ["red", "green", "yellow", "blue"];
const DIAGONAL_PARTNER = { red: "yellow", yellow: "red", green: "blue", blue: "green" };
const HEX = {
  red: { main: "#ef3b3b", light: "#ff8c8c", dark: "#9e1414" },
  green: { main: "#16a34a", light: "#6ef09e", dark: "#0b5e2a" },
  yellow: { main: "#facc15", light: "#fff199", dark: "#a87900" },
  blue: { main: "#2563eb", light: "#8ab8ff", dark: "#11378f" },
};
const PIPS = {
  1: [4], 2: [0, 8], 3: [0, 4, 8],
  4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
};

const TRACK = [
  [6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],
  [1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],[8,14],
  [8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],
  [13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0],
];
const START_OFF = { red: 0, green: 13, yellow: 26, blue: 39 };
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const HOME_LANE = {
  red: [[7,1],[7,2],[7,3],[7,4],[7,5]],
  green: [[1,7],[2,7],[3,7],[4,7],[5,7]],
  yellow: [[7,13],[7,12],[7,11],[7,10],[7,9]],
  blue: [[13,7],[12,7],[11,7],[10,7],[9,7]],
};
const YARD_SLOTS = {
  red: [[1.5,1.5],[3.5,1.5],[1.5,3.5],[3.5,3.5]],
  green: [[1.5,10.5],[3.5,10.5],[1.5,12.5],[3.5,12.5]],
  yellow: [[10.5,10.5],[12.5,10.5],[10.5,12.5],[12.5,12.5]],
  blue: [[10.5,1.5],[12.5,1.5],[10.5,3.5],[12.5,3.5]],
};

let mode = "pvp";
let sides = [
  { name: "Player 1", isAi: false, colors: ["red", "yellow"], tokens: { red: [-1,-1,-1,-1], yellow: [-1,-1,-1,-1] } },
  { name: "Opponent", isAi: false, colors: ["green", "blue"], tokens: { green: [-1,-1,-1,-1], blue: [-1,-1,-1,-1] } },
];
let turn = 0;
let diceVal = 6;
let waitingMove = false;
let busy = false;
let paused = false;
let gameOver = false;
let soundOn = true;
let audioCtx = null;
let pawnMap = new Map();

function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
}

function tone(freq, dur = 0.08, type = "sine", peak = 0.11) {
  if (!soundOn) return;
  try {
    ensureAudio();
    const now = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(now);
    o.stop(now + dur + 0.02);
  } catch (_) {}
}

function playSoothingIntro() {
  [261.63, 329.63, 392.0, 493.88, 587.33].forEach((f, idx) => {
    setTimeout(() => tone(f, 1.9, "sine", 0.055), idx * 170);
  });
}

function showScreen(name) {
  document.getElementById("homeScreen").classList.remove("active");
  document.getElementById("setupScreen").classList.remove("active");
  document.getElementById("gameShell").classList.remove("visible");
  if (name === "game") {
    document.getElementById("gameShell").classList.add("visible");
  } else {
    document.getElementById(`${name}Screen`)?.classList.add("active");
  }
}

function openModal(id) { document.getElementById(id).classList.add("open"); }
function closeModal(id) { document.getElementById(id).classList.remove("open"); }

function showCallout(text) {
  const el = document.getElementById("callout");
  el.textContent = text;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 950);
}

function pawnSVG(colorKey, uid) {
  const c = HEX[colorKey];
  return `
    <svg viewBox="0 0 40 54" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="head-${uid}" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stop-color="${c.light}" />
          <stop offset="55%" stop-color="${c.main}" />
          <stop offset="100%" stop-color="${c.dark}" />
        </radialGradient>
        <linearGradient id="body-${uid}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${c.dark}" />
          <stop offset="35%" stop-color="${c.light}" />
          <stop offset="65%" stop-color="${c.main}" />
          <stop offset="100%" stop-color="${c.dark}" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="49" rx="13" ry="4" fill="rgba(0,0,0,0.34)" />
      <ellipse cx="20" cy="45" rx="12" ry="5" fill="#ffffff" stroke="${c.dark}" stroke-width="1.2" />
      <path d="M10 43 L16 20 L24 20 L30 43 Q20 48 10 43 Z" fill="url(#body-${uid})" stroke="#ffffff" stroke-width="1.2" />
      <circle cx="20" cy="14" r="11.5" fill="url(#head-${uid})" stroke="#ffffff" stroke-width="2" />
      <circle cx="20" cy="14" r="4.5" fill="rgba(255,255,255,0.88)" />
      <ellipse cx="15" cy="9.5" rx="3.2" ry="2" transform="rotate(-25 15 9.5)" fill="rgba(255,255,255,0.72)" />
    </svg>`;
}

function buildDice() {
  [0, 1].forEach((id) => {
    const box = document.getElementById(`dice${id}`);
    box.innerHTML = "";
    for (let i = 0; i < 9; i++) {
      const p = document.createElement("span");
      p.className = "pip";
      box.appendChild(p);
    }
    box.onclick = rollDice;
    setDice(id, 6);
  });
}

function setDice(id, val) {
  const active = new Set(PIPS[val] || []);
  document.querySelectorAll(`#dice${id} .pip`).forEach((p, i) => {
    p.classList.toggle("on", active.has(i));
  });
}

function drawBoardSVG() {
  const svg = document.getElementById("boardSvg");
  const S = 40;
  const el = (tag, attrs) => {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  svg.innerHTML = "";

  for (let r = 0; r < 15; r++) {
    for (let c = 0; c < 15; c++) {
      let fill = "#ffffff";
      if (r < 6 && c < 6) fill = HEX.red.main;
      else if (r < 6 && c > 8) fill = HEX.green.main;
      else if (r > 8 && c > 8) fill = HEX.yellow.main;
      else if (r > 8 && c < 6) fill = HEX.blue.main;
      svg.appendChild(el("rect", { x: c * S, y: r * S, width: S, height: S, fill, stroke: "#cbd5e1", "stroke-width": 1 }));
    }
  }

  const paintLane = (arr, color) => arr.forEach(([r, c]) =>
    svg.appendChild(el("rect", { x: c * S, y: r * S, width: S, height: S, fill: color, stroke: "#cbd5e1", "stroke-width": 1 }))
  );
  paintLane(HOME_LANE.red, HEX.red.main);
  paintLane(HOME_LANE.green, HEX.green.main);
  paintLane(HOME_LANE.yellow, HEX.yellow.main);
  paintLane(HOME_LANE.blue, HEX.blue.main);

  [[6,1,HEX.red.main],[1,8,HEX.green.main],[8,13,HEX.yellow.main],[13,6,HEX.blue.main]].forEach(([r,c,col]) =>
    svg.appendChild(el("rect", { x: c * S, y: r * S, width: S, height: S, fill: col, stroke: "#cbd5e1", "stroke-width": 1 }))
  );

  TRACK.forEach(([r, c], idx) => {
    if (SAFE.has(idx)) {
      const t = el("text", { x: c * S + 20, y: r * S + 26, "text-anchor": "middle", "font-size": 20, fill: "#475569" });
      t.textContent = "★";
      svg.appendChild(t);
    }
  });

  svg.appendChild(el("line", { x1: 120, y1: 120, x2: 480, y2: 480, stroke: "rgba(255,217,102,0.42)", "stroke-width": 4, "stroke-dasharray": "8 8" }));
  svg.appendChild(el("line", { x1: 480, y1: 120, x2: 120, y2: 480, stroke: "rgba(255,255,255,0.42)", "stroke-width": 4, "stroke-dasharray": "8 8" }));

  const yards = [[0, 0, HEX.red.main], [360, 0, HEX.green.main], [360, 360, HEX.yellow.main], [0, 360, HEX.blue.main]];
  yards.forEach(([x, y, col], yi) => {
    svg.appendChild(el("rect", { x: x + 28, y: y + 28, width: 184, height: 184, rx: 24, fill: "#ffffff", stroke: col, "stroke-width": 6 }));
    const key = ALL_COLORS[yi];
    YARD_SLOTS[key].forEach(([r, c]) => {
      svg.appendChild(el("circle", { cx: c * S, cy: r * S, r: 17, fill: "#f1f5f9", stroke: col, "stroke-width": 3 }));
    });
  });

  const cx = 300, cy = 300, x0 = 240, x1 = 360, y0 = 240, y1 = 360;
  [
    [`${x0},${y0} ${x0},${y1} ${cx},${cy}`, HEX.red.main],
    [`${x0},${y0} ${x1},${y0} ${cx},${cy}`, HEX.green.main],
    [`${x1},${y0} ${x1},${y1} ${cx},${cy}`, HEX.yellow.main],
    [`${x0},${y1} ${x1},${y1} ${cx},${cy}`, HEX.blue.main],
  ].forEach(([pts, fill]) => svg.appendChild(el("polygon", { points: pts, fill, stroke: "#ffffff", "stroke-width": 2 })));
}

function coordsPct(color, prog, ti) {
  let r, c;
  if (prog === -1) [r, c] = YARD_SLOTS[color][ti];
  else if (prog < 51) { [r, c] = TRACK[(START_OFF[color] + prog) % 52]; r += 0.5; c += 0.5; }
  else if (prog < 56) { [r, c] = HOME_LANE[color][prog - 51]; r += 0.5; c += 0.5; }
  else { r = 7.5; c = 7.5; }
  return [(c / 15) * 100, (r / 15) * 100];
}

function getLegalMoves(sideIdx, val) {
  const side = sides[sideIdx];
  const moves = [];
  side.colors.forEach((col) => {
    side.tokens[col].forEach((p, ti) => {
      if (p === 56) return;
      if (p === -1 ? val === 6 : p + val <= 56) moves.push({ col, ti });
    });
  });
  return moves;
}

function totalHome(side) {
  return side.colors.reduce((sum, col) => sum + side.tokens[col].filter((x) => x === 56).length, 0);
}

function totalTokens(side) {
  return side.colors.length * 4;
}

function trackIndex(color, prog) {
  if (prog < 0 || prog >= 51) return -1;
  return (START_OFF[color] + prog) % 52;
}

function captureOpponents(attackerSideIdx, attackerColor, destProg) {
  if (destProg < 0 || destProg >= 51) return false;
  const idx = trackIndex(attackerColor, destProg);
  if (SAFE.has(idx)) return false;

  let captured = false;
  sides.forEach((side, si) => {
    if (si === attackerSideIdx) return;
    side.colors.forEach((col) => {
      side.tokens[col] = side.tokens[col].map((prog) => {
        if (trackIndex(col, prog) === idx) {
          captured = true;
          return -1;
        }
        return prog;
      });
    });
  });
  return captured;
}

function initPawns() {
  const layer = document.getElementById("tokenLayer");
  layer.innerHTML = "";
  pawnMap.clear();
  sides.forEach((side, si) => {
    side.colors.forEach((col) => {
      for (let ti = 0; ti < 4; ti++) {
        const d = document.createElement("div");
        d.className = "pawn";
        d.innerHTML = pawnSVG(col, `${si}-${col}-${ti}`) + `<span class="count-badge" style="display:none;"></span>`;
        d.onclick = () => hopPawn(col, ti);
        layer.appendChild(d);
        pawnMap.set(`${col}-${ti}`, d);
      }
    });
  });
}

function renderPawns() {
  const legal = new Set(waitingMove && !busy ? getLegalMoves(turn, diceVal).map((m) => `${m.col}-${m.ti}`) : []);
  const bucket = new Map();

  sides.forEach((side) => {
    side.colors.forEach((col) => {
      side.tokens[col].forEach((prog, ti) => {
        const key = prog === -1 ? `y-${col}-${ti}` : `p-${prog}-${col}`;
        const list = bucket.get(key) || [];
        list.push({ col, ti, prog });
        bucket.set(key, list);
      });
    });
  });

  bucket.forEach((group) => {
    group.forEach(({ col, ti, prog }, idx) => {
      const el = pawnMap.get(`${col}-${ti}`);
      if (!el) return;
      const [baseX, baseY] = coordsPct(col, prog, ti);
      const spread = group.length > 1 ? (idx - (group.length - 1) / 2) * 1.9 : 0;
      el.style.left = `${baseX + spread}%`;
      el.style.top = `${baseY}%`;

      const badge = el.querySelector(".count-badge");
      if (group.length > 1 && idx === 0) {
        badge.style.display = "grid";
        badge.textContent = String(group.length);
      } else {
        badge.style.display = "none";
      }
      el.classList.toggle("can-move", legal.has(`${col}-${ti}`));
    });
  });
}

function updateSeatsUI() {
  [0, 1].forEach((i) => {
    const side = sides[i];
    document.getElementById(`seat${i}`).classList.toggle("active", turn === i);
    document.getElementById(`nm${i}`).textContent = side.name;
    document.getElementById(`hm${i}`).textContent = `Home ${totalHome(side)}/${totalTokens(side)}`;

    const av = document.getElementById(`av${i}`);
    av.style.background = HEX[side.colors[0]].main;
    av.querySelector("span").textContent = side.name.slice(0, 2).toUpperCase();
    if (side.colors[1]) {
      av.classList.add("dual");
      av.style.setProperty("--dual-color", HEX[side.colors[1]].main);
    } else {
      av.classList.remove("dual");
    }
  });
}

function buildSidesFromSetup() {
  const p1Name = document.getElementById("p1Name").value.trim() || "Player 1";
  const p2Name = document.getElementById("p2Name").value.trim() || (mode === "ai" ? "Royal AI" : "Opponent");
  const p1Color = document.getElementById("p1Color").value;
  const p2Color = document.getElementById("p2Color").value;
  const makeTokens = (colors) => Object.fromEntries(colors.map((c) => [c, [-1, -1, -1, -1]]));

  const c1 = [p1Color, DIAGONAL_PARTNER[p1Color]];
  const c2 = mode === "solo2" || p2Color === p1Color || p2Color === DIAGONAL_PARTNER[p1Color]
    ? (c1.includes("red") ? ["green", "blue"] : ["red", "yellow"])
    : [p2Color, DIAGONAL_PARTNER[p2Color]];

  sides = [
    { name: p1Name, isAi: false, colors: c1, tokens: makeTokens(c1) },
    { name: mode === "solo2" ? "Team B" : p2Name, isAi: mode === "ai", colors: c2, tokens: makeTokens(c2) },
  ];
}

function startMatch() {
  buildSidesFromSetup();
  turn = 0;
  diceVal = 6;
  waitingMove = false;
  busy = false;
  paused = false;
  gameOver = false;

  drawBoardSVG();
  initPawns();
  updateSeatsUI();
  setDice(0, 6);
  setDice(1, 6);
  renderPawns();
  document.getElementById("statusMsg").textContent = `${sides[turn].name}'s turn — roll the dice!`;
  document.getElementById("rollBtn").disabled = false;
  showScreen("game");
}

function nextTurn() {
  turn = (turn + 1) % 2;
  waitingMove = false;
  busy = false;
  updateSeatsUI();
  renderPawns();
  document.getElementById("statusMsg").textContent = `${sides[turn].name}'s turn`;
  document.getElementById("rollBtn").disabled = sides[turn].isAi;
  if (sides[turn].isAi) setTimeout(rollDice, 550);
}

function rollDice() {
  if (busy || waitingMove || paused || gameOver) return;
  busy = true;
  document.getElementById("rollBtn").disabled = true;

  const box = document.getElementById(`dice${turn}`);
  box.classList.add("rolling");
  tone(320, 0.06, "triangle", 0.08);

  let ticks = 0;
  const iv = setInterval(() => {
    setDice(turn, 1 + Math.floor(Math.random() * 6));
    if (++ticks >= 7) {
      clearInterval(iv);
      box.classList.remove("rolling");
      diceVal = 1 + Math.floor(Math.random() * 6);
      setDice(turn, diceVal);
      tone(520 + diceVal * 45, 0.1, "sine", 0.1);

      const legal = getLegalMoves(turn, diceVal);
      if (!legal.length) {
        document.getElementById("statusMsg").textContent = `Rolled ${diceVal} — no legal moves.`;
        setTimeout(nextTurn, 650);
        return;
      }
      if (legal.length === 1 || sides[turn].isAi) {
        const pick = sides[turn].isAi
          ? legal.find((m) => sides[turn].tokens[m.col][m.ti] === -1 && diceVal === 6) || legal[0]
          : legal[0];
        waitingMove = true;
        busy = false;
        hopPawn(pick.col, pick.ti);
        return;
      }
      waitingMove = true;
      busy = false;
      renderPawns();
      document.getElementById("statusMsg").textContent = `Rolled ${diceVal} — pick a highlighted queen.`;
    }
  }, 70);
}

function hopPawn(col, ti) {
  if (!waitingMove || busy || paused || gameOver) return;
  const side = sides[turn];
  if (!side.colors.includes(col)) return;
  const cur = side.tokens[col][ti];
  if (!getLegalMoves(turn, diceVal).some((m) => m.col === col && m.ti === ti)) return;

  waitingMove = false;
  busy = true;
  renderPawns();

  const steps = cur === -1 ? 1 : diceVal;
  let step = 0;

  const timer = setInterval(() => {
    if (paused) return;
    step++;
    side.tokens[col][ti] = cur === -1 ? 0 : cur + step;
    tone(420 + step * 35, 0.06, "sine", 0.08);
    renderPawns();

    if (step >= steps) {
      clearInterval(timer);
      const dest = side.tokens[col][ti];
      const captured = captureOpponents(turn, col, dest);
      if (captured) {
        const shell = document.getElementById("gameShell");
        shell.classList.add("shake");
        setTimeout(() => shell.classList.remove("shake"), 350);
        showCallout("CAPTURE!");
        tone(220, 0.22, "sawtooth", 0.09);
      }
      if (dest === 56) {
        showCallout("HOME!");
        tone(784, 0.22, "triangle", 0.12);
      }
      updateSeatsUI();

      if (totalHome(side) === totalTokens(side)) {
        gameOver = true;
        busy = false;
        document.getElementById("winMsg").textContent = `${side.name} brought all queens home!`;
        openModal("winModal");
        return;
      }

      if (diceVal === 6 || captured) {
        busy = false;
        document.getElementById("rollBtn").disabled = side.isAi;
        document.getElementById("statusMsg").textContent = `${side.name} earned a bonus roll!`;
        if (side.isAi) setTimeout(rollDice, 550);
      } else {
        nextTurn();
      }
    }
  }, 135);
}

function runIntro() {
  const bar = document.getElementById("introBar");
  const pct = document.getElementById("installPct");
  const stage = document.getElementById("installStage");
  const splash = document.getElementById("splashScreen");
  const stages = ["Unpacking board assets…", "Polishing gold crowns…", "Ready to play!"];
  let p = 0;

  const finish = () => {
    clearInterval(iv);
    bar.style.width = "100%";
    pct.textContent = "100%";
    splash.classList.add("done");
    showScreen("home");
  };

  const iv = setInterval(() => {
    p += Math.floor(Math.random() * 14) + 8;
    if (p >= 100) return finish();
    bar.style.width = `${p}%`;
    pct.textContent = `${p}%`;
    stage.textContent = stages[Math.min(2, Math.floor(p / 40))];
  }, 120);

  document.getElementById("skipIntroBtn").onclick = finish;
  document.getElementById("introSoundBtn").onclick = (e) => {
    soundOn = !soundOn;
    e.currentTarget.textContent = soundOn ? "♪ Chime On" : "♪ Muted";
    if (soundOn) playSoothingIntro();
  };
}

function bindEvents() {
  buildDice();
  document.getElementById("rollBtn").onclick = rollDice;

  document.getElementById("openSetupBtn").onclick = () => showScreen("setup");
  document.getElementById("setupHomeBtn").onclick = () => showScreen("home");
  document.getElementById("quickBtn").onclick = () => { mode = "pvp"; startMatch(); };
  document.getElementById("startBtn").onclick = startMatch;

  document.querySelectorAll("[data-theme]").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll("[data-theme]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.documentElement.dataset.theme = btn.dataset.theme;
    };
  });

  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll("[data-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      mode = btn.dataset.mode;
      const isSolo = mode === "solo2";
      document.getElementById("p2Section").classList.toggle("hidden", isSolo);
      document.getElementById("soloOpponentRow").classList.toggle("hidden", !isSolo);
    };
  });

  document.getElementById("homeBtn").onclick = () => openModal("backConfirmModal");
  document.getElementById("confirmLeaveBtn").onclick = () => { closeModal("backConfirmModal"); showScreen("setup"); };
  document.getElementById("confirmPauseBtn").onclick = () => { closeModal("backConfirmModal"); paused = true; openModal("pauseModal"); };
  document.getElementById("confirmCancelBtn").onclick = () => closeModal("backConfirmModal");

  document.getElementById("pauseBtn").onclick = () => { paused = true; openModal("pauseModal"); };
  document.getElementById("resumeBtn").onclick = () => { paused = false; closeModal("pauseModal"); };
  document.getElementById("restartBtn").onclick = () => { closeModal("pauseModal"); startMatch(); };
  document.getElementById("pauseHomeBtn").onclick = () => { closeModal("pauseModal"); showScreen("setup"); };

  document.getElementById("againBtn").onclick = () => { closeModal("winModal"); startMatch(); };
  document.getElementById("winHomeBtn").onclick = () => { closeModal("winModal"); showScreen("setup"); };

  document.getElementById("soundBtn").onclick = (e) => {
    soundOn = !soundOn;
    e.currentTarget.textContent = soundOn ? "♪ On" : "♪ Off";
    if (soundOn) tone(660, 0.08, "sine", 0.08);
  };
}

bindEvents();
runIntro();