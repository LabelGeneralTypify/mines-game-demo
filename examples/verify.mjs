// Rebuilds a finished board from a revealed server seed.
// Usage: node examples/verify.mjs "<server seed>" "<client seed>" <nonce> <mines> [sha256 commitment]
import { verifyRound } from "../src/mines.js";

const [serverSeed = "server seed", clientSeed = "client seed", nonce = "1", mines = "3", serverHash] = process.argv.slice(2);
const r = await verifyRound({ serverSeed, clientSeed, nonce: Number(nonce), mines: Number(mines), serverHash });

console.log("sha256(server seed):", r.hash);
if (r.hashOk !== null) console.log("matches commitment: ", r.hashOk ? "yes" : "NO");
console.log("mine tiles (draw order):", r.mines.join(", "));
const set = new Set(r.mines);
for (let row = 0; row < 5; row++) {
  console.log(Array.from({ length: 5 }, (_, c) => (set.has(row * 5 + c) ? "X" : ".")).join(" "));
}
