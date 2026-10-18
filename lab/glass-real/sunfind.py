import bpy, math, sys, numpy as np
for n in sys.argv[sys.argv.index('--') + 1:]:
    im = bpy.data.images.load(f'hdri/{n}.hdr')
    w, h = im.size
    px = np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4)
    lum = px[..., 0] * 0.2126 + px[..., 1] * 0.7152 + px[..., 2] * 0.0722
    y, x = np.unravel_index(np.argmax(lum), lum.shape)
    u, v = (x + 0.5) / w, (y + 0.5) / h
    print('SUN', n, 'az', round(math.degrees(2 * math.pi * (u - 0.5)), 1), 'el', round(math.degrees(math.pi * (v - 0.5)), 1), 'peak', round(float(lum.max()), 1))
