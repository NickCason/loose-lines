"""Faster and slower without higher and lower: Rubber Band (Chris Cannam's time stretcher), told which moment of the sound has to fall on which moment of the result.

The library comes inside the Python package pylibrb, which cannot hand over that list of moments itself; so there is a small piece of C++ around it, compiled when
it is first needed. For song_in.py only: nothing of this is in the game."""

import ctypes, hashlib, os, subprocess, tempfile, numpy as np

SHIM = r"""
#include <cstddef>
#include <map>
#include <vector>
namespace RubberBand {
class RubberBandStretcher {
public:
  RubberBandStretcher(size_t rate, size_t channels, int options, double time, double pitch);
  ~RubberBandStretcher();
  void setExpectedInputDuration(size_t);
  void setMaxProcessSize(size_t);
  void setKeyFrameMap(const std::map<size_t, size_t> &);
  void study(const float *const *, size_t, bool);
  void process(const float *const *, size_t, bool);
  int available() const;
  size_t retrieve(float *const *, size_t) const;
  int getEngineVersion() const;
private:
  void *inside[64];
};
}
extern "C" long stretch(const float *in, long n, int channels, int rate, int options, double ratio, const long *from, const long *to, int keys, float *out, long most) {
  RubberBand::RubberBandStretcher R(rate, channels, options, ratio, 1.0);
  if (R.getEngineVersion() != 3) return -1;
  const long block = 4096;
  std::map<size_t, size_t> m;
  for (int i = 0; i < keys; i++) m[from[i]] = to[i];
  R.setExpectedInputDuration(n);
  R.setMaxProcessSize(block);
  R.setKeyFrameMap(m);
  std::vector<const float *> p(channels);
  std::vector<float *> q(channels);
  std::vector<float> nowhere(1 << 16);
  auto at = [&](long i) { for (int c = 0; c < channels; c++) p[c] = in + c * n + i; };
  for (long i = 0; i < n; i += block) { long k = n - i < block ? n - i : block; at(i); R.study(p.data(), k, i + k >= n); }
  long have = 0;
  auto take = [&]() {
    for (int a; (a = R.available()) > 0;) {
      long k = most - have < a ? most - have : a;
      if (k <= 0) { k = a < (1 << 16) ? a : 1 << 16; for (int c = 0; c < channels; c++) q[c] = nowhere.data(); R.retrieve(q.data(), k); continue; }
      for (int c = 0; c < channels; c++) q[c] = out + c * most + have;
      have += R.retrieve(q.data(), k);
    }
  };
  for (long i = 0; i < n; i += block) { long k = n - i < block ? n - i : block; at(i); R.process(p.data(), k, i + k >= n); take(); }
  take();
  return have;
}
"""


def library():
    import pylibrb.pylibrb_ext as ext

    f = os.path.join(tempfile.gettempdir(), f'loose-stretch-{hashlib.sha1((SHIM + ext.__file__).encode()).hexdigest()[:10]}.so')
    if not os.path.exists(f):
        with open(f + '.cpp', 'w') as c:
            c.write(SHIM)
        subprocess.run(['g++', '-std=c++14', '-O2', '-shared', '-fPIC', '-o', f + '.new', f + '.cpp', ext.__file__, f'-Wl,-rpath,{os.path.dirname(ext.__file__)}'], check=True)
        os.replace(f + '.new', f)
    L = ctypes.CDLL(f)
    L.stretch.restype = ctypes.c_long
    F, I = np.ctypeslib.ndpointer(np.float32, flags='C'), np.ctypeslib.ndpointer(np.int64, flags='C')
    L.stretch.argtypes = [F, ctypes.c_long, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_double, I, I, ctypes.c_int, F, ctypes.c_long]
    return L


def stretched(X, sr, src, dst, n):
    """X: layers of the same length, (samples, 2), handled as one sound, so that together they still are the song. Sample src[i] of them falls on sample dst[i] of
    the result, which is n samples long and begins with src[0] on dst[0] = 0."""
    import pylibrb

    O = pylibrb.Option
    src, dst = np.asarray(src, np.int64), np.asarray(dst, np.int64)
    head, tail = max(0, -int(src[0])), sr // 2
    end = int(src[-1]) + head + tail
    Z = [np.vstack([np.zeros((head, 2)), x, np.zeros((max(0, end - len(x) - head), 2))])[int(src[0]) + head : end].T for x in X]
    Z = np.ascontiguousarray(np.vstack(Z), np.float32)
    N, most = Z.shape[1], int(dst[-1]) + tail + sr
    out = np.zeros((Z.shape[0], most), np.float32)
    options = int(O.PROCESS_OFFLINE) | int(O.ENGINE_FINER) | int(O.CHANNELS_TOGETHER) | int(O.WINDOW_STANDARD) | int(O.THREADING_NEVER)
    have = library().stretch(Z, N, Z.shape[0], sr, options, (int(dst[-1]) + tail) / N, src[1:] - src[0], dst[1:].copy(), len(src) - 1, out, most)
    assert have >= n, f'{have} samples, {n} wanted'
    return [out[2 * i : 2 * i + 2, :n].T.astype(float) for i in range(len(X))]
