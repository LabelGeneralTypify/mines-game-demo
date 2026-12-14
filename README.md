# Mines Game Demo

A free mines game demo on a 5x5 board that runs in the browser with no stake and no sign-up. Every hidden tile shows the chance that it hides a mine and the multiplier you reach if it turns out safe, and each round can be rebuilt afterwards from its seeds.

![Mines game demo: a 5x5 board with opened safe tiles and a rising multiplier curve](assets/banner.webp)

18+. The demo uses no money. Gambling involves risk, so set a limit before you play anywhere for real.

Updated 14 December 2026.

## Play the demo

Open **[labelgeneraltypify.github.io/mines-game-demo](https://labelgeneraltypify.github.io/mines-game-demo/)**, pick 1 to 24 mines and click any tile. The first click starts the round. After each safe tile you can cash out or keep going; a mine ends the round and shows where all the mines were.

The page is a single `index.html` with plain ES modules, so GitHub Pages serves it as is. There is nothing to build or install.

| On the page | What it tells you |
|---|---|
| Red figure on a tile | Chance that this tile is a mine, mines / hidden tiles |
| Cyan figure on a tile | Multiplier you reach if this tile is safe |
| Chance of getting this far | Probability of the safe tiles you have already opened |
| Average return per round | Total of your cash-out multipliers divided by rounds played, next to the 0.97 the multipliers are built on |

## Probability on every tile

Mines are placed before your first click and every layout is equally likely, so no tile is safer than another. All hidden tiles always show the same two numbers. With `m` mines on `n` tiles and `k` safe tiles already open:

```
next click is a mine     = m / (n - k)
chance to reach k safe   = C(n - m, k) / C(n, k)
```

For 3 mines the overlay reads like this (output of `node examples/table.mjs 3 10`):

| Safe tiles | Next click is a mine | Chance to get here | Shown multiplier | Return at shown |
|---:|---:|---:|---:|---:|
| 1 | 12.00% | 88.0000% | x1.10 | 0.9680 |
| 2 | 12.50% | 77.0000% | x1.25 | 0.9625 |
| 3 | 13.04% | 66.9565% | x1.44 | 0.9642 |
| 4 | 13.64% | 57.8261% | x1.67 | 0.9657 |
| 5 | 14.29% | 49.5652% | x1.95 | 0.9665 |
| 6 | 15.00% | 42.1304% | x2.30 | 0.9690 |
| 7 | 15.79% | 35.4783% | x2.73 | 0.9686 |
| 8 | 16.67% | 29.5652% | x3.28 | 0.9697 |
| 9 | 17.65% | 24.3478% | x3.98 | 0.9690 |
| 10 | 18.75% | 19.7826% | x4.90 | 0.9693 |

The bust chance creeps up with each click because the mines stay put while the pool of hidden tiles shrinks. With 3 mines, the 22nd and last safe tile is picked from 4 hidden tiles, 3 of them mines.

## Multiplier formula

The demo prices each step at a 97% return:

```
multiplier(k) = 0.97 x C(n, k) / C(n - m, k)
```

A fair price would be `1 / P(k)`. Multiplying by 0.97 keeps 3% of every stake on average, whatever mine count you choose and whenever you cash out: the exact multiplier times the chance of reaching it is 0.97 in every one of the 300 cells of the 25-tile table, and the tests check all of them.

The screen shows the multiplier rounded down to the hundredth, computed on BigInt so a value never tips over a boundary by float error. Rounding down costs a little, which is why the last column of the table sits slightly under 0.97. The fifth safe tile with 3 mines is worth 1.957 unrounded and shows as x1.95. Clearing the board with 12 mines pays `0.97 x C(25, 12) = 0.97 x 5,200,300 = x5,044,291`.

A simulation through the same seeded placement agrees (`node examples/simulate.mjs`):

```
100000 rounds, 3 mines, cash out after 5 safe tiles at x1.95
survived: 49.38%  (exact 49.57%)
return per 1: 0.9630  (exact at shown multiplier 0.9665)
```

More mines do not improve the deal. One mine and one safe tile pays x1.01 with a 96% chance; 24 mines and one safe tile pays x24.25 with a 4% chance. Both return 0.97 before rounding. To see how those settings feel over a session of 100 rounds, with demo credits and a running balance, try the [free mines game with live odds on every tile](https://labelgeneraltypify.github.io/provably-fair-guide/mines-game-free/?utm_source=github&utm_medium=readme&utm_campaign=LabelGeneralTypify).

## Verify a round

Mine placement follows a layout many provably fair games publish:

1. Before you play, the page shows the SHA-256 hash of a random 32-byte server seed. The seed itself stays hidden.
2. You set the client seed. Each round uses the next nonce, starting at 0.
3. HMAC-SHA256 ([RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html)) is computed with the server seed as key over `client_seed:nonce:round`, from round 0 upwards.
4. Every 4 bytes of the digest, read big-endian and divided by 2^32, give a number from 0 to 1. The first picks one of the 25 tiles, that tile is removed, the next picks from the 24 left, until all mines are placed. Tiles are numbered 0 to 24, left to right and top to bottom.

Press **Reveal server seed** to close the pair. Every round you played on it is recomputed in the table under the verifier and marked `match` or `MISMATCH`, and the last one is loaded into the form. You can also paste any revealed seed by hand:

```bash
node examples/verify.mjs "server seed" "client seed" 1 3 a4e53dc2f480b8fce6fe688b1317658b446299df23ad533394406427c8c19557
```

```
sha256(server seed): a4e53dc2f480b8fce6fe688b1317658b446299df23ad533394406427c8c19557
matches commitment:  yes
mine tiles (draw order): 18, 15, 5
. . . . .
X . . . .
. . . . .
X . . X .
. . . . .
```

A matching hash means the board was fixed before your clicks. It says nothing about the price: a provably fair round still pays 0.97 per 1 on average. Sites that take real stakes often order the message differently or use another shuffle, so their own fairness page decides which formula applies. How to check a real game's multipliers against its published return is covered in [is the mines gambling game fair, and who has the edge](https://labelgeneraltypify.github.io/provably-fair-guide/mines-gambling-game/?utm_source=github&utm_medium=readme&utm_campaign=LabelGeneralTypify).

## Run locally

Requires Node 20 or later for the tests and any static server for the page.

```bash
git clone https://github.com/LabelGeneralTypify/mines-game-demo.git
cd mines-game-demo
npm test                      # 10 tests, no dependencies
npm run table -- 5 6          # overlay for 5 mines, first 6 tiles
npm run simulate -- 100000 3 5
npm run serve                 # python3 -m http.server 8000, then open localhost:8000
```

Opening `index.html` straight from disk will not work, because browsers block ES modules on `file://` URLs.

| Path | Contents |
|---|---|
| `index.html`, `style.css` | The page |
| `src/mines.js` | Probability, multipliers, SHA-256, HMAC placement, verifier. Same file in the browser and in Node |
| `src/app.js` | Board, session panel, seed rotation |
| `test/mines.test.mjs` | `node:test` suite |
| `test/vectors.json` | 15 placements and 324 multipliers from `tools/make_vectors.py`, a separate Python implementation with exact fractions |
| `examples/` | `table.mjs`, `verify.mjs`, `simulate.mjs` |

`npm test` prints (timings trimmed):

```
✔ binomial coefficients
✔ survival and bust chance, 3 mines
✔ exact multiplier times survival is the return, every cell
✔ top multiplier: 12 mines, all 13 safe tiles = 0.97 x C(25,12)
✔ shown multipliers match the Python implementation
✔ SHA-256 commitment of 'server seed'
✔ mine placement matches the Python implementation
✔ 24 mines need three digests and still never repeat a tile
✔ verifier flags a wrong commitment
✔ placement is uniform: each tile holds a mine 3/25 of the time over 20,000 boards
ℹ tests 10
ℹ pass 10
```

The JavaScript is checked against the Python file, so a mistake would have to be made the same way in both languages to pass. Hashing uses the Web Crypto API ([SubtleCrypto](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto)), which browsers and Node both provide.

## FAQ

### Is this mines game demo free?

Yes. It runs entirely in your browser with no stake, no account and no download. Nothing you click is sent anywhere, and the multipliers are just numbers on the screen.

### Can a mines game demo predict where the mines are?

No. The overlay shows probabilities, and they are identical for every hidden tile. The mines come from a server seed you only see as a hash until you reveal it, so the board cannot be read from the screen in advance.

### Which mine count gives the best odds in a mines game?

None. Each setting trades a lower chance of surviving for a higher multiplier by exactly the same factor, so every mine count and every cash-out point is worth 0.97 per 1 before rounding. The choice changes how much a session swings, not what it returns on average.

### How do I check that a mines round was not changed after I clicked?

Save the SHA-256 commitment shown before play, reveal the server seed when you are done, and recompute: the hash of the seed must equal the commitment, and the seeds must rebuild the same mine tiles. The verifier section and `examples/verify.mjs` do both.

### Why does the shown multiplier differ from other mines tables by 0.01?

This demo rounds down to the hundredth. Tables that round to the nearest hundredth show x1.96 where this one shows x1.95 for the fifth safe tile with 3 mines, because the exact value is 1.957.

## License

MIT, see [LICENSE](LICENSE).
