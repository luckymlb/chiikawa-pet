import os
from collections import deque
import numpy as np
from PIL import Image

SRC = "/Users/lucky/.gemini/antigravity/brain/216e7298-8985-47e7-8452-26d253400cc0/chiikawa_extra_spritesheet_v3_1796787277397.jpg"
OUT_DIR = "/Users/lucky/Desktop/AI/MerryChrismas/chiikawa-christmas-pet/src/assets/sprites/classic"
PREVIEW_PATH = "/Users/lucky/.gemini/antigravity/brain/216e7298-8985-47e7-8452-26d253400cc0/scratch/bonus_alpha_check.png"

img = Image.open(SRC).convert("RGB")
arr = np.array(img, dtype=np.float32)
H, W, _ = arr.shape

# Sample flat mint-green background from outer borders
border_pixels = np.concatenate([
    arr[:15, :, :].reshape(-1, 3),
    arr[-15:, :, :].reshape(-1, 3),
    arr[:, :15, :].reshape(-1, 3),
    arr[:, -15:, :].reshape(-1, 3),
], axis=0)
bg = np.median(border_pixels, axis=0)

r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
green_excess = g - np.maximum(r, b)
dist_bg = np.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)

is_bg = (dist_bg < 54.0) & (green_excess > 18.0)

visited = np.zeros((H, W), dtype=bool)
q = deque()
for x in range(W):
    for y in (0, H - 1):
        if dist_bg[y, x] < 78.0 and green_excess[y, x] > 12.0:
            visited[y, x] = True
            q.append((y, x))
for y in range(H):
    for x in (0, W - 1):
        if not visited[y, x] and dist_bg[y, x] < 78.0 and green_excess[y, x] > 12.0:
            visited[y, x] = True
            q.append((y, x))

while q:
    cy, cx = q.popleft()
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        ny, nx = cy + dy, cx + dx
        if 0 <= ny < H and 0 <= nx < W and not visited[ny, nx]:
            if dist_bg[ny, nx] < 78.0 and green_excess[ny, nx] > 12.0:
                visited[ny, nx] = True
                q.append((ny, nx))

full_bg = is_bg | visited
alpha = np.where(full_bg, 0.0, 1.0).astype(np.float32)

# Anti-aliased 2px edge despill
edge_band = np.zeros((H, W), dtype=bool)
for dy in range(-2, 3):
    for dx in range(-2, 3):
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
    if ge > 2.0 or d < 120.0:
        a = np.clip((d - 56.0) / 88.0, 0.0, 1.0)
        if a < 0.99:
            alpha[y, x] = a
        if a > 0.05:
            fg = (arr[y, x] - (1.0 - a) * bg) / max(a, 0.18)
            fg = np.clip(fg, 0.0, 255.0)
            if fg[1] > max(fg[0], fg[2]):
                fg[1] = max(fg[0], fg[2]) * 0.96
            out_rgb[y, x] = fg

rgba_full = np.zeros((H, W, 4), dtype=np.uint8)
rgba_full[:, :, :3] = np.clip(out_rgb, 0, 255).astype(np.uint8)
rgba_full[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)

# Pure snow-white #FFFFFF calibration on neutral bright fur (preserves blush, yellow cake/pencil, red strawberry, blue '5', pink bag!)
rf = rgba_full[:, :, 0].astype(np.float32)
gf = rgba_full[:, :, 1].astype(np.float32)
bf = rgba_full[:, :, 2].astype(np.float32)
af = rgba_full[:, :, 3].astype(np.float32)

max_c = np.maximum(np.maximum(rf, gf), bf)
min_c = np.minimum(np.minimum(rf, gf), bf)
sat = max_c - min_c

bright_w = np.clip((min_c - 214.0) / 22.0, 0.0, 1.0)
neutral_w = np.clip((26.0 - sat) / 14.0, 0.0, 1.0)
whiten = bright_w * neutral_w * (af > 20)

rgba_full[:, :, 0] = np.clip(rf + (255.0 - rf) * whiten, 0, 255).astype(np.uint8)
rgba_full[:, :, 1] = np.clip(gf + (255.0 - gf) * whiten, 0, 255).astype(np.uint8)
rgba_full[:, :, 2] = np.clip(bf + (255.0 - bf) * whiten, 0, 255).astype(np.uint8)

# Connected components extraction
fg_mask = rgba_full[:, :, 3] > 20
comp_id = np.zeros((H, W), dtype=np.int32)
components = []
cid = 0

for y in range(H):
    for x in range(W):
        if fg_mask[y, x] and comp_id[y, x] == 0:
            cid += 1
            comp_id[y, x] = cid
            cq = deque([(y, x)])
            min_y = max_y = y
            min_x = max_x = x
            count = 0
            while cq:
                cy, cx = cq.popleft()
                count += 1
                if cy < min_y: min_y = cy
                if cy > max_y: max_y = cy
                if cx < min_x: min_x = cx
                if cx > max_x: max_x = cx
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < H and 0 <= nx < W and fg_mask[ny, nx] and comp_id[ny, nx] == 0:
                        comp_id[ny, nx] = cid
                        cq.append((ny, nx))
            if count > 6000:
                components.append({
                    "id": cid,
                    "bbox": (min_x, min_y, max_x, max_y),
                    "cy": (min_y + max_y) / 2.0,
                    "cx": (min_x + max_x) / 2.0,
                })

assert len(components) == 4, f"Expected 4 components, found {len(components)}"
components.sort(key=lambda c: c["cy"])
top_row = sorted(components[:2], key=lambda c: c["cx"])
bot_row = sorted(components[2:], key=lambda c: c["cx"])
ordered = [
    ("walk2", top_row[0]),
    ("study", top_row[1]),
    ("eat", bot_row[0]),
    ("pochette", bot_row[1]),
]

extracted = {}
for name, comp in ordered:
    x0, y0, x1, y1 = comp["bbox"]
    pad = 4
    px0, py0 = max(0, x0 - pad), max(0, y0 - pad)
    px1, py1 = min(W, x1 + pad + 1), min(H, y1 + pad + 1)
    sub_rgba = rgba_full[py0:py1, px0:px1].copy()
    sub_comp = comp_id[py0:py1, px0:px1]
    sub_rgba[sub_comp != comp["id"]] = 0
    ys, xs = np.where(sub_rgba[:, :, 3] > 15)
    trimmed = Image.fromarray(sub_rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1], "RGBA")
    extracted[name] = trimmed
    print(f"{name}: clean component size {trimmed.size}")

# Match exact standing height of idle.png (290px inside 384x384 canvas anchored at y = 362)
TARGET = 384
POCHETTE_TARGET_H = 290
scale = POCHETTE_TARGET_H / float(extracted["pochette"].height)

final_imgs = {}
for name, trimmed in extracted.items():
    nw = max(1, int(round(trimmed.width * scale)))
    nh = max(1, int(round(trimmed.height * scale)))
    if nw > TARGET - 16:
        adj = (TARGET - 16) / float(nw)
        nw = int(round(nw * adj))
        nh = int(round(nh * adj))
    if nh > TARGET - 20:
        adj = (TARGET - 20) / float(nh)
        nw = int(round(nw * adj))
        nh = int(round(nh * adj))

    resized = trimmed.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (TARGET, TARGET), (0, 0, 0, 0))
    px = (TARGET - nw) // 2
    py = (TARGET - 22) - nh
    canvas.paste(resized, (px, py), resized)

    out_path = os.path.join(OUT_DIR, f"{name}.png")
    canvas.save(out_path, "PNG", optimize=True)
    final_imgs[name] = canvas
    print(f"Saved {out_path} ({os.path.getsize(out_path)} bytes)")

# Verification strip (dark navy + bright cream)
pw = 192 * 4
ph = 192 * 2
preview = Image.new("RGBA", (pw, ph), (255, 255, 255, 255))
preview.paste(Image.new("RGBA", (pw, 192), (24, 30, 46, 255)), (0, 0))
preview.paste(Image.new("RGBA", (pw, 192), (248, 245, 240, 255)), (0, 192))

for idx, (name, _) in enumerate(ordered):
    thumb = final_imgs[name].resize((192, 192), Image.Resampling.LANCZOS)
    preview.alpha_composite(thumb, (idx * 192, 0))
    preview.alpha_composite(thumb, (idx * 192, 192))

preview.save(PREVIEW_PATH, "PNG")
print("Saved bonus alpha preview:", PREVIEW_PATH)
