"""Second implementation in plain Python. Writes test/vectors.json for the JS tests."""
import hashlib
import hmac
import json
from fractions import Fraction
from math import comb, floor
from pathlib import Path


def numbers(server_seed, client_seed, nonce):
    round_ = 0
    while True:
        msg = f"{client_seed}:{nonce}:{round_}".encode()
        digest = hmac.new(server_seed.encode(), msg, hashlib.sha256).digest()
        for i in range(0, 32, 4):
            yield Fraction(int.from_bytes(digest[i:i + 4], "big"), 2**32)
        round_ += 1


def mine_tiles(server_seed, client_seed, nonce, mines, tiles=25):
    left = list(range(tiles))
    gen = numbers(server_seed, client_seed, nonce)
    return [left.pop(floor(next(gen) * len(left))) for _ in range(mines)]


def multiplier_hundredths(mines, k, tiles=25, rtp_pct=97):
    if k == 0:
        return 100
    return floor(Fraction(rtp_pct) * comb(tiles, k) / comb(tiles - mines, k))


seeds = [
    ("server seed", "client seed", 1),
    ("demo-games-server-seed", "demo-games-client-seed", 0),
    ("mines-demo-server", "my-client-seed", 42),
]
placements = []
for s, c, n in seeds:
    for m in (1, 3, 5, 10, 24):
        placements.append({"serverSeed": s, "clientSeed": c, "nonce": n, "mines": m,
                           "serverHash": hashlib.sha256(s.encode()).hexdigest(),
                           "tiles": mine_tiles(s, c, n, m)})

multipliers = [{"mines": m, "k": k, "hundredths": multiplier_hundredths(m, k)}
               for m in range(1, 25) for k in range(0, 26 - m)]

out = {"placements": placements, "multipliers": multipliers}
path = Path(__file__).resolve().parent.parent / "test" / "vectors.json"
path.write_text(json.dumps(out, indent=1) + "\n")
print(f"{len(placements)} placements, {len(multipliers)} multipliers -> {path.name}")
print("server seed / client seed / nonce 1, 3 mines:", placements[1]["tiles"])
