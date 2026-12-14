import {
  TILES, survival, bustChance, multiplierHundredths, formatX,
  sha256Hex, randomSeed, placeMines, verifyRound,
} from "./mines.js";

const $ = (id) => document.getElementById(id);
const pct = (x) => (100 * x).toFixed(1) + "%";

const state = {
  pair: null,        // { serverSeed, hash, nonce, rounds: [] }
  round: null,       // { mines, clientSeed, nonce, tiles: Set, order: [], opened: Set, over, boom }
  session: { rounds: 0, returned: 0 },
};

// ---------- setup ----------
for (let m = 1; m <= 24; m++) $("mines").add(new Option(String(m), String(m), m === 3, m === 3));
$("client").value = randomSeed(8);

const tiles = [];
for (let i = 0; i < TILES; i++) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "tile";
  b.dataset.i = i;
  b.setAttribute("role", "gridcell");
  b.addEventListener("click", () => onTile(i));
  $("board").append(b);
  tiles.push(b);
}

async function newPair() {
  const serverSeed = randomSeed(32);
  state.pair = { serverSeed, hash: await sha256Hex(serverSeed), nonce: 0, rounds: [] };
  $("commit").textContent = state.pair.hash;
  $("nonce").textContent = "0";
}

// ---------- round ----------
let starting = false;
async function startRound() {
  if (starting || (state.round && !state.round.over)) return;
  starting = true;
  const mines = Number($("mines").value);
  const clientSeed = $("client").value.trim() || randomSeed(8);
  $("client").value = clientSeed;
  const { serverSeed, nonce } = state.pair;
  const order = await placeMines(serverSeed, clientSeed, nonce, mines);
  state.round = { mines, clientSeed, nonce, order, tiles: new Set(order), opened: new Set(), over: false, boom: null };
  setLocked(true);
  $("status").textContent = `Round on nonce ${nonce}. ${mines} mine${mines > 1 ? "s" : ""} placed.`;
  starting = false;
  render();
}

async function onTile(i) {
  if (!state.round || state.round.over) await startRound();
  const r = state.round;
  if (r.over || r.opened.has(i)) return;
  if (r.tiles.has(i)) {
    r.boom = i;
    endRound(0, `Mine on tile ${i}. Round lost.`);
    return;
  }
  r.opened.add(i);
  if (r.opened.size === TILES - r.mines) {
    const x = multiplierHundredths(r.mines, r.opened.size);
    endRound(x / 100, `Board cleared at ${formatX(x)}.`);
    return;
  }
  render();
}

function cashOut() {
  const r = state.round;
  if (!r || r.over || r.opened.size === 0) return;
  const x = multiplierHundredths(r.mines, r.opened.size);
  endRound(x / 100, `Cashed out at ${formatX(x)} after ${r.opened.size} safe tile${r.opened.size > 1 ? "s" : ""}.`);
}

function endRound(ret, msg) {
  const r = state.round;
  r.over = true;
  state.session.rounds += 1;
  state.session.returned += ret;
  state.pair.rounds.push({ nonce: r.nonce, clientSeed: r.clientSeed, mines: r.mines, order: r.order, result: ret ? formatX(Math.round(ret * 100)) : "mine" });
  state.pair.nonce += 1;
  $("nonce").textContent = String(state.pair.nonce);
  $("status").textContent = msg;
  setLocked(false);
  render();
}

function setLocked(on) {
  $("mines").disabled = on;
  $("client").disabled = on;
  $("rotate").disabled = on;
  $("start").disabled = on;
}

// ---------- render ----------
function render() {
  const r = state.round;
  const mines = r ? r.mines : Number($("mines").value);
  const k = r ? r.opened.size : 0;
  const active = r && !r.over;

  tiles.forEach((b, i) => {
    b.className = "tile";
    b.disabled = false;
    b.innerHTML = "";
    if (r && r.opened.has(i)) {
      b.classList.add("safe");
      b.innerHTML = "<span aria-hidden='true'>◆</span>";
      b.setAttribute("aria-label", `Tile ${i}, safe`);
    } else if (r && r.over && r.tiles.has(i)) {
      b.classList.add(i === r.boom ? "boom" : "mine");
      b.innerHTML = "<span aria-hidden='true'>✕</span>";
      b.setAttribute("aria-label", `Tile ${i}, mine`);
    } else if (r && r.over) {
      b.classList.add("idle");
      b.setAttribute("aria-label", `Tile ${i}, safe, not opened`);
    } else {
      const risk = bustChance(mines, k);
      const next = formatX(multiplierHundredths(mines, k + 1));
      b.innerHTML = `<span class="risk">${pct(risk)}</span><span class="pay">${next}</span>`;
      b.setAttribute("aria-label", `Tile ${i}: ${pct(risk)} mine chance, ${next} if safe`);
    }
  });

  $("opened").textContent = String(k);
  if (active || !r) {
    $("bust").textContent = pct(bustChance(mines, k));
  } else {
    $("bust").textContent = "-";
  }
  const [num, den] = survival(mines, k);
  $("reach").textContent = k ? `${pct(Number(num) / Number(den))} (${num}/${den})` : "-";
  $("mult").textContent = k ? formatX(multiplierHundredths(mines, k)) : "-";
  $("cashout").disabled = !(active && k > 0);

  const s = state.session;
  $("s-rounds").textContent = String(s.rounds);
  $("s-avg").textContent = s.rounds ? (s.returned / s.rounds).toFixed(3) : "-";
}

// ---------- seeds and verifier ----------
async function rotate() {
  if (state.round && !state.round.over) return;
  const old = state.pair;
  await newPair();
  const body = $("history").tBodies[0];
  if (old.rounds.length && body.dataset.filled !== "1") { body.innerHTML = ""; body.dataset.filled = "1"; }
  const head = body.insertRow(0);
  head.className = "pair-row";
  const c = head.insertCell();
  c.colSpan = 5;
  c.innerHTML = `Server seed <code>${old.serverSeed}</code><br>commitment <code>${old.hash}</code> · ${old.rounds.length} round${old.rounds.length === 1 ? "" : "s"}`;
  let pos = 1;
  for (const rd of old.rounds) {
    const v = await verifyRound({ serverSeed: old.serverSeed, serverHash: old.hash, clientSeed: rd.clientSeed, nonce: rd.nonce, mines: rd.mines });
    const same = v.hashOk && v.mines.join() === rd.order.join();
    const row = body.insertRow(pos++);
    row.innerHTML = `<td>${rd.nonce}</td><td>${rd.mines}</td><td>${rd.result}</td><td>${rd.order.join(", ")}</td><td class="${same ? "ok" : "bad"}">${same ? "match" : "MISMATCH"}</td>`;
  }
  const f = $("vform");
  const last = old.rounds.at(-1);
  if (last) {
    f.serverSeed.value = old.serverSeed;
    f.serverHash.value = old.hash;
    f.clientSeed.value = last.clientSeed;
    f.nonce.value = last.nonce;
    f.mines.value = last.mines;
    await runVerify();
  }
  state.round = null;
  $("status").textContent = `Server seed revealed. New pair, nonce 0.`;
  render();
}

async function runVerify(e) {
  e?.preventDefault();
  const f = $("vform");
  const mines = Number(f.mines.value);
  const out = $("vout");
  if (!(mines >= 1 && mines <= 24)) { out.textContent = "Mines must be 1 to 24."; return; }
  const v = await verifyRound({
    serverSeed: f.serverSeed.value, serverHash: f.serverHash.value || null,
    clientSeed: f.clientSeed.value, nonce: Number(f.nonce.value), mines,
  });
  const set = new Set(v.mines);
  const grid = Array.from({ length: TILES }, (_, i) => `<span class="${set.has(i) ? "m" : ""}">${i}</span>`).join("");
  const hashLine = v.hashOk === null ? "" :
    `<p class="${v.hashOk ? "ok" : "bad"}">${v.hashOk ? "SHA-256 of the seed matches the commitment." : "SHA-256 of the seed does NOT match the commitment."}</p>`;
  out.innerHTML = `${hashLine}<p>sha256: <code>${v.hash}</code></p><p>Mine tiles in draw order: <strong>${v.mines.join(", ")}</strong></p><div class="mini">${grid}</div>`;
}

// ---------- wire up ----------
$("start").addEventListener("click", startRound);
$("cashout").addEventListener("click", cashOut);
$("rotate").addEventListener("click", rotate);
$("mines").addEventListener("change", render);
$("vform").addEventListener("submit", runVerify);

await newPair();
render();
runVerify();
