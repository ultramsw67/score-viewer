# 자동 넘김 시험용 소리: 앞 조용함 → 아무 음 셋 → 끝 음(솔 솔 솔 파, 같은 음은 텅잉) → 조용함
import math, struct, wave, sys
SR = 44100
out = sys.argv[1]; mode = sys.argv[2] if len(sys.argv) > 2 else 'gap'
def tone(m, dur, amp=0.35):
    f = 440 * 2 ** ((m - 69) / 12); n = int(SR * dur); r = []
    for i in range(n):
        t = i / SR; e = min(1, t / 0.02, (dur - t) / 0.03)
        s = sum(math.sin(2 * math.pi * f * k * t) / k for k in (1, 2, 3, 4))
        r.append(amp * e * s / 1.8)
    return r
def sil(d): return [0.0] * int(SR * d)
def dip(d): return None
seq = sil(1.6)
for m in (72, 74, 76): seq += tone(m, 0.4) + sil(0.04)
for i, m in enumerate((67, 67, 67, 65)):
    if mode == 'gap': seq += tone(m, 0.35) + sil(0.06)
    else: seq += tone(m, 0.35, 0.35) + [x * 0.12 for x in tone(m, 0.05, 0.35)]   # 소리를 끊지 않고 잠깐 작게(레가토 텅잉)
seq += sil(3)
with wave.open(out, 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, x)) * 32000)) for x in seq))
print(out, len(seq) / SR, 's')
