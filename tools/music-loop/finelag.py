"""transient alignment at 1 ms: python3 -I finelag.py full.raw bpm start,end ..."""
import sys, struct, math
SR = 8000; H = 8  # 1 ms
d = open(sys.argv[1], 'rb').read(); n = len(d) // 2; x = struct.unpack('<%dh' % n, d[:n * 2])
P = 60 / float(sys.argv[2])
def nov(t0, t1):
    a, b = int(t0 * SR), int(t1 * SR)
    le = []
    for i in range(a, b, H):
        s = 0
        for v in x[i:i + 4 * H]: s += v * v   # 4 ms energy, 1 ms hop
        le.append(math.log10(s / (4 * H) + 1))
    nv = [max(0.0, le[i] - le[i - 3]) for i in range(3, len(le))]
    return nv
for pair in sys.argv[3:]:
    ts, te = map(float, pair.split(','))
    A = nov(ts - 4 * P, ts + 4 * P)
    prof = []
    for lag in range(-60, 61):
        B = nov(te - 4 * P + lag / 1000, te + 4 * P + lag / 1000)
        m = min(len(A), len(B))
        ma, mb = sum(A[:m]) / m, sum(B[:m]) / m
        c = sum((p - ma) * (q - mb) for p, q in zip(A[:m], B[:m])) / math.sqrt(sum((p - ma) ** 2 for p in A[:m]) * sum((q - mb) ** 2 for q in B[:m]) + 1e-12)
        prof.append((c, lag))
    best = max(prof)
    top = sorted(prof, reverse=True)[:5]
    print(pair, 'best lag %+d ms corr %.3f' % (best[1], best[0]), 'top', ['%+d:%.2f' % (l, c) for c, l in top], 'at0 %.2f' % prof[60][0])
