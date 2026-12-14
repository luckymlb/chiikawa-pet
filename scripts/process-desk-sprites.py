import os
from collections import deque
import numpy as np
from PIL import Image

OUT_DIR = "/Users/lucky/Desktop/AI/MerryChrismas/chiikawa-christmas-pet/src/assets/sprites/desk"
PREVIEW_PATH = "/Users/lucky/.gemini/antigravity/brain/2517defe-61a2-46fe-8802-f95fc329f6c1/scratch/desk_sprites_alpha_check.png"

SHEETS = [
    (
        "/Users/lucky/.gemini/antigravity/brain/2517defe-61a2-46fe-8802-f95fc329f6c1/desk_chiikawa_core_raw_1797216428941.jpg",
        [
            ("chiikawa_idle", 0, 0, False),
            ("chiikawa_sweat", 0, 1, True),
            ("chiikawa_sleep", 1, 0, False),
            ("chiikawa_pet", 1, 1, False),
        ],
    ),
    (
        "/Users/lucky/.gemini/antigravity/brain/2517defe-61a2-46fe-8802-f95fc329f6c1/desk_chiikawa_break_raw_v2_1797216431804.jpg",
        [
            ("chiikawa_tea", 0, 0, False),
            ("chiikawa_fish", 0, 1, False),
            ("chiikawa_phone", 1, 0, False),
            ("chiikawa_startled", 1, 1, False),
        ],
    ),
    (
        "/Users/lucky/.gemini/antigravity/brain/2517defe-61a2-46fe-8802-f95fc329f6c1/desk_hachiware_core_raw_1797216417494.jpg",
        [
            ("hachiware_idle", 0, 0, False),
            ("hachiware_sweat", 0, 1, True),
            ("hachiware_sleep", 1, 0, False),
            ("hachiware_pet", 1, 1, False),
        ],
    ),
    (
        "/Users/lucky/.gemini/antigravity/brain/2517defe-61a2-46fe-8802-f95fc329f6c1/desk_hachiware_break_raw_v2_1797216444446.jpg",
        [
            ("hachiware_tea", 0, 0, False),
            ("hachiware_fish", 0, 1, False),
            ("hachiware_phone", 1, 0, False),
            ("hachiware_stand", 1, 1, False),
        ],
    ),
]

TARGET = 320
TARGET_H = 264
BOTTOM_Y = 304


def key_quadrant(cell_rgb, keep_detached):
    arr = np.array(cell_rgb, dtype=np.float32)
    H, W, _ = arr.shape

    border = np.concatenate(
        [
            arr[:10, :, :].reshape(-1, 3),
            arr[-10:, :, :].reshape(-1, 3),
            arr[:, :10, :].reshape(-1, 3),
            arr[:, -10:, :].reshape(-1, 3),
        ],
        axis=0,
    )
    bg = np.median(border, axis=0)

    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    green_excess = g - np.maximum(r, b)
    dist_bg = np.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)

    is_bg = (dist_bg < 58.0) & (green_excess > 22.0)
    visited = np.zeros((H, W), dtype=bool)
    q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if dist_bg[y, x] < 96.0 and green_excess[y, x] > 14.0:
                visited[y, x] = True
                q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if not visited[y, x] and dist_bg[y, x] < 96.0 and green_excess[y, x] > 14.0:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < H and 0 <= nx < W and not visited[ny, nx]:
                if dist_bg[ny, nx] < 96.0 and green_excess[ny, nx] > 14.0:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    full_bg = is_bg | visited
    alpha = np.where(full_bg, 0.0, 1.0).astype(np.float32)

    # Anti-aliased green fringe decontamination around edge band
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
        if ge > 2.0 or d < 140.0:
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

    # Pure-white fur normalization (keeps pink blush, blue bangs/fish/sweat, warm cocoa outlines intact!)
    rf = rgba[:, :, 0].astype(np.float32)
    gf = rgba[:, :, 1].astype(np.float32)
    bf = rgba[:, :, 2].astype(np.float32)
    af = rgba[:, :, 3].astype(np.float32)
    max_c = np.maximum(np.maximum(rf, gf), bf)
    min_c = np.minimum(np.minimum(rf, gf), bf)
    sat = max_c - min_c
    bright_w = np.clip((min_c - 222.0) / 18.0, 0.0, 1.0)
    neutral_w = np.clip((20.0 - sat) / 12.0, 0.0, 1.0)
    whiten = bright_w * neutral_w * (af > 20)
    rgba[:, :, 0] = np.clip(rf + (255.0 - rf) * whiten, 0, 255).astype(np.uint8)
    rgba[:, :, 1] = np.clip(gf + (255.0 - gf) * whiten, 0, 255).astype(np.uint8)
    rgba[:, :, 2] = np.clip(bf + (255.0 - bf) * whiten, 0, 255).astype(np.uint8)

    # Connected component cleanup: preserve floating sweat drops & motion ticks on sweat frames!
    fg_mask = rgba[:, :, 3] > 20
    comp_id = np.zeros((H, W), dtype=np.int32)
    counts = {}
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
                counts[cid] = cnt

    if counts:
        best_id = max(counts, key=counts.get)
        if keep_detached:
            keep_ids = {k for k, v in counts.items() if v >= 30}
            keep_mask = np.isin(comp_id, list(keep_ids))
            rgba[~keep_mask] = 0
        else:
            rgba[comp_id != best_id] = 0

    ys, xs = np.where(rgba[:, :, 3] > 15)
    trimmed = Image.fromarray(rgba[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1], "RGBA")

    scale = TARGET_H / float(trimmed.height)
    nw = max(1, int(round(trimmed.width * scale)))
    nh = TARGET_H
    if nw > TARGET - 16:
        adj = (TARGET - 16) / float(nw)
        nw = int(round(nw * adj))
        nh = int(round(nh * adj))

    resized = trimmed.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (TARGET, TARGET), (0, 0, 0, 0))
    px = (TARGET - nw) // 2
    py = BOTTOM_Y - nh
    canvas.paste(resized, (px, py), resized)
    return canvas


os.makedirs(OUT_DIR, exist_ok=True)
results = []

for sheet_path, specs in SHEETS:
    im = Image.open(sheet_path).convert("RGB")
    W, H = im.size
    hw, hh = W // 2, H // 2
    for name, row, col, keep_detached in specs:
        box = (col * hw, row * hh, (col + 1) * hw, (row + 1) * hh)
        cell = im.crop(box)
        out = key_quadrant(cell, keep_detached)
        out_path = os.path.join(OUT_DIR, f"{name}.png")
        out.save(out_path, "PNG", optimize=True)
        print(f"Saved {name}.png ({os.path.getsize(out_path)} bytes)")
        results.append((name, out))

# Build 8x2 contact sheet (top row on dark slate, bottom row on warm cream) to verify zero green fringe!
thumb = 128
cols = 8
pw = thumb * cols
ph = thumb * 4
preview = Image.new("RGBA", (pw, ph), (255, 255, 255, 255))
preview.paste(Image.new("RGBA", (pw, thumb * 2), (24, 30, 46, 255)), (0, 0))
preview.paste(Image.new("RGBA", (pw, thumb * 2), (250, 246, 240, 255)), (0, thumb * 2))

for idx, (_, sprite) in enumerate(results):
    c = idx % cols
    r = idx // cols
    t = sprite.resize((thumb, thumb), Image.Resampling.LANCZOS)
    preview.alpha_composite(t, (c * thumb, r * thumb))
    preview.alpha_composite(t, (c * thumb, (r + 2) * thumb))

preview.save(PREVIEW_PATH, "PNG")
print("Saved preview:", PREVIEW_PATH)
