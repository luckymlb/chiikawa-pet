import os
from collections import deque
import numpy as np
from PIL import Image

OUT_DIR = "/Users/lucky/Desktop/AI/MerryChrismas/chiikawa-christmas-pet/src/assets/sprites/classic"
PREVIEW_PATH = "/Users/lucky/.gemini/antigravity/brain/2517defe-61a2-46fe-8802-f95fc329f6c1/scratch/snacks_alpha_check.png"

SOURCES = {
    "eat_gingerbread": "/Users/lucky/.gemini/antigravity/brain/2517defe-61a2-46fe-8802-f95fc329f6c1/snack_gingerbread_raw_1796904036584.jpg",
    "eat_milk": "/Users/lucky/.gemini/antigravity/brain/2517defe-61a2-46fe-8802-f95fc329f6c1/snack_milk_raw_1796904040079.jpg",
    "eat_ramen": "/Users/lucky/.gemini/antigravity/brain/2517defe-61a2-46fe-8802-f95fc329f6c1/snack_ramen_raw_1796904052353.jpg",
}

# Measure exact reference geometry of existing eat.png (384x384)
ref_eat = Image.open(os.path.join(OUT_DIR, "eat.png")).convert("RGBA")
ref_arr = np.array(ref_eat)
ry, rx = np.where(ref_arr[:, :, 3] > 20)
REF_H = int(ry.max() - ry.min() + 1)
REF_BOTTOM = int(ry.max())
TARGET = ref_eat.width
print(f"Reference eat.png: canvas={TARGET}x{TARGET}, content_h={REF_H}, bottom_y={REF_BOTTOM}")


def process_single(src_path, out_name):
    img = Image.open(src_path).convert("RGB")
    arr = np.array(img, dtype=np.float32)
    H, W, _ = arr.shape

    border_pixels = np.concatenate([
        arr[:20, :, :].reshape(-1, 3),
        arr[-20:, :, :].reshape(-1, 3),
        arr[:, :20, :].reshape(-1, 3),
        arr[:, -20:, :].reshape(-1, 3),
    ], axis=0)
    bg = np.median(border_pixels, axis=0)

    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    green_excess = g - np.maximum(r, b)
    dist_bg = np.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)

    is_bg = (dist_bg < 58.0) & (green_excess > 20.0)

    visited = np.zeros((H, W), dtype=bool)
    q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if dist_bg[y, x] < 92.0 and green_excess[y, x] > 14.0:
                visited[y, x] = True
                q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if not visited[y, x] and dist_bg[y, x] < 92.0 and green_excess[y, x] > 14.0:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < H and 0 <= nx < W and not visited[ny, nx]:
                if dist_bg[ny, nx] < 92.0 and green_excess[ny, nx] > 14.0:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    full_bg = is_bg | visited
    alpha = np.where(full_bg, 0.0, 1.0).astype(np.float32)

    # Anti-aliased 3px edge despill for razor-clean dark-brown outer outline
    edge_band = np.zeros((H, W), dtype=bool)
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            if dy == 0 and dx == 0:
                continue
            sy0, sy1 = max(0, -dy), min(H, H - dy)
            sx0, sx1 = max(0, -dx), min(W, W - dx)
            ty0, ty1 = max(0, dy), min(H, H + dy)
            tx0, tx1 = max(0, dx), min(W, W + dx)
            edge_band[ty0:ty1, tx0:tx1] |= full_bg[sy0:sy1, sx0:sx1]
    edge_band &= ~full_bg

    out_rgb = arr.copy()
    ey, ex = np.where(edge_band)
    for y, x in zip(ey, ex):
        ge = green_excess[y, x]
        d = dist_bg[y, x]
        if ge > 2.0 or d < 135.0:
            a = np.clip((d - 60.0) / 92.0, 0.0, 1.0)
            if a < 0.99:
                alpha[y, x] = a
            if a > 0.05:
                fg = (arr[y, x] - (1.0 - a) * bg) / max(a, 0.18)
                fg = np.clip(fg, 0.0, 255.0)
                if fg[1] > max(fg[0], fg[2]):
                    fg[1] = max(fg[0], fg[2]) * 0.94
                out_rgb[y, x] = fg

    rgba = np.zeros((H, W, 4), dtype=np.uint8)
    rgba[:, :, :3] = np.clip(out_rgb, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)

    # Pure snow-white #FFFFFF calibration on neutral bright fur (preserves warm cream mug, blush, golden cookie/noodles!)
    rf = rgba[:, :, 0].astype(np.float32)
    gf = rgba[:, :, 1].astype(np.float32)
    bf = rgba[:, :, 2].astype(np.float32)
    af = rgba[:, :, 3].astype(np.float32)

    max_c = np.maximum(np.maximum(rf, gf), bf)
    min_c = np.minimum(np.minimum(rf, gf), bf)
    sat = max_c - min_c

    bright_w = np.clip((min_c - 220.0) / 20.0, 0.0, 1.0)
    neutral_w = np.clip((20.0 - sat) / 12.0, 0.0, 1.0)
    whiten = bright_w * neutral_w * (af > 20)

    rgba[:, :, 0] = np.clip(rf + (255.0 - rf) * whiten, 0, 255).astype(np.uint8)
    rgba[:, :, 1] = np.clip(gf + (255.0 - gf) * whiten, 0, 255).astype(np.uint8)
    rgba[:, :, 2] = np.clip(bf + (255.0 - bf) * whiten, 0, 255).astype(np.uint8)

    # Keep only the main character connected component (strip any stray corner dust)
    fg_mask = rgba[:, :, 3] > 20
    comp_id = np.zeros((H, W), dtype=np.int32)
    best_id, best_count = 0, 0
    cid = 0
    for y in range(H):
        for x in range(W):
            if fg_mask[y, x] and comp_id[y, x] == 0:
                cid += 1
                comp_id[y, x] = cid
                cq = deque([(y, x)])
                cnt = 0
                while cq:
                    cy, cx = cq.popleft()
                    cnt += 1
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < H and 0 <= nx < W and fg_mask[ny, nx] and comp_id[ny, nx] == 0:
                            comp_id[ny, nx] = cid
                            cq.append((ny, nx))
                if cnt > best_count:
                    best_count = cnt
                    best_id = cid

    rgba[comp_id != best_id] = 0

    ys, xs = np.where(rgba[:, :, 3] > 15)
    trimmed = Image.fromarray(rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA")

    # Match exact pixel height & bottom baseline of reference eat.png!
    scale = REF_H / float(trimmed.height)
    nw = max(1, int(round(trimmed.width * scale)))
    nh = REF_H
    if nw > TARGET - 16:
        adj = (TARGET - 16) / float(nw)
        nw = int(round(nw * adj))
        nh = int(round(nh * adj))

    resized = trimmed.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (TARGET, TARGET), (0, 0, 0, 0))
    px = (TARGET - nw) // 2
    py = (REF_BOTTOM + 1) - nh
    canvas.paste(resized, (px, py), resized)

    out_path = os.path.join(OUT_DIR, f"{out_name}.png")
    canvas.save(out_path, "PNG", optimize=True)
    print(f"Saved {out_path} ({os.path.getsize(out_path)} bytes, content={nw}x{nh}, py={py})")
    return canvas


results = {"eat": ref_eat}
for name, path in SOURCES.items():
    results[name] = process_single(path, name)

# Side-by-side 4-snack verification strip (top row dark navy, bottom row bright cream)
order = ["eat", "eat_gingerbread", "eat_milk", "eat_ramen"]
pw = 192 * 4
ph = 192 * 2
preview = Image.new("RGBA", (pw, ph), (255, 255, 255, 255))
preview.paste(Image.new("RGBA", (pw, 192), (24, 30, 46, 255)), (0, 0))
preview.paste(Image.new("RGBA", (pw, 192), (248, 245, 240, 255)), (0, 192))

for idx, name in enumerate(order):
    thumb = results[name].resize((192, 192), Image.Resampling.LANCZOS)
    preview.alpha_composite(thumb, (idx * 192, 0))
    preview.alpha_composite(thumb, (idx * 192, 192))

os.makedirs(os.path.dirname(PREVIEW_PATH), exist_ok=True)
preview.save(PREVIEW_PATH, "PNG")
print("Saved preview:", PREVIEW_PATH)
