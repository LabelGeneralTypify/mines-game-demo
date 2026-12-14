// Plays seeded rounds with a fixed "open k tiles, then cash out" plan
// and compares the average return with 0.97.
// Usage: node examples/simulate.mjs [rounds] [mines] [k]
import { placeMines, multiplierHundredths, survival, returnAtShown } from "../src/mines.js";

const rounds = Number(process.argv[2] ?? 100000);
const mines = Number(process.argv[3] ?? 3);
const k = Number(process.argv[4] ?? 5);
const order = [12, 6, 7, 8, 11, 13, 16, 17, 18, 0, 1, 2, 3, 4, 5, 9, 10, 14, 15, 19, 20, 21, 22, 23, 24];

let paid = 0, wins = 0;
const shown = multiplierHundredths(mines, k) / 100;
for (let n = 0; n < rounds; n++) {
  const board = new Set(await placeMines("simulation-server-seed", "simulation-client-seed", n, mines));
  if (order.slice(0, k).every((t) => !board.has(t))) { wins++; paid += shown; }
}
const [num, den] = survival(mines, k);
console.log(`${rounds} rounds, ${mines} mine${mines > 1 ? "s" : ""}, cash out after ${k} safe tile${k > 1 ? "s" : ""} at x${shown.toFixed(2)}`);
console.log(`survived: ${(100 * wins / rounds).toFixed(2)}%  (exact ${(100 * Number(num) / Number(den)).toFixed(2)}%)`);
console.log(`return per 1: ${(paid / rounds).toFixed(4)}  (exact at shown multiplier ${returnAtShown(mines, k).toFixed(4)})`);
