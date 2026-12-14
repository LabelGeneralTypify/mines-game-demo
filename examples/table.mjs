// Prints the probability overlay for one mine count, row by row.
// Usage: node examples/table.mjs [mines] [rows]
import { survival, bustChance, multiplierHundredths, formatX, returnAtShown } from "../src/mines.js";

const mines = Number(process.argv[2] ?? 3);
const rows = Number(process.argv[3] ?? 10);
const pct = (x, d = 2) => (100 * x).toFixed(d) + "%";

console.log(`25 tiles, ${mines} mine${mines > 1 ? "s" : ""}, multipliers at a 97% return, shown rounded down`);
console.log("safe | next click is a mine | chance to get here | shown | return at shown");
for (let k = 1; k <= Math.min(rows, 25 - mines); k++) {
  const [num, den] = survival(mines, k);
  console.log(
    [String(k).padStart(4),
     pct(bustChance(mines, k - 1)).padStart(20),
     pct(Number(num) / Number(den), 4).padStart(18),
     formatX(multiplierHundredths(mines, k)).padStart(9),
     returnAtShown(mines, k).toFixed(4).padStart(15)].join(" | "));
}
