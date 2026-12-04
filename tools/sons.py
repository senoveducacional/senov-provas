#!/usr/bin/env python3
"""Músicas próprias do FlashPapo ("Para começar"): compostas por este programa, sem direitos de terceiros.
Gera www/sons/<id>.mp3 (mono, 32 kHz). Sempre o mesmo resultado (sementes fixas).

Uso: python3 tools/sons.py <pasta de saída>
Precisa de numpy e lameenc (pip install numpy lameenc)."""
import math, os, sys
import numpy as np

SR = 32000
DUR = 32.0
N = int(SR * DUR)

NOTAS = {"C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3, "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8, "A": 9, "A#": 10, "Bb": 10, "B": 11}
MAIOR = [0, 2, 4, 5, 7, 9, 11]
MENOR = [0, 2, 3, 5, 7, 8, 10]


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env(n, a=0.005, d=0.1, s=0.6, r=0.1, seg=None):
    """envelope ADSR com n amostras"""
    t = np.arange(n) / SR
    seg = seg if seg is not None else n / SR
    e = np.ones(n) * s
    na = max(1, int(a * SR)); nd = max(1, int(d * SR)); nr = max(1, int(r * SR))
    e[:na] = np.linspace(0, 1, na)[:n]
    if na < n:
        k = min(nd, n - na)
        e[na:na + k] = np.linspace(1, s, nd)[:k]
    ns = int(seg * SR)
    if ns < n:
        e[ns:] = e[ns - 1 if ns > 0 else 0] * np.exp(-np.arange(n - ns) / nr * 5)
    return e


def lowpass(x, fc, q=0.0):
    """filtro passa-baixa suave no domínio da frequência"""
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    h = 1 / np.sqrt(1 + (f / fc) ** 4)
    if q:
        h = h * (1 + q * np.exp(-((f - fc) / (fc * 0.25)) ** 2))
    return np.fft.irfft(X * h, len(x))


def highpass(x, fc):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    h = 1 / np.sqrt(1 + (fc / np.maximum(f, 1)) ** 4)
    return np.fft.irfft(X * h, len(x))


class Faixa:
    def __init__(self, seed):
        self.b = np.zeros(N + SR * 3)
        self.rng = np.random.default_rng(seed)

    def add(self, t, sinal, g=1.0):
        i = int(t * SR)
        if i >= N:
            return
        k = min(len(sinal), len(self.b) - i)
        self.b[i:i + k] += sinal[:k] * g

    # ---------- instrumentos ----------
    def pluck(self, m, dur, brilho=0.5, decai=0.996):
        """corda dedilhada (Karplus-Strong vetorizado por períodos)"""
        f = hz(m); p = max(2, int(round(SR / f)))
        n = int(SR * min(dur + 0.6, 3.0))
        ruido = self.rng.uniform(-1, 1, p)
        ruido = lowpass(np.tile(ruido, 4), 1500 + 9000 * brilho)[:p]
        out = np.empty(n)
        buf = ruido.copy()
        i = 0
        while i < n:
            k = min(p, n - i)
            out[i:i + k] = buf[:k]
            nb = decai * 0.5 * (buf + np.roll(buf, -1))
            buf = nb
            i += k
        e = np.ones(n); fim = int(SR * dur)
        if fim < n:
            e[fim:] = np.exp(-np.arange(n - fim) / (SR * 0.08))
        return out * e * 0.6

    def piano(self, m, dur, vel=0.8):
        f = hz(m); n = int(SR * min(dur + 1.2, 4.0)); t = np.arange(n) / SR
        s = np.zeros(n)
        for k, (a, dk) in enumerate([(1, 1.6), (0.45, 2.4), (0.22, 3.2), (0.12, 4.5), (0.06, 6)]):
            fk = f * (k + 1) * (1 + 0.0004 * (k + 1) ** 2)
            if fk > SR / 2.2:
                break
            s += a * np.sin(2 * np.pi * fk * t) * np.exp(-t * dk * (1 + f / 900))
        s *= np.minimum(1, t / 0.004)
        fim = int(SR * dur)
        if fim < n:
            s[fim:] *= np.exp(-np.arange(n - fim) / (SR * 0.15))
        return s * vel * 0.35

    def sino(self, m, dur, vel=0.7):
        f = hz(m); n = int(SR * min(dur + 1.0, 2.5)); t = np.arange(n) / SR
        s = np.sin(2 * np.pi * f * t + 1.2 * np.sin(2 * np.pi * f * 3.5 * t) * np.exp(-t * 6))
        return s * np.exp(-t * 3.5) * np.minimum(1, t / 0.002) * vel * 0.3

    def pad(self, notas, dur, brilho=1800, vol=0.12):
        n = int(SR * (dur + 0.8)); t = np.arange(n) / SR
        s = np.zeros(n)
        for m in notas:
            f = hz(m)
            for d in (-0.08, 0.0, 0.07):
                fd = f * 2 ** (d / 12); fase = self.rng.uniform(0, 1)
                s += 2 * ((t * fd + fase) % 1) - 1
        s = lowpass(s, brilho) / (len(notas) * 3)
        e = np.minimum(1, t / 0.35) * np.where(t < dur, 1, np.exp(-(t - dur) / 0.25))
        return s * e * vol * 3

    def baixo(self, m, dur, vol=0.5):
        f = hz(m); n = int(SR * (dur + 0.1)); t = np.arange(n) / SR
        s = 0.8 * np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t) + 0.1 * np.sign(np.sin(2 * np.pi * f * t))
        e = np.minimum(1, t / 0.006) * np.where(t < dur, np.exp(-t * 1.2), 0)
        return lowpass(s * e, 900) * vol

    def serra(self, notas, dur, fc=2500, vol=0.12):
        n = int(SR * (dur + 0.05)); t = np.arange(n) / SR
        s = np.zeros(n)
        for m in notas:
            f = hz(m)
            for d in (-0.1, 0.1):
                s += 2 * ((t * f * 2 ** (d / 12)) % 1) - 1
        e = np.minimum(1, t / 0.005) * np.exp(-t * 3) * np.where(t < dur, 1, 0)
        return lowpass(s * e, fc) * vol / len(notas)

    def bumbo(self, vol=0.9):
        n = int(SR * 0.35); t = np.arange(n) / SR
        f = 45 + 110 * np.exp(-t * 30)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * vol

    def caixa(self, vol=0.45):
        n = int(SR * 0.22); t = np.arange(n) / SR
        r = highpass(self.rng.uniform(-1, 1, n), 1200) * np.exp(-t * 18)
        c = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25)
        return (r * 0.8 + c * 0.5) * vol

    def palma(self, vol=0.4):
        n = int(SR * 0.2); t = np.arange(n) / SR
        r = highpass(self.rng.uniform(-1, 1, n), 900)
        e = sum(np.exp(-np.maximum(0, t - d) * 60) * (t >= d) for d in (0, 0.01, 0.022)) * 0.5 + np.exp(-t * 14) * 0.6
        return r * e * vol

    def chimbal(self, vol=0.18, aberto=False):
        n = int(SR * (0.25 if aberto else 0.06)); t = np.arange(n) / SR
        return highpass(self.rng.uniform(-1, 1, n), 7000) * np.exp(-t * (10 if aberto else 60)) * vol

    def chocalho(self, vol=0.12):
        n = int(SR * 0.09); t = np.arange(n) / SR
        return highpass(self.rng.uniform(-1, 1, n), 4500) * np.sin(np.pi * np.minimum(1, t / 0.09)) * vol

    def surdo(self, vol=0.7):
        n = int(SR * 0.5); t = np.arange(n) / SR
        f = 62 + 30 * np.exp(-t * 18)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5) * vol

    def tom(self, m, vol=0.5):
        n = int(SR * 0.5); t = np.arange(n) / SR
        f = hz(m) * (1 + 0.5 * np.exp(-t * 20))
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6) * vol

    def final(self, chiado=0.0, abafar=None, bombear=None):
        x = self.b[:N].copy()
        if chiado:
            c = self.rng.uniform(-1, 1, N) * 0.004
            estalos = (self.rng.uniform(0, 1, N) > 0.99985) * self.rng.uniform(-1, 1, N)
            x += lowpass(c + estalos * 0.25, 5000) * chiado
        if abafar:
            x = lowpass(x, abafar)
        x = highpass(x, 35)
        # entra e sai suave
        t = np.arange(N) / SR
        x *= np.minimum(1, t / 0.4) * np.minimum(1, (DUR - t) / 2.5)
        # compressor simples + limite
        pico = np.percentile(np.abs(x), 99.7) + 1e-9
        x = np.tanh(x / pico * 0.9) * 0.89
        return x


# ---------- ajudantes de harmonia ----------
def acorde(raiz, escala, grau, oitava=4, tipo=3):
    """notas MIDI do acorde do grau (0..6) na escala, empilhando terças"""
    r = []
    for k in range(tipo):
        g = grau + 2 * k
        r.append(12 * (oitava + 1) + raiz + escala[g % 7] + 12 * (g // 7))
    return r


def nota_escala(raiz, escala, g, oitava=5):
    return 12 * (oitava + 1) + raiz + escala[g % 7] + 12 * (g // 7)


def melodia(f, raiz, escala, prog, bpm, inst, oitava=5, densidade=0.6, motivo_len=4, seed=0, vol=1.0, inicio_compasso=2, swing=0.0):
    """melodia simples: motivo de 1 compasso repetido com variação, notas do acorde nos tempos fortes"""
    rng = np.random.default_rng(seed)
    b = 60 / bpm
    compassos = int(DUR / (4 * b))
    motivo = []
    for p in range(8):  # colcheias
        if p == 0 or rng.uniform() < densidade:
            motivo.append((p, rng.integers(0, 3), int(rng.integers(1, 3))))
    for c in range(inicio_compasso, compassos):
        grau = prog[c % len(prog)]
        cn = [grau, grau + 2, grau + 4]
        var = (c // len(prog)) % 2
        for (p, idx, durc) in motivo:
            if var and rng.uniform() < 0.3:
                continue
            g = cn[(idx + var) % 3] if p % 2 == 0 else cn[idx % 3] + int(rng.choice([-1, 1]))
            t = c * 4 * b + p * b / 2 + (swing * b / 2 if p % 2 else 0)
            m = nota_escala(raiz, escala, g, oitava)
            f.add(t, inst(m, durc * b / 2), vol)


def bateria(f, bpm, padrao, de=0, ate=None, swing=0.0, vol=1.0):
    """padrao: dict instrumento -> string de 16 passos ('x' toca, 'o' mais fraco)"""
    b = 60 / bpm; passo = b / 4
    compassos = int(DUR / (4 * b))
    ate = compassos if ate is None else ate
    for c in range(de, ate):
        for nome, s in padrao.items():
            for i, ch in enumerate(s):
                if ch == ".":
                    continue
                t = c * 4 * b + i * passo + (swing * passo if i % 2 else 0)
                g = (1.0 if ch == "x" else 0.55) * vol
                f.add(t, getattr(f, nome)(), g)


# ---------- as músicas ----------
def sol_de_manha():
    f = Faixa(11); bpm = 112; b = 60 / bpm; raiz = NOTAS["C"]; esc = MAIOR
    prog = [0, 4, 5, 3]  # I V vi IV
    for c in range(int(DUR / (4 * b))):
        g = prog[c % 4]
        for k in range(8):
            f.add(c * 4 * b + k * b / 2, f.pluck(acorde(raiz, esc, g, 4)[k % 3] + (12 if k % 4 == 3 else 0), b / 2, 0.7), 0.45)
        f.add(c * 4 * b, f.baixo(nota_escala(raiz, esc, g, 2), 1.5 * b), 1)
        f.add(c * 4 * b + 2.5 * b, f.baixo(nota_escala(raiz, esc, g, 2), b), 0.8)
    bateria(f, bpm, {"bumbo": "x.....x.x.......", "palma": "....x.......x...", "chimbal": "x.o.x.o.x.o.x.o."}, de=2)
    melodia(f, raiz, esc, prog, bpm, lambda m, d: f.sino(m, d), oitava=5, densidade=0.55, seed=3, vol=0.8)
    return f.final()


def brisa_calma():
    f = Faixa(22); bpm = 70; b = 60 / bpm; raiz = NOTAS["D"]; esc = MAIOR
    prog = [0, 3, 5, 4]
    for c in range(int(DUR / (4 * b)) + 1):
        g = prog[c % 4]
        f.add(c * 4 * b, f.pad(acorde(raiz, esc, g, 3, 4), 4 * b, 1400, 0.13), 1)
        notas = acorde(raiz, esc, g, 4, 4) + [acorde(raiz, esc, g, 5)[0]]
        for k in range(8):
            f.add(c * 4 * b + k * b / 2, f.piano(notas[[0, 2, 1, 3, 4, 3, 2, 1][k]], b / 2, 0.55), 1)
        f.add(c * 4 * b, f.baixo(nota_escala(raiz, esc, g, 2), 3.5 * b, 0.35), 1)
    return f.final(abafar=6000)


def pista_neon():
    f = Faixa(33); bpm = 124; b = 60 / bpm; raiz = NOTAS["A"]; esc = MENOR
    prog = [0, 5, 2, 6]
    for c in range(int(DUR / (4 * b))):
        g = prog[c % 4]
        for k in range(4):
            f.add(c * 4 * b + k * b + b / 2, f.serra(acorde(raiz, esc, g, 4), b * 0.45, 3200 if c >= 4 else 1600, 0.2), 1)
            f.add(c * 4 * b + k * b + b / 2, f.baixo(nota_escala(raiz, esc, g, 2), b * 0.45, 0.6), 1)
    bateria(f, bpm, {"bumbo": "x...x...x...x...", "palma": "....x.......x...", "chimbal": "..x...x...x...x."})
    bateria(f, bpm, {"chimbal": "x.x.x.x.x.x.x.x."}, de=4, vol=0.6)
    melodia(f, raiz, esc, prog, bpm, lambda m, d: f.pluck(m, d, 0.9, 0.993), oitava=5, densidade=0.7, seed=9, vol=0.7, inicio_compasso=4)
    return f.final()


def cafe_lofi():
    f = Faixa(44); bpm = 80; b = 60 / bpm; raiz = NOTAS["F"]; esc = MAIOR
    prog = [1, 4, 0, 5]  # ii V I vi
    for c in range(int(DUR / (4 * b)) + 1):
        g = prog[c % 4]
        ac = acorde(raiz, esc, g, 4, 4)
        for nt in ac:
            f.add(c * 4 * b + 0.01 * ac.index(nt), f.piano(nt, 1.6 * b, 0.5), 1)
        for nt in ac:
            f.add(c * 4 * b + 2.6 * b, f.piano(nt, b, 0.35), 1)
        f.add(c * 4 * b, f.baixo(nota_escala(raiz, esc, g, 2), 1.8 * b, 0.55), 1)
        f.add(c * 4 * b + 2.6 * b, f.baixo(nota_escala(raiz, esc, g + 4, 2), b, 0.45), 1)
    bateria(f, bpm, {"bumbo": "x.....x...x.....", "caixa": "....x.......x...", "chimbal": "x.x.x.x.x.x.x.xo"}, swing=0.28, vol=0.85)
    melodia(f, raiz, esc, prog, bpm, lambda m, d: f.sino(m - 12, d, 0.5), oitava=6, densidade=0.4, seed=5, vol=0.7, swing=0.28)
    return f.final(chiado=1.0, abafar=4200)


def coracao_leve():
    f = Faixa(55); bpm = 72; b = 60 / bpm; raiz = NOTAS["G"]; esc = MAIOR
    prog = [0, 2, 5, 3, 0, 4, 3, 4]
    for c in range(int(DUR / (4 * b)) + 1):
        g = prog[c % len(prog)]
        ac = acorde(raiz, esc, g, 3)
        f.add(c * 4 * b, f.piano(nota_escala(raiz, esc, g, 2), 4 * b, 0.6), 1)
        for k, i in enumerate([0, 1, 2, 1, 0, 1, 2, 1]):
            f.add(c * 4 * b + k * b / 2, f.piano(ac[i] + 12, b, 0.38), 1)
        f.add(c * 4 * b, f.pad(acorde(raiz, esc, g, 4), 4 * b, 1200, 0.07), 1)
    melodia(f, raiz, esc, prog, bpm, lambda m, d: f.piano(m, d * 1.5, 0.75), oitava=5, densidade=0.35, seed=8, vol=0.9)
    return f.final(abafar=7000)


def pulo_pulo():
    f = Faixa(66); bpm = 120; b = 60 / bpm; raiz = NOTAS["F"]; esc = MAIOR
    prog = [0, 3, 4, 0]
    for c in range(int(DUR / (4 * b))):
        g = prog[c % 4]
        ac = acorde(raiz, esc, g, 4)
        for k in range(4):
            f.add(c * 4 * b + k * b, f.baixo(nota_escala(raiz, esc, g + (4 if k % 2 else 0), 2), b * 0.4, 0.5), 1)
            f.add(c * 4 * b + k * b + b / 2, f.pluck(ac[0] + 12, b * 0.3, 0.8), 0.35)
            f.add(c * 4 * b + k * b + b / 2, f.pluck(ac[1] + 12, b * 0.3, 0.8), 0.35)
            f.add(c * 4 * b + k * b + b / 2, f.pluck(ac[2] + 12, b * 0.3, 0.8), 0.35)
    bateria(f, bpm, {"bumbo": "x.......x.......", "palma": "....x.......x...", "chocalho": "x.xxx.xxx.xxx.xx"}, de=1)
    melodia(f, raiz, esc, prog, bpm, lambda m, d: f.sino(m, d, 0.9), oitava=6, densidade=0.75, seed=12, vol=0.75, inicio_compasso=1)
    return f.final()


def vou_chegar_la():
    f = Faixa(77); bpm = 96; b = 60 / bpm; raiz = NOTAS["E"]; esc = MAIOR
    prog = [5, 3, 0, 4]  # vi IV I V
    comp = int(DUR / (4 * b))
    for c in range(comp + 1):
        g = prog[c % 4]
        forte = min(1.0, 0.4 + c / comp)
        for k in range(8):
            f.add(c * 4 * b + k * b / 2, f.piano(acorde(raiz, esc, g, 4)[k % 3], b / 2, 0.45 * forte + 0.1), 1)
        f.add(c * 4 * b, f.pad(acorde(raiz, esc, g, 3, 4), 4 * b, 1000 + 2500 * forte, 0.1 * forte), 1)
        f.add(c * 4 * b, f.baixo(nota_escala(raiz, esc, g, 2), 4 * b, 0.45 * forte), 1)
    bateria(f, bpm, {"bumbo": "x.......x.x.....", "caixa": "....x.......x..."}, de=comp // 2)
    for c in range(comp // 2 - 1, comp, 4):
        for k, m in enumerate([50, 47, 45, 43]):
            f.add((c + 1) * 4 * b - (4 - k) * b / 4, f.tom(m), 1)
    melodia(f, raiz, esc, prog, bpm, lambda m, d: f.pluck(m, d * 2, 0.6, 0.997), oitava=5, densidade=0.45, seed=21, vol=0.8, inicio_compasso=4)
    return f.final()


def gingado():
    f = Faixa(88); bpm = 100; b = 60 / bpm; raiz = NOTAS["D"]; esc = MENOR
    prog = [0, 3, 6, 2]
    for c in range(int(DUR / (4 * b))):
        g = prog[c % 4]
        ac = acorde(raiz, esc, g, 4, 4)
        # violão de bossa: acordes sincopados
        for p in (0, 3, 6, 10, 12):
            for i, nt in enumerate(ac):
                f.add(c * 4 * b + p * b / 4 + i * 0.012, f.pluck(nt, b * 0.5, 0.35, 0.995), 0.3)
        f.add(c * 4 * b, f.baixo(nota_escala(raiz, esc, g, 2), b * 1.4, 0.5), 1)
        f.add(c * 4 * b + 2 * b, f.baixo(nota_escala(raiz, esc, g + 4, 1), b * 1.4, 0.5), 1)
    bateria(f, bpm, {"surdo": "x.......x.......", "chocalho": "xoxoxoxoxoxoxoxo", "chimbal": "...x..x....x..x."}, vol=0.8)
    melodia(f, raiz, esc, prog, bpm, lambda m, d: f.sino(m, d, 0.6), oitava=5, densidade=0.5, seed=31, vol=0.6, inicio_compasso=2)
    return f.final()


MUSICAS = [
    ("sol-de-manha", sol_de_manha), ("brisa-calma", brisa_calma), ("pista-neon", pista_neon), ("cafe-lofi", cafe_lofi),
    ("coracao-leve", coracao_leve), ("pulo-pulo", pulo_pulo), ("vou-chegar-la", vou_chegar_la), ("gingado", gingado),
]


def main():
    import lameenc
    saida = sys.argv[1]
    os.makedirs(saida, exist_ok=True)
    for nome, fn in MUSICAS:
        x = fn()
        pcm = (np.clip(x, -1, 1) * 32000).astype("<i2").tobytes()
        e = lameenc.Encoder(); e.set_bit_rate(56); e.set_in_sample_rate(SR); e.set_channels(1); e.set_quality(2)
        mp3 = e.encode(pcm) + e.flush()
        open(os.path.join(saida, nome + ".mp3"), "wb").write(mp3)
        print(nome, len(mp3) // 1024, "KB")


if __name__ == "__main__":
    main()
