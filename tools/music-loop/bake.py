"""bake a 20 ms crossfade before loopEnd so the jump back to loopStart has no click.
usage: python3 -I bake.py in.raw(s16le stereo 44.1k) out.raw ts te tail_s
prints the exact loop points in seconds (sample frames / 44100)"""
import sys, struct
SR = 44100; F = int(0.020 * SR)
src, dst = sys.argv[1], sys.argv[2]
ts, te, tail = map(float, sys.argv[3:6])
Ns, Ne = round(ts * SR), round(te * SR)
b = bytearray(open(src, 'rb').read())
for i in range(F):
    w = (i + 0.5) / F
    a = (Ne - F + i) * 4; c = (Ns - F + i) * 4
    l1, r1 = struct.unpack_from('<hh', b, a); l2, r2 = struct.unpack_from('<hh', b, c)
    l = round(l1 * (1 - w) + l2 * w); r = round(r1 * (1 - w) + r2 * w)
    struct.pack_into('<hh', b, a, max(-32768, min(32767, l)), max(-32768, min(32767, r)))
# after loopEnd the file goes on with the audio from loopStart, so the encoder sees no cut at loopEnd
T = int(tail * SR)
open(dst, 'wb').write(bytes(b[:Ne * 4]) + bytes(b[Ns * 4:(Ns + T) * 4]))
# seam check on the baked pcm: jump size vs a normal step
def s(k): return struct.unpack_from('<hh', b, k * 4)
jl = abs(s(Ne - 1)[0] - s(Ns)[0]); nl = abs(s(Ns - 1)[0] - s(Ns)[0])
print('loopStart %.6f loopEnd %.6f frames %d..%d len %.4f s | jump %d vs normal step %d' % (Ns / SR, Ne / SR, Ns, Ne, (Ne - Ns) / SR, jl, nl))
