"""
AWIS 1.0 - visual foundation for an interactive wound-monitoring simulator.

Revises the original AWIS.glb design (same rounded-slab dressing, Medium configuration, same
ten component names) and adds: AWIS_VOC_Sensor, AWIS_Water_Vapor_Flux_Channel (research-data
glyph, NOT a physical sensor), an illustrative forearm + superficial abrasion, and three
organised views: OnBody_View, Dressing_Removed_View, Exploded_View.

Units: 1 scene unit = 1 cm, illustrative proportions. Conceptual visualization only - not a
clinically validated device. The wound is an illustrative human-skin depiction, not patient data.
Requires: numpy trimesh pillow scipy (+ build_awis_glb.py from the original AWIS model)
"""
import json, struct
import numpy as np
import trimesh
from PIL import Image
from scipy.ndimage import gaussian_filter
from trimesh.visual.material import PBRMaterial
from trimesh.visual import TextureVisuals
from build_awis_glb import slab, trace_mesh, rrect, CONFIGS

C = CONFIGS["Medium"]
A, B = C["outer"]; ca, cb = C["contact"]; sa, sb = C["sensor"]
pa, pb = C["pad"]; da, db = C["drug"]; pw, ph = C["pod"]; DR = C["disc"]
T = dict(outer=0.04, contact=0.05, sensor=0.04, pad=0.22, drug=0.08, pod=0.55, disc=0.03, trace=0.018)
ARM_L = 26.0
XD = -2.0                      # dressing centre along the arm axis (pod toward the elbow side)

MATS = {
    "outer":   dict(rgba=(240, 244, 247, 120), rough=0.20, blend=True),
    "pad":     dict(rgba=(247, 247, 244, 255), rough=0.90),
    "contact": dict(rgba=(205, 213, 218, 175), rough=0.60, blend=True),
    "sensor":  dict(rgba=(176, 220, 230, 205), rough=0.40, blend=True),
    "temp":    dict(rgba=(0, 168, 204, 255),   rough=0.35),
    "moist":   dict(rgba=(30, 110, 200, 255),  rough=0.35),
    "ph":      dict(rgba=(20, 150, 150, 255),  rough=0.35),
    "voc":     dict(rgba=(108, 200, 178, 255), rough=0.40),   # mint hexagon: distinct from the round pads
    "traces":  dict(rgba=(176, 184, 190, 255), rough=0.35, metal=0.8),
    "pod":     dict(rgba=(244, 246, 248, 255), rough=0.35),
    "drug":    dict(rgba=(190, 204, 214, 135),  rough=0.25, blend=True),   # neutral ghost = future placeholder
    "wvf":     dict(rgba=(96, 150, 205, 215),  rough=0.50, blend=True),   # blue-gray data glyph
    "skin":    dict(rgba=(228, 196, 174, 255), rough=0.62),
}

def paint(mesh, key, name, tex=None, uv=None, blend=None):
    m = MATS.get(key, {})
    kw = dict(name=f"AWIS_Mat_{name}", baseColorFactor=m.get("rgba", (255, 255, 255, 255)),
              metallicFactor=m.get("metal", 0.0), roughnessFactor=m.get("rough", 0.6),
              alphaMode="BLEND" if (m.get("blend") or blend) else "OPAQUE", doubleSided=bool(m.get("blend") or blend))
    if tex is not None:
        kw["baseColorTexture"] = tex
        kw["baseColorFactor"] = (255, 255, 255, 255)
        mesh.visual = TextureVisuals(uv=uv, material=PBRMaterial(**kw))
    else:
        mesh.visual = TextureVisuals(material=PBRMaterial(**kw))
    _ = mesh.vertex_normals
    return mesh

# ------------------------------------------------------------------ forearm
def R_of(x):
    s = np.clip((np.asarray(x) + ARM_L / 2) / ARM_L, 0, 1)
    return 2.15 + 1.9 * s ** 1.15 + 0.22 * np.sin(np.pi * s)

def make_arm(nx=100, ny=56):
    xs = np.linspace(-ARM_L / 2, ARM_L / 2, nx)
    e = 1.5
    d = np.clip((np.abs(xs) - (ARM_L / 2 - e)) / e, 0, 1)
    R = R_of(xs) * np.sqrt(np.clip(1 - d ** 2, 0, 1))
    phi = np.linspace(0, 2 * np.pi, ny, endpoint=False)
    V = np.array([(x, r * np.sin(p), r * np.cos(p)) for x, r in zip(xs, R) for p in phi])
    F = []
    for i in range(nx - 1):
        for j in range(ny):
            a, b = i * ny + j, i * ny + (j + 1) % ny
            c, dd = (i + 1) * ny + j, (i + 1) * ny + (j + 1) % ny
            F += [(a, c, b), (b, c, dd)]
    m = trimesh.Trimesh(V, np.array(F), process=True, validate=True)
    return m

# ------------------------------------------------------------- wound decal
def make_wound_texture(w=640, h=460, seed=11):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w]
    x = (xx / w - 0.5) / 0.40
    y = (0.5 - yy / h) / 0.36
    th = np.arctan2(y, x)
    warp = 1 + 0.11 * np.sin(3 * th + 1.0) + 0.07 * np.sin(5 * th + 2.0) + 0.04 * np.sin(9 * th)
    warp += 0.05 * gaussian_filter(rng.normal(0, 1, (h, w)), 18) / 0.02 * 0.02
    dist = np.sqrt(x ** 2 + y ** 2) / warp
    sm = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
    bed_a = 1 - sm(0.84, 1.0, dist)
    halo_a = 0.42 * (1 - sm(1.0, 1.45, dist))
    n = gaussian_filter(rng.normal(0, 1, (h, w)), 3)
    n = n / np.abs(n).max()
    t = np.clip(dist, 0, 1)[..., None]
    bed = (1 - t) * np.array([186, 84, 84]) + t * np.array([218, 124, 112])
    bed = bed + n[..., None] * 14
    # faint parallel abrasion streaks (along the arm axis)
    streak = np.zeros((h, w))
    for _ in range(16):
        r0 = rng.integers(int(h * 0.28), int(h * 0.72)); c0 = rng.integers(int(w * 0.22), int(w * 0.55))
        ln = rng.integers(int(w * 0.12), int(w * 0.32))
        streak[r0:r0 + 2, c0:c0 + ln] = rng.uniform(0.3, 0.7)
    streak = gaussian_filter(streak, 1.2)
    bed = bed * (1 - 0.35 * streak[..., None]) + streak[..., None] * np.array([150, 60, 60]) * 0.35
    glist = (gaussian_filter(rng.normal(0, 1, (h, w)), 2) > 1.1 / 3.0).astype(float) * 0.18
    bed = bed * (1 - glist[..., None]) + glist[..., None] * np.array([240, 200, 180])
    halo = np.array([234, 168, 156])
    a_out = bed_a + halo_a * (1 - bed_a)
    col = (bed * bed_a[..., None] + halo * (halo_a * (1 - bed_a))[..., None]) / np.maximum(a_out, 1e-4)[..., None]
    rgba = np.dstack([np.clip(col, 0, 255), np.clip(a_out, 0, 1) * 255]).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")

def make_wound_decal(xc, z_off=0.012, nu=40, nv=28, hu=1.9, hv=1.35):
    us = np.linspace(-hu, hu, nu); vs = np.linspace(-hv, hv, nv)
    Vv, Uu = np.meshgrid(vs, us, indexing="ij")
    X = Uu + xc; Rx = R_of(X); th = Vv / Rx; r = Rx + z_off
    P = np.column_stack([X.ravel(), (r * np.sin(th)).ravel(), (r * np.cos(th)).ravel()])
    uv = np.column_stack([((Uu + hu) / (2 * hu)).ravel(), ((Vv + hv) / (2 * hv)).ravel()])
    F = []
    for j in range(nv - 1):
        for i in range(nu - 1):
            a = j * nu + i; b = a + 1; c = a + nu; d = c + 1
            F += [(a, b, c), (b, d, c)]
    m = trimesh.Trimesh(P, np.array(F), process=False)
    # make sure the decal faces outward (+radial)
    if m.face_normals[len(F) // 2][2] < 0:
        m.faces = m.faces[:, ::-1]
    return m, uv

# --------------------------------------------------------------- dressing
def conform(mesh, xd, edge, drape=None):
    """Subdivide a flat dressing part and wrap it onto the forearm surface."""
    v, f = trimesh.remesh.subdivide_to_size(mesh.vertices, mesh.faces, max_edge=edge, max_iter=9)
    z = v[:, 2].copy()
    if drape is not None:
        z = z + drape(v[:, 0], v[:, 1])
    X = v[:, 0] + xd; Rx = R_of(X); th = v[:, 1] / Rx; r = Rx + z
    return trimesh.Trimesh(np.column_stack([X, r * np.sin(th), r * np.cos(th)]), f, process=False)

def outer_drape(x, y):
    rho = ((np.abs(x) / A) ** 4 + (np.abs(y) / B) ** 4) ** 0.25
    s = np.clip((rho - 0.70) / 0.30, 0, 1)
    t = s * s * (3 - 2 * s)
    return 0.46 * (1 - t) + 0.14 * t

def dashed(poly, dash=0.20, gap=0.13, w=0.06, th=0.03, z=0.0):
    paths, pts = [], np.vstack([poly, poly[:1]])
    seg = np.linalg.norm(np.diff(pts, axis=0), axis=1); cum = np.r_[0, np.cumsum(seg)]
    def at(s):
        i = np.searchsorted(cum, s, side="right") - 1; i = min(i, len(seg) - 1)
        k = (s - cum[i]) / seg[i]
        return pts[i] + k * (pts[i + 1] - pts[i])
    s = 0.0
    while s + dash < cum[-1]:
        a, b = at(s), at(s + dash)
        paths.append([tuple(a), tuple(b)]); s += dash + gap
    return trace_mesh(paths, w, th, z)

def build_parts(mode):
    """Flat/stack-local dressing parts: list of (name, mesh, matkey, tex?). x along arm axis, z above skin/stack base."""
    ex = mode == "exploded"
    if ex:
        zc, zs, zp, zd, zo = 0.0, 1.7, 3.4, 5.1, 6.8
    else:
        zc, zs, zp, zd, zo = 0.025, 0.075, 0.24, 0.395, 0.0
    parts = []
    parts.append(("AWIS_Outer_Layer", slab(A, B, T["outer"], B * 0.6, T["outer"] / 2, cz=zo), "outer"))
    parts.append(("AWIS_Absorbent_Pad", slab(pa, pb, T["pad"], pb * 0.55, 0.10, cz=zp), "pad"))
    parts.append(("AWIS_Wound_Contact_Layer", slab(ca, cb, T["contact"], cb * 0.6, T["contact"] / 2, cz=zc), "contact"))
    x_te = A + 0.25
    film = slab(sa, sb, T["sensor"], sb * 0.6, T["sensor"] / 2, cz=zs)
    tail = slab((x_te - (sa - 0.3)) / 2, 0.42 * ph, T["sensor"], 0.3, T["sensor"] / 2, cx=((sa - 0.3) + x_te) / 2, cz=zs)
    parts.append(("AWIS_Sensor_Layer", trimesh.util.concatenate([film, tail]), "sensor"))
    # four sensing elements in one column under the pad
    sx = -0.4 * pa
    ys = {"T": 0.72 * pb, "M": 0.24 * pb, "P": -0.24 * pb, "V": -0.72 * pb}
    zsen = zs + T["sensor"] / 2 + T["disc"] / 2
    def disc(y):
        d = trimesh.creation.cylinder(radius=DR, height=T["disc"], sections=32); d.apply_translation([sx, y, zsen]); return d
    parts.append(("AWIS_Temperature_Sensor", disc(ys["T"]), "temp"))
    parts.append(("AWIS_Moisture_Sensor", disc(ys["M"]), "moist"))
    parts.append(("AWIS_pH_Sensor", disc(ys["P"]), "ph"))
    hexp = trimesh.creation.cylinder(radius=DR * 1.08, height=T["disc"], sections=6)
    rim = trimesh.creation.annulus(r_min=DR * 0.55, r_max=DR * 0.78, height=0.016, sections=6)
    rim.apply_translation([0, 0, T["disc"] / 2 + 0.008])
    hv = trimesh.util.concatenate([hexp, rim]); hv.apply_translation([sx, ys["V"], zsen])
    parts.append(("AWIS_VOC_Sensor", hv, "voc"))
    # traces: each sensor to its own pad on the pod side
    pins = (0.30 * ph, 0.10 * ph, -0.10 * ph, -0.30 * ph)
    xm = 0.4 * sa
    paths = [[(sx, ys[k]), (xm, ys[k]), (xm + 0.6, py), (x_te, py)] for k, py in zip("TMPV", pins)]
    parts.append(("AWIS_Conductive_Traces", trace_mesh(paths, 0.07, T["trace"], zs + T["sensor"] / 2 + T["trace"] / 2 + 0.002), "traces"))
    parts.append(("AWIS_Drug_Delivery_Reserved", slab(da, db, T["drug"], db * 0.5, 0.05, cx=0.35 * pa, cz=zd), "drug"))
    return parts, dict(zs=zs, x_te=x_te)

def pod_mesh(cx, cz):
    return slab(pw / 2, ph / 2, T["pod"], ph * 0.35, 0.16, cx=cx, cz=cz)

def wvf_glyph(cx, cz):
    """Research-data channel glyph: dashed frame + three vapour wave lines. Not a physical sensor."""
    frame = dashed(rrect(1.0, 0.8, 0.25, 8), z=0.0)
    waves = []
    for k in (-0.45, 0.0, 0.45):
        yy = np.linspace(-0.45, 0.45, 18)
        waves.append([(k + 0.11 * np.sin(yy[i] * 7 + k * 5), yy[i]) for i in range(len(yy))])
    wv = trace_mesh(waves, 0.06, 0.03, 0.0)
    g = trimesh.util.concatenate([frame, wv])
    g.apply_translation([cx, 0, cz])
    return g

# ------------------------------------------------------------------ scene
META = {
    "AWIS_Outer_Layer": ("Outer Film", "structural", "Protective flexible outer film."),
    "AWIS_Absorbent_Pad": ("Absorbent Pad", "structural", "Removable central absorbent pad."),
    "AWIS_Wound_Contact_Layer": ("Contact Layer", "structural", "Thin wound-contact interface beneath the pad."),
    "AWIS_Sensor_Layer": ("Sensor Layer", "structural", "Flexible substrate carrying the sensing elements and traces."),
    "AWIS_Temperature_Sensor": ("Temperature", "conceptual_sensor", "Conceptual temperature sensing element."),
    "AWIS_Moisture_Sensor": ("Moisture", "conceptual_sensor", "Planned moisture/saturation sensing element. Output not validated; not an RH or WVF measurement."),
    "AWIS_pH_Sensor": ("pH", "conceptual_sensor", "Conceptual pH sensing element."),
    "AWIS_VOC_Sensor": ("VOC", "conceptual_sensor", "Conceptual VOC sensing element (no hardware model implied)."),
    "AWIS_Conductive_Traces": ("Traces", "structural", "Flexible conductive pathways from the four sensing elements to the pod interface."),
    "AWIS_Electronics_Pod": ("Electronics Pod", "reusable_module", "Reusable electronics module at the dressing edge (no internals modelled)."),
    "AWIS_Drug_Delivery_Reserved": ("Reserved (future)", "future_placeholder", "Empty placeholder for possible future research. No mechanism modelled."),
    "AWIS_Water_Vapor_Flux_Channel": ("WVF channel (data)", "research_data_channel", "Represents the WVF signal used in the research-data simulator. Not a physical sensor in the current design; not RH."),
    "AWIS_Forearm": ("Forearm", "context_anatomy", "Illustrative forearm for on-body context."),
    "AWIS_Wound": ("Wound", "context_anatomy", "Illustrative superficial abrasion. Not patient data."),
}
SUFFIX = {"OnBody": "_OnBody", "Removed": "_WoundView", "Exploded": ""}
Y_OFF = {"Exploded": 13.0, "OnBody": 0.0, "Removed": -11.0}
VIEW_GROUP = {"Exploded": "Exploded_View", "OnBody": "OnBody_View", "Removed": "Dressing_Removed_View"}

def build(path="AWIS_1_0.glb"):
    items = []   # (view, name, mesh) in world z-up coordinates (arm axis z=0)
    wound_tex = make_wound_texture()
    # --- arms + wound (on-body and dressing-removed)
    for view in ("OnBody", "Removed"):
        arm = paint(make_arm(), "skin", f"Skin_{view}")
        items.append((view, "AWIS_Forearm", arm))
        dm, uv = make_wound_decal(XD)
        items.append((view, "AWIS_Wound", paint(dm, "skin", f"Wound_{view}", tex=wound_tex, uv=uv, blend=True)))
    # --- on-body dressing: conformed to the forearm
    parts, info = build_parts("assembled")
    for name, m, key in parts:
        if name == "AWIS_Outer_Layer":
            mc = conform(m, XD, 0.55, drape=outer_drape)
        elif name in ("AWIS_Conductive_Traces", "AWIS_Temperature_Sensor", "AWIS_Moisture_Sensor", "AWIS_pH_Sensor", "AWIS_VOC_Sensor"):
            mc = conform(m, XD, 0.30 if name == 'AWIS_Conductive_Traces' else 0.22)
        else:
            mc = conform(m, XD, 0.55)
        items.append(("OnBody", name, paint(mc, key, name.replace("AWIS_", ""))))
    x_pod = XD + A + 0.05 + pw / 2
    pod = pod_mesh(x_pod, float(R_of(x_pod)) + T["pod"] / 2)
    pod.apply_translation([-0.0, 0, 0])
    items.append(("OnBody", "AWIS_Electronics_Pod", paint(pod, "pod", "Pod")))
    # --- exploded view (flat, same design)
    parts, info = build_parts("exploded")
    for name, m, key in parts:
        m.apply_translation([XD, 0, -3.4])
        items.append(("Exploded", name, paint(m, key, name.replace("AWIS_", ""))))
    pod = pod_mesh(A + 0.05 + pw / 2, info["zs"]); pod.apply_translation([XD, 0, -3.4])
    items.append(("Exploded", "AWIS_Electronics_Pod", paint(pod, "pod", "Pod")))
    items.append(("Exploded", "AWIS_Water_Vapor_Flux_Channel",
                  paint(wvf_glyph(-A - 2.2, info["zs"]), "wvf", "WVFChannel")))
    items[-1][2].apply_translation([XD, 0, -3.4])

    # --- stations, centring, Y-up conversion
    recs = []
    for view, name, m in items:
        m.apply_translation([0, Y_OFF[view], 0])
        recs.append((view, name + SUFFIX[view], name, m))
    allb = np.array([r[3].bounds for r in recs])
    centre = (allb[:, 0].min(axis=0) + allb[:, 1].max(axis=0)) / 2
    rot = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float)
    for r in recs:
        r[3].apply_translation(-centre); r[3].apply_transform(rot)

    scene = trimesh.Scene()
    scene.graph.update(frame_from="world", frame_to="AWIS_Scene", matrix=np.eye(4))
    tri = 0
    for view, grp in VIEW_GROUP.items():
        vr = [r for r in recs if r[0] == view]
        gb = np.array([r[3].bounds for r in vr]); gc = (gb[:, 0].min(axis=0) + gb[:, 1].max(axis=0)) / 2
        scene.graph.update(frame_from="AWIS_Scene", frame_to=grp, matrix=trimesh.transformations.translation_matrix(gc))
        for _, nname, base, m in vr:
            c = m.bounds.mean(axis=0); m.apply_translation(-c)
            scene.add_geometry(m, node_name=nname, geom_name=nname, parent_node_name=grp,
                               transform=trimesh.transformations.translation_matrix(c - gc))
            tri += len(m.faces)
    scene.export(path)
    finalize(path, recs)
    return scene, tri

def finalize(path, recs):
    b = open(path, "rb").read()
    jl = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + jl]); binchunk = b[20 + jl:]
    lookup = {r[1]: r for r in recs}
    manifest = []
    for n in j["nodes"]:
        r = lookup.get(n.get("name"))
        if r:
            label, status, fn = META[r[2]]
            n["extras"] = {"awis_id": r[2], "label": label, "status": status, "function": fn, "view": r[0]}
            manifest.append(dict(name=n["name"], base_component=r[2], view=r[0], label=label, status=status, function=fn))
    j.setdefault("asset", {})["extras"] = {"note": "AWIS conceptual research visualization. Not clinically validated; not manufacturing-ready. "
                                                   "Wound is an illustrative depiction; WVF channel is a research-data glyph, not a physical sensor."}
    js = json.dumps(j, separators=(",", ":")).encode(); js += b" " * ((4 - len(js) % 4) % 4)
    open(path, "wb").write(b[:8] + struct.pack("<I", 12 + 8 + len(js) + len(binchunk)) + struct.pack("<I", len(js)) + b[16:20] + js + binchunk)
    json.dump(manifest, open(path.replace(".glb", "_component_manifest.json"), "w"), indent=2)

if __name__ == "__main__":
    s, tri = build("AWIS_1_0.glb")
    print("meshes:", len(s.geometry), "| triangles:", tri)
