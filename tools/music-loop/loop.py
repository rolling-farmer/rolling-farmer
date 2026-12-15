"""Loop points on an exact beat grid.
usage: python3 -I loop.py <low.raw> <full.raw> <bpm> <phase> <start_lo> <start_hi> <end_max> <min_len>
  beats are at phase + k*60/bpm. A loop is a whole number of 4-bar blocks (16 beats).
  end_max: the 4 beats after the loop end must finish before this time (keeps the ending out).
Score = envelope correlation (low band + full band) of 4 beats before/after start vs end.
"""
import sys, struct, math

SR, HOP = 8000, 40
FPS = SR / HOP

def load(p):
    d = open(p, 'rb').read(); n = len(d) // 2
    return struct.unpack('<%dh' % n, d[:n * 2])

lowx, fullx = load(sys.argv[1]), load(sys.argv[2])
bpm, phase, s_lo, s_hi, end_max, min_len = map(float, sys.argv[3:9])
P = 60.0 / bpm

def env(x):
    out = []
    for i in range(0, len(x) - HOP, HOP):
        s = 0
        for v in x[i:i + HOP]: s += v * v
        out.append(math.log10(s / HOP + 1))
    return out

EL, EF = env(lowx), env(fullx)

def corr(p, q):
    m = min(len(p), len(q))
    p, q = p[:m], q[:m]
    mp, mq = sum(p) / m, sum(q) / m
    num = sum((a - mp) * (b - mq) for a, b in zip(p, q))
    den = math.sqrt(sum((a - mp) ** 2 for a in p) * sum((b - mq) ** 2 for b in q)) + 1e-9
    return num / den

W = int(4 * P * FPS)
def win(E, t):
    c = int(round(t * FPS)); return E[c - W:c + W]

def seam(ts, te):
    return corr(win(EL, ts), win(EL, te)) + corr(win(EF, ts), win(EF, te))

beats = []
k = 0
while phase + k * P < len(EF) / FPS:
    beats.append(phase + k * P); k += 1

res = []
for i, ts in enumerate(beats):
    if not (s_lo <= ts <= s_hi): continue
    for j in range(i + 16, len(beats), 16):
        te = beats[j]
        if te - ts < min_len or te + 4 * P > end_max: continue
        best = max((seam(ts, te + d / FPS), te + d / FPS) for d in range(-10, 11))
        res.append((best[0], (j - i) // 4, ts, best[1]))
res.sort(reverse=True)
for r in res[:8]:
    print('score %.3f bars %d start %.4f end %.4f len %.2f' % (r[0], r[1], r[2], r[3], r[3] - r[2]))

# sample-level refine of the best (waveform, +-8 ms) using 1 beat after the seam
sc, bars, ts, te = res[0]
a = int(ts * SR); L = int(P * SR); ref = fullx[a:a + L]
bw = max((sum(p * q for p, q in zip(ref, fullx[int(te * SR) + d:int(te * SR) + d + L])), d) for d in range(-64, 65, 2))
te2 = (int(te * SR) + bw[1]) / SR
seg = fullx[int(te2 * SR):int(te2 * SR) + L]
nc = sum(p * q for p, q in zip(ref, seg)) / math.sqrt(sum(p * p for p in ref) * sum(q * q for q in seg) + 1e-9)
print('BEST loopStart %.4f loopEnd %.4f bars %d (grid len %.4f, actual %.4f, wave corr %.2f)' % (ts, te2, bars, bars * 4 * P, te2 - ts, nc))
