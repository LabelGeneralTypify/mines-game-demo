// Mines math and seeded mine placement. No dependencies.
// Runs in any modern browser and in Node 20+ (both expose globalThis.crypto.subtle).

export const TILES = 25;
export const DEFAULT_RTP_PCT = 97;

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();

/** Binomial coefficient C(n, k) as a BigInt. */
export function comb(n, k) {
  if (k < 0 || k > n) return 0n;
  k = Math.min(k, n - k);
  let r = 1n;
  for (let i = 1; i <= k; i++) r = (r * BigInt(n - k + i)) / BigInt(i);
  return r;
}

/** Chance of opening k safe tiles in a row: C(n - m, k) / C(n, k), as [num, den]. */
export function survival(mines, k, tiles = TILES) {
  return [comb(tiles - mines, k), comb(tiles, k)];
}

/** Chance that the next click hits a mine after k safe tiles: m / (n - k). */
export function bustChance(mines, k, tiles = TILES) {
  return mines / (tiles - k);
}

/**
 * Multiplier after k safe tiles, in hundredths, rounded down:
 * floor(rtp% * C(n, k) / C(n - m, k)). 97% and 3 mines, k = 1 gives 110 (x1.10).
 */
export function multiplierHundredths(mines, k, tiles = TILES, rtpPct = DEFAULT_RTP_PCT) {
  if (k === 0) return 100;
  const [num, den] = survival(mines, k, tiles);
  return Number((BigInt(rtpPct) * den) / num);
}

/** Exact multiplier before rounding, as a float. */
export function multiplierExact(mines, k, tiles = TILES, rtpPct = DEFAULT_RTP_PCT) {
  const [num, den] = survival(mines, k, tiles);
  return (rtpPct / 100) * (Number(den) / Number(num));
}

/** Expected return per 1 unit if you always cash out after k safe tiles, using the shown multiplier. */
export function returnAtShown(mines, k, tiles = TILES, rtpPct = DEFAULT_RTP_PCT) {
  const [num, den] = survival(mines, k, tiles);
  return (Number(num) / Number(den)) * (multiplierHundredths(mines, k, tiles, rtpPct) / 100);
}

export function formatX(hundredths) {
  return "x" + (hundredths / 100).toFixed(2);
}

function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(text) {
  return toHex(await subtle.digest("SHA-256", enc.encode(text)));
}

export function randomSeed(bytes = 32) {
  const a = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(a);
  return toHex(a);
}

/** HMAC-SHA256(key = serverSeed, message = `${clientSeed}:${nonce}:${round}`). */
export async function hmacDigest(serverSeed, clientSeed, nonce, round) {
  const key = await subtle.importKey("raw", enc.encode(serverSeed), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await subtle.sign("HMAC", key, enc.encode(`${clientSeed}:${nonce}:${round}`)));
}

/**
 * Yields 32-bit numbers from consecutive digests, eight per digest, big-endian.
 * Each one divided by 2^32 is the float in [0, 1) that picks a tile.
 */
export async function* uint32Stream(serverSeed, clientSeed, nonce) {
  for (let round = 0; ; round++) {
    const d = await hmacDigest(serverSeed, clientSeed, nonce, round);
    for (let i = 0; i < 32; i += 4) {
      yield ((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3]) >>> 0;
    }
  }
}

/**
 * Mine tiles in draw order. Tiles are 0..24, left to right, top to bottom.
 * Each number picks floor(float * tilesLeft) from the tiles still free, and that tile is removed.
 */
export async function placeMines(serverSeed, clientSeed, nonce, mines, tiles = TILES) {
  if (!(mines >= 1 && mines < tiles)) throw new RangeError(`mines must be 1..${tiles - 1}`);
  const left = Array.from({ length: tiles }, (_, i) => i);
  const out = [];
  for await (const u of uint32Stream(serverSeed, clientSeed, nonce)) {
    const idx = Math.floor((u * left.length) / 2 ** 32); // exact: u * 25 < 2^53
    out.push(left.splice(idx, 1)[0]);
    if (out.length === mines) break;
  }
  return out;
}

/** Recompute a finished round from the revealed seed. */
export async function verifyRound({ serverSeed, serverHash, clientSeed, nonce, mines }) {
  const hash = await sha256Hex(serverSeed);
  const tiles = await placeMines(serverSeed, clientSeed, nonce, mines);
  return {
    hash,
    hashOk: serverHash ? hash === serverHash.trim().toLowerCase() : null,
    mines: tiles,
  };
}
