import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  comb, survival, bustChance, multiplierHundredths, multiplierExact,
  sha256Hex, placeMines, verifyRound,
} from "../src/mines.js";

const vectors = JSON.parse(readFileSync(new URL("./vectors.json", import.meta.url)));

test("binomial coefficients", () => {
  assert.equal(comb(25, 12), 5200300n);
  assert.equal(comb(25, 13), 5200300n);
  assert.equal(comb(25, 0), 1n);
  assert.equal(comb(5, 6), 0n);
});

test("survival and bust chance, 3 mines", () => {
  assert.deepEqual(survival(3, 1), [22n, 25n]);
  assert.equal(bustChance(3, 0), 3 / 25);
  assert.equal(bustChance(3, 21), 3 / 4);
});

test("exact multiplier times survival is the return, every cell", () => {
  for (let m = 1; m <= 24; m++) {
    for (let k = 1; k <= 25 - m; k++) {
      const [num, den] = survival(m, k);
      const r = (Number(num) / Number(den)) * multiplierExact(m, k);
      assert.ok(Math.abs(r - 0.97) < 1e-9, `m=${m} k=${k} r=${r}`);
    }
  }
});

test("top multiplier: 12 mines, all 13 safe tiles = 0.97 x C(25,12)", () => {
  assert.equal(multiplierHundredths(12, 13), 504429100);
});

test("shown multipliers match the Python implementation", () => {
  for (const v of vectors.multipliers) {
    assert.equal(multiplierHundredths(v.mines, v.k), v.hundredths, `m=${v.mines} k=${v.k}`);
  }
});

test("SHA-256 commitment of 'server seed'", async () => {
  assert.equal(await sha256Hex("server seed"),
    "a4e53dc2f480b8fce6fe688b1317658b446299df23ad533394406427c8c19557");
});

test("mine placement matches the Python implementation", async () => {
  for (const v of vectors.placements) {
    const tiles = await placeMines(v.serverSeed, v.clientSeed, v.nonce, v.mines);
    assert.deepEqual(tiles, v.tiles, `${v.serverSeed}/${v.clientSeed}/${v.nonce}/${v.mines}`);
    assert.equal(new Set(tiles).size, v.mines);
  }
});

test("24 mines need three digests and still never repeat a tile", async () => {
  const t = await placeMines("server seed", "client seed", 1, 24);
  assert.equal(new Set(t).size, 24);
  assert.ok(t.every((x) => x >= 0 && x < 25));
});

test("verifier flags a wrong commitment", async () => {
  const ok = await verifyRound({ serverSeed: "server seed", clientSeed: "client seed", nonce: 1, mines: 3,
    serverHash: "a4e53dc2f480b8fce6fe688b1317658b446299df23ad533394406427c8c19557" });
  assert.equal(ok.hashOk, true);
  assert.deepEqual(ok.mines, [18, 15, 5]);
  const bad = await verifyRound({ serverSeed: "server seed!", clientSeed: "client seed", nonce: 1, mines: 3,
    serverHash: ok.hash });
  assert.equal(bad.hashOk, false);
});

test("placement is uniform: each tile holds a mine 3/25 of the time over 20,000 boards", async () => {
  const counts = new Array(25).fill(0);
  const N = 20000;
  for (let n = 0; n < N; n++) for (const t of await placeMines("uniformity", "check", n, 3)) counts[t]++;
  const expected = (N * 3) / 25; // 2400
  const chi2 = counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
  // 24 degrees of freedom, 0.1% critical value 51.18
  assert.ok(chi2 < 51.18, `chi2=${chi2.toFixed(2)}`);
});
