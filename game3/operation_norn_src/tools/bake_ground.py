#!/usr/bin/env python3
"""OPERATION NORN — Stage 1 / ground bake (offline)

Reads src/data/map.json and bakes:
  public/ground/splat_hi.png  2048^2 @0.5 m  RGBA weights  (desktop)
  public/ground/splat_lo.png  1024^2 @1.0 m  RGBA weights  (mobile)
      R = asphalt (car roads, parking)   G = vegetation (grass / garden / wood)
      B = granite plaza (pedestrian squares, hotel forecourt)   A = alley asphalt-concrete
      (implicit remainder = 20x10 cm sidewalk paving blocks)
  public/ground/sky_ao.png    1024^2 @1.0 m  L  sky-visibility AO (horizon-based, from real building heights)
  data/preview/map_preview.png  2D audit render of all layers
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
M = json.load(open(os.path.join(ROOT, "src/data/map.json"), encoding="utf8"))
EXTENT = 512.0  # meters, half-size of baked square (centered on origin)
os.makedirs(os.path.join(ROOT, "public/ground"), exist_ok=True)
os.makedirs(os.path.join(ROOT, "data/preview"), exist_ok=True)


def pairs(flat):
    return [(flat[i], flat[i + 1]) for i in range(0, len(flat), 2)]


CAR_ASPHALT = {"motorway", "trunk", "primary", "secondary", "tertiary", "busway", "unclassified",
               "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link"}
ALLEY = {"residential", "living_street", "service"}


def bake_splat(res_m, ss=2):
    n = int(EXTENT * 2 / res_m)
    N = n * ss
    px = N / (EXTENT * 2)  # pixels per meter (supersampled)
    to = lambda p: ((p[0] + EXTENT) * px, (p[1] + EXTENT) * px)
    layers = {k: Image.new("L", (N, N), 0) for k in "RGBA"}
    d = {k: ImageDraw.Draw(v) for k, v in layers.items()}

    def poly(ch, ring, holes=(), val=255):
        if len(ring) < 3:
            return
        d[ch].polygon([to(p) for p in ring], fill=val)
        for h in holes:
            if len(h) >= 3:
                d[ch].polygon([to(p) for p in h], fill=0)

    def line(ch, pts, w, val=255):
        if len(pts) < 2:
            return
        P = [to(p) for p in pts]
        wp = max(1, int(round(w * px)))
        d[ch].line(P, fill=val, width=wp, joint="curve")
        r = wp / 2
        for x, y in (P[0], P[-1]):
            d[ch].ellipse([x - r, y - r, x + r, y + r], fill=val)

    for a in M["areas"]:
        ring = pairs(a["o"]); holes = [pairs(h) for h in a.get("hl", [])]
        if a["k"] in ("grass", "wood"):
            poly("G", ring, holes)
        elif a["k"] == "parking":
            poly("R", ring, holes, 200)
        elif a["k"] in ("plaza",):
            poly("B", ring, holes)
        elif a["k"] == "sand":
            poly("G", ring, holes, 120)
    for r in M["roads"]:
        pts = pairs(r["p"])
        if r["t"] in CAR_ASPHALT:
            line("R", pts, r["w"])
            for ch in "GBA":
                line(ch, pts, r["w"], 0)
        elif r["t"] in ALLEY:
            line("A", pts, r["w"])
            line("G", pts, r["w"], 0)
    for p in M["paths"]:
        if p["t"] == "pedestrian":
            line("B", pairs(p["p"]), p["w"])
            line("G", pairs(p["p"]), p["w"], 0)
        elif p["t"] in ("footway", "path", "steps") and p.get("fw") != "crossing":
            line("G", pairs(p["p"]), p["w"] * 0.8, 0)
    out = []
    for k in "RGBA":
        im = layers[k].resize((n, n), Image.BOX).filter(ImageFilter.GaussianBlur(0.6))
        out.append(np.asarray(im, dtype=np.float32) / 255.0)
    R, G, B, A = out
    # exclusive priorities: asphalt > alley > plaza > vegetation
    A = A * (1 - R)
    B = B * (1 - R) * (1 - A)
    G = G * (1 - R) * (1 - A) * (1 - B)
    rgba = np.stack([R, G, B, A], -1)
    return Image.fromarray((rgba * 255 + 0.5).clip(0, 255).astype(np.uint8), "RGBA")


def building_height_raster(res_m):
    n = int(EXTENT * 2 / res_m)
    px = n / (EXTENT * 2)
    im = Image.new("F", (n, n), 0.0)
    dr = ImageDraw.Draw(im)
    for b in sorted(M["buildings"], key=lambda b: b["h"]):
        if b.get("mh", 0) > 3:
            continue
        ring = [((x + EXTENT) * px, (z + EXTENT) * px) for x, z in pairs(b["o"])]
        if len(ring) >= 3:
            dr.polygon(ring, fill=float(b["h"]))
    return np.asarray(im, dtype=np.float32)


def bake_sky_ao(res_m=1.0):
    H = building_height_raster(res_m)
    n = H.shape[0]
    inside = H > 0.1
    dirs = 32
    steps = [1, 2, 3, 4, 6, 8, 11, 15, 20, 26, 34, 44, 56, 72]
    vis = np.zeros_like(H)
    for k in range(dirs):
        ang = 2 * math.pi * k / dirs
        dx, dz = math.cos(ang), math.sin(ang)
        max_tan = np.zeros_like(H)
        for s in steps:
            ox, oz = int(round(dx * s / res_m)), int(round(dz * s / res_m))
            sh = np.zeros_like(H)
            # shifted[y, x] = H[y+oz, x+ox]
            ys0, ys1 = max(0, -oz), min(n, n - oz)
            xs0, xs1 = max(0, -ox), min(n, n - ox)
            sh[ys0:ys1, xs0:xs1] = H[ys0 + oz:ys1 + oz, xs0 + ox:xs1 + ox]
            max_tan = np.maximum(max_tan, sh / s)
        horizon = np.arctan(max_tan)
        vis += np.cos(horizon) ** 2  # cosine-weighted visible fraction of this azimuth slice
    vis /= dirs
    # contact darkening right at wall bases
    from scipy.ndimage import distance_transform_edt, gaussian_filter
    dist = distance_transform_edt(~inside) * res_m
    contact = 1 - 0.35 * np.exp(-dist / 1.0)
    ao = np.clip(vis * contact, 0, 1)
    ao[inside] = 0.32
    ao = gaussian_filter(ao, 1.15)
    ao = 0.20 + 0.80 * ao  # keep floor so night/ambient never goes black
    return Image.fromarray((ao * 255).astype(np.uint8), "L"), H


def preview(splat, ao, path):
    S = 2048
    px = S / (EXTENT * 2)
    to = lambda p: ((p[0] + EXTENT) * px, (p[1] + EXTENT) * px)
    sp = np.asarray(splat.resize((S, S)), dtype=np.float32) / 255
    base = np.array([196, 190, 178], np.float32)  # paving
    col = base * (1 - sp[..., :1].sum(-1, keepdims=True) * 0)
    col = col * np.ones((S, S, 1), np.float32)
    col = col * (1 - sp[..., 0:1]) + np.array([52, 54, 58]) * sp[..., 0:1]
    col = col * (1 - sp[..., 1:2]) + np.array([86, 128, 70]) * sp[..., 1:2]
    col = col * (1 - sp[..., 2:3]) + np.array([170, 160, 150]) * sp[..., 2:3]
    col = col * (1 - sp[..., 3:4]) + np.array([95, 95, 98]) * sp[..., 3:4]
    a = np.asarray(ao.resize((S, S)), dtype=np.float32)[..., None] / 255
    col = col * a
    im = Image.fromarray(col.clip(0, 255).astype(np.uint8), "RGB")
    dr = ImageDraw.Draw(im, "RGBA")
    for w in M["waterways"]:
        dr.line([to(p) for p in pairs(w["p"])], fill=(70, 130, 200, 255), width=max(2, int(w["w"] * px)))
    for a_ in M["areas"]:
        if a_["k"] == "water":
            dr.polygon([to(p) for p in pairs(a_["o"])], fill=(70, 130, 200, 230))
    for b in M["buildings"]:
        h = b["h"]
        t = min(1, h / 150)
        c = (int(230 - 150 * t), int(200 - 120 * t), int(160 + 60 * t), 235)
        if b["k"] == "heritage":
            c = (170, 80, 60, 235)
        dr.polygon([to(p) for p in pairs(b["o"])], fill=c, outline=(20, 20, 30, 255))
    for m in M["markings"]:
        col_ = {"yc": (250, 200, 40, 255), "wd": (250, 250, 250, 180), "we": (250, 250, 250, 255), "sl": (255, 255, 255, 255)}[m["t"]]
        dr.line([to(p) for p in pairs(m["p"])], fill=col_, width=2 if m["t"] == "sl" else 1)
    for c in M["crosswalks"]:
        dr.line([to(c["a"]), to(c["b"])], fill=(255, 255, 255, 220), width=int(c["w"] * px))
    for t in M["props"]["trees"]:
        x, y = to((t["x"], t["z"]))
        r = 2.2 * px * t["s"]
        dr.ellipse([x - r, y - r, x + r, y + r], fill=(40, 120, 50, 200) if t["src"] != "gen" else (130, 170, 40, 200))
    for l in M["props"]["lamps"]:
        x, y = to((l["x"], l["z"]))
        dr.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(255, 220, 120, 255))
    for v in M["signals"]["vehicle"]:
        x, y = to((v["x"], v["z"]))
        dr.rectangle([x - 4, y - 4, x + 4, y + 4], fill=(255, 40, 40, 255) if v["g"] == 0 else (40, 200, 255, 255))
    for s in M["props"]["subway"]:
        x, y = to((s["x"], s["z"]))
        dr.rectangle([x - 5, y - 5, x + 5, y + 5], fill=(0, 160, 80, 255))
    for s in M["props"]["busStops"]:
        x, y = to((s["x"], s["z"]))
        dr.rectangle([x - 4, y - 4, x + 4, y + 4], fill=(30, 80, 220, 255))
    pr = M["meta"]["playRadius"]
    c0 = to((0, 0))
    dr.ellipse([c0[0] - pr * px, c0[1] - pr * px, c0[0] + pr * px, c0[1] + pr * px], outline=(255, 0, 200, 255), width=3)
    try:
        f = ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", 18)
    except Exception:
        f = ImageFont.load_default()
    for b in M["buildings"]:
        if b.get("n") and b["h"] >= 60:
            x, y = to(b["c"])
            dr.text((x, y), f'{b["n"]} {int(b["h"])}m', fill=(0, 0, 0, 255), font=f, anchor="mm", stroke_width=2, stroke_fill=(255, 255, 255, 255))
    im.save(path)
    # zoomed crop of the play zone
    z = 2 * (pr + 40) * px
    crop = im.crop((int(c0[0] - z / 2), int(c0[1] - z / 2), int(c0[0] + z / 2), int(c0[1] + z / 2))).resize((1600, 1600), Image.LANCZOS)
    crop.save(path.replace(".png", "_play.png"))


if __name__ == "__main__":
    hi = bake_splat(0.5)
    hi.save(os.path.join(ROOT, "public/ground/splat_hi.png"), optimize=True)
    lo = bake_splat(1.0)
    lo.save(os.path.join(ROOT, "public/ground/splat_lo.png"), optimize=True)
    ao, H = bake_sky_ao(1.0)
    ao.save(os.path.join(ROOT, "public/ground/sky_ao.png"), optimize=True)
    preview(lo, ao, os.path.join(ROOT, "data/preview/map_preview.png"))
    for f in ("splat_hi.png", "splat_lo.png", "sky_ao.png"):
        print(f, os.path.getsize(os.path.join(ROOT, "public/ground", f)) // 1024, "KB")
    print("preview written")
