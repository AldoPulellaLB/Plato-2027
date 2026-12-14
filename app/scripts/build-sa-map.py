# Builds the Our Story location maps from Natural Earth 10m GeoJSON (public domain):
#   public/assets/our-story/sa-map.svg       South Africa (base art only: no text)
#   src/lib/sa-map.ts                        the map's projection, for pins and labels
# Style after a vintage city-map print: cream land, sage sea, thin brown roads, paper grain.
#
# Usage (plain Python 3, no packages):
#   python3 scripts/build-sa-map.py <natural-earth-geojson-dir>
# Needs ne_10m_admin_0_countries, ne_10m_admin_1_states_provinces, ne_10m_roads,
# ne_10m_rivers_lake_centerlines, ne_10m_lakes (.geojson) from
# https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
import json
import math
import os
import sys

SRC = sys.argv[1]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public/assets/our-story")
TS = os.path.join(ROOT, "src/lib/sa-map.ts")
os.makedirs(OUT, exist_ok=True)

C = {
    "sea": "#a4c1aa",
    "land": "#f3ead6",
    "neighbour": "#e9dfc6",
    "border": "#8c7a66",
    "province": "#b59f86",
    "road": "#b8876a",
    "road2": "#cba58c",
    "river": "#8fb39b",
    "coast": "#7f9d87",
}

MAPS = {
    # name: lon0, lon1, lat0 (south), lat1 (north), width px
    # 16:9 (1600 x 900): the country plus open sea either side for the labels.
    "sa": (9.71, 39.79, -36.4, -21.6, 1600),
}


def load(name):
    with open(os.path.join(SRC, name + ".geojson")) as f:
        return json.load(f)["features"]


def proj_for(key):
    lon0, lon1, lat0, lat1, W = MAPS[key]
    k = math.cos(math.radians((lat0 + lat1) / 2))
    sx = W / ((lon1 - lon0) * k)
    H = round((lat1 - lat0) * sx)
    return (lambda lon, lat: ((lon - lon0) * k * sx, (lat1 - lat) * sx)), W, H, k


def rings(geom):
    t, c = geom["type"], geom["coordinates"]
    if t == "Polygon":
        return [c]
    if t == "MultiPolygon":
        return c
    if t == "LineString":
        return [[c]]
    if t == "MultiLineString":
        return [[l] for l in c]
    return []


def bbox_hit(geom, lon0, lon1, lat0, lat1, pad):
    for poly in rings(geom):
        for ring in poly:
            for lon, lat, *_ in ring:
                if lon0 - pad <= lon <= lon1 + pad and lat0 - pad <= lat <= lat1 + pad:
                    return True
    return False


def path(geom, P, close, step=1.1):
    out = []
    for poly in rings(geom):
        for ring in poly:
            pts = []
            last = None
            for lon, lat, *_ in ring:
                x, y = P(lon, lat)
                if last is None or abs(x - last[0]) + abs(y - last[1]) >= step:
                    pts.append((x, y))
                    last = (x, y)
            if len(pts) < 2:
                continue
            d = "M" + " ".join(f"{x:.1f} {y:.1f}" for x, y in pts)
            out.append(d + ("Z" if close else ""))
    return "".join(out)


countries = load("ne_10m_admin_0_countries")
provinces = load("ne_10m_admin_1_states_provinces")
roads = load("ne_10m_roads")
rivers = load("ne_10m_rivers_lake_centerlines")
lakes = load("ne_10m_lakes")

ts_parts = []
for key, (lon0, lon1, lat0, lat1, _) in MAPS.items():
    P, W, H, k = proj_for(key)
    pad = 3 if key == "sa" else 1
    step = 1.1 if key == "sa" else 0.8
    hit = lambda g: bbox_hit(g, lon0, lon1, lat0, lat1, pad)
    layers = []

    # Land: neighbours, then South Africa (its own shade), then lakes.
    for f in countries:
        g = f["geometry"]
        if not g or not hit(g):
            continue
        za = f["properties"].get("ADM0_A3") == "ZAF"
        layers.append(
            f'<path d="{path(g, P, True, step)}" fill="{C["land"] if za else C["neighbour"]}" '
            f'stroke="{C["border"]}" stroke-width="{1.1 if za else 0.8}" stroke-linejoin="round"/>'
        )
    lk = [path(f["geometry"], P, True, step) for f in lakes if f["geometry"] and hit(f["geometry"])]
    if lk:
        layers.append(f'<path d="{"".join(lk)}" fill="{C["sea"]}" stroke="{C["coast"]}" stroke-width="0.5"/>')

    # Province borders inside South Africa (dashed).
    pv = [
        path(f["geometry"], P, True, step)
        for f in provinces
        if f["properties"].get("adm0_a3") == "ZAF" and f["geometry"] and hit(f["geometry"])
    ]
    layers.append(
        f'<path d="{"".join(pv)}" fill="none" stroke="{C["province"]}" stroke-width="0.9" '
        f'stroke-dasharray="5 3.5" stroke-linejoin="round" opacity="0.85"/>'
    )

    # Rivers.
    rv = [path(f["geometry"], P, False, step) for f in rivers if f["geometry"] and hit(f["geometry"])]
    layers.append(f'<path d="{"".join(rv)}" fill="none" stroke="{C["river"]}" stroke-width="1" stroke-linecap="round"/>')

    # Roads: secondary roads lighter and finer, highways on top.
    minor, major = [], []
    for f in roads:
        g = f["geometry"]
        if not g or f["properties"].get("type") == "Ferry Route" or not hit(g):
            continue
        t = f["properties"].get("type")
        (major if t in ("Major Highway", "Beltway", "Bypass") else minor).append(path(g, P, False, step))
    s = 1 if key == "sa" else 1.4
    layers.append(
        f'<path d="{"".join(minor)}" fill="none" stroke="{C["road2"]}" stroke-width="{0.7 * s}" '
        f'stroke-linecap="round" stroke-linejoin="round"/>'
    )
    layers.append(
        f'<path d="{"".join(major)}" fill="none" stroke="{C["road"]}" stroke-width="{1.15 * s}" '
        f'stroke-linecap="round" stroke-linejoin="round"/>'
    )

    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
<defs>
<filter id="grain" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.36  0 0 0 0 0.27  0 0 0 0.11 0"/>
</filter>
<filter id="wash" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="3" seed="3" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.98  0 0 0 0 0.95  0 0 0 0 0.86  0 0 0 0.35 -0.08"/>
</filter>
<clipPath id="frame"><rect width="{W}" height="{H}"/></clipPath>
</defs>
<g clip-path="url(#frame)">
<rect width="{W}" height="{H}" fill="{C["sea"]}"/>
{chr(10).join(layers)}
<rect width="{W}" height="{H}" filter="url(#wash)"/>
<rect width="{W}" height="{H}" filter="url(#grain)"/>
</g>
</svg>
'''
    fn = os.path.join(OUT, f"{key}-map.svg".replace("sa-map", "sa-map"))
    with open(fn, "w") as f:
        f.write(svg)
    print(key, W, H, f"{len(svg) // 1024} KB")
    ts_parts.append(
        f'  {key}: {{ lon0: {lon0}, lon1: {lon1}, lat0: {lat0}, lat1: {lat1}, width: {W}, height: {H}, k: {k:.6f} }},'
    )

with open(TS, "w") as f:
    f.write(
        """// Generated by scripts/build-sa-map.py: the projection of each Our Story map
// (equirectangular, scaled by the cosine of the middle latitude). Do not edit by hand.
export interface MapFrame {
  lon0: number;
  lon1: number;
  lat0: number;
  lat1: number;
  width: number;
  height: number;
  k: number;
}

export const MAP_FRAMES = {
"""
        + "\n".join(ts_parts)
        + """
} satisfies Record<string, MapFrame>;

/** Where a point falls on a map, as fractions of its width and height (0..1). */
export function place(frame: MapFrame, lat: number, lon: number) {
  const sx = frame.width / ((frame.lon1 - frame.lon0) * frame.k);
  return { x: ((lon - frame.lon0) * frame.k * sx) / frame.width, y: ((frame.lat1 - lat) * sx) / frame.height };
}
"""
    )
