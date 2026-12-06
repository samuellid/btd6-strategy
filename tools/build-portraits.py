#!/usr/bin/env python3
"""Rebuild the portrait images and images/manifest.js from a folder of saved Bloons wiki PNGs.

Usage:  python3 tools/build-portraits.py <folder-of-saved-pngs> images

Expects wiki file names like BTD6_205-TackShooter.png (towers) and BTD6_QuincyPortraitLvl10.png (heroes).
Copies only the single-path tiers and default hero portraits the planner uses, trims the transparent
border, shrinks them to 220 px and compresses them. Needs Pillow:  pip install pillow
"""
import sys, os, re, json
from PIL import Image
SRC, OUT = sys.argv[1], sys.argv[2]
TOWERS = {"dart":["DartMonkey","Dartmonkey"],"boomerang":["BoomerangMonkey"],"bomb":["BombShooter"],"tack":["TackShooter"],
 "ice":["IceMonkey"],"glue":["GlueGunner"],"desperado":["Desperado"],"sniper":["SniperMonkey"],"sub":["MonkeySub"],
 "buccaneer":["MonkeyBuccaneer"],"ace":["MonkeyAce"],"heli":["HeliPilot"],"mortar":["MortarMonkey"],"dartling":["DartlingGunner"],
 "wizard":["Wizard"],"super":["SuperMonkey"],"ninja":["NinjaMonkey"],"alchemist":["Alchemist"],"druid":["Druid"],
 "mermonkey":["Mermonkey"],"skywarden":["SkyWarden"],"banana_farm":["BananaFarm"],"spike":["SpikeFactory"],
 "village":["MonkeyVillage"],"engineer":["EngineerMonkey"],"beast_handler":["BeastHandler"],"bloonscrapper":["Bloonscrapper"]}
# hero id -> (file prefix, regex suffix for level portraits)
HEROES = {"quincy":"Quincy","gwendolin":"Gwendolin","striker":"StrikerJones","obyn":"ObynGreenfoot","churchill":"CaptainChurchill",
 "benjamin":"Benjamin","ezili":"Ezili","pat":"PatFusty","adora":"Adora","brickell":"AdmiralBrickell","etienne":"Etienne",
 "sauda":"Sauda","psi":"Psi","geraldo":"Geraldo","corvus":"Corvus","rosalia":"Rosalia","silas":"Silas","dan_dmonke":"DanDMonke"}
KEYS = ["000"] + [f"{t}00" for t in range(1,6)] + [f"0{t}0" for t in range(1,6)] + [f"00{t}" for t in range(1,6)]
MAX = 220
files = set(os.listdir(SRC))
def save(src, rel):
    dst = os.path.join(OUT, rel); os.makedirs(os.path.dirname(dst), exist_ok=True)
    im = Image.open(os.path.join(SRC, src)).convert("RGBA")
    bb = im.getbbox()
    if bb: im = im.crop(bb)           # trim transparent padding
    im.thumbnail((MAX, MAX), Image.LANCZOS)
    im = im.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    im.save(dst, optimize=True)
man = {"towers":{}, "heroes":{}}; missing=[]
for tid, names in TOWERS.items():
    man["towers"][tid] = {}
    for k in KEYS:
        src = next((f"BTD6_{k}-{n}.png" for n in names if f"BTD6_{k}-{n}.png" in files), None)
        if not src: missing.append(f"{tid} {k}"); continue
        rel = f"towers/{tid}/{k}.png"; save(src, rel); man["towers"][tid][k] = rel
for hid, pre in HEROES.items():
    lv = {}
    pat = re.compile(rf"^BTD6_{pre}(?:Portraits?)?(?:Lvl?|LV)?(\d*)\.png$")
    for f in files:
        m = pat.match(f)
        if m: lv[int(m.group(1) or 1)] = f

    if not lv: missing.append(f"hero {hid}"); continue
    man["heroes"][hid] = {}
    for L, f in sorted(lv.items()):
        rel = f"heroes/{hid}/lv{L}.png"; save(f, rel); man["heroes"][hid][str(L)] = rel
js = ("// Portrait manifest: which image belongs to which tower, single-path upgrade and hero level.\n"
      "// Generated from the saved Bloons wiki images. Paths are relative to the images/ folder.\n"
      "// Tower keys: \"000\" base, \"100\"…\"500\" top, \"010\"…\"050\" middle, \"001\"…\"005\" bottom.\n"
      "// Bloons TD 6 artwork © Ninja Kiwi.\n\n"
      "window.PORTRAIT_MANIFEST = " + json.dumps(man, indent=2) + ";\n")
open(os.path.join(OUT, "manifest.js"), "w").write(js)
print("towers", sum(len(v) for v in man["towers"].values()), "heroes", sum(len(v) for v in man["heroes"].values()))
print("missing:", missing or "none")
