"""Fine tempo: fold an onset curve by the beat period and see how sharp the peak gets.
usage: python3 -I tempo.py <full.raw 8k mono> <bpm_lo> <bpm_hi>
prints best bpm (0.01 step) and the beat phase (s)
"""
import sys, struct, math

SR, HOP = 8000, 40            # 5 ms frames
FPS = SR / HOP
d = open(sys.argv[1], 'rb').read(); n = len(d) // 2
x = struct.unpack('<%dh' % n, d[:n * 2])
lo, hi = float(sys.argv[2]), float(sys.argv[3])

le = []
for i in range(0, n - HOP, HOP):
    s = 0
    for v in x[i:i + HOP]: s += v * v
    le.append(math.log10(s / HOP + 1))
nov = [max(0.0, le[i] - le[i - 1]) for i in range(1, len(le))]
nov = [0.0] + nov
# skip first/last 1.5 s (intro silence / ending)
a, b = int(1.5 * FPS), len(nov) - int(1.5 * FPS)

NB = 48
def score(bpm):
    p = 60.0 / bpm * FPS
    h = [0.0] * NB
    for i in range(a, b):
        ph = (i % p) / p
        h[int(ph * NB) % NB] += nov[i]
    sm = [h[k - 1] + h[k] + h[(k + 1) % NB] for k in range(NB)]
    k = max(range(NB), key=lambda j: sm[j])
    return sm[k] / (sum(h) * 3 / NB), k / NB * p / FPS

best = []
bpm = lo
while bpm <= hi + 1e-9:
    best.append((score(bpm)[0], bpm)); bpm += 0.1
best.sort(reverse=True)
c = best[0][1]
fine = []
bpm = c - 0.15
while bpm <= c + 0.15 + 1e-9:
    s, ph = score(bpm); fine.append((s, bpm, ph)); bpm += 0.01
fine.sort(reverse=True)
print('coarse top', ['%.1f:%.2f' % (b2, s) for s, b2 in best[:4]])
s, bpm, ph = fine[0]
print('bpm %.2f sharp %.2f beat %.4f phase %.3f' % (bpm, s, 60 / bpm, ph))
