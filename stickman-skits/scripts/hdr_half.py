"""Downsample an RGBE .hdr by 2x (box filter) for faster software-GL renders: hdr_half.py in.hdr out.hdr"""
import sys
import numpy as np

def read_hdr(path):
    with open(path, 'rb') as f:
        data = f.read()
    i = data.index(b'\n\n') + 2
    j = data.index(b'\n', i)
    dims = data[i:j].split()
    h, w = int(dims[1]), int(dims[3])
    p = j + 1
    img = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        p += 4  # scanline header 2 2 hi lo
        for c in range(4):
            x = 0
            row = img[y, :, c]
            while x < w:
                n = data[p]; p += 1
                if n > 128:
                    n -= 128; row[x:x + n] = data[p]; p += 1
                else:
                    row[x:x + n] = np.frombuffer(data, np.uint8, n, p); p += n
                x += n
    rgb = img[..., :3].astype(np.float32)
    e = img[..., 3].astype(np.int32)
    return np.where(e[..., None] > 0, (rgb + 0.5) * np.ldexp(1.0, e - 136)[..., None], 0)




def write_hdr(path, img):
    h, w, _ = img.shape
    m = img.max(axis=2)
    e = np.where(m > 1e-32, np.floor(np.log2(np.maximum(m, 1e-32))) + 1, 0)
    sc = np.where(m > 1e-32, 256.0 / np.exp2(e), 0)
    rgbe = np.zeros((h, w, 4), np.uint8)
    rgbe[..., :3] = np.clip(img * sc[..., None], 0, 255).astype(np.uint8)
    rgbe[..., 3] = np.where(m > 1e-32, e + 128, 0).astype(np.uint8)
    with open(path, 'wb') as f:
        f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n' + f'-Y {h} +X {w}\n'.encode())
        f.write(rgbe.tobytes())  # flat (uncompressed) scanlines

env = read_hdr(sys.argv[1]).astype(np.float32)
h, w = env.shape[0] // 2 * 2, env.shape[1] // 2 * 2
half = env[:h, :w].reshape(h // 2, 2, w // 2, 2, 3).mean(axis=(1, 3))
write_hdr(sys.argv[2], half)
print(env.shape, '->', half.shape, 'max', float(half.max()))
