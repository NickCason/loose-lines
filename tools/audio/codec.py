"""AAC. Fraunhofer's encoder (libfdk_aac) if a local docker image has it, else ffmpeg's own. Nothing is installed.
python codec.py a.wav ...  compares both by audible noise: how far the coding error rises above the masking of the music, per critical band.
"""

import os, shutil, subprocess, sys, tempfile, numpy as np

IMAGES = ['jrottenberg/ffmpeg:6.1-alpine', 'linuxserver/ffmpeg:latest']
SR = 48000
_have = None


def fdk():
    global _have
    if _have is None:
        _have = ''
        for i in IMAGES if shutil.which('docker') else []:
            if subprocess.run(['docker', 'image', 'inspect', i], capture_output=True).returncode == 0:
                _have = i
                break
    return _have


def encode(wav, out, rate, sr=32000, cutoff=14500, best=True):
    tail = ['-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-movflags', '+faststart']
    if best and fdk():
        d = tempfile.mkdtemp()
        shutil.copy(wav, d + '/i.wav')
        os.chmod(d, 0o777)
        r = subprocess.run(
            [
                'docker',
                'run',
                '--rm',
                '--network',
                'none',
                '--cpus',
                '1',
                '--memory',
                '512m',
                '--user',
                f'{os.getuid()}:{os.getgid()}',
                '-v',
                d + ':/w',
                '--entrypoint',
                'ffmpeg',
                fdk(),
                '-v',
                'error',
                '-y',
                '-i',
                '/w/i.wav',
                '-ar',
                str(sr),
                '-c:a',
                'libfdk_aac',
                '-b:a',
                f'{rate}k',
                '-cutoff',
                str(cutoff),
                *tail,
                '/w/o.m4a',
            ],
            capture_output=True,
            text=True,
        )
        if r.returncode == 0:
            shutil.copy(d + '/o.m4a', out)
            shutil.rmtree(d)
            return 'fdk'
        print('fdk failed, using ffmpeg:', r.stderr[-300:])
        shutil.rmtree(d)
    subprocess.run(
        [
            'ffmpeg',
            '-v',
            'error',
            '-y',
            '-i',
            wav,
            '-ar',
            str(sr),
            '-c:a',
            'aac',
            '-b:a',
            f'{rate}k',
            '-cutoff',
            str(min(cutoff, 14000)),
            *tail,
            out,
        ],
        check=True,
    )
    return 'ffmpeg'


def decode(f):
    return np.frombuffer(
        subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout, 'f4'
    ).reshape(-1, 2)


def nmr(x, y):
    """Noise to mask at the worse ear: mean over bands (dB, lower is better) and the share of band-moments where the error is audible."""
    c = [np.dot(x[9600:105600, 0], y[9600 + d : 105600 + d, 0]) for d in range(-64, 65)]
    y = np.roll(y, 64 - int(np.argmax(c)), 0)
    n = min(len(x), len(y)) - 200
    x, y = x[:n], y[:n]
    y = y * (x * y).sum() / max((y**2).sum(), 1e-12)  # one channel comes back from ffmpeg as two softer ones
    return max(_ear(x[:, k], y[:, k]) for k in (0, 1))


def _ear(x, y):
    N = 1024
    X, E = [np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(s, N)[:: N * 2] * np.hanning(N))) ** 2 for s in (x, x - y)]
    f = np.fft.rfftfreq(N, 1 / SR)
    z = 13 * np.arctan(0.00076 * f) + 3.5 * np.arctan((f / 7500) ** 2)
    B = [(z >= k) & (z < k + 1) for k in range(1, 23)]
    S, Q = [np.stack([P[:, b].sum(1) + 1e-12 for b in B], 1) for P in (X, E)]
    M = S.copy()
    for k in range(S.shape[1]):
        for j in range(S.shape[1]):
            M[:, k] = np.maximum(M[:, k], S[:, j] * 10 ** (-(25 if j > k else 10) * abs(j - k) / 10))
    quiet = 10 ** (-9.6) * N * N / 8
    r = 10 * np.log10(Q / np.maximum(M * 10 ** (-1.4), quiet))
    return r.mean(), (r > 0).mean() * 100


if __name__ == '__main__':
    import soundfile as sf

    for p in sys.argv[1:]:
        x, _ = sf.read(p)
        x = x[SR * 8 : SR * 24]
        sf.write('/tmp/_c.wav', x, SR, subtype='FLOAT')
        for best in (True, False):
            for rate in (56, 64, 72, 80):
                who = encode('/tmp/_c.wav', '/tmp/_c.m4a', rate, best=best)
                m, a = nmr(x, decode('/tmp/_c.m4a'))
                print(
                    f'{os.path.basename(p):18} {who:7} {rate}k  noise/mask {m:6.1f} dB, audible {a:4.1f}%  {os.path.getsize("/tmp/_c.m4a") * 8 / 16 / 1000:.0f} kbit/s real'
                )
